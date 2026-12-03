/** Minimal maintainer queue; served only after Access verification. */
export const ADMIN_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Request queue</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;margin:2rem auto;max-width:60rem;padding:0 1rem;color:#1d1d1f}
table{border-collapse:collapse;width:100%}td,th{padding:.4rem .5rem;border-bottom:1px solid #ddd;text-align:left;vertical-align:top}
.warn{color:#a33}button{margin:.15rem .25rem .15rem 0}pre{white-space:pre-wrap;background:#f6f6f6;padding:.75rem}
</style></head><body>
<h1>Request queue</h1>
<p>Check daily. Resolve anything that is not <em>delivered</em> before it expires.</p>
<table><thead><tr><th>Reference</th><th>State</th><th>Accepted</th><th>Expires</th><th></th></tr></thead><tbody id="rows"></tbody></table>
<section id="detail"></section>
<script>
const api = '/api/admin/requests';
const fmt = (t) => new Date(t).toISOString().slice(0, 16).replace('T', ' ');
async function load() {
  const { requests } = await (await fetch(api)).json();
  const rows = document.getElementById('rows');
  rows.replaceChildren(...requests.map((r) => {
    const tr = document.createElement('tr');
    const cells = [r.reference, r.state + (r.alertFailed ? ' — alert failed' : ''), fmt(r.acceptedAt), fmt(r.expiresAt)];
    for (const c of cells) { const td = document.createElement('td'); td.textContent = c; tr.append(td); }
    if (r.state !== 'delivered') tr.className = 'warn';
    const td = document.createElement('td'); const b = document.createElement('button');
    b.textContent = 'Open'; b.onclick = () => show(r.reference); td.append(b); tr.append(td);
    return tr;
  }));
  if (location.hash) show(decodeURIComponent(location.hash.slice(1)));
}
async function act(ref, action, expectedState, extra = {}) {
  const res = await fetch(api + '/' + encodeURIComponent(ref) + '/' + action, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expectedState, ...extra }),
  });
  const out = await res.json();
  alert(out.ok ? 'Now: ' + out.state : 'Not done: ' + out.error + (out.state ? ' (state ' + out.state + ')' : ''));
  await load(); show(ref);
}
async function show(ref) {
  location.hash = ref;
  const res = await fetch(api + '/' + encodeURIComponent(ref));
  const d = document.getElementById('detail');
  if (!res.ok) { d.textContent = 'Request not found or expired.'; return; }
  const r = await res.json();
  d.replaceChildren();
  const h = document.createElement('h2'); h.textContent = r.reference + ' — ' + r.state; d.append(h);
  const facts = document.createElement('pre');
  facts.textContent = [
    'Kind: ' + r.submission.kind, 'Entry: ' + (r.submission.entryId ?? '—'), 'Language: ' + r.submission.language,
    'Reply email: ' + (r.submission.email ?? '—'), 'Issue: ' + (r.issue ? '#' + r.issue.number + ' ' + r.issue.url : '—'),
    'Creation requests sent: ' + r.creationRequests, 'Last reason: ' + (r.lastReason ?? '—'),
    'Alerts: ' + (JSON.stringify(r.alerts) || '{}'), '', r.submission.text,
  ].join('\\n');
  d.append(facts);
  const buttons = {
    reconcile: 'Check GitHub again (read-only)',
    attach: 'Attach verified issue…',
    cancel: 'Cancel',
    requeue: 'Requeue (only after confirming no issue exists)',
  };
  for (const [action, label] of Object.entries(buttons)) {
    const b = document.createElement('button'); b.textContent = label;
    b.onclick = () => {
      if (action === 'attach') {
        const n = Number(prompt('Issue number carrying marker ' + r.reference));
        if (n) act(r.reference, action, r.state, { issueNumber: n });
      } else if (action !== 'requeue' || confirm('Requeue creates a new issue. Continue?')) act(r.reference, action, r.state);
    };
    d.append(b);
  }
  const log = document.createElement('pre');
  log.textContent = r.audit.map((a) => fmt(a.at) + ' ' + a.actor + ' ' + a.action + ': ' + a.from + ' → ' + a.to).join('\\n') || 'No maintainer actions yet.';
  d.append(log);
}
load();
</script></body></html>`;
