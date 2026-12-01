// Open the side panel when the toolbar icon is clicked.
// Note: the property is openPanelOnActionClick (no "Icon" in the name).
async function enablePanelOnClick() {
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } catch (err) {
    console.error('Could not set side panel behavior:', err);
  }
}

chrome.runtime.onInstalled.addListener(enablePanelOnClick);
chrome.runtime.onStartup.addListener(enablePanelOnClick);
