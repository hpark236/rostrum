/* ROSTRUM — screen flow and session state. */

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const S = {
  cat: null,
  topic: null,        // { text, meta, info?, script? }
  side: null,
  role: null,
  prepMins: 1,
  speakMins: 3,
  round: 1,
  history: [],        // { who, text }
  speeches: [],       // completed analyses
  audio: null,
  speech: null,
  timer: null,
  frames: [],
  filter: 'all'
};

const OPTS = {
  tts: localStorage.getItem('rostrum.tts') === '1',
  beep: localStorage.getItem('rostrum.beep') !== '0'
};

/* ---------- navigation ---------- */

function show(id) {
  $$('.screen').forEach(s => s.classList.remove('active'));
  $(`#screen-${id}`).classList.add('active');
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function badge(text, cls = '') {
  const b = $('#statusBadge');
  b.textContent = text;
  b.className = 'badge' + (cls ? ' ' + cls : '');
}

function chime(kind = 'end') {
  if (!OPTS.beep) return;
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    const o = c.createOscillator(), g = c.createGain();
    o.connect(g); g.connect(c.destination);
    o.frequency.value = kind === 'end' ? 440 : 660;
    g.gain.setValueAtTime(0.14, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.5);
    o.start(); o.stop(c.currentTime + 0.5);
    setTimeout(() => c.close(), 700);
  } catch {}
}

/* ---------- home ---------- */

function renderHome() {
  $('#categoryGrid').innerHTML = CATEGORIES.map(c => `
    <button class="card" data-cat="${c.id}">
      <div class="k">${c.k}</div>
      <div class="t">${c.name}</div>
      <div class="d">${c.desc}</div>
      <div class="tm">${c.prep < 1 ? c.prep * 60 + 's' : c.prep + ' min'} prep · ${c.speak} min speech</div>
    </button>`).join('');

  $$('#categoryGrid .card').forEach(b =>
    b.onclick = () => openSetup(CATEGORIES.find(c => c.id === b.dataset.cat)));
}

/* ---------- setup ---------- */

function customScripts() {
  try { return JSON.parse(localStorage.getItem('rostrum.scripts') || '[]'); }
  catch { return []; }
}

function topicPool() {
  switch (S.cat.kind) {
    case 'debate': return MOTIONS.map(m => ({ text: m.t, tags: m.tags, info: m.info }));
    case 'discussion': return DISCUSSIONS.map(d => ({ text: d.t, tags: d.tags, info: d.angle }));
    case 'script': return [...SCRIPTS, ...customScripts()].map(s => ({
      text: s.title, tags: s.tags || ['mine'], info: s.note, script: s
    }));
    case 'word': return WORDS.map(w => ({ text: w, tags: ['all'] }));
  }
  return [];
}

function tagsFor() {
  switch (S.cat.kind) {
    case 'debate': return MOTION_TAGS;
    case 'discussion': return DISCUSSION_TAGS;
    case 'script': return SCRIPT_TAGS;
    default: return ['all'];
  }
}

function openSetup(cat) {
  S.cat = cat;
  S.topic = null; S.side = null; S.role = null;
  S.round = 1; S.history = []; S.speeches = [];
  S.prepMins = cat.prep; S.speakMins = cat.speak;
  S.filter = 'all';

  $('#setupTitle').textContent = cat.name;
  $('#setupBlurb').textContent = cat.desc;
  $('#prepMins').value = cat.prep;
  $('#speakMins').value = cat.speak;

  const isDebate = cat.kind === 'debate';
  $('#sidePanel').hidden = !isDebate;
  $('#rolePanel').hidden = !isDebate;

  if (isDebate) {
    $('#sideSeg').innerHTML = cat.sides.map(s =>
      `<button data-side="${s.id}">${s.name}</button>`).join('');
    $$('#sideSeg button').forEach(b => b.onclick = () => pickSide(b.dataset.side));
    $('#roleSeg').innerHTML = '';
  }

  const tags = tagsFor();
  $('#filterSelect').hidden = tags.length <= 1;
  $('#filterSelect').innerHTML = tags.map(t => `<option value="${t}">${t}</option>`).join('');

  renderTopics();
  updateSelected();
  show('setup');
}

function renderTopics() {
  const pool = topicPool().filter(t => S.filter === 'all' || (t.tags || []).includes(S.filter));
  const list = $('#topicList');

  if (S.cat.kind === 'word') {
    list.innerHTML = `<p class="sub">Words are drawn at random. Hit randomise, or type your own below.</p>`;
    return;
  }

  list.innerHTML = pool.map((t, i) => `
    <button class="topic-item ${S.topic?.text === t.text ? 'sel' : ''}" data-i="${i}">
      ${t.text}
      <span class="tg">${(t.tags || []).join(' · ')}</span>
    </button>`).join('');

  $$('#topicList .topic-item').forEach(b =>
    b.onclick = () => { pickTopic(pool[+b.dataset.i]); });
}

function pickTopic(t) {
  S.topic = t;
  renderTopics();
  updateSelected();
}

function pickSide(id) {
  S.side = id;
  S.role = null;
  $$('#sideSeg button').forEach(b => b.classList.toggle('sel', b.dataset.side === id));

  const roles = S.cat.roles.filter(r => r.side === id);
  $('#roleSeg').innerHTML = roles.map(r =>
    `<button data-role="${r.id}" title="${r.note}">${r.name}</button>`).join('');
  $$('#roleSeg button').forEach(b => b.onclick = () => {
    S.role = S.cat.roles.find(r => r.id === b.dataset.role);
    $$('#roleSeg button').forEach(x => x.classList.toggle('sel', x === b));
    if (S.role.speak) { S.speakMins = S.role.speak; $('#speakMins').value = S.role.speak; }
    else { S.speakMins = S.cat.speak; $('#speakMins').value = S.cat.speak; }
    updateSelected();
  });
  updateSelected();
}

function updateSelected() {
  const box = $('#selectedBox');
  if (!S.topic) { box.hidden = true; $('#btnBegin').disabled = true; return; }

  box.hidden = false;
  $('#selectedText').textContent = S.topic.text;

  const bits = [];
  if (S.side) bits.push(S.cat.sides.find(s => s.id === S.side)?.name);
  if (S.role) bits.push(S.role.name);
  if (S.topic.info) bits.push(S.topic.info);
  $('#selectedMeta').textContent = bits.join(' · ');

  const needRole = S.cat.kind === 'debate';
  $('#btnBegin').disabled = needRole && (!S.side || !S.role);
}

/* ---------- prep ---------- */

function promptHTML() {
  const role = S.role ? `<span class="role">${S.role.name} · ${S.role.note}</span>` : '';
  if (S.cat.kind === 'word') {
    return `${role}<div style="font-size:38px;font-weight:600;letter-spacing:-.02em">${S.topic.text}</div>
      ${S.topic.twist ? `<div class="infoslide">${S.topic.twist}</div>` : ''}`;
  }
  if (S.cat.kind === 'script') {
    return `${role}${S.topic.text}
      <div class="infoslide">${S.topic.script?.register || ''}${S.topic.info ? ' · ' + S.topic.info : ''}</div>`;
  }
  const side = S.side ? S.cat.sides.find(s => s.id === S.side).name : '';
  return `${role}${S.topic.text}
    ${S.topic.info ? `<div class="infoslide">${S.topic.info}</div>` : ''}
    ${side ? `<div class="infoslide">You are speaking for the ${side}.${S.cat.poi ? ' ' + S.cat.poi : ''}</div>` : ''}`;
}

function startPrep(mins, label = 'Prep time') {
  $('#prepLabel').textContent = label;
  $('#prepPrompt').innerHTML = promptHTML();
  show('prep');
  badge('prep', 'on');

  let left = Math.round(mins * 60);
  const tick = () => {
    const el = $('#prepClock');
    el.textContent = fmtTime(Math.max(0, left));
    el.className = 'clock' + (left <= 10 ? ' warn' : '');
    if (left <= 0) { clearInterval(S.timer); chime('end'); startSpeak(); return; }
    left--;
  };
  tick();
  clearInterval(S.timer);
  S.timer = setInterval(tick, 1000);
}

/* ---------- speak ---------- */

async function startSpeak() {
  clearInterval(S.timer);

  $('#speakRoleTag').textContent = S.role ? S.role.name
    : (S.cat.kind === 'word' ? 'one minute' : S.cat.name);
  $('#speakTopicTag').textContent = S.topic.text;

  const sp = $('#scriptPane');
  if (S.cat.kind === 'script' && S.topic.script) {
    sp.hidden = false;
    sp.textContent = S.topic.script.text;
  } else sp.hidden = true;

  $('#liveTranscript').innerHTML = '<span class="placeholder">Listening…</span>';
  $('#fillerNum').textContent = '0';
  $('#wpmNum').textContent = '0';
  $('#pauseNum').textContent = '0';
  show('speak');

  S.audio = new AudioEngine();
  S.speech = new SpeechEngine();

  try { await S.audio.start(); }
  catch (e) {
    alert('Microphone access is required.\n\n' + e.message);
    show('setup'); badge('ready'); return;
  }

  badge('recording', 'rec');

  let peakDb = -60;
  S.audio.onFrame = f => {
    const norm = Math.max(0, Math.min(1, (f.db + 60) / 55));
    $('#volBar').style.width = (norm * 100) + '%';
    $('#volNum').textContent = f.db > -99 ? `${f.db.toFixed(0)} dB` : '-- dB';
    if (f.f0) {
      $('#pitchNum').textContent = `${Math.round(f.f0)} Hz`;
      $('#pitchBar').style.width = Math.max(0, Math.min(100, ((f.f0 - 70) / 280) * 100)) + '%';
    }
    if (f.db > peakDb) peakDb = f.db;
  };

  const started = S.speech.start();
  S.speech.onUpdate = (finalText, interim) => {
    const words = tokenise(finalText).filter(t => !t.punct);
    const fills = findFillers(words.map((w, i) => ({ ...w, t0: i * 0.4, t1: i * 0.4 + 0.3, segEnd: 1e9 })));
    $('#fillerNum').textContent = fills.length;

    const fillerSet = new Set();
    for (const f of fills) for (let k = 0; k < f.n; k++) fillerSet.add(f.i + k);
    const marked = words.map((w, i) =>
      fillerSet.has(i) ? `<span class="filler">${w.raw}</span>` : w.raw).join(' ');

    $('#liveTranscript').innerHTML = marked +
      (interim ? ` <span class="interim">${interim}</span>` : '');
    $('#liveTranscript').scrollTop = $('#liveTranscript').scrollHeight;
  };

  if (!started) {
    $('#liveTranscript').innerHTML =
      '<span class="placeholder">Speech recognition unavailable in this browser. Audio analysis still works; transcript and content scoring will not. Try Chrome or Edge.</span>';
  }

  const target = S.speakMins * 60;
  let el = 0;

  /* POIs, debate only, and never on a whip or reply speech where the floor is
     closed in real rounds. */
  S.poi = null;
  const whipOrReply = /^(gw|ow|p3|o3|pr|or)$/.test(S.role?.id || '');
  if (S.cat.kind === 'debate' && !whipOrReply && target >= 180) {
    S.poi = new POIRunner({
      motion: S.topic.text,
      durationSec: target,
      protectedSec: 60,
      elapsed: () => el,
      onOffer: entry => {
        $('#poiText').textContent = entry.text;
        $('#poiCard').hidden = false;
        let left = 8;
        $('#poiTimer').textContent = left;
        clearInterval(S.poiTimer);
        S.poiTimer = setInterval(() => {
          left--;
          $('#poiTimer').textContent = Math.max(0, left);
          if (left <= 0) clearInterval(S.poiTimer);
        }, 1000);
      },
      onResolve: () => {
        clearInterval(S.poiTimer);
        $('#poiCard').hidden = true;
      }
    });
    S.poi.start();
  }

  const tick = () => {
    el++;
    const c = $('#speakClock');
    c.textContent = fmtTime(el);
    c.className = 'clock live' + (el > target ? ' over' : el > target - 30 ? ' warn' : '');
    if (el === target) chime('end');
    if (el === Math.round(target * 0.5)) chime('half');

    const frames = S.audio.frames;
    const wordCount = tokenise(S.speech.fullText()).filter(t => !t.punct).length;
    $('#wpmNum').textContent = el > 3 ? Math.round(wordCount / (el / 60)) : 0;
    $('#pauseNum').textContent = findPauses(frames).length;

    if (el > target + 60) finishSpeak();  // hard stop a minute over
  };
  clearInterval(S.timer);
  S.timer = setInterval(tick, 1000);
}

async function finishSpeak() {
  clearInterval(S.timer);
  clearInterval(S.poiTimer);
  $('#poiCard').hidden = true;
  badge('analysing', 'on');

  const poiStats = S.poi ? S.poi.stop() : null;
  const audioRes = await S.audio.stop();
  const speechRes = S.speech.stop();
  S.frames = audioRes.frames;

  const isDebate = S.cat.kind === 'debate';
  const opponentText = S.history.filter(h => h.who === 'opponent').map(h => h.text).join(' ');

  const analysis = analyseAll(audioRes.frames, speechRes, audioRes.duration, {
    targetDuration: S.speakMins * 60,
    expectRebuttal: isDebate && S.round > 1,
    opponentText: opponentText || null,
    scriptText: S.cat.kind === 'script' ? S.topic.script?.text : null,
    targetWpm: S.cat.kind === 'script' ? [120, 155] : [125, 165]
  });

  const session = {
    analysis,
    frames: audioRes.frames,
    audioURL: audioRes.audioURL,
    categoryName: S.cat.name,
    categoryId: S.cat.id,
    topic: S.topic.text,
    round: S.round,
    poi: poiStats,
    reading: analysis.reading
  };

  S.speeches.push(session);
  S.history.push({ who: 'you', text: analysis.text });

  if (isDebate && analysis.text.split(/\s+/).length > 20) {
    show('exchange');
    badge('opponent', 'on');
    runRebuttal();
  } else {
    await finishSession(session);
  }
}

async function finishSession(session) {
  badge('scoring', 'on');

  // an AI critique only makes sense where the argument is yours
  if (S.cat.kind !== 'script' && session.analysis.text.split(/\s+/).length > 40) {
    session.critique = await getContentCritique({
      motion: S.topic.text,
      transcript: session.analysis.text,
      category: S.cat.name
    });
  }

  // a debate round is several speeches; hand the report the whole set
  if (S.speeches.length > 1) session.speeches = S.speeches;

  // POIs are logged per speech, so roll the round up for the report
  if (S.speeches.length > 1) {
    const all = S.speeches.map(s => s.poi).filter(Boolean);
    if (all.length) {
      session.poi = {
        offered: all.reduce((a, p) => a + p.offered, 0),
        taken: all.reduce((a, p) => a + p.taken, 0),
        log: all.flatMap(p => p.log)
      };
    }
  }

  // record first, so progressFor sees this run as the latest and compares it
  // against the ones before it
  recordSession(session);
  session.progress = progressFor(loadHistory(), session.categoryId);

  renderReport($('#reportBody'), session);
  show('report');
  badge('done');
}

/* ---------- debate exchange ---------- */

async function runRebuttal() {
  const card = $('#rebuttalCard');
  card.innerHTML = '<div class="thinking">Building a case against you…</div>';
  $('#exchangeHint').textContent = '';

  const { text, source } = await getRebuttal({
    motion: S.topic.text,
    userSide: S.side,
    userRole: S.role?.name,
    transcript: S.history[S.history.length - 1].text,
    round: S.round,
    history: S.history.slice(0, -1),
    format: S.cat.name
  });

  S.history.push({ who: 'opponent', text });

  card.innerHTML = text
    .split(/\n\n+/)
    .map(p => {
      const m = p.match(/^(OPENING|CLASH ?\d*|WEIGHING|WHAT IS MISSING|CLOSING)\n?/i);
      if (m) return `<h4>${m[1]}</h4>${p.slice(m[0].length).trim()}`;
      return p;
    })
    .join('\n\n');

  $('#exchangeHint').textContent = source === 'model'
    ? 'Generated by Claude against your actual speech.'
    : 'Offline opponent. Add an API key in settings for a sharper one.';

  badge('your turn', 'on');
  if (OPTS.tts) speakAloud(text);
}

function speakAloud(text) {
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/^(OPENING|CLASH ?\d*|WEIGHING|WHAT IS MISSING|CLOSING)$/gim, ''));
    u.rate = 1.02; u.pitch = 0.95;
    speechSynthesis.speak(u);
  } catch {}
}

function nextRound(withPrep) {
  speechSynthesis?.cancel();
  S.round++;
  // rebuttal speeches are shorter than the constructive
  S.speakMins = Math.max(2, Math.round(S.cat.speak * 0.6));
  if (withPrep) startPrep(1, `Prep · round ${S.round}`);
  else startSpeak();
}

/* ---------- settings ---------- */

function openSettings() {
  $('#apiKey').value = localStorage.getItem('rostrum.key') || '';
  $('#optTTS').checked = OPTS.tts;
  $('#optBeep').checked = OPTS.beep;
  $('#settingsModal').hidden = false;
}

function saveSettings() {
  const k = $('#apiKey').value.trim();
  if (k) localStorage.setItem('rostrum.key', k);
  else localStorage.removeItem('rostrum.key');
  OPTS.tts = $('#optTTS').checked;
  OPTS.beep = $('#optBeep').checked;
  localStorage.setItem('rostrum.tts', OPTS.tts ? '1' : '0');
  localStorage.setItem('rostrum.beep', OPTS.beep ? '1' : '0');
  $('#settingsModal').hidden = true;
}

/* ---------- custom topic / script import ---------- */

function useCustom() {
  const v = $('#customTopic').value.trim();
  if (!v) return;

  if (S.cat.kind === 'script') {
    // multi-line input is treated as a script body, first line as the title
    const lines = v.split('\n');
    const title = lines.length > 1 ? lines[0].trim() : 'Untitled script';
    const body = lines.length > 1 ? lines.slice(1).join('\n').trim() : v;
    const script = { id: 'c' + Date.now(), title, register: 'Yours', tags: ['mine'],
                     note: 'Imported by you.', text: body };
    const all = customScripts(); all.push(script);
    localStorage.setItem('rostrum.scripts', JSON.stringify(all));
    pickTopic({ text: title, tags: ['mine'], info: 'Imported by you.', script });
    $('#customTopic').value = '';
    renderTopics();
    return;
  }

  pickTopic({ text: v, tags: ['custom'] });
  $('#customTopic').value = '';
}

/* ---------- wiring ---------- */

function randomTopic() {
  const pool = topicPool().filter(t => S.filter === 'all' || (t.tags || []).includes(S.filter));
  if (!pool.length) return;
  const t = { ...pool[Math.floor(Math.random() * pool.length)] };
  if (S.cat.kind === 'word' && Math.random() < 0.35) {
    t.twist = WORD_TWISTS[Math.floor(Math.random() * WORD_TWISTS.length)];
  }
  pickTopic(t);
}

function init() {
  renderHome();

  $('#brandHome').onclick = () => { cleanup(); show('home'); badge('ready'); };
  $('#btnSettings').onclick = openSettings;
  $('#btnSaveSettings').onclick = saveSettings;
  $('#btnCloseSettings').onclick = () => $('#settingsModal').hidden = true;

  $$('[data-back]').forEach(b => b.onclick = () => show(b.dataset.back));

  $('#btnRandomTopic').onclick = randomTopic;
  $('#btnUseCustom').onclick = useCustom;
  $('#customTopic').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); useCustom(); } };
  $('#filterSelect').onchange = e => { S.filter = e.target.value; renderTopics(); };

  $('#btnRandomSide').onclick = () => {
    const s = S.cat.sides[Math.floor(Math.random() * S.cat.sides.length)];
    pickSide(s.id);
    const roles = S.cat.roles.filter(r => r.side === s.id);
    const r = roles[Math.floor(Math.random() * roles.length)];
    $$('#roleSeg button').find(b => b.dataset.role === r.id)?.click();
  };

  $('#prepMins').onchange = e => S.prepMins = Math.max(0, +e.target.value || 0);
  $('#speakMins').onchange = e => S.speakMins = Math.max(0.5, +e.target.value || 1);

  $('#btnBegin').onclick = () => {
    if (S.prepMins <= 0) startSpeak(); else startPrep(S.prepMins);
  };

  $('#btnSkipPrep').onclick = () => { clearInterval(S.timer); startSpeak(); };
  $('#btnAbortPrep').onclick = () => { clearInterval(S.timer); show('setup'); badge('ready'); };
  $('#btnStopSpeak').onclick = finishSpeak;
  $('#btnAbortSpeak').onclick = async () => {
    clearInterval(S.timer);
    await S.audio?.stop(); S.speech?.stop();
    show('setup'); badge('ready');
  };

  $('#btnRespond').onclick = () => nextRound(true);
  $('#btnSpeakNow').onclick = () => nextRound(false);
  $('#btnEndRound').onclick = () => {
    speechSynthesis?.cancel();
    finishSession(S.speeches[S.speeches.length - 1]);
  };
  $('#btnReadAloud').onclick = () => {
    const last = S.history.filter(h => h.who === 'opponent').slice(-1)[0];
    if (last) speakAloud(last.text);
  };

  $('#btnTakePOI').onclick = () => S.poi?.take();
  $('#btnDeclinePOI').onclick = () => S.poi?.decline();

  const openProgress = () => { renderProgress($('#progressBody')); show('progress'); };
  $('#btnNavProgress').onclick = openProgress;
  $('#btnProgress').onclick = openProgress;

  $('#btnExportCSV').onclick = () => {
    const blob = exportHistory();
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `rostrum-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  $('#btnClearHistory').onclick = () => {
    const n = loadHistory().length;
    if (!n) return;
    if (confirm(`Delete all ${n} recorded sessions? This cannot be undone.`)) {
      clearHistory();
      renderProgress($('#progressBody'));
    }
  };

  $('#btnAgain').onclick = () => {
    S.round = 1; S.history = []; S.speeches = [];
    S.speakMins = S.role?.speak || S.cat.speak;
    openSetup(S.cat);
  };
  $('#btnHome').onclick = () => { cleanup(); show('home'); badge('ready'); };

  AudioEngine.permissionState().then(st => {
    const note = $('#micNote');
    if (st === 'unsupported') {
      note.textContent = 'This browser does not expose microphone access, so recording will not work. Chrome, Edge or Safari will.';
    } else if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) {
      note.textContent = 'Heads up: this browser has no speech recognition, so you will get pitch, loudness and pause analysis but no transcript or content score. Chrome or Edge gives you everything.';
    } else {
      note.textContent = 'Everything runs locally in this browser. Audio is never uploaded. An API key (optional, in settings) is used only to generate the debate opponent and content critique.';
    }
  });
}

function cleanup() {
  clearInterval(S.timer);
  clearInterval(S.poiTimer);
  try { S.poi?.stop(); } catch {}
  S.poi = null;
  const pc = document.querySelector('#poiCard');
  if (pc) pc.hidden = true;
  try { S.audio?.stop(); } catch {}
  try { S.speech?.stop(); } catch {}
  try { speechSynthesis?.cancel(); } catch {}
  S.round = 1; S.history = []; S.speeches = [];
}

document.addEventListener('DOMContentLoaded', init);
