/* Delivery and content analysis.

   Everything here runs on two inputs: the audio frames from AudioEngine and the
   timestamped text segments from SpeechEngine. Nothing is sent anywhere. */

/* Closed-class words. Excluded from emphasis reporting and from the
   engagement-term match, where they would otherwise dominate. */
const FUNCTION_WORDS = new Set([
  'the','a','an','and','or','but','of','to','in','on','at','by','for','with','as','is','are',
  'was','were','be','been','being','it','its','this','that','these','those','there','here',
  'i','you','he','she','we','they','me','him','her','us','them','my','your','his','their','our',
  'not','no','so','if','then','than','too','very','just','do','does','did','have','has','had',
  'will','would','can','could','should','may','might','must','shall','am','from','into','about',
  'up','down','out','over','under','again','more','most','some','any','all','each','which','who',
  'what','when','where','how','why','because','while','also','only','own','same','such','both'
]);

/* ---------------------------------------------------------------------------
   1. Word alignment
   Distribute each segment's words across the voiced frames inside that
   segment's time window, so every word carries a loudness and a pitch.
--------------------------------------------------------------------------- */

function alignWords(segments, frames) {
  const words = [];

  for (const seg of segments) {
    const toks = tokenise(seg.text).filter(t => !t.punct);
    if (!toks.length) continue;

    const win = frames.filter(f => f.t >= seg.start && f.t <= seg.end);
    const voiced = win.filter(f => f.voiced);
    const pool = voiced.length >= toks.length ? voiced : win;

    for (let i = 0; i < toks.length; i++) {
      let slice;
      if (pool.length) {
        const a = Math.floor((i / toks.length) * pool.length);
        const b = Math.max(a + 1, Math.floor(((i + 1) / toks.length) * pool.length));
        slice = pool.slice(a, b);
      } else {
        slice = [];
      }

      const dbs = slice.map(f => f.db).filter(d => d > -100);
      const f0s = slice.filter(f => f.voiced).map(f => f.f0);
      const cens = slice.map(f => f.centroid).filter(c => c > 0);

      const span = seg.end - seg.start;
      words.push({
        raw: toks[i].raw,
        norm: toks[i].norm,
        t0: slice.length ? slice[0].t : seg.start + (i / toks.length) * span,
        t1: slice.length ? slice[slice.length - 1].t : seg.start + ((i + 1) / toks.length) * span,
        db: dbs.length ? mean(dbs) : null,
        f0: f0s.length ? median(f0s) : null,
        centroid: cens.length ? mean(cens) : null,
        confidence: seg.confidence,
        segEnd: seg.end
      });
    }
  }

  return words.sort((a, b) => a.t0 - b.t0);
}

/* ---------------------------------------------------------------------------
   2. Pauses
--------------------------------------------------------------------------- */

function findPauses(frames, minLen = 0.35) {
  const pauses = [];
  if (!frames.length) return pauses;

  // ignore silence before the first and after the last voiced frame
  const firstV = frames.findIndex(f => f.voiced);
  let lastV = -1;
  for (let i = frames.length - 1; i >= 0; i--) if (frames[i].voiced) { lastV = i; break; }
  if (firstV < 0 || lastV <= firstV) return pauses;

  let runStart = null;
  for (let i = firstV; i <= lastV; i++) {
    const silent = !frames[i].voiced && frames[i].db < SILENCE_DB;
    if (silent && runStart === null) runStart = i;
    if (!silent && runStart !== null) {
      const len = frames[i].t - frames[runStart].t;
      if (len >= minLen) pauses.push({ start: frames[runStart].t, end: frames[i].t, len });
      runStart = null;
    }
  }
  return pauses;
}

/* Classify each pause. A pause that lands right after a sentence boundary or a
   long clause is doing rhetorical work. One that lands mid-clause is hesitation. */
function classifyPauses(pauses, words) {
  return pauses.map(p => {
    const before = words.filter(w => w.t1 <= p.start).slice(-1)[0];
    const after = words.find(w => w.t0 >= p.end);
    const atBoundary = before && Math.abs(before.segEnd - p.start) < 0.30;
    let type;
    if (p.len > 2.5) type = 'dead';
    else if (atBoundary && p.len >= 0.5 && p.len <= 2.0) type = 'rhetorical';
    else if (p.len < 0.6) type = 'breath';
    else type = 'hesitation';
    return { ...p, type, before: before?.raw || null, after: after?.raw || null };
  });
}

/* ---------------------------------------------------------------------------
   3. Fillers
--------------------------------------------------------------------------- */

function findFillers(words) {
  const hits = [];
  const used = new Set();

  // multi-word forms first so "you know" is not counted as two separate items
  const multi = FILLERS.filter(f => f.p.includes(' '));
  const single = FILLERS.filter(f => !f.p.includes(' '));

  for (const f of multi) {
    const parts = f.p.split(' ');
    for (let i = 0; i <= words.length - parts.length; i++) {
      if (used.has(i)) continue;
      let ok = true;
      for (let j = 0; j < parts.length; j++) {
        if (words[i + j].norm !== parts[j]) { ok = false; break; }
      }
      if (ok) {
        for (let j = 0; j < parts.length; j++) used.add(i + j);
        hits.push({ i, n: parts.length, phrase: f.p, type: f.t, t: words[i].t0 });
      }
    }
  }

  for (let i = 0; i < words.length; i++) {
    if (used.has(i)) continue;
    const w = words[i].norm;
    const f = single.find(x => x.p === w);
    if (!f) continue;

    // positional words only count as fillers at a clause opening or when
    // stranded between pauses, otherwise they are doing real grammatical work
    if (POSITIONAL_FILLERS.has(w)) {
      const prev = words[i - 1];
      const gap = prev ? words[i].t0 - prev.t1 : 99;
      const atOpening = !prev || gap > 0.30 || Math.abs(prev.segEnd - words[i].t0) < 0.25;
      if (!atOpening) continue;
    }

    used.add(i);
    hits.push({ i, n: 1, phrase: f.p, type: f.t, t: words[i].t0 });
  }

  return hits.sort((a, b) => a.i - b.i);
}

/* ---------------------------------------------------------------------------
   4. Delivery metrics
--------------------------------------------------------------------------- */

function analyseDelivery(frames, words, segments, duration) {
  const voiced = frames.filter(f => f.voiced);
  const f0s = voiced.map(f => f.f0).filter(Boolean);
  const dbs = frames.map(f => f.db).filter(d => d > -100);
  const speechDbs = frames.filter(f => f.voiced).map(f => f.db);

  const pauses = classifyPauses(findPauses(frames), words);
  const pauseTime = pauses.reduce((a, p) => a + p.len, 0);
  const fillers = findFillers(words);

  /* pace */
  const mins = duration / 60;
  const wpm = mins > 0 ? words.length / mins : 0;
  const speakingTime = Math.max(0.1, duration - pauseTime);
  const articulation = words.length / (speakingTime / 60);

  /* pitch, in semitones relative to the speaker's own median */
  const ref = median(f0s) || 0;
  const semis = f0s.map(f => toSemitones(f, ref));
  const pitchSd = stdev(semis);
  const pitchRange = f0s.length ? toSemitones(percentile(f0s, 95), ref) - toSemitones(percentile(f0s, 5), ref) : 0;

  /* loudness dynamics */
  const dbSd = stdev(speechDbs);
  const dbRange = speechDbs.length ? percentile(speechDbs, 95) - percentile(speechDbs, 10) : 0;

  /* emphasis: content words meaningfully louder than their neighbours.
     Function words are excluded: a loud "the" is an artefact of where the
     stress fell in the phrase, not a rhetorical choice worth reporting. */
  const emphasised = [];
  const W = 8;
  for (let i = 0; i < words.length; i++) {
    if (words[i].db === null) continue;
    if (FUNCTION_WORDS.has(words[i].norm)) continue;
    const lo = Math.max(0, i - W), hi = Math.min(words.length, i + W + 1);
    const local = words.slice(lo, hi).map(w => w.db).filter(d => d !== null);
    if (local.length < 4) continue;
    const lift = words[i].db - mean(local);
    if (lift >= 3.5) emphasised.push({ i, word: words[i].raw, lift, t: words[i].t0 });
  }

  /* trailing off: sentence-final words much quieter than the sentence body */
  let trailOff = 0, sentenceCount = 0;
  const byseg = new Map();
  for (const w of words) {
    if (!byseg.has(w.segEnd)) byseg.set(w.segEnd, []);
    byseg.get(w.segEnd).push(w);
  }
  for (const [, ws] of byseg) {
    const withDb = ws.filter(w => w.db !== null);
    if (withDb.length < 5) continue;
    sentenceCount++;
    const body = mean(withDb.slice(0, -2).map(w => w.db));
    const tail = mean(withDb.slice(-2).map(w => w.db));
    if (body - tail > 4.5) trailOff++;
  }

  /* terminal intonation: rising endings read as uptalk */
  let rising = 0, falling = 0;
  for (const [segEnd, ws] of byseg) {
    const tail = frames.filter(f => f.voiced && f.t > segEnd - 0.65 && f.t <= segEnd && f.f0);
    if (tail.length < 4) continue;
    const s = slope(tail.map(f => f.t), tail.map(f => toSemitones(f.f0, ref)));
    if (s > 2.2) rising++; else if (s < -1.2) falling++;
  }

  /* clarity: recognition confidence, plus how stable the spectral centroid is.
     Mumbling flattens and lowers the centroid. */
  const confs = segments.map(s => s.confidence).filter(c => c !== null);
  const cens = words.map(w => w.centroid).filter(Boolean);
  const centroidMean = mean(cens);
  const centroidSd = stdev(cens);

  /* rhythm: how even the gaps between words are. Too even is a monotone drone,
     too erratic is a stop-start delivery. */
  const gaps = [];
  for (let i = 1; i < words.length; i++) {
    const g = words[i].t0 - words[i - 1].t1;
    if (g >= 0 && g < 1.5) gaps.push(g);
  }

  return {
    duration, wpm, articulation, speakingTime, pauseTime,
    pauseRatio: duration > 0 ? pauseTime / duration : 0,
    words: words.length,
    pauses,
    pauseStats: {
      count: pauses.length,
      mean: mean(pauses.map(p => p.len)),
      longest: pauses.length ? Math.max(...pauses.map(p => p.len)) : 0,
      rhetorical: pauses.filter(p => p.type === 'rhetorical').length,
      hesitation: pauses.filter(p => p.type === 'hesitation').length,
      dead: pauses.filter(p => p.type === 'dead').length,
      perMin: duration > 0 ? pauses.length / (duration / 60) : 0
    },
    fillers,
    fillerStats: {
      count: fillers.length,
      perMin: duration > 0 ? fillers.length / (duration / 60) : 0,
      rate: words.length ? fillers.length / words.length : 0,
      byType: fillers.reduce((a, f) => (a[f.type] = (a[f.type] || 0) + 1, a), {}),
      byPhrase: fillers.reduce((a, f) => (a[f.phrase] = (a[f.phrase] || 0) + 1, a), {})
    },
    pitch: {
      medianHz: ref,
      minHz: f0s.length ? percentile(f0s, 5) : 0,
      maxHz: f0s.length ? percentile(f0s, 95) : 0,
      sdSemitones: pitchSd,
      rangeSemitones: pitchRange,
      monotone: pitchSd < 1.6,
      voicedRatio: frames.length ? voiced.length / frames.length : 0
    },
    volume: {
      meanDb: mean(speechDbs),
      sdDb: dbSd,
      rangeDb: dbRange,
      flat: dbSd < 3.2,
      emphasised,
      emphasisPerMin: duration > 0 ? emphasised.length / (duration / 60) : 0,
      trailOff, sentenceCount
    },
    intonation: { rising, falling, sentences: sentenceCount,
                  uptalkRatio: sentenceCount ? rising / sentenceCount : 0 },
    clarity: {
      confidence: confs.length ? mean(confs) : null,
      centroidMean, centroidSd,
      mumbleIndex: centroidMean > 0 ? Math.max(0, 1 - centroidMean / 2200) : 0
    },
    rhythm: { gapMean: mean(gaps), gapSd: stdev(gaps),
              burstiness: mean(gaps) > 0 ? stdev(gaps) / mean(gaps) : 0 }
  };
}

/* ---------------------------------------------------------------------------
   5. Content analysis
--------------------------------------------------------------------------- */

function countMarkers(lower, list) {
  let n = 0;
  for (const m of list) {
    let i = 0;
    while ((i = lower.indexOf(m, i)) !== -1) { n++; i += m.length; }
  }
  return n;
}

function analyseContent(text, opts = {}) {
  const lower = ' ' + text.toLowerCase() + ' ';
  const toks = tokenise(text).filter(t => !t.punct);
  const n = toks.length;

  /* Speech recognition returns unpunctuated text, so splitting on full stops
     would yield a single sentence and make every length statistic meaningless.
     Fall back to the recogniser's own segment boundaries, which track breath
     and pause groups closely enough to stand in for sentences. */
  const punctCount = (text.match(/[.!?]/g) || []).length;
  const sents = (punctCount >= 2)
    ? sentencesFrom(tokenise(text))
    : (opts.segments?.length
        ? opts.segments.map(s => tokenise(s.text).filter(t => !t.punct)).filter(s => s.length)
        : sentencesFrom(tokenise(text)));
  const per100 = x => n ? (x / n) * 100 : 0;

  const m = {
    signpost: countMarkers(lower, MARKERS.signpost),
    claim:    countMarkers(lower, MARKERS.claim),
    warrant:  countMarkers(lower, MARKERS.warrant),
    impact:   countMarkers(lower, MARKERS.impact),
    evidence: countMarkers(lower, MARKERS.evidence),
    weigh:    countMarkers(lower, MARKERS.weigh),
    rebut:    countMarkers(lower, MARKERS.rebut),
    hedge:    countMarkers(lower, MARKERS.hedge)
  };

  /* vocabulary richness, length-normalised so long speeches are not punished */
  const uniq = new Set(toks.map(t => t.norm));
  const ttr = n ? uniq.size / Math.sqrt(n) : 0;

  /* sentence length variety */
  const lens = sents.map(s => s.length).filter(l => l > 0);
  const lenSd = stdev(lens);
  const lenMean = mean(lens);

  /* rhetorical devices */
  const questions = (text.match(/\?/g) || []).length;
  let anaphora = 0;
  for (let i = 1; i < sents.length; i++) {
    const a = sents[i - 1].slice(0, 2).map(t => t.norm).join(' ');
    const b = sents[i].slice(0, 2).map(t => t.norm).join(' ');
    if (a && a === b) anaphora++;
  }
  const contrast = countMarkers(lower, ['but ', 'however', 'yet ', 'whereas', 'on the contrary',
                                        'instead', 'rather than', 'not because', 'the difference']);

  /* engagement with the opponent's material */
  let engagement = null;
  if (opts.opponentText) {
    const oppTerms = [...new Set(tokenise(opts.opponentText)
      .filter(t => !t.punct && t.norm.length > 4 && !FUNCTION_WORDS.has(t.norm))
      .map(t => t.norm))];
    const mine = new Set(toks.map(t => t.norm));
    const matched = oppTerms.filter(t => mine.has(t));
    engagement = {
      matched: matched.length,
      total: oppTerms.length,
      ratio: oppTerms.length ? matched.length / oppTerms.length : 0,
      terms: matched.slice(0, 12)
    };
  }

  /* --- dimension scores, 0-100 --- */
  const cap = (v, max) => Math.max(0, Math.min(100, (v / max) * 100));

  const dims = {
    structure:   cap(per100(m.signpost), 2.2),
    argument:    cap(per100(m.claim + m.warrant), 5.5),
    impact:      cap(per100(m.impact), 1.4),
    evidence:    cap(per100(m.evidence), 2.6),
    weighing:    cap(per100(m.weigh), 1.6),
    rhetoric:    cap(per100(questions * 2 + anaphora * 4 + contrast), 4.0),
    language:    cap(ttr, 7.5),
    variety:     cap(lenSd, 9)
  };

  if (opts.expectRebuttal) {
    dims.rebuttal = engagement
      ? Math.round(cap(per100(m.rebut), 1.8) * 0.45 + cap(engagement.ratio * 100, 34) * 0.55)
      : cap(per100(m.rebut), 1.8);
  }

  /* hedging drags the score down: it reads as low conviction */
  const hedgePenalty = Math.min(18, per100(m.hedge) * 7);

  const weights = opts.expectRebuttal
    ? { structure: .13, argument: .19, impact: .11, evidence: .13, weighing: .11,
        rebuttal: .17, rhetoric: .06, language: .05, variety: .05 }
    : { structure: .16, argument: .22, impact: .13, evidence: .16, weighing: .11,
        rhetoric: .08, language: .07, variety: .07 };

  let raw = 0, wsum = 0;
  for (const k in weights) {
    if (dims[k] === undefined) continue;
    raw += dims[k] * weights[k];
    wsum += weights[k];
  }
  const score = Math.max(0, Math.min(100, Math.round((wsum ? raw / wsum : 0) - hedgePenalty)));

  return {
    dims, markers: m, engagement, score,
    stats: { words: n, unique: uniq.size, ttr, sentences: sents.length,
             sentenceLenMean: lenMean, sentenceLenSd: lenSd,
             questions, anaphora, contrast, hedgePenalty }
  };
}

/* ---------------------------------------------------------------------------
   6. Delivery score + overall
--------------------------------------------------------------------------- */

/* Score a value against an ideal band. Full marks inside the band, tapering
   outside it rather than falling off a cliff. */
function band(v, lo, hi, tolerance) {
  if (v >= lo && v <= hi) return 100;
  const d = v < lo ? lo - v : v - hi;
  return Math.max(0, 100 - (d / tolerance) * 100);
}

function scoreDelivery(d, opts = {}) {
  const targetWpm = opts.targetWpm || [125, 165];

  const parts = {
    pace:      band(d.wpm, targetWpm[0], targetWpm[1], 45),
    fluency:   Math.max(0, 100 - d.fillerStats.perMin * 9),
    pausing:   band(d.pauseStats.perMin, 4, 14, 9) * 0.6 +
               Math.min(100, (d.pauseStats.rhetorical / Math.max(1, d.pauseStats.count)) * 210) * 0.4,
    pitch:     band(d.pitch.sdSemitones, 2.0, 4.5, 2.2),
    dynamics:  band(d.volume.sdDb, 3.5, 8.0, 4.0),
    emphasis:  band(d.volume.emphasisPerMin, 3, 14, 8),
    endings:   100 - Math.min(100, d.intonation.uptalkRatio * 145)
                   - Math.min(40, (d.volume.trailOff / Math.max(1, d.volume.sentenceCount)) * 90),
    clarity:   d.clarity.confidence !== null
                 ? Math.min(100, d.clarity.confidence * 108)
                 : Math.max(0, 100 - d.clarity.mumbleIndex * 115)
  };

  for (const k in parts) parts[k] = Math.max(0, Math.min(100, Math.round(parts[k])));

  const w = { pace: .15, fluency: .20, pausing: .12, pitch: .14,
              dynamics: .11, emphasis: .09, endings: .09, clarity: .10 };
  let s = 0;
  for (const k in w) s += parts[k] * w[k];

  return { parts, score: Math.round(s) };
}

function analyseAll(frames, speechResult, duration, opts = {}) {
  const segments = speechResult.segments || [];
  const words = alignWords(segments, frames);
  const text = speechResult.text || '';

  const delivery = analyseDelivery(frames, words, segments, duration);
  const deliveryScore = scoreDelivery(delivery, opts);
  const clarity = typeof analyseClarity === 'function' ? analyseClarity(words, delivery) : null;

  /* Reading accuracy replaces content scoring for script work: the argument is
     not yours, so scoring its structure would be measuring the writer, not you. */
  const reading = (opts.scriptText && words.length > 10 && typeof analyseReading === 'function')
    ? analyseReading(opts.scriptText, words)
    : null;

  const content = (!reading && text.trim().split(/\s+/).length > 25)
    ? analyseContent(text, { ...opts, segments })
    : null;

  let overall;
  if (reading) {
    /* Accuracy is the score. Coverage scales it, so reading half the script
       flawlessly cannot pass as a complete performance. */
    const readScore = Math.round(reading.accuracy * 100 * (0.7 + 0.3 * reading.coverage));
    overall = Math.round(deliveryScore.score * 0.6 + readScore * 0.4);
    reading.score = readScore;
  } else if (content) {
    overall = Math.round(deliveryScore.score * 0.55 + content.score * 0.45);
  } else {
    overall = deliveryScore.score;
  }

  return {
    words, text, delivery, deliveryScore, content, clarity, reading,
    overall, grade: gradeFor(overall),
    meta: {
      duration,
      targetDuration: opts.targetDuration || null,
      recognitionAvailable: speechResult.supported !== false && segments.length > 0
    }
  };
}
