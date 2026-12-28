const BrainFmStorage = (() => {
  const STORAGE_KEY = "brainfm_stats";
  const BACKUP_FORMAT = "brainfm-time-tracker-backup";
  const BACKUP_VERSION = 1;
  // A day can be longer than 24 hours, for example with two open tabs. A value
  // far above that is damage, and an import can never lower it again.
  const MAX_DAY_SECONDS = 7 * 86400;

  function _todayKey(date = new Date()) {
    return date.toISOString().slice(0, 10);
  }

  function _normalizeStats(stats) {
    if (!stats || typeof stats !== "object") {
      return {
        dailyTotals: {},
        streak: { count: 0, lastActiveDate: null },
        settings: { overrideInfinite: true, showFloatingTimer: true, showDebug: false }
      };
    }
    const dailyTotals = stats.dailyTotals && typeof stats.dailyTotals === "object" ? stats.dailyTotals : {};
    const streak =
      stats.streak && typeof stats.streak === "object"
        ? stats.streak
        : { count: 0, lastActiveDate: null };
    const settings =
      stats.settings && typeof stats.settings === "object"
        ? stats.settings
        : { overrideInfinite: true, showFloatingTimer: true, showDebug: false };

    return { dailyTotals, streak, settings };
  }

  function getStats() {
    return new Promise((resolve, reject) => {
      chrome.storage.local.get([STORAGE_KEY], (result) => {
        const error = chrome.runtime.lastError;
        if (error) {
          reject(new Error(`The browser could not read the data: ${error.message}`));
          return;
        }
        resolve(_normalizeStats(result[STORAGE_KEY]));
      });
    });
  }

  function getSettings() {
    return getStats().then((data) => data.settings);
  }

  function setSettings(newSettings) {
    return updateStats((data) => {
      data.settings = { ...data.settings, ...newSettings };
    });
  }

  function setStats(stats) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.set({ [STORAGE_KEY]: stats }, () => {
        const error = chrome.runtime.lastError;
        if (error) reject(new Error(`The browser could not save the data: ${error.message}`));
        else resolve();
      });
    });
  }

  // The background script, the popup and the backup page all write the same
  // entry. The lock stops one of them from overwriting the change of another.
  function updateStats(change) {
    return navigator.locks.request(STORAGE_KEY, async () => {
      const stats = await getStats();
      change(stats);
      await setStats(stats);
      return stats;
    });
  }

  function addSeconds(dateKey, secondsToAdd) {
    return updateStats((stats) => {
      const current = Number(stats.dailyTotals[dateKey] || 0);
      stats.dailyTotals[dateKey] = current + secondsToAdd;
      stats.streak = _updateStreak(stats.dailyTotals, stats.streak, dateKey);
    });
  }

  function _updateStreak(dailyTotals, streak, dateKey) {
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

  function _streakFromTotals(dailyTotals) {
    const activeDays = Object.keys(dailyTotals)
      .filter((key) => Number(dailyTotals[key]) > 0)
      .sort();
    return activeDays.reduce(
      (streak, dateKey) => _updateStreak(dailyTotals, streak, dateKey),
      { count: 0, lastActiveDate: null }
    );
  }

  function _isDateKey(key) {
    const date = new Date(`${key}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && _todayKey(date) === key;
  }

  function createBackup(stats, now = new Date()) {
    return JSON.stringify(
      {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        exportedAt: now.toISOString(),
        dailyTotals: stats.dailyTotals
      },
      null,
      2
    );
  }

  // Returns the daily totals of a backup file. Throws an error with a message
  // for the user if the file is not a complete, valid backup.
  function parseBackup(text) {
    let backup;
    try {
      backup = JSON.parse(text);
    } catch {
      throw new Error("This file is not a backup of this extension.");
    }
    if (backup?.format !== BACKUP_FORMAT) {
      throw new Error("This file is not a backup of this extension.");
    }
    if (backup.version !== BACKUP_VERSION) {
      throw new Error("This backup comes from a different version of the extension. Update the extension first.");
    }
    const totals = backup.dailyTotals;
    const isValid =
      totals !== null &&
      typeof totals === "object" &&
      !Array.isArray(totals) &&
      Object.entries(totals).every(
        ([key, seconds]) => _isDateKey(key) && Number.isFinite(seconds) && seconds >= 0 && seconds <= MAX_DAY_SECONDS
      );
    if (!isValid) {
      throw new Error("This backup is damaged. No data was changed.");
    }
    return totals;
  }

  // Keeps the larger total of each day. A sum would count a day twice when the
  // same backup is imported again.
  function importTotals(importedTotals) {
    const result = { changedDays: 0, addedSeconds: 0 };
    return updateStats((stats) => {
      Object.entries(importedTotals).forEach(([dateKey, seconds]) => {
        const current = Number(stats.dailyTotals[dateKey] || 0);
        if (seconds <= current) return;
        stats.dailyTotals[dateKey] = seconds;
        result.changedDays += 1;
        result.addedSeconds += seconds - current;
      });
      if (result.changedDays > 0) {
        stats.streak = _streakFromTotals(stats.dailyTotals);
      }
    }).then(() => result);
  }

  return {
    STORAGE_KEY,
    todayKey: _todayKey,
    getStats,
    getSettings,
    setSettings,
    setStats,
    updateStats,
    addSeconds,
    createBackup,
    parseBackup,
    importTotals
  };
})();

if (typeof self !== "undefined") {
  self.BrainFmStorage = BrainFmStorage;
}
if (typeof window !== "undefined") {
  window.BrainFmStorage = BrainFmStorage;
}
