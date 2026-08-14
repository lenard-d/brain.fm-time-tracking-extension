(() => {
  function modeFromText(text) {
    const normalized = String(text || "").toLowerCase();

    if (normalized.includes("infinite play")) return "Infinite Play";
    if (normalized.includes("countdown")) return "Countdown";
    if (normalized.includes("timer")) return "Timer";

    return null;
  }

  function findCenterTimerModeText(centerTimer) {
    if (!centerTimer) return null;

    // Brain.fm renders the active mode next to the timer, not necessarily inside it.
    // Prefer the containing player surface so generic timer helper text does not mask
    // a more specific mode such as "Infinite Play".
    const playerSurface = centerTimer.closest?.('[data-testid="playerSurface"]');
    return modeFromText(playerSurface?.textContent) || modeFromText(centerTimer.textContent);
  }

  globalThis.BrainFmModeDetection = {
    findCenterTimerModeText,
    modeFromText
  };
})();
