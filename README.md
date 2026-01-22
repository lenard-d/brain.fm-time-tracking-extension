# Brain.fm Time Tracker Extension

A minimalist Chrome extension that transforms Brain.fm into a serious productivity tracker. It tracks your actual deep work time, gamifies your consistency, and integrates seamlessly into the Brain.fm UI.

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

## 🛠️ Installation (Developer Mode)

1. Clone or download this repository.
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** in the top right corner.
4. Click **Load unpacked**.
5. Select the folder containing this extension.

## ⚙️ Settings

Click the extension icon to toggle features:
- **Override Timer**: Switches the main center display.
- **Floating Timer**: Shows/hides the mini timer in the bottom right.
- **Debug Panel**: Shows technical details (for development).

## 🔒 Privacy

**Local First**: No data is sent to any external server. Your focus stats live 100% on your machine in `chrome.storage.local`.

---
