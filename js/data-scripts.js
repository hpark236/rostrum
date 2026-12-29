/* Script-reading pieces.

   All text here is original, written for this app in the register named.
   They are delivery exercises, not transcripts.

   For real speeches, use "Paste your own" on the setup screen. Anything you
   paste is stored in this browser only and appears in the list below. */

const SCRIPTS = [

/* ---------- political / civic ---------- */
{
  id: 'inaugural',
  title: 'The Inaugural',
  register: 'Civic address',
  tags: ['political'],
  note: 'Formal, cadenced, built on parallel structure. Slow down. Let the pauses carry weight.',
  text: `We gather not to celebrate a victory, but to accept a burden.

The people of this country did not send us here to be comfortable. They sent us here because the roof leaks, because the wages have not moved in a decade, because a parent working two jobs still cannot pay for a child's medicine. They sent us here to fix it. Not to explain why it cannot be fixed.

To those who voted for me: your faith is not a blank cheque. I will spend it, and I will account for every penny.

To those who did not: I am your servant too. I do not ask you to agree with me. I ask only that you judge me by what I do, and not by the letter after my name.

We have been told that our differences are too deep to bridge. I have heard that argument all my life, and I have never once heard it made by someone who tried.

So let us try. Let us be the generation that stopped shouting long enough to build something. Let us leave this country better than the one handed to us, not because it is easy, and not because it is popular, but because that is the whole of the job, and we asked for it.

The work begins today. It will not be finished in my time. Let it be said that we began it well.`
},

{
  id: 'concession',
  title: 'The Concession',
  register: 'Political, defeated',
  tags: ['political'],
  note: 'Restraint is the difficulty. Grace under loss reads as strength only if you keep it steady.',
  text: `A short while ago I telephoned my opponent and offered my congratulations.

I meant them. I want to be clear about that, because in the days ahead there will be people who tell you this result was stolen, or rigged, or somehow not real. It was real. More of our fellow citizens wanted something else than wanted what we offered. That is not a crime committed against us. That is democracy working exactly as designed, and the fact that it hurts does not make it less legitimate.

To the volunteers: you knocked on doors in the rain for a campaign that lost. I know that stings tonight. I want you to hear this anyway. You did not waste your time. The arguments we made are still true this evening. They were not defeated. They were outvoted, and those are different things.

I have been asked whether I regret running. I do not. I would regret staying silent.

Tomorrow the other side begins to govern, and I will not pretend to wish them failure. Their success is our country's success. I will oppose them where I must, and I will help them where I can, and I will not confuse the two for the sake of a headline.

We lost an election. We did not lose our voice, our argument, or our obligation. Go home. Rest. Then get back to work.`
},

/* ---------- business / keynote ---------- */
{
  id: 'keynote',
  title: 'The Reveal',
  register: 'Product keynote',
  tags: ['business'],
  note: 'Conversational, then a hard stop before the reveal. The silence before the last line is the whole trick.',
  text: `Three years ago we asked a stupid question. Why does this take eleven steps?

Not a rhetorical question. We actually counted. Eleven. To do a thing you do forty times a day. And every single one of those steps had a reason, and every reason was good, and the result was still eleven steps, because that is what happens when you fix problems one at a time for fifteen years.

So we stopped fixing. We threw it out.

I want to be honest with you about what that cost. We missed a release. We lost people who thought we were wrong. There were six months where I was not sure we would ship anything at all, and I had to stand in front of a room like this one and say we needed more time, again.

Here is what came out the other side.

It does one thing. It does it in a single step. It is faster than the thing it replaces by a factor of nine, and I do not mean nine percent, I mean nine times. It works offline. It works on the device you already own. And the first year costs you nothing, because I am tired of watching good tools lose to bad ones on price.

We are not announcing a roadmap today. We are shipping. It is available in nineteen minutes.`
},

{
  id: 'crisis',
  title: 'The Apology',
  register: 'Corporate crisis statement',
  tags: ['business'],
  note: 'Every hedge is audible in this one. Deliver it flat and direct, and resist the urge to soften.',
  text: `On Tuesday morning, a system we built failed, and roughly four hundred thousand people lost access to their own records for nineteen hours.

I am not going to walk you through the technical cause first. That is what companies do when they want you tired by the time they reach the part that matters, and I would rather start there.

We knew. An internal review flagged this exact failure mode in March. It was assigned, it was scoped, and it was deprioritised twice in favour of shipping features. Nobody hid it. Nobody lied about it. A group of reasonable people looked at a real risk and decided it could wait, and they were wrong, and I approved that decision.

So this is not a story about an unforeseeable event. It is a story about a foreseeable one that we chose not to prevent, and the difference matters to me, and it should matter to you.

What happens now. Every affected account has been restored as of six o'clock this morning. Anyone who lost work will be contacted directly this week, not by a form letter. The review that flagged this in March is being published in full on Friday, including the part where we ignored it.

I have been advised that saying all of this plainly creates legal exposure. I understand that. I would rather carry it than stand here and manage you.`
},

/* ---------- ceremonial ---------- */
{
  id: 'eulogy',
  title: 'The Eulogy',
  register: 'Funeral address',
  tags: ['ceremonial'],
  note: 'The hardest delivery in the set. Warmth without performance. Let it break once, then recover.',
  text: `My grandfather did not believe in speeches. He thought they were what people did instead of showing up. So he would have hated this, and he would have sat at the back with his arms folded, and he would have told me afterwards that it went on too long.

It is going to go on too long. Sorry, Grandad.

He was a plumber for forty-one years. He was not famous, he was not rich, and he did not leave behind anything you could put in a museum. What he left behind is a street in this town where about nine families still have heat in the winter because he came out at two in the morning and never sent an invoice that reflected the hour.

He taught me to drive. Badly. He taught me that you do not complain about work in front of someone who has less of it. He told me once, and only once, that he was proud of me, and he did it while looking at the engine of a car so he would not have to do it while looking at me.

I keep reaching for my phone to tell him things. I did it on Tuesday. I got halfway through finding his name.

I do not have a lesson to give you. He would not want one. He would want you to eat something, check on your mother, and fix the thing in your house you have been ignoring.

So do that. That is the eulogy. Go and do that.`
},

{
  id: 'toast',
  title: 'The Toast',
  register: 'Wedding, best speaker',
  tags: ['ceremonial'],
  note: 'Timing is everything. Land the jokes, then turn sincere without flinching. Do not rush the turn.',
  text: `For those who do not know me, I am the one who introduced them, which means everything good that happens for the rest of their lives is legally my achievement.

I met Sam at university, where he was, and I want to be precise here, the single most confident person I have ever seen be wrong about something. He once argued with a taxi driver about the location of a street the driver lived on. He lost. He is still not sure he lost.

Then he met Alex, and something changed, and I noticed it before he did. He started listening. Mid-sentence, he would stop, and check. I had known him six years and I had never seen him check.

That is the thing about them, and I say this as someone who has watched a lot of couples and quietly given some of them eighteen months. They make each other more careful. Not smaller. Not quieter. More careful with each other, which is a different thing, and a rarer one.

Alex, you have taken on a man who will describe the plot of a film he has not seen. That is your life now. There is no return policy.

Sam, you got extraordinarily lucky, you know it, and the fact that you know it is the reason it will work.

Everyone, on your feet. To Sam and Alex, and to whoever has to give this speech at their fortieth.`
},

/* ---------- courtroom / adversarial ---------- */
{
  id: 'closing',
  title: 'The Closing Argument',
  register: 'Defence, criminal trial',
  tags: ['adversarial'],
  note: 'Build pressure across the piece. Vary pace hard: slow on the standard of proof, fast through the evidence.',
  text: `The prosecution has told you a story. I want to be fair to them. It is a good story. It has a beginning, a middle, and an end, and it makes sense, and that is precisely what worries me.

Because a story that makes sense is not the same as a story that is true. And your job this week was never to decide which account you preferred. Your job is narrower than that, and harder.

Consider what you actually heard. Not what you were told the evidence meant. What it was.

One witness who saw a figure at a distance of ninety metres, at night, for less than four seconds, and who told police on the evening it happened that she could not describe the person's face. Eleven months later, in this room, she was certain.

A timeline that requires my client to have travelled across the city in nineteen minutes, which the prosecution's own investigator conceded, from that chair, he was unable to do when he tried it.

And no physical evidence. None. Not a fibre, not a print, not a trace.

The judge will tell you the standard, and I want you to hold onto the words, because they are not decoration. Beyond reasonable doubt. Not probably. Not likely. Not on balance.

If you think he may have done it, that is an acquittal. If you think he probably did it, that is an acquittal. Those are not my rules. They are the rules that protect you, and everyone you love, on the worst day of your life.

You may go back to that room believing he did this. And you must still come back and say not guilty, because they did not prove it.`
},

{
  id: 'briefing',
  title: 'The Briefing',
  register: 'Command, under pressure',
  tags: ['adversarial'],
  note: 'Clipped, low, no wasted syllables. Authority comes from pace control, not volume.',
  text: `Listen up. Two minutes, then we move.

Situation. The relief convoy is stuck nine kilometres east and it is not getting through tonight. That means the supplies we have on this site are the supplies we have until Thursday. I have had them counted twice. It is enough. It is not comfortable, and it is enough, and I want that distinction understood before anyone starts rationing on their own initiative.

Second. The reporting from the north is bad and most of it is wrong. You will hear numbers in the next twelve hours that are not verified. Do not repeat them. Do not act on them. If it did not come through this channel, it did not happen.

Third, and this is the one I care about. Three teams have now been on rotation for nineteen days without a stand-down. That is my failure, not yours, and I am fixing it tonight. Chen, your team is off the line at twenty-two hundred. That is not a request and I do not want to hear about how you are fine.

We are not going to be the ones who fell apart because we were too proud to sleep.

Questions go to me directly, not up the chain. I would rather answer forty stupid ones now than one good one too late.

That is it. Kit check in five. Go.`
},

/* ---------- reflective / long form ---------- */
{
  id: 'commencement',
  title: 'The Commencement',
  register: 'Graduation address',
  tags: ['reflective'],
  note: 'Relaxed, funny, then serious. The audience is restless, so earn attention in the first ten seconds.',
  text: `You have been sitting in the sun for an hour listening to people older than you explain your life. I will be brief, and I will not tell you to follow your passion, because that is advice given by people whose passion happened to be profitable.

Here is what I actually know, and it is not much.

The first thing is that almost nobody is paying attention to you. This sounds bleak. It is the most liberating fact I have ever learned. The thing you are afraid to try, the email you are afraid to send, the version of yourself you think would be embarrassing to attempt: nobody is watching closely enough to keep score. They are all busy worrying about their own version.

The second thing is that you will be wrong publicly, and probably soon. Not slightly wrong. Wrong in a way that involves other people knowing. The whole game is what you do in the ninety seconds after that, and the correct answer is to say so plainly, fix what you can, and refuse to spend a decade defending a position you stopped believing.

The third thing is nobody will tell you this, so I will. Being good at your work is not sufficient, and it is not optional either. The people who told you talent is enough were being kind. The people who told you it does not matter were being bitter. Both are wrong, and you will meet a lot of both.

Last thing. You are going to lose people. Not today. But the friends in this row with you will scatter, and it will happen through nobody's fault, through slow drift and unanswered messages.

You can prevent some of it. It takes an effort that feels disproportionate, and you should make it anyway.

Congratulations. Go and be usefully wrong about something.`
},

{
  id: 'resignation',
  title: 'The Resignation',
  register: 'Principled exit',
  tags: ['reflective','adversarial'],
  note: 'Controlled anger. The temptation is to get loud. Getting quieter is far more effective.',
  text: `I am standing down from this post with immediate effect, and I am going to say why, because the alternative is a statement about spending more time with my family, and I have been asked to lie to you enough this year.

Eight months ago this body voted for a policy I disagreed with. I stayed. That is what you do. You lose an argument, you accept the outcome, you serve. I have never had a problem with being outvoted.

What I cannot do is what happened in February, when we were shown figures we knew to be false, and the room agreed not to ask about them. Not overruled. Not debated. Agreed not to ask. I sat there and I said nothing, and I have thought about that morning every day since.

I want to be careful here, because it would be convenient for me to stand up and say I was surrounded by bad people. I was not. I was surrounded by tired people who had decided the fight was unwinnable and were managing the consequences as decently as they could. I understand that. I did it myself for eight months.

But there is a point where staying stops being service and starts being cover. Every day I remained, my presence was evidence that a reasonable person could look at this and continue. I no longer believe that, so I am removing the evidence.

I am not taking anyone with me. My colleagues have families and mortgages and a different read on this, and they are entitled to it.

To whoever takes this desk: read the February minutes first. They are shorter than they should be. That is the point.`
}

];

const SCRIPT_TAGS = ['all','political','business','ceremonial','adversarial','reflective','mine'];
