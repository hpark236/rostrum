/* Audio front end.

   Pulls a frame every ~45ms from the live mic and records, per frame:
     t        seconds since start
     rms      linear amplitude
     db       dBFS (negative; -100 is the floor)
     f0       fundamental frequency in Hz, or 0 if unvoiced
     clarity  0..1 confidence in that f0
     centroid spectral centroid in Hz (brightness / articulation crispness)
     voiced   boolean

   Pitch is autocorrelation with parabolic peak interpolation. The lag search is
   clamped to 60-450Hz so the inner loop stays cheap enough to run in realtime. */

const F0_MIN = 60;
const F0_MAX = 450;
const FRAME_MS = 45;
const SILENCE_DB = -48;      // below this we call it silence
const CLARITY_MIN = 0.30;    // below this the f0 estimate is noise

class AudioEngine {
  constructor() {
    this.frames = [];
    this.running = false;
    this.ctx = null;
    this.stream = null;
    this.analyser = null;
    this.recorder = null;
    this.chunks = [];
    this.t0 = 0;
    this.onFrame = null;
    this.audioURL = null;
  }

  static async permissionState() {
    if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
    try {
      const s = await navigator.permissions?.query({ name: 'microphone' });
      return s?.state || 'unknown';
    } catch { return 'unknown'; }
  }

  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,   // these all colour the signal we want to measure
        noiseSuppression: false,
        autoGainControl: false
      }
    });

    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') await this.ctx.resume();

    const src = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0;
    src.connect(this.analyser);

    this.buf = new Float32Array(this.analyser.fftSize);
    this.spec = new Uint8Array(this.analyser.frequencyBinCount);

    // Keep an audio file for playback. Not all browsers agree on codec, so
    // failure here is non-fatal.
    try {
      this.recorder = new MediaRecorder(this.stream);
      this.chunks = [];
      this.recorder.ondataavailable = e => { if (e.data.size) this.chunks.push(e.data); };
      this.recorder.start();
    } catch { this.recorder = null; }

    this.frames = [];
    this.running = true;
    this.t0 = performance.now();
    this._tick = this._tick.bind(this);
    this._timer = setInterval(this._tick, FRAME_MS);
  }

  _tick() {
    if (!this.running) return;
    const t = (performance.now() - this.t0) / 1000;

    this.analyser.getFloatTimeDomainData(this.buf);
    this.analyser.getByteFrequencyData(this.spec);

    // amplitude
    let sum = 0;
    for (let i = 0; i < this.buf.length; i++) sum += this.buf[i] * this.buf[i];
    const rms = Math.sqrt(sum / this.buf.length);
    const db = rms > 1e-7 ? 20 * Math.log10(rms) : -100;

    // spectral centroid
    let num = 0, den = 0;
    const binHz = this.ctx.sampleRate / this.analyser.fftSize;
    for (let i = 1; i < this.spec.length; i++) {
      const m = this.spec[i] / 255;
      num += m * i * binHz;
      den += m;
    }
    const centroid = den > 0.001 ? num / den : 0;

    let f0 = 0, clarity = 0;
    if (db > SILENCE_DB) {
      const p = this._pitch(this.buf, this.ctx.sampleRate);
      f0 = p.f0; clarity = p.clarity;
    }

    const voiced = db > SILENCE_DB && f0 > 0;
    const frame = { t, rms, db, f0, clarity, centroid, voiced };
    this.frames.push(frame);
    if (this.onFrame) this.onFrame(frame);
  }

  /* Normalised autocorrelation over the plausible speech range. */
  _pitch(buf, sr) {
    const n = buf.length;
    const minLag = Math.floor(sr / F0_MAX);
    const maxLag = Math.min(Math.floor(sr / F0_MIN), n - 1);

    // energy at zero lag, for normalisation
    let e0 = 0;
    for (let i = 0; i < n; i++) e0 += buf[i] * buf[i];
    if (e0 < 1e-9) return { f0: 0, clarity: 0 };

    let bestLag = -1, bestVal = 0;
    let prev = 0, rising = false;

    for (let lag = minLag; lag <= maxLag; lag++) {
      let s = 0;
      // stride 2: halves the cost, negligible accuracy loss at speech rates
      for (let i = 0; i < n - lag; i += 2) s += buf[i] * buf[i + lag];
      const v = s / (e0 / 2);

      // only accept a peak after the function has started climbing again,
      // which avoids locking onto the trivial peak near zero lag
      if (!rising && v < prev) rising = true;
      if (rising && v > bestVal) { bestVal = v; bestLag = lag; }
      prev = v;
    }

    if (bestLag < 0 || bestVal < CLARITY_MIN) return { f0: 0, clarity: bestVal };

    // parabolic interpolation around the peak for sub-sample resolution
    let lag = bestLag;
    if (bestLag > minLag && bestLag < maxLag) {
      const y = l => {
        let s = 0;
        for (let i = 0; i < n - l; i += 2) s += buf[i] * buf[i + l];
        return s / (e0 / 2);
      };
      const y1 = y(bestLag - 1), y2 = bestVal, y3 = y(bestLag + 1);
      const denom = y1 + y3 - 2 * y2;
      if (Math.abs(denom) > 1e-9) lag = bestLag - (y3 - y1) / (2 * denom);
    }

    const f0 = sr / lag;
    if (f0 < F0_MIN || f0 > F0_MAX) return { f0: 0, clarity: bestVal };
    return { f0, clarity: bestVal };
  }

  async stop() {
    this.running = false;
    clearInterval(this._timer);

    if (this.recorder && this.recorder.state !== 'inactive') {
      await new Promise(res => {
        this.recorder.onstop = res;
        this.recorder.stop();
      });
      if (this.chunks.length) {
        this.audioURL = URL.createObjectURL(new Blob(this.chunks, { type: this.chunks[0].type }));
      }
    }

    this.stream?.getTracks().forEach(t => t.stop());
    await this.ctx?.close().catch(() => {});

    return {
      frames: this.frames,
      duration: this.frames.length ? this.frames[this.frames.length - 1].t : 0,
      audioURL: this.audioURL,
      sampleRate: 1000 / FRAME_MS
    };
  }
}

/* ---- helpers shared with the analysis layer ---- */

/* Hz to semitones relative to a reference. Perceptual pitch distance is
   logarithmic, so all variation stats are computed in this space, not in Hz. */
function toSemitones(hz, ref) {
  if (!hz || !ref) return 0;
  return 12 * Math.log2(hz / ref);
}

function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function mean(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}

function stdev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((a, b) => a + (b - m) ** 2, 0) / (arr.length - 1));
}

function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const i = Math.min(s.length - 1, Math.max(0, Math.round((p / 100) * (s.length - 1))));
  return s[i];
}

/* Least-squares slope of y over x. Used for intonation contours. */
function slope(xs, ys) {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = mean(xs), my = mean(ys);
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den < 1e-9 ? 0 : num / den;
}
