const summary = document.getElementById("summary");
const exportButton = document.getElementById("exportButton");
const importFile = document.getElementById("importFile");
const importResult = document.getElementById("importResult");

function formatDuration(totalSeconds) {
  const totalMinutes = Math.floor(totalSeconds / 60);
  return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`;
}

function formatDays(count) {
  return `${count} ${count === 1 ? "day" : "days"}`;
}

async function renderSummary() {
  const { dailyTotals } = await BrainFmStorage.getStats();
  const totals = Object.values(dailyTotals).map(Number);
  const seconds = totals.reduce((sum, value) => sum + value, 0);
  exportButton.disabled = totals.length === 0;
  summary.textContent =
    totals.length === 0
      ? "This browser has no tracked time yet."
      : `This browser has ${formatDuration(seconds)} on ${formatDays(totals.length)}.`;
}

async function saveBackup() {
  const stats = await BrainFmStorage.getStats();
  const url = URL.createObjectURL(
    new Blob([BrainFmStorage.createBackup(stats)], { type: "application/json" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `brainfm-time-${BrainFmStorage.todayKey()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showResult(text, isError = false) {
  importResult.textContent = text;
  importResult.classList.toggle("error", isError);
}

async function importBackup() {
  const file = importFile.files[0];
  if (!file) return;
  try {
    const totals = BrainFmStorage.parseBackup(await file.text());
    const { changedDays, addedSeconds } = await BrainFmStorage.importTotals(totals);
    showResult(
      changedDays === 0
        ? "Nothing to add. This browser already has all the time in this file."
        : `Added ${formatDuration(addedSeconds)} on ${formatDays(changedDays)}. Reload open Brain.fm tabs to see the new total.`
    );
    await renderSummary();
  } catch (error) {
    showResult(error.message, true);
  } finally {
    // Lets the user choose the same file again.
    importFile.value = "";
  }
}

exportButton.addEventListener("click", saveBackup);
importFile.addEventListener("change", importBackup);
renderSummary();
