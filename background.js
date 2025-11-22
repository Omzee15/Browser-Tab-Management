// background.js

// Keep track of windows and their tabs to save them when closed
// Since we can't get tabs AFTER a window is closed, we need to track them.
// However, chrome.windows.onRemoved passes the windowId.
// We might need to periodically snapshot or listen to tab events to know what's in a window.
// Actually, a simpler approach for "Save on Close" is:
// We can't block the close event.
// So we must rely on a "Recently Closed" mechanism or just manual saving.
// BUT, the user asked: "each time the user closes a tab, it shows that weather does he want to save the current tab group."
// Interpreting "closes a tab" as "closes a window" for the group context.

// Strategy:
// 1. Maintain a map of windowId -> [tab info]
// 2. Update this map on tab events (created, updated, removed, attached, detached).
// 3. On window removed, look up the map.
// 4. If the window had interesting tabs, trigger a notification.

let windowTabs = {};

function updateWindowTabs(windowId) {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;
  
  chrome.tabs.query({ windowId: windowId }, (tabs) => {
    if (chrome.runtime.lastError) {
      delete windowTabs[windowId];
      return;
    }
    if (tabs && tabs.length > 0) {
      windowTabs[windowId] = tabs.map(t => ({
        url: t.url,
        title: t.title,
        favIconUrl: t.favIconUrl
      }));
    } else {
      delete windowTabs[windowId];
    }
  });
}

// Listeners to keep state fresh
chrome.tabs.onCreated.addListener((tab) => updateWindowTabs(tab.windowId));
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => updateWindowTabs(tab.windowId));
chrome.tabs.onRemoved.addListener((tabId, removeInfo) => {
  if (!removeInfo.isWindowClosing) {
    updateWindowTabs(removeInfo.windowId);
  }
});
chrome.tabs.onAttached.addListener((tabId, attachInfo) => updateWindowTabs(attachInfo.newWindowId));
chrome.tabs.onDetached.addListener((tabId, detachInfo) => updateWindowTabs(detachInfo.oldWindowId));

// Initial population
chrome.windows.getAll({ populate: true }, (windows) => {
  windows.forEach(w => {
    windowTabs[w.id] = w.tabs.map(t => ({
      url: t.url,
      title: t.title,
      favIconUrl: t.favIconUrl
    }));
  });
});

// When a window is closed
chrome.windows.onRemoved.addListener((windowId) => {
  const tabs = windowTabs[windowId];
  if (tabs && tabs.length > 0) {
    // Filter out new tab pages or empty ones if desired, but for now keep all.
    // We have the tabs. Now we want to ask the user.
    // We can't open a prompt easily. We can send a notification.
    // Clicking the notification can open a dialog to save.
    
    // Store this temporarily so the popup can access it
    chrome.storage.local.set({
      'pendingGroup': {
        timestamp: Date.now(),
        tabs: tabs
      }
    }, () => {
      chrome.notifications.create(`save-group-${windowId}`, {
        type: 'basic',
        iconUrl: 'icons/icon128.png',
        title: 'Window Closed',
        message: 'Do you want to save this window as a Tab Group?',
        buttons: [{ title: 'Yes, Save' }, { title: 'No' }],
        requireInteraction: true
      });
    });
  }
  // Clean up memory
  delete windowTabs[windowId];
});

// Handle notification clicks
chrome.notifications.onButtonClicked.addListener((notificationId, buttonIndex) => {
  if (notificationId.startsWith('save-group-') && buttonIndex === 0) {
    // User clicked "Yes"
    // Open the popup or a dedicated save page to name it.
    // Since we can't programmatically open the extension popup, we'll open a small window.
    chrome.windows.create({
      url: 'save_prompt.html',
      type: 'popup',
      width: 400,
      height: 300
    });
  }
  chrome.notifications.clear(notificationId);
});
