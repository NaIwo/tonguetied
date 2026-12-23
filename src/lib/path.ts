// What there is to learn, in the order it is best learned in: situations first, with the grammar they
// need. Themes come back at every level. Ids are saved in the database, so they never change, and a unit
// that people have finished is not extended; new units get new ids.
import type { Level } from './levels.ts';

export type Unit = {
	id: string;
	level: Level;
	title: string;
	/** What people can do after it. Saved by its place in the list, so the order never changes. */
	can: string[];
	/** The places of what is about understanding, so that understanding it is enough. */
	understanding?: number[];
	/** The grammar it brings in, for each language that can be learned. */
	grammar: Record<string, string>;
};

export const UNITS: Unit[] = [
	{
		id: 'first-words',
		level: 'A1',
		title: 'First words',
		can: [
			'Can say hello and goodbye',
			'Can say please, thank you and sorry',
			'Can say they do not understand and ask to hear it again'
		],
		grammar: {
			en: 'set phrases; how are you?',
			es: 'set phrases; tú / usted; ¿cómo estás?',
			de: 'set phrases; du / Sie; wie geht’s?',
			fr: 'set phrases; tu / vous; ça va?',
			it: 'set phrases; tu / lei; come stai?'
		}
	},
	{
		id: 'about-me',
		level: 'A1',
		title: 'About me',
		can: [
			'Can say their name, where they are from and what they do',
			'Can ask somebody the same',
			'Can introduce another person'
		],
		grammar: {
			en: 'be; I / you / he / she; what, where',
			es: 'ser; llamarse; ser de; nationality endings',
			de: 'sein, heißen, kommen aus; verb second',
			fr: 'être, s’appeler; nationality endings; c’est',
			it: 'essere, chiamarsi; nationality endings; di + town'
		}
	},
	{
		id: 'numbers',
		level: 'A1',
		title: 'Numbers and details',
		can: [
			'Can count to 100',
			'Can give and note down a phone number, an address and an age',
			'Can spell their name'
		],
		grammar: {
			en: 'numbers; alphabet; be + age; how old',
			es: 'numbers; alphabet; tener + age',
			de: 'numbers (ones before tens); alphabet; present endings',
			fr: 'numbers (70–99); alphabet; avoir + age',
			it: 'numbers; alphabet; avere + age'
		}
	},
	{
		id: 'at-the-cafe',
		level: 'A1',
		title: 'At the café',
		can: [
			'Can order something to eat and drink',
			'Can ask what it costs',
			'Can pay'
		],
		grammar: {
			en: 'I’d like, can I have; a / an; plural -s',
			es: 'quiero, me pone; un / una; noun gender',
			de: 'ich möchte (as a phrase); noun gender; ein / eine / einen',
			fr: 'je voudrais (as a phrase); un / une; noun gender',
			it: 'vorrei (as a phrase); un / una; noun gender'
		}
	},
	{
		id: 'family-and-friends',
		level: 'A1',
		title: 'Family and friends',
		can: [
			'Can say who is in their family',
			'Can say what somebody is like in a few words',
			'Can ask about somebody’s family'
		],
		grammar: {
			en: 'have; my / your / his / her; possessive ’s',
			es: 'tener; mi / tu / su; adjective agreement',
			de: 'haben; mein / dein / sein / ihr; adjectives after sein',
			fr: 'avoir; mon / ma / mes; adjective agreement',
			it: 'avere; possessives, no article with mia madre; adjective agreement'
		}
	},
	{
		id: 'my-things',
		level: 'A1',
		title: 'My things',
		can: [
			'Can name everyday things',
			'Can say what they have and do not have',
			'Can ask what something is'
		],
		grammar: {
			en: 'this / that; plurals; don’t have; do questions',
			es: 'el / la / los / las; plurals; no + verb; hay',
			de: 'der / die / das; plurals; accusative; kein',
			fr: 'le / la / les; plurals; ne … pas de; qu’est-ce que c’est?',
			it: 'il / lo / la and plurals; non + verb; che cos’è?'
		}
	},
	{
		id: 'likes',
		level: 'A1',
		title: 'Likes and dislikes',
		can: [
			'Can say what they like and do not like',
			'Can talk about hobbies',
			'Can ask what others like'
		],
		grammar: {
			en: 'present simple; like + -ing; do / don’t',
			es: 'gustar; me gusta / me gustan; a mí también',
			de: 'gern + verb; mögen; vowel-changing verbs',
			fr: 'aimer + noun or infinitive; -er verbs; ne … pas',
			it: 'piacere; mi piace / mi piacciono; -are verbs'
		}
	},
	{
		id: 'days-and-times',
		level: 'A1',
		title: 'Days and times',
		can: [
			'Can ask and tell the time',
			'Can say when something happens or opens',
			'Can give a date'
		],
		grammar: {
			en: 'at / on / in; when, what time',
			es: 'ser for the time; a las, el lunes, en mayo',
			de: 'um / am / im; time first, then the verb',
			fr: 'il est … heures; à, le lundi, en mai',
			it: 'sono le …; alle, il lunedì, a maggio'
		}
	},
	{
		id: 'my-day',
		level: 'A1',
		title: 'My day',
		can: [
			'Can describe an ordinary day',
			'Can say how often they do things',
			'Can ask about somebody’s routine'
		],
		grammar: {
			en: 'present simple with -s; always, usually, never',
			es: 'reflexive verbs; stem changes; siempre, nunca',
			de: 'separable verbs; verb at both ends; immer, nie',
			fr: 'reflexive verbs; toujours, jamais',
			it: 'reflexive verbs; -ere / -ire verbs; sempre, mai'
		}
	},
	{
		id: 'buying-food',
		level: 'A1',
		title: 'Buying food',
		can: [
			'Can ask for things and amounts in a shop or at a market',
			'Can understand prices',
			'Can say how much they need'
		],
		understanding: [1],
		grammar: {
			en: 'some / any; how much / how many',
			es: 'cuánto; un kilo de; mucho / poco; lo / la as phrases',
			de: 'accusative; amounts without von; wie viel',
			fr: 'du / de la / des; un kilo de; combien',
			it: 'di + article; un chilo di; quanto'
		}
	},
	{
		id: 'around-town',
		level: 'A1',
		title: 'Around town',
		can: [
			'Can say what there is in a place',
			'Can ask the way',
			'Can follow simple directions'
		],
		understanding: [2],
		grammar: {
			en: 'there is / are; next to, opposite; imperative',
			es: 'hay / está; ser / estar for places; a la derecha',
			de: 'es gibt + accusative; place words with dative as phrases; Sie imperative',
			fr: 'il y a; à + article, à côté de; vous imperative',
			it: 'c’è / ci sono; a, in + article; vada, giri as phrases'
		}
	},
	{
		id: 'getting-around',
		level: 'A1',
		title: 'Getting around',
		can: [
			'Can say how they get somewhere',
			'Can buy a ticket',
			'Can understand simple announcements and signs'
		],
		understanding: [2],
		grammar: {
			en: 'go / take / by; from … to; have to as a phrase',
			es: 'ir a / en; tomar, coger by region; de … a',
			de: 'fahren, nehmen; mit + dative; nach / zu',
			fr: 'aller, prendre; en / à; du / au',
			it: 'andare, prendere; in / con; da … a'
		}
	},
	{
		id: 'my-home',
		level: 'A1',
		title: 'My home',
		can: [
			'Can say where they live',
			'Can describe rooms and furniture',
			'Can say where things are'
		],
		grammar: {
			en: 'there is / are; in, on, under; adjectives before nouns',
			es: 'estar + place; ser + description; adjectives after nouns',
			de: 'wo + dative; in, auf, unter; adjectives after sein',
			fr: 'dans, sur, sous; place of adjectives',
			it: 'essere + place; in, su, sotto; place of adjectives'
		}
	},
	{
		id: 'clothes',
		level: 'A1',
		title: 'Buying clothes',
		can: [
			'Can ask for a size and a colour',
			'Can say what they prefer',
			'Can describe what somebody is wearing'
		],
		grammar: {
			en: 'present continuous; this / these; too big; one / ones',
			es: 'este / ese; colour agreement; me queda; preferir',
			de: 'dieser, welcher; accusative pronouns; zu groß; gefallen',
			fr: 'ce / cette / ces; colour agreement; trop; préférer',
			it: 'questo / quello; colour agreement; troppo; preferire'
		}
	},
	{
		id: 'making-plans',
		level: 'A1',
		title: 'Making plans',
		can: [
			'Can invite somebody, accept or turn down politely',
			'Can agree on a time and a place',
			'Can talk about the weather'
		],
		grammar: {
			en: 'can; want to; let’s; going to',
			es: 'querer / poder + infinitive; ir a + infinitive; hace sol',
			de: 'können, wollen, müssen; infinitive at the end; es regnet',
			fr: 'vouloir, pouvoir, devoir; aller + infinitive; il fait beau',
			it: 'volere, potere, dovere; stasera + present; fa bello'
		}
	},
	{
		id: 'last-weekend',
		level: 'A1',
		title: 'Last weekend',
		can: [
			'Can say what they did yesterday or at the weekend',
			'Can ask somebody what they did',
			'Can put a few events in order'
		],
		grammar: {
			en: 'was / were; past simple of common verbs; did',
			es: 'common past forms: fui, comí or he ido by region',
			de: 'Perfekt of common verbs; war, hatte',
			fr: 'passé composé of common verbs, avoir / être',
			it: 'passato prossimo of common verbs, avere / essere'
		}
	},
	{
		id: 'small-talk',
		level: 'A2',
		title: 'Small talk',
		can: [
			'Can start and end a chat',
			'Can say what is new and what they are doing at the moment',
			'Can react to good and bad news'
		],
		grammar: {
			en: 'present simple vs continuous; short answers',
			es: 'estar + gerund; ser / estar with adjectives; ¡qué …!',
			de: 'und, aber, denn, oder; dative in mir geht’s; seit + present',
			fr: 'être en train de; quel + noun; depuis + present',
			it: 'stare + gerund; che + adjective; da + present'
		}
	},
	{
		id: 'trips',
		level: 'A2',
		title: 'Trips and holidays',
		can: [
			'Can tell somebody about a trip',
			'Can say where they went, how and with whom',
			'Can ask for details'
		],
		grammar: {
			en: 'past simple, regular and irregular; ago; questions with did',
			es: 'indefinido, regular and irregular; hace dos años',
			de: 'Perfekt with haben / sein; vor + dative; nach, in, an',
			fr: 'passé composé with être; agreement; il y a, pendant',
			it: 'passato prossimo; participle agreement; fa, per'
		}
	},
	{
		id: 'people',
		level: 'A2',
		title: 'What people are like',
		can: [
			'Can describe looks and character',
			'Can say how people know each other',
			'Can compare two people'
		],
		grammar: {
			en: 'comparatives; look like / be like; who',
			es: 'ser / estar with people; más … que; llevar',
			de: 'adjective endings, first set; comparatives; als',
			fr: 'comparatives; qui / que; place of adjectives',
			it: 'comparatives; più … di / che; adjectives in -e and -ista'
		}
	},
	{
		id: 'choosing',
		level: 'A2',
		title: 'Choosing and comparing',
		can: [
			'Can compare things before buying',
			'Can say why they prefer one',
			'Can ask to change or return something'
		],
		grammar: {
			en: 'superlatives; too / enough; which one',
			es: 'superlatives; lo / la / los / las; demasiado',
			de: 'superlatives; dative; dative verbs like gefallen, passen',
			fr: 'superlatives; le / la / les; lequel as a phrase',
			it: 'superlatives; lo / la / li / le; troppo, abbastanza'
		}
	},
	{
		id: 'eating-out',
		level: 'A2',
		title: 'Eating out',
		can: [
			'Can book a table',
			'Can ask about a dish and order for others',
			'Can say that something is wrong with the order'
		],
		grammar: {
			en: 'could, would you like; countable and uncountable',
			es: 'le / les; quería, podría; con / sin',
			de: 'könnte, hätte gern; adjectives with menus; ohne + accusative',
			fr: 'en; polite conditional; quantities',
			it: 'ne; vorrei, potrei; partitive'
		}
	},
	{
		id: 'feeling-ill',
		level: 'A2',
		title: 'Feeling ill',
		can: [
			'Can say what hurts and since when',
			'Can understand simple advice',
			'Can ask for something at a pharmacy'
		],
		understanding: [1],
		grammar: {
			en: 'should; have got; have a headache',
			es: 'doler; tener que; tú and usted commands',
			de: 'weh tun + dative; sollen; imperative',
			fr: 'avoir mal à; imperative; il faut + infinitive',
			it: 'avere mal di, fare male; imperative; bisogna + infinitive'
		}
	},
	{
		id: 'appointments',
		level: 'A2',
		title: 'Calls and appointments',
		can: [
			'Can make, move or cancel an appointment',
			'Can leave a short message',
			'Can write a short practical email'
		],
		grammar: {
			en: 'present continuous for plans; can / could; prepositions of time',
			es: 'estar + gerund on the phone; quedar; me va bien',
			de: 'weil, dass with verb at the end; temporal prepositions',
			fr: 'polite questions; avant / après; lui / leur',
			it: 'stare per; gli / le; prima di / dopo'
		}
	},
	{
		id: 'travelling',
		level: 'A2',
		title: 'Trains and hotels',
		can: [
			'Can book a room or a ticket',
			'Can ask about times and changes',
			'Can deal with check-in'
		],
		grammar: {
			en: 'have to; prepositions of movement; present for timetables',
			es: 'por / para, basics; tener que; future with ir a',
			de: 'two-way prepositions: wohin or wo; indirect questions with wann, wo',
			fr: 'y; prepositions with countries; il faut',
			it: 'ci; prepositions + article; prepositions with countries'
		}
	},
	{
		id: 'work-and-study',
		level: 'A2',
		title: 'Work and study',
		can: [
			'Can describe their job or studies',
			'Can say what they must and may do there',
			'Can talk about what they can do well'
		],
		grammar: {
			en: 'have to / don’t have to; adverbs; present perfect: have you ever',
			es: 'hay que, deber; saber / poder; adverbs in -mente; perfecto',
			de: 'dürfen, müssen, sollen; past of modals; werden + job',
			fr: 'devoir, pouvoir; savoir / connaître; adverbs in -ment',
			it: 'dovere, potere; sapere / conoscere; adverbs in -mente'
		}
	},
	{
		id: 'life-at-home',
		level: 'A2',
		title: 'Life at home',
		can: [
			'Can share out housework',
			'Can agree on simple rules',
			'Can ask for and offer help'
		],
		grammar: {
			en: 'make / do; must / mustn’t; will for offers; object pronouns',
			es: 'tú commands with pronouns; indirect + direct object; ya / todavía',
			de: 'two-way prepositions with legen / liegen; dative + accusative',
			fr: 'ne … plus, rien, personne; object pronouns with commands',
			it: 'commands with pronouns; non … più, niente, nessuno; già / ancora'
		}
	},
	{
		id: 'looking-ahead',
		level: 'A2',
		title: 'Looking ahead',
		can: [
			'Can talk about plans and dreams',
			'Can say what will probably happen',
			'Can say what depends on something else'
		],
		grammar: {
			en: 'will vs going to; if + present',
			es: 'ir a, pensar, querer + infinitive; si + present',
			de: 'present for the future; werden; wenn',
			fr: 'future simple; si + present',
			it: 'future simple; se + present; pensare di'
		}
	},
	{
		id: 'childhood',
		level: 'A2',
		title: 'When I was little',
		can: [
			'Can say what life used to be like',
			'Can describe places and people from the past',
			'Can compare then and now'
		],
		grammar: {
			en: 'used to; past simple of states; when',
			es: 'imperfect; antes / ahora; soler',
			de: 'war, hatte, gab, modals in the past; als / früher',
			fr: 'imperfect; avant / maintenant; quand',
			it: 'imperfect; da bambino; prima / adesso'
		}
	},
	{
		id: 'what-i-think',
		level: 'A2',
		title: 'Films, books, music',
		can: [
			'Can say what a film or a book is about',
			'Can give an opinion with a reason',
			'Can agree or disagree simply'
		],
		grammar: {
			en: 'because, so, but; think that; -ed / -ing adjectives',
			es: 'creo que + indicative; porque; me parece; que clauses',
			de: 'weil, dass; relative clauses with der / die / das; interessieren für',
			fr: 'je pense que + indicative; parce que; qui / que / où',
			it: 'secondo me; perché; che / cui as phrases'
		}
	},
	{
		id: 'mishaps',
		level: 'A2',
		title: 'When things go wrong',
		can: [
			'Can report something lost, broken or late',
			'Can tell what happened step by step',
			'Can ask somebody to fix it'
		],
		grammar: {
			en: 'past continuous vs past simple; while / when; needs fixing as a phrase',
			es: 'indefinido vs imperfect; estaba + gerund; se me ha roto as a phrase',
			de: 'Perfekt of prefix and -ieren verbs; deshalb, trotzdem; dann, danach',
			fr: 'passé composé vs imperfect; venir de',
			it: 'passato prossimo vs imperfect; stare + gerund in the past; mentre'
		}
	},
	{
		id: 'telling-stories',
		level: 'B1',
		title: 'Telling a story',
		can: [
			'Can tell a true story with background and a turning point',
			'Can keep listeners interested',
			'Can react to others’ stories'
		],
		grammar: {
			en: 'narrative tenses; past perfect; suddenly, in the end',
			es: 'indefinido, imperfect, pluperfect; de repente, al final',
			de: 'Präteritum; Plusquamperfekt; als, während, nachdem',
			fr: 'past tenses together; pluperfect; soudain, finalement',
			it: 'past tenses together; trapassato prossimo; all’improvviso, alla fine'
		}
	},
	{
		id: 'feelings',
		level: 'B1',
		title: 'Feelings and reactions',
		can: [
			'Can say how something makes them feel and why',
			'Can comfort or congratulate somebody',
			'Can describe a relationship'
		],
		grammar: {
			en: 'adjective + preposition; make somebody + verb; so / such',
			es: 'me alegra que + subjunctive; ponerse + adjective',
			de: 'reflexive verbs with prepositions: sich freuen über / auf; darüber',
			fr: 'je suis content que + subjunctive; rendre + adjective',
			it: 'sono contento che + subjunctive; reflexive and reciprocal verbs'
		}
	},
	{
		id: 'agreeing',
		level: 'B1',
		title: 'Agreeing and disagreeing',
		can: [
			'Can give a view and back it up',
			'Can disagree politely',
			'Can ask others what they think'
		],
		grammar: {
			en: 'question tags; although, however; linking words',
			es: 'no creo que + subjunctive; aunque; sin embargo',
			de: 'obwohl, trotzdem; meiner Meinung nach + verb; infinitive with zu',
			fr: 'je ne pense pas que + subjunctive; pourtant, même si',
			it: 'penso che + subjunctive; anche se; invece, però'
		}
	},
	{
		id: 'advice',
		level: 'B1',
		title: 'Giving advice',
		can: [
			'Can describe a problem',
			'Can give and weigh advice',
			'Can explain how they would act'
		],
		grammar: {
			en: 'should have, ought to; if I were you; gerund or infinitive',
			es: 'conditional; te recomiendo que + subjunctive; yo que tú',
			de: 'Konjunktiv II: sollte, würde, an deiner Stelle',
			fr: 'conditional; il faut que + subjunctive; à ta place',
			it: 'conditional; ti consiglio di; al posto tuo; ce lo, te lo'
		}
	},
	{
		id: 'hopes',
		level: 'B1',
		title: 'Hopes and wishes',
		can: [
			'Can talk about goals and what is needed for them',
			'Can say what they want from others',
			'Can write a personal message with wishes'
		],
		grammar: {
			en: 'want somebody to; hope / wish; so that, in order to',
			es: 'querer que, ojalá + subjunctive; para / para que',
			de: 'um … zu / damit; Konjunktiv II for wishes; infinitive with zu',
			fr: 'vouloir que, pour que + subjunctive; espérer que + indicative',
			it: 'volere che, spero che + subjunctive; per / perché + subjunctive'
		}
	},
	{
		id: 'travel-trouble',
		level: 'B1',
		title: 'Travel trouble',
		can: [
			'Can sort out a cancelled journey or a bad booking',
			'Can explain what they expected',
			'Can find another solution'
		],
		grammar: {
			en: 'might / must / can’t for guesses; indirect questions',
			es: 'future for guesses; indirect questions; por / para',
			de: 'indirect questions with ob; wegen + genitive; statt',
			fr: 'indirect questions; ce qui / ce que; double pronouns',
			it: 'indirect questions; double pronouns; future for guesses'
		}
	},
	{
		id: 'getting-a-job',
		level: 'B1',
		title: 'Getting the job',
		can: [
			'Can describe their experience and strengths',
			'Can answer ordinary interview questions',
			'Can write a short application'
		],
		grammar: {
			en: 'present perfect simple vs continuous; for / since',
			es: 'llevar + gerund; perfecto vs indefinido; desde hace; formal usted',
			de: 'n-declension; relative clauses with prepositions; formal letter phrases',
			fr: 'depuis, pendant, il y a; dont; formal letter phrases',
			it: 'da / per; relative cui; formal lei'
		}
	},
	{
		id: 'life-changes',
		level: 'B1',
		title: 'Changes in life',
		can: [
			'Can talk about turning points',
			'Can say what has changed and why',
			'Can compare ways of living'
		],
		grammar: {
			en: 'used to / get used to; get + adjective; comparatives with the … the',
			es: 'dejar de, volver a, empezar a; hacerse, volverse',
			de: 'werden for change; je … desto; seitdem, bis, bevor',
			fr: 'arrêter de, se mettre à; de plus en plus; gerund',
			it: 'smettere di, cominciare a; sempre più; gerund'
		}
	},
	{
		id: 'how-it-works',
		level: 'B1',
		title: 'How it works',
		can: [
			'Can explain step by step how to do something',
			'Can describe a thing without its exact word',
			'Can check that somebody has understood'
		],
		grammar: {
			en: 'relative clauses; used for; first, then, once',
			es: 'impersonal se; relative clauses; subjunctive after things unknown',
			de: 'passive present; man; relative clauses',
			fr: 'passive; on; relative pronouns with prepositions',
			it: 'si impersonal and passive; relative clauses'
		}
	},
	{
		id: 'news',
		level: 'B1',
		title: 'In the news',
		can: [
			'Can sum up a news item',
			'Can say what surprised them in it',
			'Can separate facts from opinions'
		],
		understanding: [2],
		grammar: {
			en: 'passive in several tenses; participle clauses, first ones',
			es: 'se passive; ser + participle in reading; numbers and dates',
			de: 'passive past; Präteritum in the news; genitive',
			fr: 'passive past; nominalisation; press conditional in reading',
			it: 'passive with essere / venire; passato remoto in reading'
		}
	},
	{
		id: 'passing-on',
		level: 'B1',
		title: 'Passing it on',
		can: [
			'Can pass on what somebody said or asked',
			'Can sum up a talk for a person who missed it',
			'Can explain a notice or a message to somebody'
		],
		grammar: {
			en: 'reported speech and questions; say / tell / ask',
			es: 'dice que, dijo que; que + subjunctive for requests',
			de: 'dass / ob clauses; er meinte …; sollen for passing on',
			fr: 'il dit que / de; reported questions; first tense shifts',
			it: 'dice che / di; ha detto che; first tense shifts'
		}
	},
	{
		id: 'what-if',
		level: 'B1',
		title: 'What if?',
		can: [
			'Can imagine another life',
			'Can talk about likely and unlikely cases',
			'Can suggest changes to a place or a rule'
		],
		grammar: {
			en: 'second conditional; third for reading; unless',
			es: 'si + imperfect subjunctive + conditional',
			de: 'wenn + Konjunktiv II; hätte, wäre, könnte',
			fr: 'si + imperfect + conditional',
			it: 'se + imperfect subjunctive + conditional'
		}
	},
	{
		id: 'making-a-case',
		level: 'B2',
		title: 'Making a case',
		can: [
			'Can build an argument with examples',
			'Can weigh up both sides',
			'Can answer objections'
		],
		grammar: {
			en: 'concession: despite, whereas; it is said that',
			es: 'connectors with indicative or subjunctive: aunque, dado que',
			de: 'two-part connectors: zwar … aber, einerseits',
			fr: 'bien que, à condition que + subjunctive; en revanche',
			it: 'benché, purché + subjunctive; tuttavia, d’altronde'
		}
	},
	{
		id: 'regrets',
		level: 'B2',
		title: 'Regrets and hindsight',
		can: [
			'Can say what they would have done differently',
			'Can criticise and take criticism fairly',
			'Can guess why something happened'
		],
		grammar: {
			en: 'third and mixed conditionals; wish; should / must have',
			es: 'si hubiera …, habría …; ojalá + pluperfect subjunctive',
			de: 'Konjunktiv II past; hätte … sollen; double infinitive',
			fr: 'si + pluperfect + past conditional; j’aurais dû',
			it: 'se avessi …, avrei …; magari + subjunctive'
		}
	},
	{
		id: 'reviews',
		level: 'B2',
		title: 'Reviewing culture',
		can: [
			'Can write a review with a clear judgement',
			'Can discuss style, plot and acting',
			'Can recommend for a certain taste'
		],
		grammar: {
			en: 'defining and non-defining clauses; cleft sentences; adverbs with adjectives',
			es: 'lo que, lo + adjective; relatives with el cual, cuyo; ser / estar + participle',
			de: 'participles as adjectives; relative clauses with was, wo, dessen',
			fr: 'ce qui … c’est; dont, lequel; adjective before or after noun',
			it: 'ciò che; il quale; cleft sentences; evaluative suffixes'
		}
	},
	{
		id: 'society',
		level: 'B2',
		title: 'Questions of our time',
		can: [
			'Can follow a debate on a social issue',
			'Can describe causes and effects',
			'Can propose and defend a solution'
		],
		understanding: [0],
		grammar: {
			en: 'causatives; as a result of; articles with general nouns',
			es: 'subjunctive after impersonal phrases; por lo que, de ahí que',
			de: 'nominal style; infolge, aufgrund + genitive; sodass',
			fr: 'subjunctive after impersonal phrases; cause and result connectors',
			it: 'subjunctive after impersonal phrases; affinché, cosicché'
		}
	},
	{
		id: 'science-and-technology',
		level: 'B2',
		title: 'Science and technology',
		can: [
			'Can explain a process or a discovery to a non-expert',
			'Can discuss risks and benefits',
			'Can speculate about the future'
		],
		grammar: {
			en: 'future perfect and continuous; passive with modals; likely to',
			es: 'future perfect; se / passive choice; subjunctive in time clauses: cuando',
			de: 'passive with modals; sein + zu, sich lassen; Futur II',
			fr: 'future perfect; participle clauses; faire + infinitive',
			it: 'future perfect; passive with andare; fare + infinitive'
		}
	},
	{
		id: 'meetings',
		level: 'B2',
		title: 'Working together',
		can: [
			'Can lead and sum up a meeting',
			'Can negotiate and reach a compromise',
			'Can give feedback tactfully'
		],
		grammar: {
			en: 'hedging: would, might; indirect requests; phrasal verbs',
			es: 'softening with imperfect and conditional; pronoun order; verbs with prepositions',
			de: 'Konjunktiv II for tact; nouns with fixed prepositions; modal particles',
			fr: 'softening with conditional; double pronouns; subjunctive of request',
			it: 'softening with conditional; double pronouns; formal lei commands'
		}
	},
	{
		id: 'formal-writing',
		level: 'B2',
		title: 'Formal letters',
		can: [
			'Can write a complaint that gets results',
			'Can make a formal request',
			'Can choose the right tone for the reader'
		],
		grammar: {
			en: 'formal linking; inversion in had you …, should you …; passive reporting',
			es: 'formal formulas; le rogaría que + subjunctive; gerund, correct uses',
			de: 'formal formulas; noun–verb phrases; genitive prepositions',
			fr: 'formal formulas; present participle; après + past infinitive',
			it: 'formal formulas; gerund and past infinitive; la prego di'
		}
	},
	{
		id: 'reporting',
		level: 'B2',
		title: 'Who said what',
		can: [
			'Can report a discussion with different views',
			'Can bring together information from several sources',
			'Can show distance from a claim'
		],
		grammar: {
			en: 'tense shifts; reporting verbs + patterns',
			es: 'reported speech with tense and mood shifts; según, por lo visto',
			de: 'Konjunktiv I; laut, angeblich; sollen / wollen for claims',
			fr: 'tense agreement in reported speech; selon + conditional',
			it: 'tense agreement; future in the past: avrebbe fatto; secondo + conditional'
		}
	},
	{
		id: 'numbers-and-trends',
		level: 'B2',
		title: 'Trends and figures',
		can: [
			'Can describe a chart and what it shows',
			'Can compare developments',
			'Can draw careful conclusions'
		],
		grammar: {
			en: 'by / to / from with change; double comparatives; noun phrases',
			es: 'cuanto más … más; percentages and agreement; verbs of change',
			de: 'um / auf with change; je nachdem; compound nouns',
			fr: 'plus … plus; percentages and agreement; nominalisation',
			it: 'più … più; percentages and agreement; nominalisation'
		}
	},
	{
		id: 'everyday-idiom',
		level: 'B2',
		title: 'Talking like locals',
		can: [
			'Can follow a lively talk between friends',
			'Can use common idioms and fillers',
			'Can joke and tease without offending'
		],
		understanding: [0],
		grammar: {
			en: 'phrasal verbs; ellipsis; would for past habits; emphatic do',
			es: 'se with accidental events; idioms; diminutives; fillers',
			de: 'modal particles: doch, mal, halt; word order for emphasis; idioms',
			fr: 'spoken dropping of ne; ça, on; dislocation; idioms',
			it: 'ne and ci in idioms: farcela, andarsene; dislocation; fillers'
		}
	},
	{
		id: 'presenting',
		level: 'C1',
		title: 'Holding an audience',
		can: [
			'Can give a clear, structured talk on a complex topic',
			'Can handle difficult questions',
			'Can signpost and come back after digressions'
		],
		grammar: {
			en: 'inversion for emphasis; clefts; signposting',
			es: 'information order; clefts: fue … quien; signposting',
			de: 'information order in the middle field; extended attributes, unpacked for speech',
			fr: 'emphasis: c’est … que, quant à; signposting',
			it: 'emphasis and word order; signposting; quanto a'
		}
	},
	{
		id: 'between-the-lines',
		level: 'C1',
		title: 'Between the lines',
		can: [
			'Can notice irony, hints and attitude',
			'Can explain what a text implies',
			'Can say things indirectly themselves'
		],
		understanding: [0],
		grammar: {
			en: 'stance adverbs; understatement; intonation; would-be',
			es: 'mood for shades: indicative or subjunctive by choice; irony markers',
			de: 'modals for certainty: dürfte, müsste; particles; Konjunktiv for distance',
			fr: 'press conditional; ne … guère; litotes',
			it: 'conditional of distance; imperfect for softness; understatement'
		}
	},
	{
		id: 'changing-tone',
		level: 'C1',
		title: 'The right tone',
		can: [
			'Can move between casual, neutral and formal',
			'Can rewrite a text for another reader',
			'Can spot a word that does not fit'
		],
		understanding: [2],
		grammar: {
			en: 'Latinate or phrasal verb; contraction; nominalisation',
			es: 'usted / vos / vosotros awareness; formal and everyday pairs; future subjunctive in legal reading',
			de: 'nominal or verbal style; genitive or von; spoken and written forms',
			fr: 'inverted questions; ne kept or dropped; everyday and literary pairs',
			it: 'congiuntivo or everyday indicative; formal pairs; egli / lui'
		}
	},
	{
		id: 'persuading',
		level: 'C1',
		title: 'Winning people over',
		can: [
			'Can persuade without pressure',
			'Can concede a point and turn it round',
			'Can write a strong opinion piece'
		],
		grammar: {
			en: 'concessive patterns: much as, granted; rhetorical questions; negative inversion',
			es: 'por mucho que, si bien; repeated subjunctive: sea como sea',
			de: 'so … auch, wenn auch; wohingegen; rhetorical questions',
			fr: 'quoi que, quelque … que; si … que; ne expletive',
			it: 'per quanto, comunque + subjunctive; ammesso che'
		}
	},
	{
		id: 'research-writing',
		level: 'C1',
		title: 'Writing up research',
		can: [
			'Can summarise long, demanding texts',
			'Can cite and connect sources',
			'Can write a clear, well-organised essay'
		],
		grammar: {
			en: 'nominal groups; hedging; participle clauses',
			es: 'impersonal style; absolute participle; cohesion',
			de: 'extended participle phrases; noun–verb phrases; reference words',
			fr: 'nominal style; participle clauses; il convient de; cohesion',
			it: 'impersonal style; absolute participle and gerund; cohesion'
		}
	},
	{
		id: 'delicate-talks',
		level: 'C1',
		title: 'Delicate conversations',
		can: [
			'Can raise a sensitive subject',
			'Can calm a conflict between others',
			'Can refuse or give bad news with care'
		],
		grammar: {
			en: 'softeners stacked: I was wondering whether; vague language',
			es: 'politeness with imperfect and conditional perfect; indirect refusals',
			de: 'past Konjunktiv II for tact; particles eben, wohl; impersonal phrasing',
			fr: 'conditional perfect for tact; on for distance; euphemism',
			it: 'conditional perfect for tact; impersonal si; euphemism'
		}
	},
	{
		id: 'your-field',
		level: 'C1',
		title: 'Your own field',
		can: [
			'Can talk with specialists in their field',
			'Can explain the same thing to a newcomer',
			'Can read a professional text without help'
		],
		understanding: [2],
		grammar: {
			en: 'compound nouns; defining and classifying; word formation',
			es: 'term building; prefixes and suffixes; relational adjectives',
			de: 'long compounds; prefixes be-, ent-, er-, ver-; definitions',
			fr: 'term building; relational adjectives; preposition choice: de or à',
			it: 'term building; prefixes and suffixes; noun + di / da / a'
		}
	},
	{
		id: 'vivid-stories',
		level: 'C1',
		title: 'Telling it vividly',
		can: [
			'Can tell a story with rhythm and detail',
			'Can play with viewpoint and time',
			'Can read modern fiction for pleasure'
		],
		understanding: [2],
		grammar: {
			en: 'historic present; participle clauses; vivid verbs',
			es: 'narrative imperfect; past tenses for viewpoint; free indirect speech',
			de: 'Präteritum style; free indirect speech; vivid verbs with prefixes',
			fr: 'passé simple in reading; historic present; free indirect speech',
			it: 'passato remoto; narrative imperfect; free indirect speech'
		}
	},
	{
		id: 'shades-of-meaning',
		level: 'C2',
		title: 'Shades of meaning',
		can: [
			'Can choose exactly between near synonyms',
			'Can correct a small misunderstanding smoothly',
			'Can express doubt or certainty in fine steps'
		],
		grammar: {
			en: 'near synonyms; collocation; modality in fine steps',
			es: 'near synonyms; mood and tense contrasts; adjective place',
			de: 'near synonyms by prefix; modal shades; particle combinations',
			fr: 'near synonyms; adjective place; mood contrasts',
			it: 'near synonyms; altered nouns: -ino, -one, -accio; mood contrasts'
		}
	},
	{
		id: 'wordplay',
		level: 'C2',
		title: 'Humour and wordplay',
		can: [
			'Can get and explain a pun',
			'Can use humour that fits the company',
			'Can recognise a quotation or an allusion'
		],
		understanding: [2],
		grammar: {
			en: 'ambiguity; idiom twisting; allusion',
			es: 'double meanings; twisted sayings; regional humour',
			de: 'compound inventions; twisted sayings; ambiguity',
			fr: 'homophones; twisted sayings; verlan awareness',
			it: 'double meanings; twisted sayings; dialect colour'
		}
	},
	{
		id: 'great-writing',
		level: 'C2',
		title: 'Great writing',
		can: [
			'Can read demanding literature',
			'Can discuss how a style works',
			'Can imitate a style'
		],
		understanding: [0],
		grammar: {
			en: 'older and poetic syntax; inversion; archaic forms in reading',
			es: 'literary past forms: -ra as pluperfect; hyperbaton',
			de: 'literary Konjunktiv; long periods; older genitive objects',
			fr: 'passé simple, past anterior, imperfect subjunctive in reading',
			it: 'trapassato remoto; literary pronouns; inversion'
		}
	},
	{
		id: 'many-voices',
		level: 'C2',
		title: 'Accents and eras',
		can: [
			'Can follow speakers from different regions',
			'Can recognise older and regional forms',
			'Can explain differences to others'
		],
		understanding: [0, 1],
		grammar: {
			en: 'major varieties: vocabulary, grammar, accents',
			es: 'voseo; Peninsular and American usage; local vocabulary',
			de: 'Austrian and Swiss usage; dialect features; regional Perfekt',
			fr: 'Quebec, Belgian, Swiss, African usage',
			it: 'regional Italian; dialect features; choice of past tense'
		}
	},
	{
		id: 'bridging',
		level: 'C2',
		title: 'Between experts',
		can: [
			'Can bring together conflicting sources in one account',
			'Can interpret between people who disagree',
			'Can reshape a dense text for the public'
		],
		grammar: {
			en: 'condensing; reformulating; neutral reporting verbs',
			es: 'condensing; reformulating: es decir, o sea; neutral reporting',
			de: 'resolving nominal style; Konjunktiv I kept consistent; reformulating',
			fr: 'condensing; reformulating: autrement dit; neutral reporting',
			it: 'condensing; reformulating: ossia, vale a dire; neutral reporting'
		}
	},
	{
		id: 'own-voice',
		level: 'C2',
		title: 'Your own voice',
		can: [
			'Can write with a recognisable style',
			'Can edit a text down to what matters',
			'Can speak off the cuff with elegance'
		],
		grammar: {
			en: 'rhythm; sentence variety; cutting',
			es: 'rhythm; sentence variety; avoiding calques',
			de: 'rhythm; verb bracket under control; avoiding heavy nouns',
			fr: 'rhythm; sentence variety; avoiding repetition',
			it: 'rhythm; sentence variety; avoiding bureaucratic style'
		}
	}
];

const byId = new Map(UNITS.map((unit) => [unit.id, unit]));
export const findUnit = (id: string | null) => (id ? (byId.get(id) ?? null) : null);
export const unitsOf = (level: Level) => UNITS.filter((unit) => unit.level === level);

/** What people can do by the end of a level, the way they read it. */
export const CHECKPOINTS: Record<Level, string> = {
	A1: 'Get by when people speak slowly: introduce yourself, order, shop, find your way, make plans.',
	A2: 'Manage everyday life: trips, appointments, work, home. Compare things and tell what happened.',
	B1: 'Cope with most situations on your own. Tell stories, give advice, say what you hope for and why.',
	B2: 'Hold your own in long conversations. Argue a point, follow the news, write a formal letter.',
	C1: 'Speak without looking for words. Present, persuade, and choose the tone that fits.',
	C2: 'Understand practically everything, with its humour and allusions, and write in your own style.'
};

/** Whose view "they" is when it is not the learner's. */
const OTHERS = /\bask (?:somebody|others) .*|\bfor them\b/;
const YOU: Record<string, string> = { they: 'you', them: 'you', their: 'your', themselves: 'yourself' };

/** A can-do the way the learner reads it: "Say your name, where you are from and what you do". */
export function toLearner(can: string) {
	const text = can.replace(/^Can /, '');
	const others = OTHERS.exec(text);
	const said = text.replace(/\b(they|them|their|themselves)\b/g, (word, _, place: number) =>
		others && place >= others.index && place < others.index + others[0].length
			? word
			: (YOU[word] ?? word)
	);
	return said.charAt(0).toUpperCase() + said.slice(1);
}
