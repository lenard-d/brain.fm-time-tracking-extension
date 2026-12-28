const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const SRC = path.join(__dirname, "..", "src");

// Runs the real scripts against an in-memory chrome.storage with async access.
function loadExtension(dailyTotals = {}, scripts = ["shared/storage.js"]) {
  let stored = { brainfm_stats: { dailyTotals, streak: { count: 0, lastActiveDate: null }, settings: { showDebug: true } } };
  const listeners = [];
  const runtime = { onMessage: { addListener: (listener) => listeners.push(listener) } };
  let failWrites = false;
  const self = {};
  const context = vm.createContext({
    self,
    navigator: { locks: globalThis.navigator?.locks ?? createLocks() },
    chrome: {
      storage: {
        local: {
          get: (_keys, done) => setTimeout(() => done(structuredClone(stored)), 1),
          set: (value, done) => setTimeout(() => {
            if (failWrites) runtime.lastError = { message: "disk full" };
            else stored = structuredClone(value);
            done();
            delete runtime.lastError;
          }, 1)
        }
      },
      runtime
    }
  });
  scripts.forEach((script) => vm.runInContext(fs.readFileSync(path.join(SRC, script), "utf8"), context));
  return {
    storage: self.BrainFmStorage,
    stats: () => stored.brainfm_stats,
    skipTime: (ms) => vm.runInContext(`{ const now = Date.now; Date.now = () => now() + ${ms}; }`, context),
    failWrites: (value) => { failWrites = value; },
    tick: (seconds) => listeners.forEach((listener) => listener({ type: "brainfm_tick", seconds }))
  };
}

function createLocks() {
  let last = Promise.resolve();
  return {
    request(_name, run) {
      const result = last.then(run);
      last = result.catch(() => {});
      return result;
    }
  };
}

test("moves all days to a browser that already has its own time", async () => {
  const oldBrowser = loadExtension({ "2026-03-01": 3600, "2026-03-02": 1800, "2026-03-03": 600 });
  const newBrowser = loadExtension({ "2026-03-03": 900, "2026-03-04": 60 });

  const backup = oldBrowser.storage.createBackup(oldBrowser.stats());
  const result = await newBrowser.storage.importTotals(newBrowser.storage.parseBackup(backup));

  assert.deepEqual({ ...result }, { changedDays: 2, addedSeconds: 5400 });
  assert.deepEqual(newBrowser.stats().dailyTotals, {
    "2026-03-01": 3600, "2026-03-02": 1800, "2026-03-03": 900, "2026-03-04": 60
  });
  assert.deepEqual(newBrowser.stats().streak, { count: 4, lastActiveDate: "2026-03-04" });
  assert.deepEqual(newBrowser.stats().settings, { showDebug: true });
});

test("does not count time twice when the same backup is imported again", async () => {
  const browser = loadExtension();
  const totals = { "2026-03-01": 3600 };
  await browser.storage.importTotals(totals);
  const second = await browser.storage.importTotals(totals);
  assert.equal(second.changedDays, 0);
  assert.equal(browser.stats().dailyTotals["2026-03-01"], 3600);
});

test("restarts the streak after a day without listening", async () => {
  const browser = loadExtension();
  await browser.storage.importTotals({ "2026-03-01": 60, "2026-03-02": 60, "2026-03-03": 0, "2026-03-04": 60 });
  assert.deepEqual(browser.stats().streak, { count: 1, lastActiveDate: "2026-03-04" });
});

test("rejects files that are not a valid backup", () => {
  const { storage } = loadExtension();
  const backup = (dailyTotals, extra = {}) =>
    JSON.stringify({ format: "brainfm-time-tracker-backup", version: 1, dailyTotals, ...extra });

  assert.throws(() => storage.parseBackup("no json"), /not a backup/);
  assert.throws(() => storage.parseBackup("null"), /not a backup/);
  assert.throws(() => storage.parseBackup('{"dailyTotals":{}}'), /not a backup/);
  assert.throws(() => storage.parseBackup(backup({}, { version: 2 })), /different version/);
  for (const damaged of [undefined, null, [], { "2026-02-30": 5 }, { today: 5 }, { "2026-03-01": -5 }, { "2026-03-01": "5" }, { "2026-03-01": 1e300 }]) {
    assert.throws(() => storage.parseBackup(backup(damaged)), /damaged/);
  }
});

test("keeps an import and listening time that are saved at the same moment", async () => {
  const browser = loadExtension({}, ["shared/storage.js", "background/background.js"]);
  browser.tick(30);
  await browser.storage.importTotals({ "2026-03-01": 3600 });
  await new Promise((resolve) => setTimeout(resolve, 20));

  const { dailyTotals } = browser.stats();
  assert.equal(dailyTotals["2026-03-01"], 3600);
  assert.equal(dailyTotals[browser.storage.todayKey()], 30);
});

test("reports a failed write and keeps later writes and pending time", async () => {
  const browser = loadExtension({}, ["shared/storage.js", "background/background.js"]);
  browser.failWrites(true);
  browser.tick(30);
  await assert.rejects(browser.storage.importTotals({ "2026-03-01": 3600 }), /could not save.*disk full/);
  browser.failWrites(false);
  await browser.storage.importTotals({ "2026-03-01": 3600 });
  assert.equal(browser.stats().dailyTotals["2026-03-01"], 3600);

  browser.skipTime(11000);
  browser.tick(1);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(browser.stats().dailyTotals[browser.storage.todayKey()], 31);
});
