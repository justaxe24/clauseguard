// Contract Clause Highlighter - Popup Script

document.getElementById('scan-btn').addEventListener('click', async () => {
  const status = document.getElementById('status');
  const btn = document.getElementById('scan-btn');

  btn.textContent = '⏳ Scanning...';
  btn.disabled = true;
  status.textContent = 'Analyzing contract text...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // Send scan message — content.js is already injected via manifest
    chrome.tabs.sendMessage(tab.id, { action: 'scan' }, (response) => {
      if (chrome.runtime.lastError) {
        // Content script not ready — inject it first then retry
        chrome.scripting.executeScript(
          { target: { tabId: tab.id }, files: ['content.js'] },
          () => {
            chrome.scripting.insertCSS(
              { target: { tabId: tab.id }, files: ['content.css'] },
              () => {
                setTimeout(() => {
                  chrome.tabs.sendMessage(tab.id, { action: 'scan' }, (res) => {
                    updateStatus(res, status);
                  });
                }, 300);
              }
            );
          }
        );
      } else {
        updateStatus(response, status);
      }
    });

  } catch (err) {
    status.textContent = '❌ Could not scan this page.';
    console.error(err);
  }

  btn.textContent = '🔍 Scan This Page';
  btn.disabled = false;
});

function updateStatus(response, statusEl) {
  const count = response?.count ?? 0;
  if (count === 0) {
    statusEl.textContent = '✅ No risky clauses found.';
  } else {
    statusEl.textContent = `⚠️ Found ${count} risky clause${count === 1 ? '' : 's'} — see sidebar.`;
  }
}
