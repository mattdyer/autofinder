// AutoFinder Popup Script
// Handles user interface and word list management

// DOM elements
const wordInput = document.getElementById('wordInput');
const addButton = document.getElementById('addButton');
const wordList = document.getElementById('wordList');
const wordListContainer = document.getElementById('wordListContainer');
const emptyState = document.getElementById('emptyState');
const wordCount = document.getElementById('wordCount');
const clearAllButton = document.getElementById('clearAllButton');
const errorMessage = document.getElementById('errorMessage');
const statusMessage = document.getElementById('statusMessage');
const exportButton = document.getElementById('exportButton');
const importButton = document.getElementById('importButton');
const importFile = document.getElementById('importFile');
const matchesList = document.getElementById('matchesList');
const matchesContainer = document.getElementById('matchesContainer');
const noMatchesState = document.getElementById('noMatchesState');
const matchCount = document.getElementById('matchCount');

// Debug: Check if DOM elements exist
console.log('AutoFinder: DOM elements found:', {
    matchesList: !!matchesList,
    matchesContainer: !!matchesContainer,
    noMatchesState: !!noMatchesState,
    matchCount: !!matchCount
});

// Current word list state
let currentWordList = [];

// Initialize popup
document.addEventListener('DOMContentLoaded', async () => {
    console.log('AutoFinder: Popup DOM content loaded');
    
    await loadWordList();
    console.log('AutoFinder: Word list loaded');
    
    // Load existing matches first (in case rescan fails)
    await loadCurrentMatches();
    console.log('AutoFinder: Existing matches loaded');
    
    setupEventListeners();
    updateUI();
    
    console.log('AutoFinder: Setup complete, triggering rescan for fresh data');
    
    // Trigger a rescan when popup opens to ensure fresh data
    try {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        console.log('AutoFinder: Active tab for rescan:', activeTab);
        
        if (activeTab && activeTab.url && (activeTab.url.startsWith('http://') || activeTab.url.startsWith('https://'))) {
            console.log('AutoFinder: Triggering rescan');
            
            await chrome.tabs.sendMessage(activeTab.id, { action: 'rescanPage' });
            
            // Wait for rescan to complete, then reload matches
            setTimeout(async () => {
                console.log('AutoFinder: Loading fresh matches after rescan delay');
                await loadCurrentMatches();
            }, 300); // Increased delay to 300ms
        } else {
            console.log('AutoFinder: Not triggering rescan - invalid tab or URL');
        }
    } catch (error) {
        // Tab might not be accessible, which is fine
        console.debug('AutoFinder: Could not trigger rescan on popup open', error);
    }
    
    console.log('AutoFinder: Popup initialization complete');
});

// Setup all event listeners
function setupEventListeners() {
    // Add word functionality
    addButton.addEventListener('click', addWord);
    wordInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            addWord();
        }
    });
    
    // Clear all functionality
    clearAllButton.addEventListener('click', clearAllWords);
    
    // Import/Export functionality
    exportButton.addEventListener('click', exportWordList);
    importButton.addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', importWordList);
    
    // Clear error message on input
    wordInput.addEventListener('input', () => {
        hideError();
    });
}

// Load current page matches from storage
async function loadCurrentMatches() {
    try {
        console.log('AutoFinder: Loading current matches...');
        const response = await sendMessage({ action: 'getCurrentMatches' });
        console.log('AutoFinder: Current matches response:', response);
        console.log('AutoFinder: Response details:', {
            hasResponse: !!response,
            hasMatches: !!(response && response.matches),
            matchesCount: response && response.matches ? response.matches.length : 0,
            isCurrentPage: response ? response.isCurrentPage : 'undefined'
        });
        
        const matches = response && response.matches ? response.matches : [];
        const isCurrentPage = response ? response.isCurrentPage : false;
        
        updateMatchesDisplay(matches, isCurrentPage);
    } catch (error) {
        console.error('AutoFinder: Error loading current matches:', error);
        updateMatchesDisplay([], false);
    }
}

// Load word list from storage
async function loadWordList() {
    try {
        console.log('AutoFinder: Loading word list...');
        const response = await sendMessage({ action: 'getWordList' });
        console.log('AutoFinder: Word list response:', response);
        currentWordList = response.wordList || [];
        console.log('AutoFinder: Current word list:', currentWordList);
        updateWordListDisplay();
    } catch (error) {
        console.error('AutoFinder: Error loading word list:', error);
        showStatus('Extension error - try reloading', 'error');
        // Show minimal UI state
        currentWordList = [];
        updateWordListDisplay();
    }
}

// Save word list to storage
async function saveWordList(newWordList) {
    try {
        const response = await sendMessage({
            action: 'updateWordList',
            wordList: newWordList
        });
        
        if (response && response.success) {
            currentWordList = newWordList;
            updateWordListDisplay();
            return true;
        } else {
            throw new Error('Failed to save word list');
        }
    } catch (error) {
        console.error('AutoFinder: Error saving word list:', error);
        if (error.message && error.message.includes('Extension context invalid')) {
            showStatus('Extension reloaded - please reopen popup', 'error');
        } else {
            showStatus('Error saving word list', 'error');
        }
        return false;
    }
}

// Add a new word to the list
async function addWord() {
    console.log('AutoFinder: addWord called');
    
    const word = wordInput.value.trim();
    console.log('AutoFinder: Word to add:', word);
    
    // Validation
    if (!word) {
        console.log('AutoFinder: Empty word validation failed');
        showError('Please enter a word or phrase');
        return;
    }
    
    if (currentWordList.includes(word)) {
        console.log('AutoFinder: Duplicate word validation failed');
        showError('This word is already in the list');
        return;
    }
    
    if (currentWordList.length >= 50) {
        console.log('AutoFinder: Max words validation failed');
        showError('Maximum 50 words allowed');
        return;
    }
    
    console.log('AutoFinder: Adding word to list, current length:', currentWordList.length);
    
    // Add to list
    const newWordList = [...currentWordList, word];
    console.log('AutoFinder: New word list:', newWordList);
    
    const success = await saveWordList(newWordList);
    console.log('AutoFinder: Save result:', success);
    
    if (success) {
        wordInput.value = '';
        console.log('AutoFinder: Word added successfully');
        showStatus(`Added "${word}" to watch list`, 'success');
    } else {
        console.log('AutoFinder: Failed to add word');
    }
}

// Remove a word from the list
async function removeWord(index) {
    const word = currentWordList[index];
    const newWordList = currentWordList.filter((_, i) => i !== index);
    const success = await saveWordList(newWordList);
    
    if (success) {
        showStatus(`Removed "${word}" from watch list`, 'success');
    }
}

// Clear all words
async function clearAllWords() {
    if (currentWordList.length === 0) return;
    
    if (confirm(`Are you sure you want to remove all ${currentWordList.length} words?`)) {
        const success = await saveWordList([]);
        
        if (success) {
            showStatus('Cleared all words from watch list', 'success');
        }
    }
}

// Update the word list display
function updateWordListDisplay() {
    // Clear existing items
    wordList.innerHTML = '';
    
    if (currentWordList.length === 0) {
        // Show empty state
        emptyState.style.display = 'flex';
        wordList.style.display = 'none';
        wordCount.textContent = '0 words';
        clearAllButton.setAttribute('hidden', '');
        exportButton.setAttribute('hidden', '');
        importButton.setAttribute('hidden', '');
    } else {
        // Show word list
        emptyState.style.display = 'none';
        wordList.style.display = 'block';
        
        // Update word count
        const wordText = currentWordList.length === 1 ? 'word' : 'words';
        wordCount.textContent = `${currentWordList.length} ${wordText}`;
        clearAllButton.removeAttribute('hidden');
        exportButton.removeAttribute('hidden');
        importButton.removeAttribute('hidden');
        
        // Add word items
        currentWordList.forEach((word, index) => {
            const li = createWordItem(word, index);
            wordList.appendChild(li);
        });
    }
}

// Create a word list item element
function createWordItem(word, index) {
    const li = document.createElement('li');
    li.className = 'word-item';
    
    const wordSpan = document.createElement('span');
    wordSpan.className = 'word-text';
    wordSpan.textContent = word;
    
    const deleteButton = document.createElement('button');
    deleteButton.className = 'delete-button';
    deleteButton.innerHTML = '<span class="delete-icon">×</span>';
    deleteButton.title = 'Remove word';
    deleteButton.addEventListener('click', () => removeWord(index));
    
    li.appendChild(wordSpan);
    li.appendChild(deleteButton);
    
    return li;
}

// Export word list to JSON file
function exportWordList() {
    if (currentWordList.length === 0) {
        showError('No words to export');
        return;
    }
    
    const data = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        wordList: currentWordList
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `autofinder-words-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    URL.revokeObjectURL(url);
    showStatus(`Exported ${currentWordList.length} words`, 'success');
}

// Import word list from JSON file
function importWordList(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const data = JSON.parse(e.target.result);
            
            if (!data.wordList || !Array.isArray(data.wordList)) {
                throw new Error('Invalid file format');
            }
            
            if (data.wordList.length === 0) {
                showError('Import file contains no words');
                return;
            }
            
            // Remove duplicates and validate
            const uniqueWords = [...new Set(data.wordList.filter(word => 
                typeof word === 'string' && word.trim().length > 0
            ))];
            
            if (uniqueWords.length === 0) {
                showError('No valid words found in import file');
                return;
            }
            
            const success = await saveWordList(uniqueWords);
            if (success) {
                showStatus(`Imported ${uniqueWords.length} words`, 'success');
            }
            
        } catch (error) {
            console.error('AutoFinder: Import error:', error);
            showError('Error importing file. Please check the format.');
        }
    };
    
    reader.readAsText(file);
    event.target.value = ''; // Reset file input
}

// Update matches display
function updateMatchesDisplay(matches, isCurrentPage) {
    console.log('AutoFinder: updateMatchesDisplay called with:', { matches, isCurrentPage });
    console.log('AutoFinder: DOM elements available:', {
        matchesList: !!matchesList,
        noMatchesState: !!noMatchesState,
        matchCount: !!matchCount
    });
    
    if (!matchesList || !noMatchesState || !matchCount) {
        console.error('AutoFinder: DOM elements not found, cannot update matches display');
        return;
    }
    
    // Clear existing items
    matchesList.innerHTML = '';
    
    if (matches.length === 0 || !isCurrentPage) {
        console.log('AutoFinder: Showing no matches state');
        // Show no matches state
        noMatchesState.style.display = 'flex';
        matchesList.style.display = 'none';
        matchCount.textContent = '0 matches';
        matchCount.classList.remove('has-matches');
    } else {
        console.log('AutoFinder: Showing matches list');
        console.log('AutoFinder: Match details:', matches);
        
        // Show matches list
        noMatchesState.style.display = 'none';
        matchesList.style.display = 'block';
        
        // Calculate total match count
        const totalMatches = matches.reduce((sum, match) => sum + match.count, 0);
        const matchText = totalMatches === 1 ? 'match' : 'matches';
        matchCount.textContent = `${totalMatches} ${matchText}`;
        matchCount.classList.add('has-matches');
        
        // Add match items
        matches.forEach(match => {
            console.log('AutoFinder: Creating match item for:', match);
            const li = createMatchItem(match);
            matchesList.appendChild(li);
            console.log('AutoFinder: Match item added to list');
        });
        
        console.log('AutoFinder: All match items added, final list length:', matchesList.children.length);
    }
}

// Create a match list item element
function createMatchItem(match) {
    console.log('AutoFinder: createMatchItem called with:', match);
    
    const li = document.createElement('li');
    li.className = 'match-item';
    
    const wordSpan = document.createElement('span');
    wordSpan.className = 'match-word';
    wordSpan.textContent = match.word;
    
    const countBadge = document.createElement('span');
    countBadge.className = 'match-count-badge';
    countBadge.textContent = match.count.toString();
    
    li.appendChild(wordSpan);
    li.appendChild(countBadge);
    
    console.log('AutoFinder: Match item created:', {
        element: li,
        word: wordSpan.textContent,
        count: countBadge.textContent
    });
    
    return li;
}

// Update overall UI state
function updateUI() {
    updateWordListDisplay();
}

// Show error message
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
    
    // Auto-hide after 3 seconds
    setTimeout(() => {
        hideError();
    }, 3000);
}

// Hide error message
function hideError() {
    errorMessage.style.display = 'none';
    errorMessage.textContent = '';
}

// Show status message
function showStatus(message, type = 'info') {
    statusMessage.textContent = message;
    statusMessage.className = `status-message ${type}`;
    
    // Auto-hide after 2 seconds for success/error, 3 seconds for info
    const timeout = type === 'info' ? 3000 : 2000;
    setTimeout(() => {
        statusMessage.textContent = 'Ready to monitor pages';
        statusMessage.className = 'status-message';
    }, timeout);
}

// Send message to background script
function sendMessage(message) {
    return new Promise((resolve, reject) => {
        try {
            chrome.runtime.sendMessage(message, (response) => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                } else {
                    resolve(response);
                }
            });
        } catch (error) {
            reject(new Error('Extension context invalid: ' + error.message));
        }
    });
}