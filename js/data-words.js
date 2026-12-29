/* One-word prompts. Mixed on purpose: concrete objects sit next to abstractions
   and brand names, because the difficulty of the draw is part of the exercise. */

const WORDS = [
  /* everyday objects */
  'sunscreen','car','umbrella','stapler','ladder','kettle','mattress','envelope','doorbell','shoelace',
  'thermostat','wheelbarrow','padlock','toothbrush','clipboard','lampshade','corkscrew','wallet','hinge','bucket',
  'radiator','sponge','zipper','matchbox','coathanger','tupperware','extension cord','doormat','whistle','compass',

  /* places & institutions */
  'Walmart','airport','laundrette','hospital','library','petrol station','cul-de-sac','waiting room','motorway',
  'boarding school','embassy','call centre','warehouse','allotment','ferry','roundabout','courthouse','hostel',
  'car park','pharmacy','stadium','border','suburb','museum','marketplace',

  /* abstractions */
  'sartorial','nostalgia','entropy','obligation','patience','reputation','momentum','solitude','ambition','grief',
  'jealousy','discipline','luck','forgiveness','boredom','loyalty','shame','curiosity','restraint','courage',
  'compromise','regret','pride','trust','doubt','honour','ritual','inheritance','sacrifice','vanity',
  'hesitation','stubbornness','generosity','resentment','wonder','dignity','impatience','mercy',

  /* time & change */
  'Tuesday','midnight','deadline','anniversary','winter','rush hour','the eighties','retirement','harvest',
  'closing time','the last day','dawn','interval','decade','birthday',

  /* people & roles */
  'referee','locksmith','understudy','tourist','apprentice','landlord','archivist','stranger','neighbour',
  'nightshift','translator','bouncer','caretaker','examiner','busker','courier','lifeguard','tailor',

  /* sensory & physical */
  'petrichor','static','chlorine','sandpaper','echo','cinnamon','fog','vinegar','velvet','thunder',
  'sunburn','draught','sawdust','citrus','rust','ice','smoke','wool','gravel','honey',

  /* systems & modern life */
  'algorithm','queue','subscription','password','insurance','commute','recycling','paperwork','notification',
  'landfill','copyright','interest rate','autocorrect','firewall','supply chain','minimum wage','inbox',
  'terms and conditions','loyalty card','waiting list',

  /* unexpected */
  'defenestration','moth','scaffolding','taxidermy','origami','lighthouse','vending machine','sourdough','anagram',
  'karaoke','crossword','pigeon','escalator','snow globe','fire drill','beige','chessboard','laundry',
  'spreadsheet','elevator music','wet paint','fine print','instruction manual','lost property','plan B'
];

/* Optional twists. Drawn occasionally to raise the difficulty. */
const WORD_TWISTS = [
  'Argue that it is overrated.',
  'Connect it to something that happened to you.',
  'Defend it as the most important object of the last century.',
  'Explain it to someone who has never encountered it.',
  'Make it a metaphor for your working life.',
  'Give it a eulogy.',
  'Sell it to a hostile buyer.',
  'Use it to explain a political idea.',
  'Tell it as a story with a turn in the middle.',
  'Argue the opposite of your first instinct.'
];
