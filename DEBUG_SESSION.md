# Debug Session Storage Issue

## What to Check

### 1. Background Script Console (chrome://extensions/ → Service worker)
Look for these logs in order:
```
AutoFinder: Received message: updateBadge {count: X, matches: [...], url: "..."}
AutoFinder: Message matches: [...]
AutoFinder: Message URL: "..."
AutoFinder: Storing matches in session storage
AutoFinder: Matches stored successfully in session storage
```

### 2. When Popup Opens
Look for these logs:
```
AutoFinder: getCurrentMatches called
AutoFinder: Active tab URL: "..."
AutoFinder: Session storage result: {currentMatches: [...], currentUrl: "..."}
AutoFinder: Is current page: true/false
AutoFinder: Returning matches: [...]
```

### 3. Popup Console (right-click popup → Inspect → Console)
Look for:
```
AutoFinder: Popup DOM content loaded
AutoFinder: Word list loaded
AutoFinder: loadCurrentMatches called
AutoFinder: Current matches response: {matches: [...], isCurrentPage: true}
AutoFinder: updateMatchesDisplay called with: {matches: [...], isCurrentPage: true}
AutoFinder: Showing matches list
```

## Most Likely Issues

### Issue: isCurrentPage is false
- **Symptom**: Data stored but popup shows "no matches"
- **Cause**: URL mismatch between content script and popup
- **Fix**: Check activeTab URL vs stored URL in logs

### Issue: Session Storage Empty
- **Symptom**: No matches stored in session storage
- **Cause**: Storage failed in background script
- **Fix**: Check for storage errors in background console

### Issue: Timing Race Condition
- **Symptom**: Pop opens before storage complete
- **Fix**: Increase delay or wait for storage operation

## Test Steps

1. Reload extension
2. Open page with search words
3. Check background console logs
4. Open popup
5. Check all console outputs
6. Compare URLs and storage data