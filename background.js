// Contract Clause Highlighter - Background Service Worker

chrome.runtime.onInstalled.addListener(() => {
  console.log('Contract Clause Highlighter installed.');
});

// Listen for messages from content scripts or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'log') {
    console.log('[CCH Background]', message.data);
  }
  return true;
});
