/* Debate motions. THW = This House Would, THB = This House Believes,
   TH = This House, THR = This House Regrets, THS = This House Supports. */

const MOTIONS = [
  /* ---- user-supplied set ---- */
  { t: 'THB that abortion should be widely implemented', tags: ['ethics','policy'] },
  { t: 'THB regional organizations should supersede the United Nations in conflict resolution', tags: ['ir','politics'] },
  { t: 'TH regrets ESG investing', tags: ['econ','ethics'] },
  { t: 'THB DEI is detrimental to society', tags: ['society','politics'] },
  { t: 'THS the continued development and eventual implementation of CRISPR technology', tags: ['tech','ethics'] },

  /* ---- politics & governance ---- */
  { t: 'THW abolish the upper house in bicameral legislatures', tags: ['politics'] },
  { t: 'THW introduce compulsory voting', tags: ['politics','policy'] },
  { t: 'THB liberal democracies should ban political parties that campaign to end democracy', tags: ['politics','law'] },
  { t: 'THW replace elected representatives with citizens chosen by lottery', tags: ['politics'] },
  { t: 'TH regrets the rise of the career politician', tags: ['politics','society'] },
  { t: 'THW impose strict term limits on all elected office', tags: ['politics'] },
  { t: 'THB referendums do more harm than good in mature democracies', tags: ['politics'] },
  { t: 'THW lower the voting age to sixteen', tags: ['politics','society'] },
  { t: 'THB opposition parties should refuse to enter coalitions with the far right', tags: ['politics','ethics'] },

  /* ---- international relations ---- */
  { t: 'THW abolish the permanent membership veto on the UN Security Council', tags: ['ir'] },
  { t: 'THB small states should pursue strict neutrality between competing great powers', tags: ['ir'] },
  { t: 'THR the doctrine of humanitarian intervention', tags: ['ir','ethics'] },
  { t: 'THW make development aid conditional on democratic reform', tags: ['ir','policy'] },
  { t: 'THB economic sanctions on authoritarian states cause more harm than good', tags: ['ir','econ'] },
  { t: 'THS a permanent standing army under United Nations command', tags: ['ir'] },
  { t: 'THB former colonial powers owe binding reparations to the states they colonised', tags: ['ir','ethics'] },
  { t: 'THW recognise climate refugees under the Refugee Convention', tags: ['ir','environment','law'] },
  { t: 'THB the West should decouple its economy from China', tags: ['ir','econ'] },
  { t: 'THR the expansion of military alliances into contested regions', tags: ['ir'] },

  /* ---- law & justice ---- */
  { t: 'THW abolish life imprisonment without parole', tags: ['law','ethics'] },
  { t: 'THB juries should be replaced by panels of professional judges', tags: ['law'] },
  { t: 'THW allow defendants to be sentenced by algorithm', tags: ['law','tech'] },
  { t: 'THB the state should never prosecute those who assist a suicide', tags: ['law','ethics'] },
  { t: 'THW abolish plea bargaining', tags: ['law'] },
  { t: 'THS the establishment of an international court with jurisdiction over corporations', tags: ['law','ir'] },
  { t: 'THB constitutional courts should be forbidden from striking down elected legislation', tags: ['law','politics'] },
  { t: 'THW grant legal personhood to rivers, forests and ecosystems', tags: ['law','environment'] },
  { t: 'THR the doctrine of qualified immunity for state officials', tags: ['law'] },

  /* ---- technology ---- */
  { t: 'THW require all AI-generated content to be watermarked by law', tags: ['tech','policy'] },
  { t: 'THB the development of artificial general intelligence should be paused', tags: ['tech','ethics'] },
  { t: 'THW ban social media for those under sixteen', tags: ['tech','society'] },
  { t: 'THB algorithmic recommendation systems should be opt-in by default', tags: ['tech','policy'] },
  { t: 'THR the gig economy', tags: ['tech','econ'] },
  { t: 'THW break up the major technology platforms', tags: ['tech','econ'] },
  { t: 'THB states should treat cyberattacks on infrastructure as acts of war', tags: ['tech','ir'] },
  { t: 'THW allow individuals to sell their personal data directly', tags: ['tech','econ'] },
  { t: 'THB autonomous weapons systems should be banned outright', tags: ['tech','ir','ethics'] },
  { t: 'THS the right to repair as a legal entitlement', tags: ['tech','policy'] },

  /* ---- economics ---- */
  { t: 'THW introduce an unconditional universal basic income', tags: ['econ','policy'] },
  { t: 'THB central banks should be brought under direct democratic control', tags: ['econ','politics'] },
  { t: 'THW impose a global minimum tax on wealth above ten million', tags: ['econ','policy'] },
  { t: 'THR the pursuit of GDP growth as the primary measure of national success', tags: ['econ','environment'] },
  { t: 'THW abolish inheritance', tags: ['econ','ethics'] },
  { t: 'THB developing states should prioritise industrialisation over emissions targets', tags: ['econ','environment'] },
  { t: 'THW nationalise essential utilities', tags: ['econ','policy'] },
  { t: 'THB shareholder primacy should be abolished as a governing principle of the firm', tags: ['econ','ethics'] },
  { t: 'THW cancel all sovereign debt held by the poorest states', tags: ['econ','ir'] },

  /* ---- ethics & bioethics ---- */
  { t: 'THW permit the sale of human organs in a regulated market', tags: ['ethics','policy'] },
  { t: 'THB parents should be permitted to select for non-medical traits in their children', tags: ['ethics','tech'] },
  { t: 'THR the ideal of colour-blindness in public life', tags: ['ethics','society'] },
  { t: 'THB we have no obligation to future generations we will never meet', tags: ['ethics','environment'] },
  { t: 'THW legalise all recreational drugs', tags: ['ethics','policy'] },
  { t: 'THB there is no moral difference between killing and letting die', tags: ['ethics'] },
  { t: 'THS mandatory vaccination for communicable disease', tags: ['ethics','policy'] },
  { t: 'THB animals should hold enforceable legal rights against human use', tags: ['ethics','law'] },

  /* ---- society, media, education ---- */
  { t: 'THW abolish private schooling', tags: ['society','policy'] },
  { t: 'THB the state should fund the arts', tags: ['society','policy'] },
  { t: 'THR the decline of organised religion in the West', tags: ['society'] },
  { t: 'THW abolish standardised testing in university admissions', tags: ['society','policy'] },
  { t: 'THB public broadcasters should be funded independently of government', tags: ['media','politics'] },
  { t: 'THR cancel culture', tags: ['society','media'] },
  { t: 'THW require news organisations to disclose their ownership on every article', tags: ['media','policy'] },
  { t: 'THB meritocracy is a myth that entrenches privilege', tags: ['society','ethics'] },
  { t: 'THW pay carers a full state salary', tags: ['society','econ'] },
  { t: 'THB national service builds a stronger civic culture', tags: ['society','politics'] },

  /* ---- environment ---- */
  { t: 'THW impose a global moratorium on new fossil fuel extraction', tags: ['environment','ir'] },
  { t: 'THB nuclear power is essential to any credible climate strategy', tags: ['environment','policy'] },
  { t: 'THS large-scale solar geoengineering research', tags: ['environment','tech'] },
  { t: 'THW make ecocide an international crime', tags: ['environment','law'] },
  { t: 'THB wealthy states should accept unlimited climate migration', tags: ['environment','ir'] },

  /* ---- motions with information slides ---- */
  {
    t: 'THW adopt sortition for a second chamber',
    tags: ['politics'],
    info: 'Sortition: filling political office by random selection from the eligible population, as with jury service, rather than by election.'
  },
  {
    t: 'THB states should recognise a right to be forgotten',
    tags: ['law','tech'],
    info: 'The right to be forgotten allows individuals to require search engines and data holders to delist or erase personal information about them.'
  },
  {
    t: 'THS the use of predictive policing',
    tags: ['law','tech','ethics'],
    info: 'Predictive policing uses historical crime data and statistical models to forecast where offences are likely to occur, or who is likely to offend, and to direct police resources accordingly.'
  },
  {
    t: 'THW require sovereign wealth funds to divest from extractive industry',
    tags: ['econ','environment'],
    info: 'Sovereign wealth funds are state-owned investment funds, typically built from commodity revenue or trade surpluses. The largest hold assets in the trillions.'
  }
];

const MOTION_TAGS = ['all','politics','ir','law','tech','econ','ethics','society','environment','policy','media'];
