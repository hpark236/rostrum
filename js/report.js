/* Report rendering.

   Two charts, each a single series with its own title, so neither needs a
   legend and there is no shared y-axis to confuse. Every number plotted also
   appears as text in the stat tiles above, so the charts are never the only
   way to read the result. */

const VIZ = {
  pitch:   '#d9a441',
  loud:    '#5ec8a8',
  grid:    '#232830',
  axis:    '#666e7b',
  ink:     '#98a0ad',
  surface: '#12151a'
};

function fmtTime(s) {
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}

/* ---------- charts ---------- */

/* Single-series line over time. Draws a recessive baseline, the series at 2px,
   direct labels on the extremes only, and a crosshair with a tooltip on hover. */
function drawSeries(canvas, pts, opts) {
  const wrap = canvas.parentElement;
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);

  const padL = 44, padR = 14, padT = 16, padB = 22;
  const iw = W - padL - padR, ih = H - padT - padB;

  // gap markers carry no coordinates, so extents must ignore them
  const real = pts.filter(p => !p.gap && Number.isFinite(p.x) && Number.isFinite(p.y));
  if (!real.length) {
    g.fillStyle = VIZ.axis; g.font = '12px ui-monospace, monospace';
    g.fillText('no voiced audio captured', padL, H / 2);
    return;
  }

  const xs = real.map(p => p.x), ys = real.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  const padY = (y1 - y0) * 0.18 || 1;
  y0 -= padY; y1 += padY;

  const X = v => padL + ((v - x0) / (x1 - x0 || 1)) * iw;
  const Y = v => padT + ih - ((v - y0) / (y1 - y0 || 1)) * ih;

  // recessive reference line at the median
  const med = median(ys);
  g.strokeStyle = VIZ.grid; g.lineWidth = 1; g.setLineDash([3, 4]);
  g.beginPath(); g.moveTo(padL, Y(med)); g.lineTo(W - padR, Y(med)); g.stroke();
  g.setLineDash([]);

  // axis labels: extremes and median only, never a number per point
  g.fillStyle = VIZ.axis;
  g.font = '10px ui-monospace, monospace';
  g.textAlign = 'right';
  g.fillText(opts.fmt(y1), padL - 7, Y(y1) + 3);
  g.fillText(opts.fmt(y0), padL - 7, Y(y0) + 3);
  g.fillText(opts.fmt(med), padL - 7, Y(med) + 3);
  const xLab = opts.xLabel || fmtTime;
  g.textAlign = 'left';
  g.fillText(xLab(x0), padL, H - 6);
  g.textAlign = 'right';
  g.fillText(xLab(x1), W - padR, H - 6);
  g.textAlign = 'left';

  // series
  g.strokeStyle = opts.color; g.lineWidth = 2;
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath();
  let pen = false;
  for (const p of pts) {
    if (p.gap) { pen = false; continue; }
    if (!pen) { g.moveTo(X(p.x), Y(p.y)); pen = true; }
    else g.lineTo(X(p.x), Y(p.y));
  }
  g.stroke();

  // hover layer
  let tip = wrap.querySelector('.viztip');
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'viztip';
    wrap.appendChild(tip);
  }

  const redraw = () => drawSeries(canvas, pts, opts);
  canvas.onmousemove = e => {
    const r = canvas.getBoundingClientRect();
    const mx = e.clientX - r.left;
    if (mx < padL || mx > W - padR) { tip.style.opacity = 0; return; }

    const t = x0 + ((mx - padL) / iw) * (x1 - x0);
    let best = null, bd = Infinity;
    for (const p of pts) {
      if (p.gap) continue;
      const d = Math.abs(p.x - t);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return;

    redraw();
    const px = X(best.x), py = Y(best.y);
    g.strokeStyle = VIZ.axis; g.lineWidth = 1;
    g.beginPath(); g.moveTo(px, padT); g.lineTo(px, padT + ih); g.stroke();
    g.fillStyle = opts.color;
    g.beginPath(); g.arc(px, py, 4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = VIZ.surface; g.lineWidth = 2; g.stroke();

    tip.style.opacity = 1;
    tip.style.left = Math.min(W - 96, Math.max(0, px - 44)) + 'px';
    tip.textContent = `${xLab(best.x)} · ${opts.fmt(best.y)}`;
  };
  canvas.onmouseleave = () => { tip.style.opacity = 0; redraw(); };
}

function pitchSeries(frames, ref) {
  const out = [];
  let lastT = null;
  for (const f of frames) {
    if (!f.voiced || !f.f0) { if (lastT !== null) { out.push({ gap: true }); lastT = null; } continue; }
    out.push({ x: f.t, y: toSemitones(f.f0, ref) });
    lastT = f.t;
  }
  return out;
}

function loudSeries(frames) {
  const out = [];
  // smooth a little so the line reads as delivery, not as frame noise
  const win = 5;
  for (let i = 0; i < frames.length; i++) {
    if (!frames[i].voiced) { out.push({ gap: true }); continue; }
    const s = frames.slice(Math.max(0, i - win), i + win + 1).filter(f => f.voiced).map(f => f.db);
    if (!s.length) { out.push({ gap: true }); continue; }
    out.push({ x: frames[i].t, y: mean(s) });
  }
  return out;
}

/* ---------- coaching notes ---------- */

function buildNotes(a) {
  const d = a.delivery, n = [];
  const add = (cls, text) => n.push({ cls, text });

  // pace
  if (d.wpm < 105) add('neg', `You averaged ${Math.round(d.wpm)} words per minute. That is slow enough that an audience starts finishing your sentences internally. Aim for 130 to 160.`);
  else if (d.wpm > 185) add('neg', `${Math.round(d.wpm)} words per minute is faster than an audience can absorb argument. The material may be good and still not land. Target 130 to 160.`);
  else if (d.wpm >= 125 && d.wpm <= 170) add('pos', `Pace is right where it should be at ${Math.round(d.wpm)} words per minute.`);

  if (d.articulation - d.wpm > 45) add('tip', `Your articulation rate (${Math.round(d.articulation)} wpm while actually speaking) is much higher than your overall pace. You are sprinting between long stops rather than speaking steadily.`);

  // fillers
  const fs = d.fillerStats;
  if (fs.perMin > 9) add('neg', `${fs.count} fillers, ${fs.perMin.toFixed(1)} per minute. This is the single biggest thing to fix. The cure is silence: when you feel one coming, close your mouth instead.`);
  else if (fs.perMin > 4.5) add('tip', `${fs.count} fillers (${fs.perMin.toFixed(1)}/min). Noticeable but not disqualifying. Most were "${Object.entries(fs.byPhrase).sort((a, b) => b[1] - a[1])[0]?.[0]}".`);
  else if (fs.count <= 2) add('pos', `Almost no fillers. ${fs.count} in the whole speech is genuinely clean.`);

  // pauses
  const ps = d.pauseStats;
  if (ps.dead > 0) add('neg', `${ps.dead} pause${ps.dead > 1 ? 's' : ''} over 2.5 seconds. At that length an audience assumes you have lost your place.`);
  if (ps.rhetorical >= 3) add('pos', `${ps.rhetorical} well-placed pauses at clause boundaries. That is deliberate-sounding delivery.`);
  if (ps.count < 3 && d.duration > 60) add('tip', `Only ${ps.count} real pauses in ${fmtTime(d.duration)}. You are not giving anyone room to absorb a point. A full stop should be audible.`);

  // pitch
  const p = d.pitch;
  if (p.monotone) add('neg', `Pitch variation was ${p.sdSemitones.toFixed(1)} semitones. Below about 1.6 reads as monotone. Vary the pitch on the words that carry your argument, not randomly.`);
  else if (p.sdSemitones > 2.2 && p.sdSemitones < 5) add('pos', `Pitch variation of ${p.sdSemitones.toFixed(1)} semitones is expressive without being sing-song.`);
  else if (p.sdSemitones >= 5) add('tip', `Pitch swing of ${p.sdSemitones.toFixed(1)} semitones is very wide. Compelling in a big room, distracting in a small one.`);

  // volume
  const v = d.volume;
  if (v.flat) add('neg', `Loudness barely moved (${v.sdDb.toFixed(1)} dB spread). Without dynamic range every sentence sounds equally important, which means none of them does.`);
  if (v.sentenceCount > 3 && v.trailOff / v.sentenceCount > 0.35) add('neg', `You dropped volume at the end of ${v.trailOff} of ${v.sentenceCount} sentences. The conclusion of a sentence is usually the part that matters. Carry it through.`);
  if (v.emphasisPerMin >= 3 && v.emphasisPerMin <= 14) add('pos', `${v.emphasised.length} clearly emphasised words. Emphasis is landing where it should.`);
  else if (v.emphasisPerMin < 2) add('tip', `Very little word-level emphasis. Pick the three or four words per minute that carry the argument and hit them.`);

  // intonation
  const it = d.intonation;
  if (it.sentences > 3 && it.uptalkRatio > 0.35) add('neg', `${Math.round(it.uptalkRatio * 100)}% of your sentences ended on a rising pitch. Statements delivered as questions undercut your authority even when the content is strong.`);
  else if (it.sentences > 3 && it.uptalkRatio < 0.15) add('pos', `Your sentences resolve downward. That reads as conviction.`);

  // clarity
  const c = d.clarity;
  if (c.confidence !== null && c.confidence < 0.72) add('tip', `Recognition confidence averaged ${Math.round(c.confidence * 100)}%. Either the room is noisy or your consonants are soft. Over-articulate word endings.`);
  else if (c.confidence !== null && c.confidence > 0.88) add('pos', `Very clear articulation (${Math.round(c.confidence * 100)}% recognition confidence).`);

  // content
  if (a.content) {
    const cd = a.content.dims, cs = a.content.stats;
    if (cd.structure < 35) add('tip', `Almost no signposting. Say "first", "second", "which brings me to" out loud. It costs two seconds and makes you far easier to follow and to judge.`);
    if (cd.evidence < 30) add('neg', `Very little concrete evidence. Assertion without example is the most common reason a good-sounding speech scores badly.`);
    if (cd.weighing < 30) add('tip', `No comparative language. You argued your case was good; you never argued it was better than theirs. That comparison is where rounds are won.`);
    if (cd.impact < 30) add('tip', `You explained what happens but rarely why it matters. Every argument needs the "so what" attached.`);
    if (cs.hedgePenalty > 8) add('neg', `Heavy hedging ("I think", "maybe", "sort of"). It reads as low conviction. Say the claim, then defend it.`);
    if (cd.argument > 65) add('pos', `Strong claim-and-warrant structure. Your reasoning was traceable throughout.`);
    if (a.content.engagement && a.content.engagement.ratio > 0.25) add('pos', `You engaged directly with the opponent's material, picking up ${a.content.engagement.matched} of their key terms.`);
    else if (a.content.engagement && a.content.engagement.ratio < 0.1) add('neg', `You barely touched what they actually said. Rebuttal that ignores the other speech is just a second constructive.`);
  }

  // timing
  if (a.meta.targetDuration) {
    const diff = a.meta.duration - a.meta.targetDuration;
    if (diff < -a.meta.targetDuration * 0.25) add('neg', `You finished ${fmtTime(Math.abs(diff))} early. In a competitive round that is unused time you were given to win with.`);
    else if (diff > 15) add('tip', `You ran ${fmtTime(diff)} over. In most formats you would have been cut off.`);
    else if (Math.abs(diff) <= 20) add('pos', `Timing was tight against the ${fmtTime(a.meta.targetDuration)} target.`);
  }

  return n;
}

/* ---------- annotated transcript ---------- */

function renderTranscript(a) {
  const words = a.words;
  if (!words.length) return '<p class="sub">No transcript captured.</p>';

  const fillerIdx = new Set();
  for (const f of a.delivery.fillers) for (let k = 0; k < f.n; k++) fillerIdx.add(f.i + k);
  const emphIdx = new Set(a.delivery.volume.emphasised.map(e => e.i));
  const pauses = a.delivery.pauses;

  let html = '', pi = 0;
  for (let i = 0; i < words.length; i++) {
    while (pi < pauses.length && pauses[pi].start < words[i].t0) {
      const p = pauses[pi];
      if (p.len >= 0.5) html += ` <span class="pause" title="${p.type} pause">[${p.len.toFixed(1)}s]</span> `;
      pi++;
    }
    const cls = fillerIdx.has(i) ? 'filler' : (emphIdx.has(i) ? 'emph' : '');
    html += cls ? `<span class="${cls}">${words[i].raw}</span> ` : words[i].raw + ' ';
  }
  return html;
}

/* ---------- main render ---------- */

function renderReport(el, session) {
  const a = session.analysis;
  const d = a.delivery;
  const ds = a.deliveryScore;

  const tile = (v, k, note, cls = '') =>
    `<div class="stat ${cls}"><div class="v">${v}</div><div class="k">${k}</div>${note ? `<div class="n">${note}</div>` : ''}</div>`;

  const bar = (label, val) =>
    `<div class="rowbar"><div class="top"><span>${label}</span><em>${val}</em></div>
     <div class="track"><div class="fill" style="width:${Math.max(2, val)}%"></div></div></div>`;

  const fs = d.fillerStats, ps = d.pauseStats, p = d.pitch, v = d.volume;

  let html = `
  <div class="score-hero">
    <div class="score-ring">${a.overall}</div>
    <div class="score-grade">${a.grade}</div>
    <p class="sub" style="margin:14px auto 0;text-align:center">
      ${session.categoryName}${session.topic ? ' · ' + session.topic : ''}<br>
      ${fmtTime(a.meta.duration)} spoken${a.meta.targetDuration ? ` of ${fmtTime(a.meta.targetDuration)} allowed` : ''} · ${d.words} words
    </p>
  </div>`;

  if (session.speeches && session.speeches.length > 1) {
    html += renderRoundSummary(session.speeches);
  }

  if (!a.meta.recognitionAvailable) {
    html += `<div class="panel"><p class="sub">No speech recognition was available in this browser, so word-level analysis is unavailable. Pitch, loudness and pause measurements below are still accurate. Chrome or Edge will give you the full breakdown.</p></div>`;
  }

  html += `<section class="rsec"><span class="lbl">Score breakdown</span>
    ${bar('Delivery', ds.score)}
    ${a.content ? bar('Content', a.content.score) : ''}
    <div style="height:14px"></div>
    ${Object.entries(ds.parts).map(([k, val]) =>
      bar(k[0].toUpperCase() + k.slice(1), val)).join('')}
  </section>`;

  html += `<section class="rsec"><span class="lbl">Pace and fluency</span><div class="stats">
    ${tile(Math.round(d.wpm), 'words / minute', 'Target 130–160', d.wpm < 110 || d.wpm > 180 ? 'bad' : 'good')}
    ${tile(Math.round(d.articulation), 'articulation rate', 'Excluding pauses')}
    ${tile(fs.count, 'fillers', `${fs.perMin.toFixed(1)} per minute`, fs.perMin > 8 ? 'bad' : fs.perMin > 4 ? 'warn' : 'good')}
    ${tile(`${Math.round(d.pauseRatio * 100)}%`, 'silence', `${fmtTime(d.pauseTime)} of ${fmtTime(d.duration)}`)}
  </div></section>`;

  const topFillers = Object.entries(fs.byPhrase).sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (topFillers.length) {
    html += `<section class="rsec"><span class="lbl">Filler breakdown</span>
      ${topFillers.map(([ph, n]) => bar(`"${ph}"`, Math.round((n / fs.count) * 100))).join('')}
      <p class="sub">${topFillers.map(([ph, n]) => `${ph} ×${n}`).join(' · ')}</p>
    </section>`;
  }

  html += `<section class="rsec"><span class="lbl">Pauses</span><div class="stats">
    ${tile(ps.count, 'total pauses', `${ps.perMin.toFixed(1)} per minute`)}
    ${tile(ps.rhetorical, 'rhetorical', 'Placed at clause ends', ps.rhetorical >= 3 ? 'good' : '')}
    ${tile(ps.hesitation, 'hesitation', 'Mid-clause stalls', ps.hesitation > 6 ? 'bad' : '')}
    ${tile(`${ps.longest.toFixed(1)}s`, 'longest', ps.longest > 2.5 ? 'Long enough to read as lost' : 'Within range', ps.longest > 2.5 ? 'warn' : '')}
  </div></section>`;

  html += `<section class="rsec"><span class="lbl">Pitch</span><div class="stats">
    ${tile(`${Math.round(p.medianHz)} Hz`, 'median pitch', 'Your natural centre')}
    ${tile(`${p.sdSemitones.toFixed(1)} st`, 'variation', 'Target 2.0–4.5 semitones', p.monotone ? 'bad' : 'good')}
    ${tile(`${p.rangeSemitones.toFixed(1)} st`, 'range', `${Math.round(p.minHz)}–${Math.round(p.maxHz)} Hz`)}
    ${tile(`${Math.round(d.intonation.uptalkRatio * 100)}%`, 'rising endings', 'Statements as questions',
        d.intonation.uptalkRatio > 0.35 ? 'bad' : 'good')}
  </div>
  <figure style="margin:14px 0 0">
    <figcaption class="lbl" style="margin-bottom:8px">Pitch over time, semitones from your median</figcaption>
    <div class="chartwrap"><canvas class="chart" id="chartPitch"></canvas></div>
  </figure></section>`;

  html += `<section class="rsec"><span class="lbl">Loudness and emphasis</span><div class="stats">
    ${tile(`${v.meanDb.toFixed(0)} dB`, 'mean level', 'Relative to full scale')}
    ${tile(`${v.sdDb.toFixed(1)} dB`, 'dynamic range', 'Target 3.5–8 dB', v.flat ? 'bad' : 'good')}
    ${tile(v.emphasised.length, 'emphasised words', `${v.emphasisPerMin.toFixed(1)} per minute`)}
    ${tile(`${v.trailOff}/${v.sentenceCount}`, 'trailed off', 'Sentences that faded at the end',
        v.sentenceCount && v.trailOff / v.sentenceCount > 0.35 ? 'bad' : '')}
  </div>
  <figure style="margin:14px 0 0">
    <figcaption class="lbl" style="margin-bottom:8px">Loudness over time, dBFS</figcaption>
    <div class="chartwrap"><canvas class="chart" id="chartLoud"></canvas></div>
  </figure></section>`;

  if (v.emphasised.length) {
    html += `<section class="rsec"><span class="lbl">Words you leaned on</span>
      <p class="sub">${v.emphasised.slice(0, 22).map(e => `<span class="emph">${e.word}</span>`).join(' · ')}</p>
    </section>`;
  }

  if (a.content) {
    const c = a.content;
    html += `<section class="rsec"><span class="lbl">Content</span>
      ${Object.entries(c.dims).map(([k, val]) =>
        bar(k[0].toUpperCase() + k.slice(1), Math.round(val))).join('')}
      <div class="stats" style="margin-top:14px">
        ${tile(c.stats.unique, 'unique words', `of ${c.stats.words} total`)}
        ${tile(c.stats.questions, 'rhetorical questions', '')}
        ${tile(c.markers.evidence, 'evidence markers', 'Examples, data, cases')}
        ${tile(c.markers.weigh, 'comparatives', 'Weighing language')}
      </div>
    </section>`;
  }

  if (a.reading) {
    const rd = a.reading;
    html += `<section class="rsec"><span class="lbl">Reading accuracy</span><div class="stats">
      ${tile(`${Math.round(rd.accuracy * 100)}%`, 'accuracy', 'Words delivered as written',
          rd.accuracy > 0.9 ? 'good' : rd.accuracy > 0.75 ? 'warn' : 'bad')}
      ${tile(`${Math.round(rd.coverage * 100)}%`, 'coverage', 'How far through you got',
          rd.coverage > 0.95 ? 'good' : 'warn')}
      ${tile(rd.skipped.length, 'skipped', 'Content words dropped', rd.skipped.length > 8 ? 'bad' : '')}
      ${tile(rd.swapped.length, 'misread', 'Said something else', rd.swapped.length > 8 ? 'bad' : '')}
    </div>`;

    if (rd.swapped.length) {
      html += `<p class="lbl" style="margin:16px 0 8px">Misread</p><div class="chips">${
        rd.swapped.slice(0, 16).map(s =>
          `<span class="chip warn">${s.expected} → ${s.said}</span>`).join('')}</div>`;
    }
    if (rd.skipped.length) {
      html += `<p class="lbl" style="margin:16px 0 8px">Skipped</p><div class="chips">${
        rd.skipped.slice(0, 18).map(s => `<span class="chip bad">${s.word}</span>`).join('')}</div>`;
    }
    if (rd.jumps.length) {
      const longest = Math.max(...rd.jumps.map(j => j.n));
      html += `<p class="sub" style="margin-top:14px">${rd.jumps.length === 1
        ? `You lost your place once, skipping a run of ${longest} words.`
        : `You lost your place ${rd.jumps.length} times. The longest run you skipped was ${longest} words.`}</p>`;
    }

    // the script itself, marked up against what you actually said
    const mark = { };
    for (const o of rd.ops) {
      if (o.ri === null) continue;
      if (o.op === 'del') mark[o.ri] = 'miss';
      else if (o.op === 'sub') mark[o.ri] = 'sub';
    }
    html += `<p class="lbl" style="margin:18px 0 8px">The script, marked</p>
      <div class="readout">${rd.refWords.map((w, i) =>
        mark[i] ? `<span class="${mark[i]}">${w}</span>` : `<span class="ok">${w}</span>`).join(' ')}</div>
      <div class="legend">
        <span><b class="filler">struck through</b> skipped</span>
        <span><b class="emph">underlined</b> said differently</span>
      </div>`;
    html += `</section>`;
  }

  if (a.clarity && a.clarity.unclear.length) {
    const cl = a.clarity;
    html += `<section class="rsec"><span class="lbl">Pronunciation and clarity</span>
      <div class="stats">
        ${tile(`${Math.round(cl.clearRatio * 100)}%`, 'clearly articulated',
            `of ${cl.scoredCount} content words`, cl.clearRatio > 0.8 ? 'good' : cl.clearRatio > 0.6 ? 'warn' : 'bad')}
        ${tile(cl.unclear.length, 'unclear words', 'Flagged below')}
        ${tile(`${Math.round(cl.refCentroid)} Hz`, 'consonant energy', 'Your median spectral centroid')}
      </div>
      <p class="lbl" style="margin:16px 0 8px">Hardest to make out</p>
      <div class="chips">${cl.unclear.map(u => {
        const why = u.dull > u.rushed && u.dull > u.lowConf ? 'mumbled'
                  : u.rushed > u.lowConf ? 'rushed' : 'unclear';
        return `<span class="chip ${u.penalty > 0.6 ? 'bad' : 'warn'}" title="${why} · ${fmtTime(u.t)}">${u.word} <em style="opacity:.6;font-style:normal">${why}</em></span>`;
      }).join('')}</div>
      <p class="sub" style="margin-top:12px">This measures how hard a word was to make out, from consonant energy, speaking rate and recogniser confidence. It cannot tell you a word was pronounced <em>wrongly</em>, only that it did not come through cleanly.${a.reading ? ' The misread list above is the stricter test.' : ''}</p>
    </section>`;
  }

  if (session.poi && session.poi.offered) {
    const v = poiVerdict(session.poi);
    html += `<section class="rsec"><span class="lbl">Points of information</span>
      <div class="stats">
        ${tile(`${session.poi.taken}/${session.poi.offered}`, 'taken', 'One or two is the convention',
            session.poi.taken === 0 ? 'bad' : session.poi.taken <= 2 ? 'good' : 'warn')}
      </div>
      ${v ? `<ul class="notes" style="margin-top:12px"><li class="${v.cls}">${v.text}</li></ul>` : ''}
      <div class="chips" style="margin-top:12px">${session.poi.log.map(p =>
        `<span class="chip ${p.taken ? 'warn' : ''}">${p.taken ? 'took' : 'declined'}: ${p.text.slice(0, 54)}${p.text.length > 54 ? '…' : ''}</span>`).join('')}</div>
    </section>`;
  }

  if (session.critique) {
    const cr = session.critique;
    html += `<section class="rsec"><span class="lbl">Coach</span><ul class="notes">
      ${cr.strongest ? `<li class="pos">${cr.strongest}</li>` : ''}
      ${cr.weakest ? `<li class="neg">${cr.weakest}</li>` : ''}
      ${cr.fix ? `<li class="tip">${cr.fix}</li>` : ''}
    </ul></section>`;
  }

  const notes = buildNotes(a);
  const poiNote = session.poi ? poiVerdict(session.poi) : null;
  if (poiNote) notes.push(poiNote);
  html += `<section class="rsec"><span class="lbl">What to fix</span>
    <ul class="notes">${notes.map(n => `<li class="${n.cls}">${n.text}</li>`).join('')}</ul>
  </section>`;

  if (session.progress) html += renderProgressDeltas(session.progress);

  html += `<section class="rsec"><span class="lbl">Transcript</span>
    <div class="tscript">${renderTranscript(a)}</div>
    <div class="legend">
      <span><b class="filler">filler</b></span>
      <span><b class="emph">emphasised</b></span>
      <span><b>[1.2s]</b> pause</span>
    </div>
  </section>`;

  if (session.audioURL) {
    html += `<section class="rsec"><span class="lbl">Playback</span>
      <audio controls src="${session.audioURL}" style="width:100%"></audio></section>`;
  }

  el.innerHTML = html;

  /* Label the detail sections so a multi-speech round is unambiguous. The first
     .rsec is the round summary itself, so the note belongs before the second. */
  if (session.speeches && session.speeches.length > 1) {
    const secs = el.querySelectorAll('.rsec');
    if (secs[1]) secs[1].insertAdjacentHTML('beforebegin',
      `<p class="sub detail-note" style="margin:30px 0 -6px">Everything below covers your final speech only. The round as a whole is summarised above.</p>`);
  }

  // charts after the DOM exists
  requestAnimationFrame(() => {
    const pc = el.querySelector('#chartPitch');
    const lc = el.querySelector('#chartLoud');
    if (pc) drawSeries(pc, pitchSeries(session.frames, p.medianHz),
      { color: VIZ.pitch, fmt: v => `${v >= 0 ? '+' : ''}${v.toFixed(1)}st` });
    if (lc) drawSeries(lc, loudSeries(session.frames),
      { color: VIZ.loud, fmt: v => `${v.toFixed(0)}dB` });
  });
}

/* ---------- multi-speech rounds ---------- */

/* A debate exchange is several speeches by the same person against a moving
   target. Averaging them into one number hides the thing that matters: whether
   you held up across the round or faded after the first speech. */
function renderRoundSummary(speeches) {
  const rows = speeches.map((s, i) => {
    const a = s.analysis, d = a.delivery;
    return {
      n: i + 1,
      overall: a.overall,
      delivery: a.deliveryScore.score,
      content: a.content?.score ?? null,
      wpm: Math.round(d.wpm),
      fillers: +d.fillerStats.perMin.toFixed(1),
      dur: d.duration,
      words: d.words
    };
  });

  const avg = (k, dp = 0) => {
    const v = mean(rows.map(r => r[k]).filter(v => v !== null));
    return dp ? v.toFixed(dp) : Math.round(v);
  };
  const first = rows[0].overall, last = rows[rows.length - 1].overall;
  const drift = last - first;

  const arrow = (v, good = 'up') => {
    if (Math.abs(v) < 2) return `<span class="td flat">→ held</span>`;
    const better = good === 'up' ? v > 0 : v < 0;
    return `<span class="td ${better ? 'up' : 'down'}">${v > 0 ? '↑' : '↓'} ${Math.abs(v).toFixed(v % 1 ? 1 : 0)}</span>`;
  };

  return `<section class="rsec"><span class="lbl">The round · ${rows.length} speeches</span>
    <div class="trend">
      <div class="tcard"><div class="tv">${avg('overall')}</div><div class="tk">round average</div>
        ${arrow(drift)} <span class="tk" style="display:inline">first to last</span></div>
      <div class="tcard"><div class="tv">${avg('delivery')}</div><div class="tk">delivery average</div></div>
      <div class="tcard"><div class="tv">${avg('fillers', 1)}</div><div class="tk">fillers / min average</div></div>
      <div class="tcard"><div class="tv">${fmtTime(rows.reduce((a, r) => a + r.dur, 0))}</div><div class="tk">total spoken</div></div>
    </div>
    <div class="hist-wrap" style="margin-top:12px"><table class="hist-table">
      <thead><tr><th>Speech</th><th>Overall</th><th>Delivery</th><th>Content</th><th>WPM</th><th>Fillers/min</th><th>Length</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td>${r.n === 1 ? 'Constructive' : 'Reply ' + (r.n - 1)}</td>
        <td class="big">${r.overall}</td>
        <td class="big">${r.delivery}</td>
        <td class="big">${r.content ?? '—'}</td>
        <td class="big">${r.wpm}</td>
        <td class="big">${r.fillers}</td>
        <td>${fmtTime(r.dur)}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="sub" style="margin-top:12px">${
      drift >= 3 ? 'You got stronger as the round went on, which is the harder half to do.'
      : drift <= -3 ? 'You dropped off after the first speech. Rebuttals are where rounds are won, so the fade is worth working on.'
      : 'You held a consistent level across the round.'}</p>
  </section>`;
}

/* ---------- progress ---------- */

function renderProgressDeltas(p) {
  if (!p || !p.deltas.length) return '';
  const sig = p.deltas.filter(d => d.significant);
  if (!sig.length) return `<section class="rsec"><span class="lbl">Against your recent runs</span>
    <p class="sub">Broadly in line with your last ${p.deltas[0].n} runs. Nothing moved much either way.</p></section>`;

  return `<section class="rsec"><span class="lbl">Against your last ${sig[0].n} runs</span>
    <div class="trend">${sig.map(d => `
      <div class="tcard">
        <div class="tv">${d.fmt(d.current)}</div>
        <div class="tk">${d.label}</div>
        <div class="td ${d.better ? 'up' : 'down'}">
          ${d.diff > 0 ? '↑' : '↓'} from ${d.fmt(d.baseline)} ${d.better ? 'better' : 'worse'}
        </div>
      </div>`).join('')}</div>
    ${p.streak > 1 ? `<p class="sub" style="margin-top:12px">That is ${p.streak} runs improving in a row.</p>` : ''}
  </section>`;
}

function renderProgress(el) {
  const h = loadHistory();

  if (!h.length) {
    el.innerHTML = `<div class="empty">No sessions recorded yet.<br>Finish a run and it will appear here.</div>`;
    return;
  }

  const p = progressFor(h);
  const byCat = h.reduce((a, r) => (a[r.catName] = (a[r.catName] || 0) + 1, a), {});
  const totalTime = h.reduce((a, r) => a + (r.duration || 0), 0);

  let html = `<div class="trend">
    <div class="tcard"><div class="tv">${h.length}</div><div class="tk">sessions</div></div>
    <div class="tcard"><div class="tv">${fmtTime(totalTime)}</div><div class="tk">time on your feet</div></div>
    <div class="tcard"><div class="tv">${Math.round(Math.max(...h.map(r => r.overall)))}</div><div class="tk">best score</div></div>
    <div class="tcard"><div class="tv">${Math.min(...h.map(r => r.fillerPerMin)).toFixed(1)}</div><div class="tk">fewest fillers / min</div></div>
  </div>`;

  if (p) {
    html += `<section class="rsec"><span class="lbl">Latest against your recent average</span>
      <div class="trend">${p.deltas.map(d => `
        <div class="tcard">
          <div class="tv">${d.fmt(d.current)}</div>
          <div class="tk">${d.label}</div>
          <div class="td ${!d.significant ? 'flat' : d.better ? 'up' : 'down'}">
            ${!d.significant ? '→ steady' : `${d.diff > 0 ? '↑' : '↓'} was ${d.fmt(d.baseline)}`}
          </div>
        </div>`).join('')}</div>
    </section>`;
  }

  // trend charts for the two metrics people actually care about
  html += `<section class="rsec"><span class="lbl">Overall score over time</span>
    <div class="chartwrap"><canvas class="chart" id="trendOverall"></canvas></div></section>
    <section class="rsec"><span class="lbl">Fillers per minute over time</span>
    <div class="chartwrap"><canvas class="chart" id="trendFillers"></canvas></div></section>`;

  html += `<section class="rsec"><span class="lbl">By format</span>
    <div class="chips">${Object.entries(byCat)
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `<span class="chip">${k} ×${n}</span>`).join('')}</div></section>`;

  html += `<section class="rsec"><span class="lbl">Every session</span>
    <div class="hist-wrap"><table class="hist-table">
      <thead><tr><th>When</th><th>Format</th><th>Topic</th><th>Overall</th><th>WPM</th><th>Fillers/min</th></tr></thead>
      <tbody>${h.slice().reverse().slice(0, 60).map(r => `<tr>
        <td>${new Date(r.ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</td>
        <td>${r.catName}</td>
        <td>${(r.topic || '').slice(0, 46)}${(r.topic || '').length > 46 ? '…' : ''}</td>
        <td class="big">${r.overall}</td>
        <td class="big">${r.wpm}</td>
        <td class="big">${r.fillerPerMin.toFixed(1)}</td></tr>`).join('')}</tbody>
    </table></div></section>`;

  el.innerHTML = html;

  requestAnimationFrame(() => {
    const mk = (id, key, color, fmt) => {
      const c = el.querySelector('#' + id);
      if (!c) return;
      const pts = h.map((r, i) => ({ x: i, y: r[key] })).filter(p => Number.isFinite(p.y));
      drawSeries(c, pts, { color, fmt, xLabel: n => `#${n + 1}` });
    };
    mk('trendOverall', 'overall', VIZ.pitch, v => Math.round(v));
    mk('trendFillers', 'fillerPerMin', VIZ.loud, v => v.toFixed(1));
  });
}
