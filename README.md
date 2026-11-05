# ClauseGuard: Contract Clause Highlighter

A Chrome extension that scans a contract on any web page, highlights risky clauses in place, and explains each one in plain English with a fairer alternative. Built for freelancers who sign client contracts without a lawyer.

**Version:** 1.0.0 (MVP) · **Platform:** Chrome (Manifest V3)

## What it does

- **One click scan:** open a contract in the browser, click the extension, then **Scan This Page**.
- **Highlights in the text:** matches are underlined in red (high risk), orange (caution) or green (low risk). Clicking a highlight jumps to its explanation.
- **Sidebar report:**
  - a 0 to 100 **risk score** for the whole contract (high x 20 + caution x 8 + low x 3, capped at 100)
  - counts of high, caution and low clauses
  - for each clause: what it means, why it's risky, a fair alternative to ask for, and the phrase that triggered it
  - **Rescan** and close buttons
- **Clause library:** `clause_library.json` holds 48 clauses across 11 categories (payment, intellectual property, contract control, scope, competition, liability, confidentiality, dispute resolution, employment status, warranties, miscellaneous), each with keywords, a risk level, a severity score and plain English guidance.

## Install

1. Keep this folder somewhere permanent.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, pick this folder.
3. Open any contract page (Google Doc preview, DocuSign preview, a web page), click the icon, then **Scan This Page**.

## Privacy

Runs entirely in the browser. The contract text is never sent anywhere; matching is done locally against the bundled clause library.

## Files

| File | Role |
|---|---|
| `manifest.json` | Extension config |
| `content.js` / `content.css` | Scans page text, adds highlights, builds the sidebar and risk score |
| `clause_library.json` | The 48 clause rules |
| `popup.html` / `popup.js` | Scan button and result count |
| `background.js` | Service worker (install log, message relay) |
| `index.html` | Landing page draft |

## Known gaps

- Matching is keyword based, so a clause phrased differently from the keywords is missed, and a keyword in a harmless sentence still highlights.
- The library header says 50 clauses; it contains 48.
- `manifest.json` lists a `sidebar.html` resource that does not exist (the sidebar is built in `content.js`).
