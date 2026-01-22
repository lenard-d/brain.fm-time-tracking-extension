const BrainFmStorage = (() => {
  const STORAGE_KEY = "brainfm_stats";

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
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY], (result) => {
        resolve(_normalizeStats(result[STORAGE_KEY]));
      });
    });
  }

  function getSettings() {
    return getStats().then((data) => data.settings);
  }

  function setSettings(newSettings) {
    return getStats().then((data) => {
      data.settings = { ...data.settings, ...newSettings };
      return setStats(data);
    });
  }

  function setStats(stats) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: stats }, () => resolve());
    });
  }

  function addSeconds(dateKey, secondsToAdd) {
    return getStats().then((stats) => {
      const current = Number(stats.dailyTotals[dateKey] || 0);
      stats.dailyTotals[dateKey] = current + secondsToAdd;
      stats.streak = _updateStreak(stats.dailyTotals, stats.streak, dateKey);
      return setStats(stats).then(() => stats);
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

  return {
    STORAGE_KEY,
    todayKey: _todayKey,
    getStats,
    getSettings,
    setSettings,
    setStats,
    addSeconds
  };
})();

if (typeof self !== "undefined") {
  self.BrainFmStorage = BrainFmStorage;
}
if (typeof window !== "undefined") {
  window.BrainFmStorage = BrainFmStorage;
}
