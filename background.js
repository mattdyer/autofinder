// AutoFinder Background Script
// Manages badge state and handles communication between components

// Default word list for first-time users
const DEFAULT_WORD_LIST = [];

// Initialize the extension
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    // Set up default word list on first install
    await chrome.storage.sync.set({ 
      wordList: DEFAULT_WORD_LIST 
    });
    
    console.log('AutoFinder: Extension installed with default word list');
  }
});

// Handle messages from content scripts and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('AutoFinder: Received message:', message.action, message);
  
  switch (message.action) {
    case 'updateBadge':
      console.log('AutoFinder: Updating badge with count:', message.count);
      console.log('AutoFinder: Message matches:', message.matches);
      console.log('AutoFinder: Message URL:', message.url);
      // Store matches in session storage for popup
      if (message.matches && message.url) {
        console.log('AutoFinder: Storing matches in session storage');
        chrome.storage.session.set({ 
          currentMatches: message.matches,
          currentUrl: message.url 
        }).then(() => {
          console.log('AutoFinder: Matches stored successfully in session storage');
        }).catch(error => {
          console.error('AutoFinder: Error storing matches:', error);
        });
      } else {
        console.log('AutoFinder: Not storing matches - missing data');
      }
      updateBadge(message.count, sender.tab?.id);
      break;
      
    case 'getWordList':
      getWordList().then(wordList => {
        console.log('AutoFinder: Returning word list:', wordList);
        sendResponse({ wordList: wordList });
      });
      return true; // Keep message channel open for async response
      
    case 'updateWordList':
      console.log('AutoFinder: Updating word list:', message.wordList);
      updateWordList(message.wordList).then(success => {
        console.log('AutoFinder: Word list update result:', success);
        sendResponse({ success: success });
      });
      return true; // Keep message channel open for async response
      
    case 'clearWordList':
      clearWordList().then(success => {
        sendResponse({ success: success });
      });
      return true; // Keep message channel open for async response
      
    case 'getCurrentMatches':
      getCurrentMatches().then(result => {
        console.log('AutoFinder: Returning current matches:', result);
        sendResponse(result);
      });
      return true; // Keep message channel open for async response
  }
});

// Update badge based on match count
async function updateBadge(count, tabId = null) {
    try {
        console.log('AutoFinder: updateBadge called with count:', count, 'tabId:', tabId);
        const badgeOptions = tabId ? { tabId: tabId } : {};
        
        if (count === 0 || count === undefined) {
            console.log('AutoFinder: Clearing badge');
            // No matches - clear badge and clear session storage
            await chrome.action.setBadgeText({
                text: '',
                ...badgeOptions
            });
            await chrome.storage.session.remove(['currentMatches', 'currentUrl']);
        } else if (count >= 1 && count <= 9) {
            console.log('AutoFinder: Setting badge text to:', count.toString());
            // Show exact count for 1-9 matches
            await chrome.action.setBadgeText({
                text: count.toString(),
                ...badgeOptions
            });
            await chrome.action.setBadgeBackgroundColor({
                color: '#FF0000', // Red
                ...badgeOptions
            });
            console.log('AutoFinder: Badge set with count');
        } else {
            console.log('AutoFinder: Setting badge text to !');
            // Show '!' for 10+ matches
            await chrome.action.setBadgeText({
                text: '!',
                ...badgeOptions
            });
            await chrome.action.setBadgeBackgroundColor({
                color: '#FF0000', // Red
                ...badgeOptions
            });
            console.log('AutoFinder: Badge set with !');
        }
    } catch (error) {
        console.error('AutoFinder: Error updating badge:', error);
    }
}

// Get word list from storage
async function getWordList() {
  try {
    const result = await chrome.storage.sync.get(['wordList']);
    return result.wordList || DEFAULT_WORD_LIST;
  } catch (error) {
    console.error('AutoFinder: Error getting word list:', error);
    return DEFAULT_WORD_LIST;
  }
}

// Update word list in storage
async function updateWordList(newWordList) {
  try {
    await chrome.storage.sync.set({ wordList: newWordList });
    
    // Trigger rescan on all active tabs
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://'))) {
        try {
          await chrome.tabs.sendMessage(tab.id, { action: 'rescanPage' });
        } catch (error) {
          // Tab might not have content script loaded, which is fine
          console.debug('AutoFinder: Could not send message to tab', tab.id, error);
        }
      }
    }
    
    console.log('AutoFinder: Word list updated successfully');
    return true;
  } catch (error) {
    console.error('AutoFinder: Error updating word list:', error);
    return false;
  }
}

// Get current page matches from session storage
async function getCurrentMatches() {
  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!activeTab || !activeTab.url) {
      console.log('AutoFinder: No active tab found');
      return { matches: [], url: null, isCurrentPage: false };
    }
    
    console.log('AutoFinder: Active tab URL:', activeTab.url);
    console.log('AutoFinder: Active tab ID:', activeTab.id);
    
    const result = await chrome.storage.session.get(['currentMatches', 'currentUrl']);
    console.log('AutoFinder: Session storage result:', result);
    
    // More flexible URL comparison - handle edge cases
    const activeUrl = activeTab.url;
    const storedUrl = result.currentUrl;
    const isCurrentPage = activeUrl === storedUrl || 
                        (activeUrl && storedUrl && 
                         activeUrl.replace(/\/$/, '') === storedUrl.replace(/\/$/, ''));
    
    console.log('AutoFinder: URL comparison:', { 
        activeUrl: activeUrl, 
        storedUrl: storedUrl, 
        isCurrentPage: isCurrentPage,
        exactMatch: activeUrl === storedUrl,
        trimmedMatch: activeUrl && storedUrl ? 
                   activeUrl.replace(/\/$/, '') === storedUrl.replace(/\/$/, '') : 'N/A'
    });
    
    const matches = result.currentMatches || [];
    console.log('AutoFinder: Returning matches:', matches);
    
    return {
      matches: matches,
      url: result.currentUrl,
      isCurrentPage: isCurrentPage
    };
  } catch (error) {
    console.error('AutoFinder: Error getting current matches:', error);
    return { matches: [], url: null, isCurrentPage: false };
  }
}

// Clear word list from storage
async function clearWordList() {
  try {
    await chrome.storage.sync.set({ wordList: DEFAULT_WORD_LIST });
    
    // Clear badges on all tabs
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://'))) {
        try {
          await chrome.action.setBadgeText({
            text: '',
            tabId: tab.id
          });
        } catch (error) {
          console.debug('AutoFinder: Could not clear badge on tab', tab.id, error);
        }
      }
    }
    
    console.log('AutoFinder: Word list cleared successfully');
    return true;
  } catch (error) {
    console.error('AutoFinder: Error clearing word list:', error);
    return false;
  }
}

// Handle tab updates (page navigation)
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  // Only process when page is completely loaded
  if (changeInfo.status === 'complete' && tab.url) {
    if (tab.url.startsWith('http://') || tab.url.startsWith('https://')) {
      // Content script will handle the scan, but ensure badge is initially cleared
      try {
        await chrome.action.setBadgeText({
          text: '',
          tabId: tabId
        });
      } catch (error) {
        console.debug('AutoFinder: Could not clear badge on tab update', tabId, error);
      }
    }
  }
});

// Handle tab activation (user switches tabs)
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://'))) {
      // The content script will handle scanning when tab becomes visible
      // No additional action needed here
    }
  } catch (error) {
    console.debug('AutoFinder: Error handling tab activation', activeInfo.tabId, error);
  }
});