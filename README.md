# Brain.fm Time Tracker Extension

A minimalist Chrome and Firefox extension that transforms Brain.fm into a serious productivity tracker. It tracks your actual deep work time, gamifies your consistency, and integrates seamlessly into the Brain.fm UI.

![Icon](assets/icon.png)

## 🚀 Features

### 1. **True Focus Tracking**
- Automatically tracks time only when music is playing.
- Ignores pauses and idle time.
- Data persists locally in your browser.

### 2. **Dashboard (Popup)**
- **Total Focus Score**: See your lifetime focus hours at a glance.
- **Streak Counter**: "Don't break the chain" tracking.
- **Heatmap**: A GitHub-style 20-week visualization of your focus consistency.
- **Averages**: Daily and weekly performance metrics.

### 3. **Native UI Integration**
- **Main Timer Override**: Replaces the generic "Infinite Play" timer in the center of the screen with your actual daily total time.
- **Floating Timer**: A subtle, native-looking timer positioned above the "Week Streak" component (visible in all modes, including Countdown).
- **Tab Title Sync**: Updates the browser tab title to `brain.fm (HH:MM:SS)` so you can see your progress even when working in other tabs.

## 🛠️ Installation

Clone or download this repository. Chrome, Firefox, and Zen use the same source files and `manifest.json`; no browser-specific copy is required.

### Chrome / Chromium

1. Open `chrome://extensions`.
2. Enable **Developer mode** in the top right corner.
3. Click **Load unpacked**.
4. Select this repository folder.

### Firefox / Zen (temporary development install)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on**.
3. Select this repository's `manifest.json`.

This installation is removed when the browser restarts.

### Firefox / Zen (packaged XPI)

Build the extension with Mozilla's `web-ext` tooling:

```bash
npx --yes web-ext build \
  --source-dir . \
  --artifacts-dir web-ext-artifacts \
  --overwrite-dest \
  --filename brainfm-time-tracker.xpi
```

In a Firefox or Zen build that permits unsigned developer add-ons, open `about:addons`, choose **Tools for all add-ons → Install Add-on From File**, and select the generated XPI. Normal Firefox release builds require the XPI to be signed by Mozilla for permanent installation.

## 🔄 Browser Data

Tracking data is stored separately in each browser profile and is not synchronized automatically.

To back up your data or move it to another browser:

1. Click the extension icon and open **Back up or move your data**.
2. Click **Save backup file**. The file contains the listening time of each day. It does not contain the settings.
3. Open the same page in the other browser and choose the file under **Import a backup**.

The import keeps the larger total of each day. It never lowers a total, and you can import the same file again without counting time twice. If you listened in both browsers on the same day, only the larger total of that day remains.

## ⚙️ Settings

Click the extension icon to toggle features:
- **Override Timer**: Switches the main center display.
- **Floating Timer**: Shows/hides the mini timer in the bottom right.
- **Debug Panel**: Shows technical details (for development).

## 🔒 Privacy

**Local First**: No data is sent to any external server. Your focus stats live 100% on your machine in the browser's local extension storage.

---
