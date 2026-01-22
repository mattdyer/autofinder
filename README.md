# AutoFinder Chrome Extension

A Chrome extension that alerts you when you visit pages containing specific words or phrases.

## Features

- **Word/Phrase Monitoring**: Add custom words and phrases to monitor
- **Badge Alerts**: Extension icon shows red badge with match count
- **Case-Insensitive Matching**: Automatically matches regardless of case
- **Dynamic Content Support**: Monitors changing content on single-page applications
- **Import/Export**: Save and share your word lists
- **Clean Interface**: Easy-to-use popup for managing your watch list

## Installation

1. Download or clone this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension folder
5. The extension should now appear in your browser

## Usage

1. Click the AutoFinder extension icon in your browser
2. Add words or phrases you want to monitor
3. Browse the web normally
4. The extension badge will turn red and show a count when matches are found
5. Click the badge to see which words were found

## File Structure

```
autofinder/
├── manifest.json          # Extension configuration
├── background.js          # Badge management and message handling
├── content.js             # Page scanning and word detection
├── popup.html             # Extension popup interface
├── popup.js               # Popup logic and user interactions
├── popup.css              # Popup styling
└── icons/                 # Extension icons (add PNG files here)
```

## Development Notes

The extension follows Manifest V3 standards and uses modern Chrome extension APIs. Icons should be added to the `icons/` directory as PNG files in sizes 16x16, 32x32, 48x48, and 128x128 pixels.

## Privacy

This extension operates entirely locally and does not transmit any data to external servers. All word lists and page analysis are performed on your device only.