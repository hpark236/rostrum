/* Session history.

   A practice tool that forgets every session is just a scoreboard. This keeps a
   compact record of each completed run in localStorage (no audio, no full
   transcript, a few hundred bytes each) so the report can say whether you are
   actually getting better or just having a good day. */

const HIST_KEY = 'rostrum.history';
const HIST_MAX = 250;

function loadHistory() {
  try {
    const h = JSON.parse(localStorage.getItem(HIST_KEY) || '[]');
    return Array.isArray(h) ? h : [];
  } catch { return []; }
}

function saveHistory(h) {
  try { localStorage.setItem(HIST_KEY, JSON.stringify(h.slice(-HIST_MAX))); }
  catch {}
}

function recordSession(session) {
  const a = session.analysis, d = a.delivery;
  const entry = {
    ts: Date.now(),
    cat: session.categoryId || null,
    catName: session.categoryName,
    topic: (session.topic || '').slice(0, 90),
    overall: a.overall,
    delivery: a.deliveryScore.score,
    content: a.content?.score ?? null,
    wpm: Math.round(d.wpm),
    fillerPerMin: +d.fillerStats.perMin.toFixed(2),
    pitchSd: +d.pitch.sdSemitones.toFixed(2),
    dbSd: +d.volume.sdDb.toFixed(2),
    uptalk: +d.intonation.uptalkRatio.toFixed(2),
    pauseRhet: d.pauseStats.rhetorical,
    duration: Math.round(d.duration),
    words: d.words,
    accuracy: session.reading ? +session.reading.accuracy.toFixed(3) : null,
    rounds: session.speeches ? session.speeches.length : 1
  };
  const h = loadHistory();
  h.push(entry);
  saveHistory(h);
  return entry;
}

/* Metrics we track over time. `good` says which direction is improvement, so
   the same trend code can serve "higher is better" and "lower is better". */
const TRACKED = [
  { key: 'overall',      label: 'Overall',        good: 'up',   fmt: v => Math.round(v) },
  { key: 'delivery',     label: 'Delivery',       good: 'up',   fmt: v => Math.round(v) },
  { key: 'content',      label: 'Content',        good: 'up',   fmt: v => v == null ? '—' : Math.round(v) },
  { key: 'fillerPerMin', label: 'Fillers / min',  good: 'down', fmt: v => v.toFixed(1) },
  { key: 'wpm',          label: 'Words / min',    good: 'band', band: [130, 160], fmt: v => Math.round(v) },
  { key: 'pitchSd',      label: 'Pitch variation', good: 'up',  fmt: v => v.toFixed(1) + ' st' },
  { key: 'uptalk',       label: 'Rising endings', good: 'down', fmt: v => Math.round(v * 100) + '%' }
];

/* Compare the most recent run against the mean of the runs before it, capped to
   a recent window so a month-old baseline does not dominate. */
function progressFor(history, catId = null) {
  const rows = (catId ? history.filter(h => h.cat === catId) : history);
  if (rows.length < 2) return null;

  const latest = rows[rows.length - 1];
  const prior = rows.slice(-11, -1); // up to 10 runs before this one

  const deltas = TRACKED.map(m => {
    const vals = prior.map(r => r[m.key]).filter(v => v !== null && v !== undefined);
    const cur = latest[m.key];
    if (!vals.length || cur === null || cur === undefined) return null;

    const base = mean(vals);
    const diff = cur - base;

    // null means "no movement", which is distinct from "moved the wrong way"
    let better = null;
    if (diff !== 0) {
      if (m.good === 'up') better = diff > 0;
      else if (m.good === 'down') better = diff < 0;
      else {
        // distance outside the ideal band; movement inside it is not a change
        // worth flagging in either direction
        const dist = v => v < m.band[0] ? m.band[0] - v : v > m.band[1] ? v - m.band[1] : 0;
        const dc = dist(cur), db = dist(base);
        better = dc === db ? null : dc < db;
      }
    }

    const significant = better !== null && Math.abs(diff) > Math.abs(base) * 0.06;
    return { ...m, current: cur, baseline: base, diff, better, significant, n: vals.length };
  }).filter(Boolean);

  return {
    total: rows.length,
    latest,
    deltas,
    series: TRACKED.reduce((a, m) => {
      a[m.key] = rows.map(r => ({ ts: r.ts, v: r[m.key] })).filter(p => p.v !== null && p.v !== undefined);
      return a;
    }, {}),
    best: {
      overall: Math.max(...rows.map(r => r.overall)),
      fillerPerMin: Math.min(...rows.map(r => r.fillerPerMin))
    },
    streak: (() => {
      // consecutive runs, most recent first, that beat the run before them
      let n = 0;
      for (let i = rows.length - 1; i > 0; i--) {
        if (rows[i].overall > rows[i - 1].overall) n++; else break;
      }
      return n;
    })()
  };
}

function clearHistory() {
  localStorage.removeItem(HIST_KEY);
}

function exportHistory() {
  const rows = loadHistory();
  if (!rows.length) return null;
  const cols = ['ts', 'catName', 'topic', 'overall', 'delivery', 'content', 'wpm',
                'fillerPerMin', 'pitchSd', 'dbSd', 'uptalk', 'duration', 'words', 'accuracy'];
  const esc = v => v === null || v === undefined ? '' : `"${String(v).replace(/"/g, '""')}"`;
  const csv = [cols.join(',')]
    .concat(rows.map(r => cols.map(c => esc(c === 'ts' ? new Date(r.ts).toISOString() : r[c])).join(',')))
    .join('\n');
  return new Blob([csv], { type: 'text/csv' });
}
