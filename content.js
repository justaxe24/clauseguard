// Contract Clause Highlighter - Content Script

let clauseLibrary = null;
let sidebarInjected = false;
let highlightedClauses = [];

// ─── Load the clause library ───────────────────────────────────────────────
async function loadClauseLibrary() {
  if (clauseLibrary) return; // Already loaded
  const url = chrome.runtime.getURL('clause_library.json');
  const response = await fetch(url);
  const data = await response.json();
  clauseLibrary = data.clauses;
}

// ─── Scan page text for risky clauses ──────────────────────────────────────
async function scanPage() {
  await loadClauseLibrary();
  if (!clauseLibrary) return 0;

  removeHighlights();
  highlightedClauses = [];

  clauseLibrary.forEach(clause => {
    clause.keywords.forEach(keyword => {
      highlightKeyword(document.body, keyword, clause);
    });
  });

  // Sort by severity score descending
  highlightedClauses.sort((a, b) => b.severity_score - a.severity_score);

  // Remove duplicates by clause id
  const seen = new Set();
  highlightedClauses = highlightedClauses.filter(c => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });

  updateSidebar();
  return highlightedClauses.length;
}

// ─── Highlight a keyword in the DOM ────────────────────────────────────────
function highlightKeyword(node, keyword, clause) {
  const colorMap = {
    high: '#FF4444',
    medium: '#FFA500',
    low: '#4CAF50'
  };
  const bgMap = {
    high: 'rgba(255,68,68,0.18)',
    medium: 'rgba(255,165,0,0.18)',
    low: 'rgba(76,175,80,0.18)'
  };

  const walker = document.createTreeWalker(
    node,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(n) {
        const parent = n.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const tag = parent.tagName.toLowerCase();
        if (['script', 'style', 'noscript', 'textarea', 'input'].includes(tag)) return NodeFilter.FILTER_REJECT;
        if (parent.classList && parent.classList.contains('cch-highlight')) return NodeFilter.FILTER_REJECT;
        if (parent.id === 'cch-sidebar') return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  const textNodes = [];
  let current;
  while ((current = walker.nextNode())) textNodes.push(current);

  textNodes.forEach(textNode => {
    const text = textNode.textContent;
    const lowerText = text.toLowerCase();
    const lowerKeyword = keyword.toLowerCase();
    const idx = lowerText.indexOf(lowerKeyword);
    if (idx === -1) return;

    // Track matched clause
    if (!highlightedClauses.find(c => c.id === clause.id)) {
      highlightedClauses.push({ ...clause, matchedKeyword: keyword });
    }

    const before = document.createTextNode(text.substring(0, idx));
    const match = document.createElement('mark');
    match.className = `cch-highlight cch-${clause.risk_level}`;
    match.dataset.clauseId = clause.id;
    match.textContent = text.substring(idx, idx + keyword.length);
    match.style.cssText = `
      background-color: ${bgMap[clause.risk_level]} !important;
      border-bottom: 2px solid ${colorMap[clause.risk_level]} !important;
      cursor: pointer !important;
      border-radius: 2px !important;
      padding: 0 2px !important;
      color: inherit !important;
    `;
    const after = document.createTextNode(text.substring(idx + keyword.length));

    const parent = textNode.parentNode;
    parent.insertBefore(before, textNode);
    parent.insertBefore(match, textNode);
    parent.insertBefore(after, textNode);
    parent.removeChild(textNode);

    match.addEventListener('click', () => {
      openSidebar();
      setTimeout(() => {
        const item = document.getElementById(`cch-item-${clause.id}`);
        if (item) item.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    });
  });
}

// ─── Sidebar ────────────────────────────────────────────────────────────────
function injectSidebar() {
  if (document.getElementById('cch-sidebar')) {
    sidebarInjected = true;
    return;
  }
  sidebarInjected = true;

  const sidebar = document.createElement('div');
  sidebar.id = 'cch-sidebar';
  sidebar.innerHTML = `
    <div id="cch-header">
      <span id="cch-title">⚖️ Contract Scan</span>
      <div id="cch-header-actions">
        <button id="cch-rescan">↺ Rescan</button>
        <button id="cch-close">✕</button>
      </div>
    </div>
    <div id="cch-summary"></div>
    <div id="cch-results"></div>
  `;
  document.body.appendChild(sidebar);

  document.getElementById('cch-close').addEventListener('click', closeSidebar);
  document.getElementById('cch-rescan').addEventListener('click', async () => {
    await scanPage();
  });
}

function openSidebar() {
  const sidebar = document.getElementById('cch-sidebar');
  if (sidebar) {
    sidebar.style.right = '0px';
    sidebar.style.display = 'flex';
  }
}

function closeSidebar() {
  const sidebar = document.getElementById('cch-sidebar');
  if (sidebar) sidebar.style.right = '-420px';
}

function updateSidebar() {
  const summary = document.getElementById('cch-summary');
  const results = document.getElementById('cch-results');
  if (!summary || !results) return;

  const high = highlightedClauses.filter(c => c.risk_level === 'high').length;
  const medium = highlightedClauses.filter(c => c.risk_level === 'medium').length;
  const low = highlightedClauses.filter(c => c.risk_level === 'low').length;
  const total = highlightedClauses.length;

  const riskScore = total === 0 ? 0 : Math.min(100, (high * 20 + medium * 8 + low * 3));
  const scoreColor = riskScore >= 70 ? '#FF4444' : riskScore >= 40 ? '#FFA500' : '#4CAF50';

  summary.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;">
      <div style="width:80px;height:80px;border-radius:50%;border:4px solid ${scoreColor};display:flex;flex-direction:column;align-items:center;justify-content:center;">
        <span style="font-size:24px;font-weight:800;color:${scoreColor};line-height:1;">${riskScore}</span>
        <span style="font-size:9px;color:#888;text-transform:uppercase;letter-spacing:0.5px;">Risk Score</span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
        <span style="padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;background:rgba(255,68,68,0.2);color:#FF4444;">🔴 ${high} High</span>
        <span style="padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;background:rgba(255,165,0,0.2);color:#FFA500;">🟡 ${medium} Caution</span>
        <span style="padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;background:rgba(76,175,80,0.2);color:#4CAF50;">🟢 ${low} Low</span>
      </div>
      ${total === 0 ? '<p style="color:#4CAF50;font-weight:600;margin:0;">✅ No risky clauses detected.</p>' : ''}
    </div>
  `;

  results.innerHTML = highlightedClauses.map(clause => `
    <div id="cch-item-${clause.id}" style="background:#16213e;border-radius:8px;border-left:3px solid ${clause.risk_level === 'high' ? '#FF4444' : clause.risk_level === 'medium' ? '#FFA500' : '#4CAF50'};overflow:hidden;margin-bottom:10px;">
      <div style="display:flex;align-items:center;gap:8px;padding:10px 14px;background:rgba(255,255,255,0.03);">
        <span style="width:8px;height:8px;border-radius:50%;background:${clause.risk_level === 'high' ? '#FF4444' : clause.risk_level === 'medium' ? '#FFA500' : '#4CAF50'};flex-shrink:0;"></span>
        <strong style="flex:1;font-size:12px;color:#e0e0e0;">${clause.name}</strong>
        <span style="font-size:10px;color:#666;">${clause.severity_score}/100</span>
      </div>
      <div style="padding:10px 14px 12px;display:flex;flex-direction:column;gap:6px;">
        <p style="margin:0;font-size:12px;color:#bbb;line-height:1.5;"><strong style="color:#e0e0e0;">What it means:</strong> ${clause.plain_english}</p>
        <p style="margin:0;font-size:12px;color:#bbb;line-height:1.5;"><strong style="color:#e0e0e0;">Why risky:</strong> ${clause.why_risky}</p>
        <div style="background:rgba(76,175,80,0.08);border:1px solid rgba(76,175,80,0.2);border-radius:6px;padding:8px 10px;margin-top:4px;">
          <strong style="color:#4CAF50;font-size:11px;">✏️ Fair alternative:</strong>
          <p style="margin:4px 0 0;font-size:11px;color:#bbb;line-height:1.5;">${clause.fair_alternative}</p>
        </div>
        <span style="display:inline-block;margin-top:4px;padding:2px 8px;background:rgba(255,255,255,0.06);border-radius:4px;font-size:10px;color:#666;font-style:italic;">Triggered by: "${clause.matchedKeyword}"</span>
      </div>
    </div>
  `).join('');
}

// ─── Remove highlights ───────────────────────────────────────────────────────
function removeHighlights() {
  document.querySelectorAll('.cch-highlight').forEach(el => {
    const parent = el.parentNode;
    if (parent) {
      parent.replaceChild(document.createTextNode(el.textContent), el);
      parent.normalize();
    }
  });
  highlightedClauses = [];
}

// ─── Message listener ────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'scan') {
    injectSidebar();
    openSidebar();
    scanPage().then(count => {
      sendResponse({ count });
    });
    return true; // Keep channel open for async response
  }
  return true;
});

// ─── Init ────────────────────────────────────────────────────────────────────
loadClauseLibrary();
