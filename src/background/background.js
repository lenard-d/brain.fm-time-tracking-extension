// Chrome runs this file as a service worker, while Firefox loads it after
// storage.js as a background script. importScripts only exists in the worker.
if (typeof importScripts === "function") {
  importScripts("../shared/storage.js");
}

const pendingAdds = {};
let lastFlushMs = 0;
const FLUSH_INTERVAL_MS = 10000;

function updateStreak(dailyTotals, streak, dateKey) {
  const lastActive = streak.lastActiveDate;
  if (!lastActive) {
    return { count: 1, lastActiveDate: dateKey };
  }
  if (dateKey === lastActive) {
    return streak;
  }
  const last = new Date(lastActive + "T00:00:00Z");
  const current = new Date(dateKey + "T00:00:00Z");
  const diffDays = Math.floor((current - last) / 86400000);
  if (diffDays === 1) {
    return { count: streak.count + 1, lastActiveDate: dateKey };
  }
  return { count: 1, lastActiveDate: dateKey };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== "brainfm_tick") return;
  const seconds = Number(message.seconds || 0);
  if (!seconds) return;
  const dateKey = BrainFmStorage.todayKey();
  pendingAdds[dateKey] = (pendingAdds[dateKey] || 0) + seconds;
  maybeFlush();
});

function maybeFlush() {
  const now = Date.now();
  if (now - lastFlushMs < FLUSH_INTERVAL_MS) {
    return;
  }
  lastFlushMs = now;
  flushPending();
}

function flushPending() {
  const entries = Object.entries(pendingAdds);
  if (entries.length === 0) {
    return;
  }
  // Clear first, so that ticks that arrive during the write are kept.
  entries.forEach(([dateKey]) => delete pendingAdds[dateKey]);
  BrainFmStorage.updateStats((stats) => {
    entries.forEach(([dateKey, seconds]) => {
      const current = Number(stats.dailyTotals[dateKey] || 0);
      stats.dailyTotals[dateKey] = current + Number(seconds);
    });
    stats.streak = updateStreak(stats.dailyTotals, stats.streak, BrainFmStorage.todayKey());
  }).catch(() => {
    // Nothing was saved. Keep the time for the next write.
    entries.forEach(([dateKey, seconds]) => {
      pendingAdds[dateKey] = (pendingAdds[dateKey] || 0) + seconds;
    });
  });
}
