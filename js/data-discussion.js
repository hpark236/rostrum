/* Discussion prompts. Conversational, not adversarial. The angle is a nudge,
   not a structure to fill in. */

const DISCUSSIONS = [
  /* ---- philosophy ---- */
  { t: 'Stoicism', tags: ['philosophy'], angle: 'Useful discipline, or a way of talking yourself out of feeling things?' },
  { t: 'Free will', tags: ['philosophy'], angle: 'If you could rewind to this morning, could you have done otherwise?' },
  { t: 'What makes a life go well', tags: ['philosophy'], angle: 'Pleasure, achievement, connection, or something you cannot name?' },
  { t: 'The trolley problem is a bad thought experiment', tags: ['philosophy','ethics'], angle: 'Does it clarify moral intuition or flatten it?' },
  { t: 'Death', tags: ['philosophy'], angle: 'Epicurus said it is nothing to us. Is he right, and does it help?' },
  { t: 'Absurdism', tags: ['philosophy'], angle: 'If meaning is not given, is inventing it enough?' },
  { t: 'Moral luck', tags: ['philosophy','ethics'], angle: 'Two drunk drivers, one hits a child. Are they equally guilty?' },
  { t: 'The ship of Theseus, applied to you', tags: ['philosophy'], angle: 'What survives from the person you were at twelve?' },
  { t: 'Utilitarianism breaks down at the edges', tags: ['philosophy','ethics'], angle: 'Where exactly, and does that sink it?' },
  { t: 'Authenticity is overrated', tags: ['philosophy','society'], angle: 'Is the "real you" a discovery or a construction?' },

  /* ---- psychology & inner life ---- */
  { t: 'Nature versus nurture', tags: ['psychology'], angle: 'Where do you actually land, and what evidence moved you there?' },
  { t: 'The thing I am most wrong about', tags: ['internal'], angle: 'Not a humblebrag. A real one.' },
  { t: 'Motivation is unreliable', tags: ['psychology'], angle: 'Discipline, systems, or something else entirely?' },
  { t: 'Why we procrastinate', tags: ['psychology'], angle: 'Laziness is the lazy explanation. What is underneath it?' },
  { t: 'Imposter syndrome', tags: ['psychology','internal'], angle: 'Distortion, or accurate self-assessment people talk you out of?' },
  { t: 'The stories I tell about myself', tags: ['internal'], angle: 'Which one is load-bearing, and is it true?' },
  { t: 'Loneliness and solitude are not the same thing', tags: ['psychology','internal'], angle: 'When did you last have either?' },
  { t: 'Memory is unreliable and we build identity on it anyway', tags: ['psychology'], angle: 'How much of your past have you quietly rewritten?' },
  { t: 'Anger', tags: ['psychology','internal'], angle: 'Signal or noise? What has yours been telling you?' },
  { t: 'The advice I give that I do not follow', tags: ['internal'], angle: 'Why the gap?' },
  { t: 'What I would tell myself at sixteen', tags: ['internal'], angle: 'And would that version have listened?' },
  { t: 'Ambition has a cost', tags: ['internal','society'], angle: 'What has yours cost, and was it priced correctly?' },
  { t: 'Attention is the scarcest thing I own', tags: ['psychology','tech'], angle: 'Where is it actually going?' },

  /* ---- beliefs & values ---- */
  { t: 'A belief I hold that most people around me do not', tags: ['beliefs'], angle: 'Make the case properly, not defensively.' },
  { t: 'Changing your mind in public', tags: ['beliefs','society'], angle: 'Why is it so rare, and what does it cost?' },
  { t: 'Religion without belief', tags: ['beliefs','society'], angle: 'Can the practice survive without the metaphysics?' },
  { t: 'Meritocracy', tags: ['beliefs','society'], angle: 'Do you believe in it, and does your life count as evidence?' },
  { t: 'Loyalty versus honesty', tags: ['beliefs','ethics'], angle: 'When they conflict, which one do you actually choose?' },
  { t: 'Forgiveness is not owed', tags: ['beliefs','ethics'], angle: 'Who decides when it is deserved?' },
  { t: 'Optimism as a discipline rather than a temperament', tags: ['beliefs'], angle: 'Can you choose it? Should you?' },

  /* ---- politics & society ---- */
  { t: 'Political disagreement in families', tags: ['politics','society'], angle: 'What do you do with it at the dinner table?' },
  { t: 'Nationalism', tags: ['politics'], angle: 'Is there a defensible version, or is it all downstream of the same thing?' },
  { t: 'Democracy is not obviously the best system, only the least bad', tags: ['politics'], angle: 'Defend or attack that framing.' },
  { t: 'The generation gap is economic, not cultural', tags: ['society','econ'], angle: 'Is that the whole story?' },
  { t: 'Cities', tags: ['society'], angle: 'What do they do to the people who live in them?' },
  { t: 'Institutional trust has collapsed', tags: ['politics','society'], angle: 'Deserved or manufactured?' },
  { t: 'Meritocratic education', tags: ['society','policy'], angle: 'Who is it actually sorting, and on what?' },

  /* ---- people & figures ---- */
  { t: 'Elon Musk', tags: ['people','tech'], angle: 'Separate the engineering from the persona. Can you?' },
  { t: 'Do we need heroes', tags: ['people','society'], angle: 'What happens when they turn out to be people?' },
  { t: 'Steve Jobs and the cult of the difficult genius', tags: ['people','tech'], angle: 'Does the output excuse the method?' },
  { t: 'The public intellectual', tags: ['people','media'], angle: 'Does the format reward being right or being loud?' },
  { t: 'Separating the art from the artist', tags: ['people','ethics'], angle: 'Where do you draw it, and is the line principled?' },

  /* ---- technology & modern life ---- */
  { t: 'What AI is doing to how I think', tags: ['tech','internal'], angle: 'Be specific about your own habits.' },
  { t: 'The internet made us worse at boredom', tags: ['tech','psychology'], angle: 'Does that matter?' },
  { t: 'Privacy is already gone and nobody minded', tags: ['tech','society'], angle: 'Was it traded away or taken?' },
  { t: 'Remote work', tags: ['tech','society'], angle: 'What did it give and what did it quietly remove?' },
  { t: 'Social media is not the problem, we are', tags: ['tech','society'], angle: 'Convenient deflection or fair point?' }
];

const DISCUSSION_TAGS = ['all','philosophy','psychology','internal','beliefs','politics','society','people','tech','ethics'];
