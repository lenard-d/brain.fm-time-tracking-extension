(() => {
  const TIMER_UPDATE_MS = 1000;
  const FLUSH_INTERVAL_MS = 1000;
  const AUDIO_GRACE_MS = 5000;
  const MODE_UPDATE_MS = 3000;
  const UI_RETRY_MS = 2000;
  const STYLE_TAG_ID = "brainfm-ext-style";
  
  const MODE = {
    INFINITE: "infinite",
    COUNTDOWN: "countdown",
    UNKNOWN: "unknown"
  };

  let totalMs = 0;
  let lastTickMs = Date.now();
  let lastSentMs = 0;
  let pendingMs = 0;
  let lastAudioSeenMs = 0;
  let wasListening = false;
  let currentSettings = {
    overrideInfinite: true,
    showFloatingTimer: true,
    showDebug: false
  };

  let titleObserver = null;
  let lastFormattedTime = "";
  let cachedModeText = null;

  function start() {
    refreshSettings();
    hydrateTotal();
    initTitleObserver();
    
    // Force immediate check in case we missed it
    updateModeCache();
    
    // Listen for setting changes from popup
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.brainfm_stats) {
        refreshSettings();
      }
    });

    setInterval(tick, TIMER_UPDATE_MS);
    setInterval(renderTimer, 1000); // UI update loop
    
    // Handle visibility changes to ensure title is correct when returning/leaving
    document.addEventListener("visibilitychange", () => {
        renderTimer();
        if (document.visibilityState === "hidden") {
          saveProgress();
        }
    });

    window.addEventListener("pagehide", () => {
      saveProgress();
    });

    window.addEventListener("beforeunload", () => {
      saveProgress();
    });
  }

  function updateModeCache() {
      const current = findCenterTimerModeText();
      if (current) {
          cachedModeText = current;
      }
      return cachedModeText;
  }

  function initTitleObserver() {
    if (titleObserver) return;
    const titleEl = document.querySelector('title');
    if (!titleEl) return;

    titleObserver = new MutationObserver(() => {
      // Use cached mode to be robust against DOM changes in background
      const modeText = updateModeCache(); 
      const isInfinite = modeText === "Infinite Play";
      
      if (currentSettings.overrideInfinite && isInfinite && lastFormattedTime) {
        const expected = `brain.fm (${lastFormattedTime})`;
        if (document.title !== expected) {
          document.title = expected;
        }
      }
    });
    
    titleObserver.observe(titleEl, { childList: true, characterData: true, subtree: true });
  }

  function refreshSettings() {
    BrainFmStorage.getSettings().then(settings => {
      currentSettings = settings;
      renderTimer(); // Force re-render on setting change
    });
  }

  function hydrateTotal() {
    BrainFmStorage.getStats().then((stats) => {
      const totalSeconds = Object.values(stats.dailyTotals).reduce((sum, v) => sum + Number(v || 0), 0);
      totalMs = totalSeconds * 1000;
      renderTimer();
    });
  }

  function tick() {
    const now = Date.now();
    const elapsedMs = now - lastTickMs;
    if (elapsedMs <= 0) return;

    lastTickMs = now;

    const isListening = isAudioPlaying(now);
    if (!isListening) {
      if (wasListening) {
        saveProgress();
      }
      wasListening = false;
      pendingMs = 0;
      return;
    }

    wasListening = true;
    totalMs += elapsedMs;
    pendingMs += elapsedMs;

    if (now - lastSentMs >= FLUSH_INTERVAL_MS) {
      saveProgress();
      lastSentMs = now;
    }
  }

  function saveProgress() {
    try {
      const runtime = chrome?.runtime;
      if (!runtime || !runtime.id) {
        return;
      }
      const secondsToSend = Math.floor(pendingMs / 1000);
      if (secondsToSend <= 0) return;
      pendingMs -= secondsToSend * 1000;
      runtime.sendMessage({
        type: "brainfm_tick",
        seconds: secondsToSend
      });
    } catch (err) {
      // Extension reloaded/disabled; avoid crashing content script.
    }
  }

  function isAudioPlaying(now) {
    const audio = document.querySelector("audio");
    if (!audio) {
      return lastAudioSeenMs > 0 && now - lastAudioSeenMs <= AUDIO_GRACE_MS;
    }

    const playing = !audio.paused && !audio.ended && audio.currentTime > 0;
    if (playing) {
      lastAudioSeenMs = now;
      return true;
    }

    lastAudioSeenMs = 0;
    return false;
  }

  // --- UI & Rendering ---

  function findCenterTimerModeText() {
    const centerTimer = document.querySelector('[data-testid="centerTimer"]');
    if (!centerTimer) return null;
    
    // Check for "Infinite Play" text inside
    const textContent = centerTimer.textContent || "";
    if (textContent.toLowerCase().includes("infinite")) return "Infinite Play";
    if (textContent.toLowerCase().includes("countdown")) return "Countdown";
    if (textContent.toLowerCase().includes("timer")) return "Timer";
    
    return null;
  }

  function ensureStyleTag() {
    let style = document.getElementById(STYLE_TAG_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_TAG_ID;
      document.head.appendChild(style);
    }

    // Only apply the override CSS if enabled
    if (currentSettings.overrideInfinite) {
      style.textContent =
        '#root [data-testid="centerTimer"].brainfm-ext-active {' +
        "position: relative !important;" +
        "}" +
        '#root [data-testid="centerTimer"].brainfm-ext-active [data-testid="timerDisplay"] {' +
        "visibility: hidden !important;" +
        "}" +
        '#root [data-testid="centerTimer"].brainfm-ext-active::after {' +
        "content: attr(data-brainfm-total-time) !important;" +
        "position: absolute !important;" +
        "inset: 0 !important;" +
        "display: flex !important;" +
        "align-items: center !important;" +
        "justify-content: center !important;" +
        "font-family: \"TTNormsPro-Bold\", sans-serif !important;" +
        "font-size: 7rem !important;" +
        "font-variant: tabular-nums !important;" +
        "line-height: 8rem !important;" +
        "color: rgb(255, 255, 255) !important;" +
        "margin: 0 !important;" +
        "padding: 0 !important;" +
        "box-sizing: border-box !important;" +
        "pointer-events: none !important;" +
        "z-index: 2 !important;" +
        "}";
    } else {
      style.textContent = ""; // Clear styles if disabled
    }
  }

  function findStreaksComponent() {
    return document.querySelector('[data-testid="streaks"]');
  }

  function ensureFloatingTimer() {
    let timer = document.getElementById("brainfm-ext-timer");
    
    if (!timer) {
      timer = document.createElement("div");
      timer.id = "brainfm-ext-timer";
      timer.className = "brainfm-ext-timer";
      document.body.appendChild(timer);
    }

    const streaksEl = findStreaksComponent();
    
    if (streaksEl) {
        const rect = streaksEl.getBoundingClientRect();
        // Position directly above the streaks element
        const top = rect.top - 24; // 24px above
        const right = window.innerWidth - rect.right; // Align with right edge
        
        timer.style.cssText = `
            position: fixed !important;
            top: ${top}px !important;
            right: ${right}px !important;
            z-index: 2147483647 !important;
            color: rgba(255, 255, 255, 0.9) !important;
            font-family: "TTNormsPro-Bold", "TT Norms Pro", sans-serif !important;
            font-size: 16px !important;
            font-weight: 700 !important;
            font-variant: tabular-nums !important;
            letter-spacing: 0.5px !important;
            pointer-events: none !important;
            text-shadow: 0 1px 4px rgba(0,0,0,0.5) !important;
            display: ${currentSettings.showFloatingTimer ? 'block' : 'none'} !important;
            text-align: right !important;
            width: auto !important;
            height: auto !important;
        `;
    } else {
        // Fallback if streaks element not found
        timer.style.cssText = `
            position: fixed !important;
            top: 10px !important;
            right: 20px !important;
            z-index: 2147483647 !important;
            color: rgba(255, 255, 255, 0.9) !important;
            font-family: "TTNormsPro-Bold", "TT Norms Pro", sans-serif !important;
            font-size: 16px !important;
            font-weight: 700 !important;
            font-variant: tabular-nums !important;
            letter-spacing: 0.5px !important;
            pointer-events: none !important;
            text-shadow: 0 1px 4px rgba(0,0,0,0.5) !important;
            display: ${currentSettings.showFloatingTimer ? 'block' : 'none'} !important;
            text-align: right !important;
            width: auto !important;
            height: auto !important;
        `;
    }
    
    return timer;
  }

  function ensureDebugPanel() {
    if (!currentSettings.showDebug) {
      const existing = document.getElementById("brainfm-ext-debug");
      if (existing) existing.remove();
      debugPanel = null;
      return null;
    }

    if (debugPanel && document.body.contains(debugPanel)) return debugPanel;

    debugPanel = document.createElement("div");
    debugPanel.id = "brainfm-ext-debug";
    Object.assign(debugPanel.style, {
        position: "fixed",
        bottom: "12px",
        right: "12px",
        zIndex: "999999",
        background: "rgba(0, 0, 0, 0.8)",
        color: "#ffffff",
        fontSize: "11px",
        fontFamily: "monospace",
        padding: "8px 10px",
        borderRadius: "6px",
        pointerEvents: "none",
        whiteSpace: "pre"
    });
    document.body.appendChild(debugPanel);
    return debugPanel;
  }

  function renderTimer() {
    const formatted = formatTime(Math.floor(totalMs / 1000));
    const centerModeText = updateModeCache(); // Update and get cached mode
    const isInfinite = centerModeText === "Infinite Play";
    
    // 1. Handle Main Timer Override
    const centerTimer = document.querySelector('[data-testid="centerTimer"]');
    ensureStyleTag(); // Update CSS based on settings

    if (centerTimer) {
      if (currentSettings.overrideInfinite && isInfinite) {
        centerTimer.classList.add("brainfm-ext-active");
        centerTimer.dataset.brainfmTotalTime = formatted;
        centerTimer.style.setProperty("--brainfm-total-time", `"${formatted}"`);
      } else {
        centerTimer.classList.remove("brainfm-ext-active");
        centerTimer.removeAttribute("data-brainfm-total-time");
      }
    }

    // 4. Handle Title Override
    if (currentSettings.overrideInfinite && isInfinite) {
      lastFormattedTime = formatted;
      const title = `brain.fm (${formatted})`;
      if (document.title !== title) {
        document.title = title;
      }
    } else {
        lastFormattedTime = ""; // Clear so observer stops enforcing
    }

    // 2. Handle Floating Timer
    const ft = ensureFloatingTimer();
    if (ft && currentSettings.showFloatingTimer) {
        ft.textContent = formatted;
    }

    // 3. Handle Debug Panel
    const dp = ensureDebugPanel();
    if (dp) {
         dp.style.display = 'block'; 
         dp.style.visibility = 'visible';
         dp.textContent = 
          `Time: ${formatted} | Mode: ${centerModeText || "N/A"}`;
         
         // Fallback fixed
         dp.style.cssText = `
            position: fixed !important;
            bottom: 12px !important;
            right: 12px !important;
            z-index: 999999 !important;
            background: rgba(0, 0, 0, 0.8) !important;
            color: #ffffff !important;
            font-size: 11px !important;
            font-family: monospace !important;
            padding: 8px 10px !important;
            border-radius: 6px !important;
            pointer-events: none !important;
            white-space: pre !important;
            display: ${currentSettings.showDebug ? 'block' : 'none'} !important;
         `;
    }
  }

  function formatTime(total) {
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return [hours, minutes, seconds]
      .map((v) => String(v).padStart(2, "0"))
      .join(":");
  }

  start();
})();
