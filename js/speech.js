/* Speech recognition wrapper.

   The Web Speech API gives us final text segments and a confidence score, but
   no word-level timing. We stamp each segment with the wall-clock window it
   arrived in, and the analysis layer distributes words across the voiced audio
   frames inside that window. That is an approximation, but it is good enough to
   attach loudness and pitch to individual words.

   Chrome ends the session on its own after a stretch of silence, so we restart
   it transparently and keep our own clock running across restarts. */

class SpeechEngine {
  constructor() {
    this.supported = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    this.rec = null;
    this.running = false;
    this.wantRunning = false;
    this.segments = [];      // { text, confidence, start, end }
    this.interim = '';
    this.t0 = 0;
    this.lastEnd = 0;
    this.onUpdate = null;
    this.onError = null;
  }

  start(lang = 'en-GB') {
    if (!this.supported) return false;

    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.rec = new Ctor();
    this.rec.continuous = true;
    this.rec.interimResults = true;
    this.rec.maxAlternatives = 1;
    this.rec.lang = lang;

    this.segments = [];
    this.interim = '';
    this.t0 = performance.now();
    this.lastEnd = 0;
    this.running = true;
    this.wantRunning = true;

    this.rec.onresult = e => {
      const now = (performance.now() - this.t0) / 1000;
      let interim = '';

      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const alt = r[0];
        if (r.isFinal) {
          const text = alt.transcript.trim();
          if (text) {
            this.segments.push({
              text,
              confidence: typeof alt.confidence === 'number' && alt.confidence > 0
                ? alt.confidence : null,
              start: this.lastEnd,
              end: now
            });
            this.lastEnd = now;
          }
        } else {
          interim += alt.transcript;
        }
      }

      this.interim = interim;
      if (this.onUpdate) this.onUpdate(this.fullText(), interim);
    };

    this.rec.onerror = e => {
      // 'no-speech' and 'aborted' are routine; anything else is worth surfacing
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      if (this.onError) this.onError(e.error);
    };

    this.rec.onend = () => {
      this.running = false;
      if (this.wantRunning) {
        // restart without resetting our clock
        try { this.rec.start(); this.running = true; }
        catch { setTimeout(() => { if (this.wantRunning) try { this.rec.start(); } catch {} }, 220); }
      }
    };

    try { this.rec.start(); }
    catch { return false; }
    return true;
  }

  fullText() {
    return this.segments.map(s => s.text).join(' ').trim();
  }

  stop() {
    this.wantRunning = false;
    try { this.rec?.stop(); } catch {}
    this.running = false;
    return {
      segments: this.segments,
      text: this.fullText(),
      supported: this.supported
    };
  }
}

/* ---- tokenising ----
   Words keep their original form for display and a normalised form for matching. */

function tokenise(text) {
  const out = [];
  const re = /[A-Za-z0-9][A-Za-z0-9'’\-]*|[.!?,;:]/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const raw = m[0];
    const isPunct = /^[.!?,;:]$/.test(raw);
    out.push({
      raw,
      norm: isPunct ? raw : raw.toLowerCase().replace(/[’']/g, "'"),
      punct: isPunct,
      index: m.index
    });
  }
  return out;
}

/* Split into sentences on terminal punctuation. Recognition output is often
   unpunctuated, so we fall back to splitting on long pauses later. */
function sentencesFrom(tokens) {
  const out = [];
  let cur = [];
  for (const t of tokens) {
    if (t.punct) {
      if (/[.!?]/.test(t.raw) && cur.length) { out.push(cur); cur = []; }
      continue;
    }
    cur.push(t);
  }
  if (cur.length) out.push(cur);
  return out;
}
