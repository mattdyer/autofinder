// AutoFinder Content Script
// Scans page content for specified words and phrases

// Debounce function to avoid excessive scanning
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Extract visible text from the page
function getPageText() {
  // Use innerText to get only visible text, not HTML tags
  return document.body.innerText.toLowerCase();
}

// Check if any words or phrases match in the text
function findMatches(text, wordList) {
  if (!wordList || wordList.length === 0) {
    return { matches: [], count: 0 };
  }

  const matches = [];
  
  for (const word of wordList) {
    if (!word || word.trim() === '') continue;
    
    // Escape special regex characters in the word
    const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escapedWord, 'gi'); // 'gi' for global, case-insensitive matching
    
    const wordMatches = text.match(regex);
    if (wordMatches) {
      matches.push({
        word: word,
        count: wordMatches.length
      });
    }
  }
  
  const totalCount = matches.reduce((sum, match) => sum + match.count, 0);
  
  return {
    matches: matches,
    count: totalCount
  };
}

// Main scanning function
async function scanPage() {
  try {
    console.log('AutoFinder: Starting page scan');
    
    // Check if extension context is still valid
    if (!chrome.runtime || !chrome.runtime.sendMessage) {
      console.warn('AutoFinder: Extension context invalidated, aborting scan');
      return;
    }
    
    // Get word list from storage
    const result = await chrome.storage.sync.get(['wordList']);
    const wordList = result.wordList || [];
    console.log('AutoFinder: Word list loaded:', wordList);
    
    if (wordList.length === 0) {
      console.log('AutoFinder: No words configured');
      // No words configured, clear badge
      try {
        chrome.runtime.sendMessage({
          action: 'updateBadge',
          count: 0
        });
      } catch (messageError) {
        // Extension context might be invalid
        console.warn('AutoFinder: Could not send badge update:', messageError);
      }
      return;
    }
    
    // Get page text and check for matches
    const pageText = getPageText();
    console.log('AutoFinder: Page text length:', pageText.length, 'Sample:', pageText.substring(0, 100));
    const matchResults = findMatches(pageText, wordList);
    console.log('AutoFinder: Match results:', matchResults);
    
    // Send results to background script
    try {
      chrome.runtime.sendMessage({
        action: 'updateBadge',
        count: matchResults.count,
        matches: matchResults.matches,
        url: window.location.href
      });
      console.log('AutoFinder: Scan completed and results sent');
    } catch (messageError) {
      // Extension context might be invalid
      console.warn('AutoFinder: Could not send scan results:', messageError);
    }
    
  } catch (error) {
    if (error.message && error.message.includes('Extension context invalidated')) {
      console.warn('AutoFinder: Extension context invalidated, stopping page monitoring');
      // Disconnect observer if context is invalid
      if (window.autoFinderObserver) {
        window.autoFinderObserver.disconnect();
      }
    } else {
      console.error('AutoFinder: Error scanning page:', error);
    }
  }
}

// Debounced version of scanPage to avoid excessive calls
const debouncedScan = debounce(scanPage, 500);

// MutationObserver to handle dynamic content changes
function setupMutationObserver() {
  console.log('AutoFinder: Setting up MutationObserver');
  
  const observer = new MutationObserver((mutations) => {
    let shouldRescan = false;
    
    for (const mutation of mutations) {
      if (mutation.type === 'childList' || mutation.type === 'characterData') {
        shouldRescan = true;
        break;
      }
    }
    
    if (shouldRescan) {
      console.log('AutoFinder: DOM changed, triggering debounced scan');
      debouncedScan();
    }
  });
  
  // Start observing the document with configured parameters
  try {
    observer.observe(document.body, {
      childList: true,        // observe additions/removals of children
      subtree: true,          // observe all descendants
      characterData: true,    // observe changes to text content
      attributes: false       // don't observe attribute changes
    });
    console.log('AutoFinder: MutationObserver started observing document body');
  } catch (error) {
    console.error('AutoFinder: Failed to start MutationObserver:', error);
  }
  
  return observer;
}

// Initialize the content script
function initializeContentScript() {
  console.log('AutoFinder: Initializing content script');
  
  // Check if extension context is valid before initializing
  if (!chrome.runtime || !chrome.runtime.sendMessage) {
    console.warn('AutoFinder: Extension context not available, skipping initialization');
    return;
  }
  
  console.log('AutoFinder: Extension context valid, proceeding with initialization');
  
  // Initial scan when page loads
  scanPage();
  
  // Set up mutation observer for dynamic content
  const observer = setupMutationObserver();
  if (observer) {
    window.autoFinderObserver = observer;
    console.log('AutoFinder: Mutation observer set up');
  }
  
  // Rescan on page visibility changes (user switches tabs/returns)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      console.log('AutoFinder: Page became visible, rescanning');
      scanPage();
    }
  });
}
  
// Listen for manual rescan requests from popup
try {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'rescanPage') {
      scanPage().then(() => {
        sendResponse({ success: true });
      }).catch(error => {
        console.error('AutoFinder: Error during manual rescan:', error);
        sendResponse({ success: false, error: error.message });
      });
      return true; // Keep message channel open for async response
    }
  });
} catch (error) {
  console.warn('AutoFinder: Could not set up message listener:', error);
}

// Start the content script
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeContentScript);
} else {
  initializeContentScript();
}

// Clean up on page unload to prevent memory leaks
window.addEventListener('unload', () => {
  if (window.autoFinderObserver) {
    window.autoFinderObserver.disconnect();
  }
});

// Add global function for manual testing
window.AutoFinderTest = {
  testScan: scanPage,
  checkStorage: () => chrome.storage.sync.get(['wordList']).then(r => console.log('Storage:', r))
};