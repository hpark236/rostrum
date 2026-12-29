/* ROSTRUM — formats, timings, filler lexicon */

const CATEGORIES = [
  {
    id: 'debate-bp', kind: 'debate', k: 'debate',
    name: 'British Parliamentary',
    desc: 'Four teams, eight speakers. You take one bench and hold it for seven minutes.',
    prep: 15, speak: 7,
    sides: [
      { id: 'gov', name: 'Government', short: 'Gov' },
      { id: 'opp', name: 'Opposition', short: 'Opp' }
    ],
    roles: [
      { id: 'pm',  side: 'gov', name: 'Prime Minister',        note: 'Define the motion, set the case.' },
      { id: 'dpm', side: 'gov', name: 'Deputy PM',             note: 'Rebuild, then extend the case.' },
      { id: 'mg',  side: 'gov', name: 'Member of Government',  note: 'Bring a new extension.' },
      { id: 'gw',  side: 'gov', name: 'Government Whip',       note: 'Summarise. No new material.' },
      { id: 'lo',  side: 'opp', name: 'Leader of Opposition',  note: 'Clash directly, then build.' },
      { id: 'dlo', side: 'opp', name: 'Deputy LO',             note: 'Rebuild, then extend.' },
      { id: 'mo',  side: 'opp', name: 'Member of Opposition',  note: 'Bring a new extension.' },
      { id: 'ow',  side: 'opp', name: 'Opposition Whip',       note: 'Summarise. No new material.' }
    ],
    poi: 'Points of information are open between 1:00 and 6:00.'
  },
  {
    id: 'debate-wsdc', kind: 'debate', k: 'debate',
    name: 'World Schools',
    desc: 'Three speakers a side, eight minutes each, then a four-minute reply.',
    prep: 15, speak: 8,
    sides: [
      { id: 'prop', name: 'Proposition', short: 'Prop' },
      { id: 'opp',  name: 'Opposition',  short: 'Opp' }
    ],
    roles: [
      { id: 'p1', side: 'prop', name: 'First Proposition',  note: 'Define, frame, deliver two substantives.' },
      { id: 'p2', side: 'prop', name: 'Second Proposition', note: 'Rebut, rebuild, add substantive.' },
      { id: 'p3', side: 'prop', name: 'Third Proposition',  note: 'Whole-round rebuttal. No new matter.' },
      { id: 'pr', side: 'prop', name: 'Proposition Reply',  note: 'Biased adjudication.', speak: 4 },
      { id: 'o1', side: 'opp',  name: 'First Opposition',   note: 'Engage the definition, then build.' },
      { id: 'o2', side: 'opp',  name: 'Second Opposition',  note: 'Rebut, rebuild, add substantive.' },
      { id: 'o3', side: 'opp',  name: 'Third Opposition',   note: 'Whole-round rebuttal. No new matter.' },
      { id: 'or', side: 'opp',  name: 'Opposition Reply',   note: 'Biased adjudication.', speak: 4 }
    ],
    poi: 'Points of information are open between 1:00 and 7:00.'
  },
  {
    id: 'discussion', kind: 'discussion', k: 'talk',
    name: 'Discussion',
    desc: 'Conversational. A belief, an idea, a person. Talk like you mean it, not like you rehearsed it.',
    prep: 0.5, speak: 3
  },
  {
    id: 'script', kind: 'script', k: 'read',
    name: 'Script reading',
    desc: 'Ten written pieces across registers, or paste your own. Delivery is the whole exercise.',
    prep: 1, speak: 3
  },
  {
    id: 'word', kind: 'word', k: 'impromptu',
    name: 'One-word prompt',
    desc: 'One word. Thirty seconds to think. One minute, no stopping.',
    prep: 0.5, speak: 1
  }
];

/* Fillers. Ordered longest-first so multi-word forms match before their parts. */
const FILLERS = [
  { p: 'you know',    t: 'crutch' },
  { p: 'i mean',      t: 'crutch' },
  { p: 'sort of',     t: 'hedge'  },
  { p: 'kind of',     t: 'hedge'  },
  { p: 'i guess',     t: 'hedge'  },
  { p: 'i think',     t: 'hedge'  },
  { p: 'or whatever', t: 'crutch' },
  { p: 'and stuff',   t: 'crutch' },
  { p: 'basically',   t: 'crutch' },
  { p: 'literally',   t: 'crutch' },
  { p: 'actually',    t: 'crutch' },
  { p: 'obviously',   t: 'crutch' },
  { p: 'honestly',    t: 'crutch' },
  { p: 'right',       t: 'tag'    },
  { p: 'okay',        t: 'tag'    },
  { p: 'so',          t: 'starter'},
  { p: 'like',        t: 'crutch' },
  { p: 'um',          t: 'vocal'  },
  { p: 'umm',         t: 'vocal'  },
  { p: 'uh',          t: 'vocal'  },
  { p: 'uhh',         t: 'vocal'  },
  { p: 'erm',         t: 'vocal'  },
  { p: 'er',          t: 'vocal'  },
  { p: 'ah',          t: 'vocal'  },
  { p: 'hmm',         t: 'vocal'  },
  { p: 'yeah',        t: 'tag'    }
];

/* Words that are only fillers in certain positions. "So" starting a sentence is a
   filler; "so" inside a clause is doing real work. Same for "right" and "okay". */
const POSITIONAL_FILLERS = new Set(['so', 'right', 'okay', 'yeah', 'like', 'actually', 'basically']);

/* Rhetorical / structural markers used by the content scorer. */
const MARKERS = {
  signpost:   ['first','firstly','second','secondly','third','thirdly','finally','to begin',
               'my first','my second','my third','next','in summary','to conclude','lastly',
               'the first thing','on to','turning to','which brings me to'],
  claim:      ['i argue','we argue','my case is','the motion','we propose','we oppose','i contend',
               'our position','the point is','i submit','we believe'],
  warrant:    ['because','since','the reason','this is why','which means','therefore','as a result',
               'consequently','it follows','this leads to','due to'],
  impact:     ['matters because','the impact','which is why it matters','ultimately','at stake',
               'the consequence','this harms','this benefits','the effect'],
  evidence:   ['for example','for instance','in ','study','research','data','statistics','percent',
               'according to','the case of','look at','consider','evidence','survey','report'],
  weigh:      ['even if','more important','outweighs','compared to','on balance','the bigger',
               'more likely','at worst','at best','magnitude','probability','worse than','better than'],
  rebut:      ['they said','they claim','their argument','the opposition','my opponent','they argue',
               'this fails because','that is wrong','contrary to','they told you','their case'],
  question:   ['?'],
  hedge:      ['maybe','perhaps','possibly','i suppose','sort of','kind of','a bit','somewhat','probably']
};

const GRADES = [
  [90, 'EXCEPTIONAL'], [82, 'STRONG'], [74, 'SOLID'], [66, 'COMPETENT'],
  [56, 'DEVELOPING'], [44, 'ROUGH'], [0, 'EARLY DAYS']
];

function gradeFor(score) {
  for (const [min, label] of GRADES) if (score >= min) return label;
  return 'EARLY DAYS';
}
