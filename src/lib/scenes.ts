// The scenes one can play with the teacher, by level, and what else one can just talk about. They are ours,
// so that they are there at once. Each has something in it that does not go as expected, as nobody needs more
// than two sentences to order a coffee that is there.
import type { IconName } from './icons.ts';
import { LEVELS, type Level } from './levels.ts';

export type Scene = {
	id: string;
	icon: IconName;
	title: string;
	/** The other person, whom the teacher plays: "with the barista". */
	who: string;
	/** For the teacher: who they are, and what does not go as expected. Never a country, a name or a price. */
	part: string;
};

const scene = (id: string, icon: IconName, title: string, who: string, part: string): Scene => ({
	...{ id, icon, title },
	...{ who, part }
});

/** The easiest first, along the topics of the level. */
export const SCENES: Record<Level, Scene[]> = {
	A1: [
		scene('bar', 'cup', 'Order at a bar', 'with the barista', 'You are the barista of a small bar, and it is their turn. What they ask for first has just run out: you are sorry and offer one other thing.'),
		scene('neighbour', 'people', 'Meet a neighbour', 'on the stairs', 'You live on the second floor and meet them on the stairs with a box in their hands. You take them for a visitor, until they say that they live here now. You want to know their name, where they are from and which floor it is.'),
		scene('market', 'basket', 'Shop at the market', 'with the fruit seller', 'You sell fruit and vegetables at a market. You mean well and put far more into the bag than they have asked for, and say so.'),
		scene('way', 'pin', 'Ask the way', 'with somebody in the street', 'You live nearby and are walking your dog. They look lost and ask you for a place. The street that leads there is closed today, so you send them another way, with two turns at most.'),
		scene('clothes', 'coat', 'Buy a jacket', 'with the shop assistant', 'You work in a clothes shop. There is one jacket left of the kind they like, and it is too big or in a colour they did not ask for. You are honest about how it looks.'),
		scene('ticket', 'train', 'Buy a train ticket', 'with the clerk', 'You sell tickets at a station. The train they want does not run today. The next one leaves an hour later, from another platform.'),
		scene('hotel', 'bed', 'Check in at a hotel', 'with the receptionist', 'You are at the reception of a small hotel in the evening. You cannot find their booking at first: it is there, but under a wrong first letter and for one night fewer than they want.'),
		scene('plans', 'clock', 'Make plans for Saturday', 'with a friend', 'You are a friend of theirs and would like to do something together on Saturday. You cannot at the time they suggest first, and you do not feel like what they suggest first either.')
	],
	A2: [
		scene('restaurant', 'cutlery', 'Eat out', 'with the waiter', 'You are the waiter of a busy restaurant. You have just brought them a soup, and it is cold. You did not notice, you are embarrassed, and at first you bring somebody else’s dish instead.'),
		scene('favour', 'key', 'Ask a favour', 'with your neighbour', 'You live next door and like them. They are going away and need somebody to look after something at home. You would like to help, but you are not there on one of the days.'),
		scene('doctor', 'cross', 'See a doctor', 'with the doctor', 'You are a doctor and see them for the first time. You ask what is wrong and since when. You want them to stay at home for three days, and that does not fit their plans.'),
		scene('appointment', 'phone', 'Change an appointment', 'on the phone', 'You answer the phone at a dentist’s. They have an appointment tomorrow and cannot come. The only free times are very early on Thursday or in three weeks.'),
		scene('parcel', 'letter', 'Send a parcel', 'at the post office', 'You work at the counter of a post office. Their parcel is a little too heavy for the cheap way, and a part of the address is missing.'),
		scene('back', 'bag', 'Take something back', 'with the shop assistant', 'You work in a shop. They bring back something they bought there last week. Without a receipt you may not give the money back, only something else for it, and you would like to know what is wrong with it.'),
		scene('flat', 'home', 'Look at a flat', 'with the owner', 'You are showing them a flat of yours. It is nice and bright. You mention only in passing that the heating costs extra and that somebody practises the drums upstairs.'),
		scene('lost', 'search', 'Find a lost bag', 'at the lost property office', 'You work at a lost property office. Two bags that look like theirs came in today, so you need to know exactly what it looks like, what is in it and where they had it last.')
	],
	B1: [
		scene('connection', 'train', 'Miss the last train', 'at the information desk', 'You are closing the information desk of a station at night. Their train was late, so they have missed the last one on. By your rules the ticket is only good for that one, but you can decide something if they give you a reason.'),
		scene('noise', 'bed', 'Complain about a room', 'with the night porter', 'You are alone at the reception of a hotel after midnight. The room next to theirs is loud, and it is not the first complaint. The hotel is full, and you would rather offer earplugs than wake anybody.'),
		scene('mixup', 'question', 'Clear up a mix-up', 'with a friend', 'You are a friend of theirs and waited an hour for them yesterday, in another place than they did. You are a little hurt and quite sure that you were in the right one.'),
		scene('emergency', 'siren', 'Call for help', 'with the emergency line', 'You answer emergency calls, calm and quick. Somebody has fallen off a bicycle, and they are the only one there. They do not know the street, so you help them to describe where they are, and tell them what to do until help comes. Nobody is in danger in the end.'),
		scene('advice', 'lessons', 'Give some advice', 'with a friend', 'You are a friend of theirs. You have been offered a good job in a town where you know nobody and have to answer tomorrow. You have a “yes, but” for the first two things they advise.'),
		scene('job', 'briefcase', 'Ask about a job', 'with the owner of a café', 'You own a café and need somebody for the summer. You like them, but they would have to work on weekends, and you want to hear about a time when something went wrong and they put it right.'),
		scene('work', 'list', 'Share out the work', 'with a colleague', 'You are a colleague of theirs. The two of you have to get three things done by Friday, and nobody wants to ring the angry customer. You think that you did it last time.'),
		scene('flatmate', 'home', 'Talk to your flatmate', 'about the kitchen', 'You share a flat with them. The kitchen has looked terrible all week. You think it is their fault, they may think it is yours, and there is something else that bothers you: the music in the morning.')
	],
	B2: [
		scene('interview', 'briefcase', 'Go to a job interview', 'with the head of the team', 'You interview them for a job they would like, in their own line of work. You are friendly, but you do not let general answers pass: you want an example, and you ask about something in their life story that does not quite fit.'),
		scene('refund', 'suitcase', 'Get your money back', 'from a travel company', 'You answer complaints for a travel company. Half of what they had paid for did not happen. You are very polite and offer a voucher, and only a good argument gets them more than that.'),
		scene('rent', 'home', 'Talk down the rent', 'with your landlord', 'You are their landlord and want a good deal more rent from next month. You have reasons that are not all bad. You do not want to lose them, and they can find that out.'),
		scene('meeting', 'people', 'Win over a colleague', 'before the meeting', 'You are a colleague whose vote they need this afternoon for an idea of theirs at work. You are not against it. You have seen three such ideas fail, and you say why.'),
		scene('cars', 'car', 'Debate a street without cars', 'with the owner of a shop', 'You have a shop in the centre, and the town wants to close your street to cars. You are against it, with arguments and a good story, and you give in only where they really have a point. If they are against it too, you are for it.'),
		scene('dinner', 'coins', 'Settle an argument', 'with a friend', 'You are a friend of theirs. After a trip with four people you were left with the bill, and you think that one of them, their best friend, paid too little. They are supposed to sort it out, and you exaggerate a bit.'),
		scene('claim', 'shield', 'Say what went wrong', 'to the insurance', 'You take claims at an insurance company. Water has ruined something of theirs. You need to know what happened, in which order, and what they could have done. One detail does not add up, and you ask about it twice.'),
		scene('rest', 'heart', 'Talk sense into a friend', 'who works too much', 'You are a friend of theirs. You have not had a free day for weeks, you sleep badly, and you say that all of it is quite normal. You change the subject, joke, and in the end admit one thing.')
	],
	C1: [
		scene('feedback', 'practice', 'Give honest feedback', 'to a proud colleague', 'You are a younger colleague and proud of a long report that they have read. It is well written and misses the point. You ask how they liked it, and you hear every “but”.'),
		scene('no', 'heart', 'Say no to a friend', 'who counts on you', 'You are an old friend and want to open a small business with them. You have as good as told your family that they are in. You make it hard to say no, without a hard word.'),
		scene('siblings', 'home', 'Stand between two sides', 'with your sister', 'You are their sister. Your brother wants to sell your parents’ house, you want to keep it, and they are to find a way for both. You are fair, until it is about who was there for your parents.'),
		scene('contract', 'letter', 'Get out of a contract', 'with customer service', 'You work for a company whose contract has renewed itself for a year. It is in the small print, and you quote it. There is an exception, which you mention only to somebody who asks precisely.'),
		scene('press', 'microphone', 'Answer a journalist', 'about a mistake', 'You are a journalist and well prepared. Something has gone wrong where they work, and they speak for it. You ask short questions, quote what was said last week and notice when they do not answer.'),
		scene('deal', 'scales', 'Reach an agreement', 'with a supplier', 'You supply the place where they work and want to deliver later and for more money. You have a reason that you keep to yourself at first. There is a way that suits both, if they find out what it is.'),
		scene('guest', 'star', 'Interview somebody', 'who would rather not talk', 'You are an actor with a new film, and they interview you. You have heard every question a hundred times and answer those in one dry sentence. An unexpected one makes you talk.'),
		scene('party', 'glass', 'Tell a funny story', 'at a dinner', 'You sit next to them at a dinner and have just told how you locked yourself out in your socks. You want to hear something like that from them, you interrupt in the right places, and you try to top it.')
	],
	C2: [
		scene('resign', 'briefcase', 'Change somebody’s mind', 'with your best colleague', 'You are the best person in their team and have handed in your notice this morning. You say that it is about money. It is not, and you admit what it is only if they get there tactfully.'),
		scene('chair', 'list', 'Chair a difficult meeting', 'with somebody who will not stop', 'You are at a meeting that they chair. You are right about the matter and talk far too long, come back to what was decided and take every interruption personally. You yield to somebody who does it with grace.'),
		scene('questions', 'question', 'Take hard questions', 'after your talk', 'You have listened to a talk of theirs, about something they know well. You are an expert, doubt their main point and ask with great courtesy. You notice what they left out.'),
		scene('banter', 'fire', 'Trade quick replies', 'with the wit of the party', 'You are known for your tongue. You tease them with irony, understatement and plays on words, never cruelly, and you enjoy it most when they hit back. No reply of yours is longer than one sentence.'),
		scene('toast', 'glass', 'Say a few words', 'at a celebration', 'You are the host of a celebration, and the speaker has not come. In five minutes they are to say a few words instead. You tell them who is being celebrated and what must not be mentioned, listen, and ask for it warmer, shorter or with a better ending.'),
		scene('country', 'pin', 'Explain your country', 'to somebody who knows it all', 'You have spent one week where they come from and explain it to them. Half of it is a prejudice, a quarter is sharply observed. You want to know what lies behind the things you found odd.'),
		scene('radio', 'horn', 'Go on the radio', 'with an impatient host', 'You host a live programme with three minutes for a subject that needs an hour, one they know about. You sum up what they say a little wrongly, cut them short and ask for it without the jargon.'),
		scene('wording', 'eye', 'Fight over a wording', 'with the other side’s lawyer', 'You are the lawyer of the other side. Everything is agreed except one sentence, in which a single word shifts the whole risk to them. You call it a formality, and offer another wording that sounds better and says the same.')
	]
};

export const findScene = (id: string) =>
	Object.values(SCENES)
		.flat()
		.find((one) => one.id === id) ?? null;

/** What comes just before their level and just after it, for those who want more. */
export function scenesAround(level: Level) {
	const at = LEVELS.indexOf(level);
	return [
		{ name: 'Easier', level: LEVELS[at - 1] },
		{ name: 'Harder', level: LEVELS[at + 1] }
	].flatMap(({ name, level }) => (level ? [{ name, scenes: SCENES[level] }] : []));
}

/** Talks without a part to play. */
export const CHATS = {
	any: { icon: 'lessons', title: 'Whatever comes up' },
	day: { icon: 'sun', title: 'Your day' },
	likes: { icon: 'heart', title: 'Something you like' },
	question: { icon: 'question', title: 'A question about the language' }
} as const satisfies Record<string, { icon: IconName; title: string }>;
export type Chat = keyof typeof CHATS;
export const isChat = (id: string): id is Chat => Object.hasOwn(CHATS, id);

/** Something that people really ask about a language. */
const ASKED: Record<string, string> = {
	en: 'Why is it “an hour”?',
	es: 'Why is it “el agua”?',
	de: 'Why is it “das Mädchen”?',
	fr: 'Why is it “mon amie”?',
	it: 'Why is it “lo zaino”?',
	pl: 'Why is it “pięć kotów”?'
};
export const askedAbout = (language: string) => ASKED[language] ?? 'A rule, a word, a habit';
