/* Read-aloud accuracy and word-level clarity.

   For script reading we have something no other category gives us: ground
   truth. Aligning what you said against what was written tells us exactly which
   words were skipped, swapped or fumbled, which is a far better pronunciation
   signal than any acoustic proxy. */

/* ---------------------------------------------------------------------------
   Sequence alignment (Needleman-Wunsch with affine-free scoring).
   Returns a list of ops: match | sub | del (skipped) | ins (added).
--------------------------------------------------------------------------- */

function alignSequences(ref, hyp) {
  const n = ref.length, m = hyp.length;

  // Guard: a very long script against a very short read would still be cheap,
  // but cap the product so a pathological input cannot lock the tab.
  if (n * m > 4_000_000) return null;

  const MATCH = 0, SUB = 1, GAP = 1;
  const d = new Int32Array((n + 1) * (m + 1));
  const bt = new Uint8Array((n + 1) * (m + 1)); // 1=diag 2=up(del) 3=left(ins)
  const at = (i, j) => i * (m + 1) + j;

  for (let i = 0; i <= n; i++) { d[at(i, 0)] = i * GAP; bt[at(i, 0)] = 2; }
  for (let j = 0; j <= m; j++) { d[at(0, j)] = j * GAP; bt[at(0, j)] = 3; }
  bt[at(0, 0)] = 0;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const same = ref[i - 1] === hyp[j - 1];
      const diag = d[at(i - 1, j - 1)] + (same ? MATCH : SUB);
      const up = d[at(i - 1, j)] + GAP;
      const left = d[at(i, j - 1)] + GAP;
      let best = diag, dir = 1;
      if (up < best) { best = up; dir = 2; }
      if (left < best) { best = left; dir = 3; }
      d[at(i, j)] = best; bt[at(i, j)] = dir;
    }
  }

  const ops = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    const dir = bt[at(i, j)];
    if (dir === 1 && i > 0 && j > 0) {
      ops.push({ op: ref[i - 1] === hyp[j - 1] ? 'match' : 'sub', ri: i - 1, hi: j - 1 });
      i--; j--;
    } else if (dir === 2 && i > 0) {
      ops.push({ op: 'del', ri: i - 1, hi: null }); i--;
    } else if (j > 0) {
      ops.push({ op: 'ins', ri: null, hi: j - 1 }); j--;
    } else break;
  }
  return ops.reverse();
}

/* Words that recognisers routinely drop or mangle regardless of the speaker.
   Excluded from the fumble list so it stays useful. */
const ALIGN_NOISE = new Set(['a', 'the', 'and', 'of', 'to', 'in', 'is', 'it', 'that', 'as', 'or']);

function analyseReading(scriptText, spokenWords) {
  const refToks = tokenise(scriptText).filter(t => !t.punct);
  const ref = refToks.map(t => t.norm);
  const hyp = spokenWords.map(w => w.norm);

  if (!ref.length || !hyp.length) return null;

  const ops = alignSequences(ref, hyp);
  if (!ops) return null;

  let matches = 0, subs = 0, dels = 0, ins = 0;
  const skipped = [], swapped = [];

  for (const o of ops) {
    if (o.op === 'match') matches++;
    else if (o.op === 'sub') {
      subs++;
      if (!ALIGN_NOISE.has(ref[o.ri])) {
        swapped.push({ expected: refToks[o.ri].raw, said: spokenWords[o.hi].raw, ri: o.ri,
                       t: spokenWords[o.hi].t0 });
      }
    } else if (o.op === 'del') {
      dels++;
      if (!ALIGN_NOISE.has(ref[o.ri])) skipped.push({ word: refToks[o.ri].raw, ri: o.ri });
    } else ins++;
  }

  /* Coverage is how much of the script you actually got through. Accuracy is
     how faithful the part you read was. A speaker who reads half the script
     perfectly should score high on one and low on the other. */
  const lastRead = ops.reduce((a, o) => (o.op !== 'del' && o.ri !== null ? Math.max(a, o.ri) : a), -1);
  const coverage = ref.length ? (lastRead + 1) / ref.length : 0;
  const accuracy = ref.length ? matches / ref.length : 0;

  /* Runs of consecutive deletions read as "lost your place", not "misread". */
  const jumps = [];
  let run = null;
  for (const o of ops) {
    if (o.op === 'del') {
      if (!run) run = { start: o.ri, end: o.ri, n: 1 };
      else { run.end = o.ri; run.n++; }
    } else if (run) {
      if (run.n >= 5) jumps.push({ ...run, words: refToks.slice(run.start, run.end + 1).map(t => t.raw).join(' ') });
      run = null;
    }
  }
  if (run && run.n >= 5) jumps.push({ ...run, words: refToks.slice(run.start, run.end + 1).map(t => t.raw).join(' ') });

  return {
    scriptWords: ref.length, spokenWords: hyp.length,
    refWords: refToks.map(t => t.raw),
    matches, subs, dels, ins,
    accuracy, coverage,
    skipped: skipped.slice(0, 40),
    swapped: swapped.slice(0, 40),
    jumps,
    ops
  };
}

/* ---------------------------------------------------------------------------
   Word-level clarity.

   The Web Speech API gives confidence per result segment, not per word, so a
   single word cannot be scored directly. What we can do is combine the
   confidence of the segment a word sat in with two acoustic signals measured on
   that word alone: spectral centroid (consonant energy — mumbling drags it
   down) and speaking rate relative to the speaker's own average.

   This is a clarity measure, not a phonetic one. It flags words that were hard
   to make out. It does not know how a word is supposed to sound.
--------------------------------------------------------------------------- */

function analyseClarity(words, delivery) {
  const cens = words.map(w => w.centroid).filter(Boolean);
  if (!cens.length) return null;

  const refCentroid = median(cens);
  const durations = words.map(w => w.t1 - w.t0).filter(d => d > 0.04 && d < 2);
  const refDur = median(durations) || 0.3;

  const scored = [];
  for (const w of words) {
    if (FUNCTION_WORDS.has(w.norm) || w.norm.length < 4) continue;
    if (!w.centroid) continue;

    // syllable estimate from vowel groups, good enough to normalise duration
    const syl = Math.max(1, (w.norm.match(/[aeiouy]+/g) || []).length);
    const dur = w.t1 - w.t0;
    const perSyl = dur / syl;

    // three independent penalties, each 0..1
    const dull = Math.max(0, Math.min(1, (refCentroid - w.centroid) / (refCentroid * 0.45)));
    const rushed = Math.max(0, Math.min(1, (refDur * 0.55 - perSyl) / (refDur * 0.55)));
    const lowConf = w.confidence !== null ? Math.max(0, Math.min(1, (0.85 - w.confidence) / 0.5)) : 0;

    const penalty = dull * 0.45 + rushed * 0.30 + lowConf * 0.25;
    scored.push({ word: w.raw, t: w.t0, penalty, dull, rushed, lowConf, centroid: w.centroid });
  }

  if (!scored.length) return null;

  scored.sort((a, b) => b.penalty - a.penalty);
  const unclear = scored.filter(s => s.penalty > 0.42).slice(0, 18);
  const clean = scored.filter(s => s.penalty < 0.15).length;

  return {
    refCentroid,
    unclear,
    clearRatio: scored.length ? clean / scored.length : 0,
    scoredCount: scored.length,
    meanPenalty: mean(scored.map(s => s.penalty))
  };
}
