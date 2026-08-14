const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const context = { globalThis: {} };
const source = fs.readFileSync(
  path.join(__dirname, "..", "src", "content", "mode-detection.js"),
  "utf8"
);
vm.runInNewContext(source, context);

const { findCenterTimerModeText, modeFromText } = context.globalThis.BrainFmModeDetection;

test("recognizes the supported mode labels", () => {
  assert.equal(modeFromText("Infinite Play"), "Infinite Play");
  assert.equal(modeFromText("Countdown"), "Countdown");
  assert.equal(modeFromText("Timer settings"), "Timer");
  assert.equal(modeFromText("Focus"), null);
});

test("detects Infinite Play when Brain.fm renders it outside centerTimer", () => {
  const playerSurface = {
    textContent: "CLICK TO TOGGLE TIMER SETTINGS 01:05:05 Infinite Play"
  };
  const centerTimer = {
    textContent: "CLICK TO TOGGLE TIMER SETTINGS 01:05:05",
    closest(selector) {
      assert.equal(selector, '[data-testid="playerSurface"]');
      return playerSurface;
    }
  };

  assert.equal(findCenterTimerModeText(centerTimer), "Infinite Play");
});

test("falls back to centerTimer when no player surface is available", () => {
  const centerTimer = {
    textContent: "Countdown 25:00",
    closest() {
      return null;
    }
  };

  assert.equal(findCenterTimerModeText(centerTimer), "Countdown");
});
