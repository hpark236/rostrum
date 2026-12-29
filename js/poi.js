/* Points of information.

   In BP and WSDC the opposing bench may offer a POI in the protected middle of
   your speech. Handling one is a real skill: you have to break your own flow,
   answer in fifteen seconds, and get back to where you were. Practising without
   them trains a speech that falls apart the first time someone stands up.

   POIs must appear instantly, so they are built locally from a template bank
   seeded with terms lifted from the motion. No network round trip mid-speech. */

const POI_TEMPLATES = [
  'Would you accept that your mechanism does nothing about {X}?',
  'If {X} is the real problem, why does your model not address it directly?',
  'How do you respond to the fact that this has already been tried and failed?',
  'Who exactly pays for this, and what happens when they refuse?',
  'Is your case not simply assuming the outcome you want to prove?',
  'What is your threshold? At what point would you concede this does not work?',
  'Does that not cut against your own second argument?',
  'You have given us a principle. Where is the evidence?',
  'On your own analysis, would the worst off not be harmed first?',
  'How is that different from the status quo?',
  'Would you accept that the burden here is yours, not ours?',
  'What stops the first actor who defects from profiting?',
  'You said {X}. Can you give us one concrete example?',
  'Is that a claim about what should happen, or what will happen?',
  'Does your model survive a hostile government implementing it?',
  'What is the comparative? Better than what?'
];

const POI_STOPWORDS = new Set([
  'this','that','house','would','believes','regrets','supports','should','the','a','an','and',
  'or','of','to','in','on','for','with','as','be','is','are','all','its','their','th','thb',
  'thw','thr','ths','tb','be','than','from','into','over','under'
]);

function poiPool(motion, transcript = '') {
  const terms = [...new Set(
    tokenise(motion + ' ' + transcript)
      .filter(t => !t.punct && t.norm.length > 4 && !POI_STOPWORDS.has(t.norm))
      .map(t => t.norm)
  )];

  const pool = POI_TEMPLATES.map(tpl => {
    if (!tpl.includes('{X}')) return tpl;
    if (!terms.length) return tpl.replace('{X}', 'the core harm');
    return tpl.replace('{X}', terms[Math.floor(Math.random() * terms.length)]);
  });

  // shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

class POIRunner {
  /* opts: { motion, transcriptFn, durationSec, protectedSec, onOffer, onResolve } */
  constructor(opts) {
    this.o = opts;
    this.pool = poiPool(opts.motion);
    this.log = [];        // { t, text, taken }
    this.timers = [];
    this.active = null;
    this.idx = 0;
  }

  start() {
    const dur = this.o.durationSec;
    const guard = this.o.protectedSec ?? 60;      // no POIs in the first or last minute
    const open = dur - guard * 2;
    if (open < 45) return;                         // speech too short to bother

    // two to four offers, spread across the open window with jitter
    const n = Math.min(4, Math.max(2, Math.round(open / 90)));
    for (let i = 0; i < n; i++) {
      const frac = (i + 0.5) / n;
      const jitter = (Math.random() - 0.5) * (open / n) * 0.55;
      const at = Math.round(guard + open * frac + jitter);
      this.timers.push(setTimeout(() => this.offer(), at * 1000));
    }
  }

  offer() {
    if (this.active) return;
    const text = this.pool[this.idx++ % this.pool.length];
    const entry = { t: Date.now(), text, taken: false, offeredAt: this.o.elapsed?.() ?? null };
    this.active = entry;
    this.log.push(entry);
    this.o.onOffer?.(entry);

    // an unanswered POI is withdrawn after eight seconds, as in a real round
    this.timers.push(setTimeout(() => {
      if (this.active === entry) { this.active = null; this.o.onResolve?.(entry, false); }
    }, 8000));
  }

  take() {
    if (!this.active) return;
    const e = this.active;
    e.taken = true;
    this.active = null;
    this.o.onResolve?.(e, true);
  }

  decline() {
    if (!this.active) return;
    const e = this.active;
    this.active = null;
    this.o.onResolve?.(e, false);
  }

  stop() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.active = null;
    return {
      offered: this.log.length,
      taken: this.log.filter(p => p.taken).length,
      log: this.log
    };
  }
}

/* Judging note used in the report. Taking one or two is the convention: none
   reads as evasive, more than two costs you your own material. */
function poiVerdict(stats) {
  if (!stats || !stats.offered) return null;
  const { offered, taken } = stats;
  if (taken === 0) return { cls: 'neg', text: `You were offered ${offered} point${offered > 1 ? 's' : ''} of information and took none. Refusing every POI reads as evasive and most judges mark it down. Take one.` };
  if (taken > 2) return { cls: 'tip', text: `You took ${taken} of ${offered} POIs. That is generous. Every one you accept costs you roughly thirty seconds of your own material, so two is usually the ceiling.` };
  return { cls: 'pos', text: `You took ${taken} of ${offered} POIs. That is the right engagement: it shows confidence without surrendering your structure.` };
}
