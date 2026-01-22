const DAY_MS = 86400000;

function formatTimeDetailed(total) {
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  
  if (hours > 0) {
      return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function formatTime(total) {
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}

function getDateKey(date) {
  return date.toISOString().slice(0, 10);
}

function getLastDays(count) {
  const days = [];
  const today = new Date();
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * DAY_MS);
    days.push(getDateKey(d));
  }
  return days;
}

function init() {
  // Load Stats
  updateStats();
  
  // Update stats every second to keep timer alive
  setInterval(updateStats, 1000);
  
  // Load Settings and wire up toggles
  BrainFmStorage.getSettings().then(settings => {
      setupToggle('overrideToggle', settings.overrideInfinite, 'overrideInfinite');
      setupToggle('floatingToggle', settings.showFloatingTimer, 'showFloatingTimer');
      setupToggle('debugToggle', settings.showDebug, 'showDebug');
  });
}

function updateStats() {
    BrainFmStorage.getStats().then(renderStats);
}

function setupToggle(elementId, initialValue, settingKey) {
    const el = document.getElementById(elementId);
    if (!el) return;
    
    el.checked = initialValue;
    el.addEventListener('change', (e) => {
        const update = {};
        update[settingKey] = e.target.checked;
        BrainFmStorage.setSettings(update);
    });
}

function renderStats(stats) {
  const dailyTotals = stats.dailyTotals || {};
  const allKeys = Object.keys(dailyTotals);
  const totalSeconds = allKeys.reduce((sum, key) => sum + Number(dailyTotals[key] || 0), 0);
  const todayKey = BrainFmStorage.todayKey();
  const todaySeconds = Number(dailyTotals[todayKey] || 0);

  const activeDays = allKeys.length || 1;
  const dailyAvg = Math.floor(totalSeconds / activeDays);

  document.getElementById("totalTime").textContent = formatTime(totalSeconds);
  document.getElementById("streakCount").textContent = stats.streak.count || 0;
  document.getElementById("todayTime").textContent = formatTimeDetailed(todaySeconds);
  document.getElementById("dailyAvg").textContent = formatTimeDetailed(dailyAvg);

  renderHeatmap(dailyTotals);
}

function renderHeatmap(dailyTotals) {
  const container = document.getElementById("heatmap");
  container.innerHTML = "";
  // Show last 140 days (20 weeks)
  const days = getLastDays(140); 
  const maxSeconds = Math.max(1, ...days.map((d) => Number(dailyTotals[d] || 0)));

  days.forEach((dayKey) => {
    const seconds = Number(dailyTotals[dayKey] || 0);
    // 5 levels of intensity
    let level = 0;
    if (seconds > 0) {
        level = Math.min(5, Math.ceil((seconds / maxSeconds) * 5));
    }
    
    const cell = document.createElement("div");
    cell.className = "heatmap-cell";
    cell.dataset.level = String(level);
    
    // Simple date formatting for tooltip
    const dateObj = new Date(dayKey);
    const dateStr = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const durationStr = formatTimeDetailed(seconds);
    
    cell.title = `${dateStr}: ${durationStr}`;
    container.appendChild(cell);
  });
}

init();
