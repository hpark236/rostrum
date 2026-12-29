/* The opponent.

   Two paths. If an API key is configured, we ask Claude for a real rebuttal
   that responds to what you actually said. If not, the offline engine below
   builds one from your transcript: it pulls out your load-bearing sentences,
   works out which argumentative frames you leaned on, and attacks those. It is
   not as sharp as the model, but it is genuinely responsive and it works on a
   plane. */

const CLASH_FRAMES = {
  rights: {
    cues: ['right','rights','freedom','liberty','autonomy','consent','choice','dignity','privacy'],
    lines: [
      'You have framed this as a question of individual rights, but rights do not exist in a vacuum. Every right you assert here imposes a corresponding duty on someone else, and you have not told us who carries it.',
      'The problem with leading on autonomy is that it proves too much. The same reasoning would license outcomes you would not accept, and once you concede that the principle has limits, we are arguing about where the line sits, which is our ground, not yours.'
    ]
  },
  harm: {
    cues: ['harm','danger','risk','safety','suffer','damage','hurt','victim','abuse','death','violence'],
    lines: [
      'You have described a harm without telling us how likely it is or how many people it reaches. Vividness is not magnitude. We need the scale before we can weigh it against what your proposal costs.',
      'The harms you identify are real, and they are also present under your own model. You have shown us a problem. You have not shown us that your mechanism is the thing that solves it.'
    ]
  },
  economy: {
    cues: ['cost','economy','market','money','tax','growth','invest','profit','wage','price','fund','budget','capital'],
    lines: [
      'The economic case assumes the money appears from somewhere and that behaviour stays constant. Neither holds. Once you account for how the actors in this system actually respond, the projected benefit shrinks considerably.',
      'You are comparing your proposal to nothing. The correct comparison is to the next best use of the same resource, and on that comparison this is not obviously the right place to spend it.'
    ]
  },
  practicality: {
    cues: ['implement','enforce','practical','work','feasible','policy','regulate','system','process','administer'],
    lines: [
      'Everything you have described is a statement of intent, not a mechanism. Who enforces this, with what powers, funded how, and what happens on the day someone simply refuses to comply?',
      'Policies do not run on the assumptions of the people who design them. Once this meets an under-resourced institution with competing priorities, the version that gets delivered looks nothing like the version you have defended.'
    ]
  },
  minority: {
    cues: ['minority','vulnerable','poor','marginal','discriminat','inequality','disadvantag','women','worker','community'],
    lines: [
      'You claim to be protecting the worst off, but you have analysed this from the perspective of the median case. The people at the sharp end have the least capacity to absorb disruption, and your proposal disrupts most.',
      'Speaking for a group is not the same as delivering for them. Show us the causal chain from your policy to a material improvement in the life of the specific person you named.'
    ]
  },
  precedent: {
    cues: ['precedent','slippery','future','norm','erode','set a','once we','open the door','long term'],
    lines: [
      'The precedent argument cuts against you. You are asking us to accept an expansion of power on the assumption it stays narrow, and the historical record on that assumption is poor.',
      'You have treated this as a one-off decision. It is not. It is a rule, and it will be applied by people with worse motives than yours, in circumstances you have not imagined.'
    ]
  },
  legitimacy: {
    cues: ['democra','legitima','mandate','vote','elect','public','consent','accountab','representa'],
    lines: [
      'Legitimacy is not a formality you clear on the way to the outcome you wanted. If the process you describe produces a result the affected population rejects, you have not solved the problem, you have relocated it.',
      'You want the authority of a democratic mandate while insulating this decision from democratic revision. You cannot have both.'
    ]
  },
  tech: {
    cues: ['technology','ai','data','digital','algorithm','innovat','research','science','platform','automat'],
    lines: [
      'The technology argument rests on a forecast, and forecasts in this domain have been consistently wrong in the optimistic direction. Build your case on the capability that exists, not the one you are hoping for.',
      'You have treated the technology as neutral and the governance as solvable later. That is exactly backwards. The governance is the hard part, and postponing it is how we ended up here.'
    ]
  },
  international: {
    cues: ['international','global','state','nation','sovereign','world','foreign','treaty','border','war','conflict'],
    lines: [
      'This depends on cooperation between actors with structurally opposed interests. Absent an enforcement mechanism, the first defector profits and the arrangement unwinds. Tell us what stops that.',
      'You are describing what states should do. We are asking what they will do, given the incentives they actually face. The gap between those two is where your case fails.'
    ]
  },
  evidence: {
    cues: ['study','research','data','evidence','statistic','percent','shown','proven','report','survey'],
    lines: [
      'You have cited an outcome without the counterfactual. Something improved, but you have not shown it improved because of the intervention rather than alongside it.',
      'One case is not a trend, and the case you chose is the one most favourable to you. What does the rest of the distribution look like?'
    ]
  }
};

const GENERIC_CLOSERS = [
  'So the question in this round is narrow. You have told us what you want. We are still waiting to hear how it happens, who pays for it, and what you say to the people it goes wrong for.',
  'On balance, we are asked to accept a certain cost for a speculative benefit, on a mechanism that has not been explained. That is not a case. That is a hope with a structure around it.',
  'Even taking your best material at its highest, it does not reach the threshold this motion requires. Ours does not have to be perfect. It only has to be better than what you have offered.'
];

/* Pull the sentences that are doing argumentative work. */
function extractClaims(text, max = 3) {
  const rawSents = text.split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => s.split(/\s+/).length >= 7);

  // if recognition gave us no punctuation, chunk into pseudo-sentences
  let sents = rawSents;
  if (sents.length < 2) {
    const w = text.split(/\s+/);
    sents = [];
    for (let i = 0; i < w.length; i += 22) sents.push(w.slice(i, i + 22).join(' '));
    sents = sents.filter(s => s.split(/\s+/).length >= 8);
  }

  const scored = sents.map(s => {
    const l = ' ' + s.toLowerCase() + ' ';
    let score = 0;
    score += countMarkers(l, MARKERS.claim) * 3.0;
    score += countMarkers(l, MARKERS.warrant) * 2.0;
    score += countMarkers(l, MARKERS.impact) * 2.5;
    score += countMarkers(l, MARKERS.evidence) * 1.5;
    score += Math.min(2, s.split(/\s+/).length / 18);
    score -= countMarkers(l, MARKERS.hedge) * 0.8;
    return { s, score };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, max).map(x => x.s);
}

function detectFrames(text, max = 3) {
  const l = text.toLowerCase();
  const scored = Object.entries(CLASH_FRAMES).map(([k, v]) => {
    let n = 0;
    for (const cue of v.cues) {
      let i = 0;
      while ((i = l.indexOf(cue, i)) !== -1) { n++; i += cue.length; }
    }
    return { k, n, v };
  }).filter(x => x.n > 0).sort((a, b) => b.n - a.n);

  if (!scored.length) return [CLASH_FRAMES.practicality, CLASH_FRAMES.harm].map((v, i) => ({ k: i, v, n: 0 }));
  return scored.slice(0, max);
}

function shorten(s, n = 26) {
  const w = s.trim().split(/\s+/);
  return w.length <= n ? s.trim() : w.slice(0, n).join(' ') + '…';
}

/* Offline rebuttal builder. */
function localRebuttal({ motion, userSide, transcript, round }) {
  const claims = extractClaims(transcript, 3);
  const frames = detectFrames(transcript, claims.length || 2);
  const oppName = userSide === 'gov' || userSide === 'prop' ? 'Opposition' : 'Government';

  const out = [];
  out.push(`OPENING\nWe are opposing on ${motion}. My opponent has spoken for ${round > 1 ? 'a second time' : 'the first time'}, and the case has three load-bearing pieces. I am going to take each one, and then tell you why the round does not turn on any of them.`);

  if (!claims.length) {
    out.push(`CLASH\nI could not identify a developed argument in that speech. There were assertions, but an assertion is a claim without a warrant, and this House cannot weigh what has not been explained. Until we hear a mechanism, there is nothing here to answer.`);
  } else {
    claims.forEach((c, i) => {
      const frame = frames[i % frames.length].v;
      const line = frame.lines[Math.floor(Math.random() * frame.lines.length)];
      out.push(`CLASH ${i + 1}\nYou told us: "${shorten(c)}"\n\n${line}`);
    });
  }

  const l = transcript.toLowerCase();
  const gaps = [];
  if (countMarkers(' ' + l + ' ', MARKERS.evidence) < 2) gaps.push('no evidence beyond assertion');
  if (countMarkers(' ' + l + ' ', MARKERS.weigh) < 1) gaps.push('no comparative, so nothing is weighed against anything');
  if (countMarkers(' ' + l + ' ', MARKERS.impact) < 1) gaps.push('no impact analysis, so we do not know why any of it matters');
  if (gaps.length) {
    out.push(`WHAT IS MISSING\nThree things absent from that speech: ${gaps.join('; ')}. Those are not stylistic complaints. They are the parts of an argument that make it weighable.`);
  }

  out.push(`CLOSING\n${GENERIC_CLOSERS[Math.floor(Math.random() * GENERIC_CLOSERS.length)]}`);
  return out.join('\n\n');
}

/* ---- model-backed path ---- */

function buildPrompt({ motion, userSide, userRole, transcript, round, history, format }) {
  const oppSide = (userSide === 'gov' || userSide === 'prop') ? 'Opposition' : 'Government/Proposition';
  const prior = history?.length
    ? '\n\nEarlier in this round:\n' + history.map((h, i) =>
        `[Speech ${i + 1} — ${h.who}] ${h.text.slice(0, 1200)}`).join('\n\n')
    : '';

  return `You are an experienced competitive debater speaking for the ${oppSide} in a ${format} round.

MOTION: ${motion}
The other speaker is on ${userSide === 'gov' || userSide === 'prop' ? 'Government/Proposition' : 'Opposition'}${userRole ? ` (${userRole})` : ''}. This is speech ${round} of the exchange.${prior}

Here is what they just said, as an automatic transcript. It will contain recognition errors and no punctuation. Read through the errors to the argument underneath; never comment on transcription quality.

"""
${transcript}
"""

Deliver a rebuttal speech. Requirements:
- Quote or closely paraphrase at least two specific things they actually said, and answer those. Do not rebut a generic version of their side.
- Attack the warrant or the mechanism, not just the conclusion.
- Include comparative weighing: say why your material outweighs theirs, on magnitude, probability or scope.
- If they left an obvious gap, name it.
- Around 320 to 420 words. Written to be spoken aloud, not read.
- No preamble, no meta-commentary, no stage directions.

Structure it with these plain headers on their own lines: OPENING, CLASH 1, CLASH 2, WEIGHING, CLOSING.`;
}

async function modelRebuttal(args, apiKey) {
  const body = {
    model: 'claude-opus-5',
    max_tokens: 1600,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'medium' },
    messages: [{ role: 'user', content: buildPrompt(args) }]
  };

  const res = await fetch('/api/coach', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(apiKey ? { 'x-user-key': apiKey } : {})
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) throw new Error(`api ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();

  const text = (data.content || [])
    .filter(b => b.type === 'text')
    .map(b => b.text)
    .join('\n')
    .trim();

  if (!text) throw new Error('empty response');
  return text;
}

async function getRebuttal(args) {
  const key = localStorage.getItem('rostrum.key') || '';
  const hasBackend = location.protocol === 'http:' || location.protocol === 'https:';

  if (hasBackend) {
    try {
      return { text: await modelRebuttal(args, key), source: 'model' };
    } catch (e) {
      console.warn('Falling back to offline opponent:', e.message);
    }
  }
  return { text: localRebuttal(args), source: 'local' };
}

/* Optional second opinion on content, same transport. */
async function getContentCritique({ motion, transcript, category }) {
  const key = localStorage.getItem('rostrum.key') || '';
  if (location.protocol === 'file:') return null;

  const prompt = `You are a demanding speech coach. Below is an automatic transcript of a spoken ${category} on "${motion}". It has recognition errors and no punctuation; read past them and never mention them.

"""
${transcript}
"""

Give feedback on CONTENT only. Delivery is measured separately, so say nothing about pace, fillers or volume.

Return exactly this, no other text:
SCORE: <0-100>
STRONGEST: <one sentence naming the single best thing in the speech, quoting it>
WEAKEST: <one sentence naming the single biggest content failure, quoting it>
FIX: <two sentences on the highest-leverage change for next time>`;

  try {
    const res = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(key ? { 'x-user-key': key } : {}) },
      body: JSON.stringify({
        model: 'claude-opus-5',
        max_tokens: 900,
        thinking: { type: 'adaptive' },
        output_config: { effort: 'low' },
        messages: [{ role: 'user', content: prompt }]
      })
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');

    const pick = k => (text.match(new RegExp(k + ':\\s*(.+)', 'i')) || [])[1]?.trim() || null;
    const score = parseInt(pick('SCORE'), 10);
    return {
      score: Number.isFinite(score) ? score : null,
      strongest: pick('STRONGEST'),
      weakest: pick('WEAKEST'),
      fix: pick('FIX')
    };
  } catch { return null; }
}
