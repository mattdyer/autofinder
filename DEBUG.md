# AutoFinder Debugging Guide

## How to Debug the Extension

### 1. Check Extension Status
1. Go to `chrome://extensions/`
2. Make sure AutoFinder is **enabled**
3. Look for any error messages in the extension card
4. Click "Service worker" to open background script console
5. Click "Content script" links to see content script console

### 2. Test Basic Functionality
1. Open the extension popup
2. Add a simple word like "test"
3. Go to any webpage containing "test"
4. Check the extension badge
5. Open popup to see matches

### 3. Console Debugging
**Background Script Console:**
- Look for "AutoFinder: Received message" logs
- Check for "AutoFinder: Updating badge" logs

**Content Script Console:**
- Look for "AutoFinder: Initializing content script"
- Check "AutoFinder: Starting page scan"
- Verify "AutoFinder: Word list loaded" shows your words
- Check "AutoFinder: Match results" shows matches

**Popup Console:**
- Right-click popup → Inspect → Console
- Look for "AutoFinder: Loading word list"
- Check "AutoFinder: Current matches response"

### 4. Manual Testing
In any page console (F12), run:
```javascript
// Check if content script is loaded
window.AutoFinderTest

// Manually trigger a scan
window.AutoFinderTest.testScan()

// Check storage
window.AutoFinderTest.checkStorage()
```

### 5. Common Issues
- **Extension disabled**: Re-enable in chrome://extensions/
- **Permissions missing**: Reload extension
- **Context invalidated**: Reload extension
- **No words in list**: Add words via popup
- **Page not scanned**: Check content script console

### 6. Test File
Open `test.html` from the extension folder - it contains test words like:
- javascript
- chrome  
- extension
- test (appears 6 times)
- alert

### 7. Quick Test Steps
1. **Load extension**: chrome://extensions/ → Load unpacked → select autofinder folder
2. **Add words**: Click extension → Add "test" and "chrome"
3. **Test page**: Open test.html (file from extension folder)
4. **Check badge**: Should show "6" for "test" matches or "7" for all matches
5. **Open popup**: Should show "test: 6 matches" and "chrome: 1 match"

### Expected Console Output
**Background Script:**
```
AutoFinder: Received message: updateBadge {count: 7, matches: [...], url: "..."}
AutoFinder: Updating badge with count: 7
AutoFinder: Setting badge text to 7
```

**Content Script:**
```
AutoFinder: Initializing content script
AutoFinder: Starting page scan
AutoFinder: Word list loaded: ["test", "chrome"]  
AutoFinder: Match results: {matches: [{word: "test", count: 6}, {word: "chrome", count: 1}], count: 7}
AutoFinder: Scan completed and results sent
```

**No More Storage Errors:**
- Should NOT see "Access to storage is not allowed from this context"
- All storage operations moved to background script

### Expected Behavior
1. Add words to watch list
2. Navigate to page with those words  
3. Badge shows red number/count
4. Popup shows which words were found
5. Console shows debug logs

If you're still having issues, please share the console logs from:
- Background script (chrome://extensions/ → Service worker)
- Content script (page F12 console)
- Popup (right-click popup → Inspect)