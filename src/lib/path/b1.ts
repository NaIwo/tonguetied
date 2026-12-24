import type { ChapterDraft } from './chapter.ts';

export const B1: ChapterDraft[] = [
	{
		title: 'People and their stories',
		goal: 'Tell a story people want to hear, and talk about friends and feelings.',
		units: [
			{
				id: 'telling-stories',
				title: 'Telling a story',
				goal: 'Tell a true story so that people keep listening.',
				can: [
					'Can tell a true story with background and a turning point',
					'Can keep listeners interested',
					'Can react to others’ stories'
				],
				words: 'things that happen; surprise; beginnings and endings of a story',
				grammar: {
					en: 'I was waiting when …, I had already left; suddenly, in the end; You’ll never guess what happened; Really?',
					es: 'indefinido, imperfecto and pluscuamperfecto: ya se había ido; de repente, al final; ¡no me digas!',
					de: 'Präteritum: ging, kam, sah; Plusquamperfekt: ich hatte vergessen; als, während, nachdem; auf einmal',
					fr: 'passé composé, imparfait and plus-que-parfait: j’avais oublié; soudain, finalement; ah bon ?, c’est pas vrai !',
					it: 'passato prossimo, imperfetto and trapassato: avevo dimenticato; all’improvviso, alla fine; ma dai!',
					pl: 'właśnie wychodziłem / wychodziłam, kiedy …; zacząć, przestać + imperfective; nagle, w końcu; naprawdę?'
				},
				sounds: {
					en: 'pausing before the point of a story; a voice that rises with surprise',
					es: 'pausing before the point of a story; a voice that rises with surprise',
					de: 'pausing before the point of a story; the main word of each sentence',
					fr: 'groups of words with the weight on the last part; a voice that rises with surprise',
					it: 'pausing before the point of a story; long vowels in loud parts',
					pl: 'pausing before the point of a story; the main word of each sentence'
				}
			},
			{
				id: 'old-friends',
				title: 'Old friends',
				goal: 'Tell how you met, and what makes a good friend.',
				can: [
					'Can say how they met a friend and what has become of the friendship',
					'Can say what makes a good friend',
					'Can talk about an argument and how it ended'
				],
				words: 'friendship; getting on and falling out; character',
				grammar: {
					en: 'get on with, fall out, make up; We’ve known each other for years; a friend I can trust; used to',
					es: 'llevarse bien, caer bien; nos conocemos desde hace años; seguimos viéndonos; un amigo en el que confío',
					de: 'ein Freund, den ich mag, dem ich vertraue, mit dem ich …: relative clauses; sich streiten, sich vertragen; einander',
					fr: 'se connaître, se disputer, se réconcilier; on se voit depuis des années; quelqu’un à qui, avec qui, en qui',
					it: 'conoscersi, litigare, fare pace; ci conosciamo da anni, non ci vediamo da anni; un amico di cui mi fido, con cui …',
					pl: 'znamy się, lubimy się, pokłóciliśmy się; przyjaciel, któremu ufam, z którym …: który in all cases; siebie, sobie'
				}
			},
			{
				id: 'feelings',
				title: 'Feelings and reactions',
				goal: 'Say how something makes you feel, and comfort somebody.',
				can: [
					'Can say how something makes them feel and why',
					'Can comfort or congratulate somebody',
					'Can describe a relationship'
				],
				words: 'feelings; comfort; good and bad news',
				grammar: {
					en: 'worried about, proud of, afraid of; It makes me + adjective or verb; so tired that …, such a long day that …; I’m sorry to hear that',
					es: 'me alegra que, me da pena que + subjuntivo; subjuntivo: que hable, que tengas, que sea, que vayas; ponerse triste, contento; ¡cuánto lo siento!',
					de: 'sich freuen über or auf, sich ärgern über; darüber, darauf, dass …; Worüber …?, Worauf …?; stolz auf',
					fr: 'je suis content que, j’ai peur que + subjonctif; ça me rend triste; je suis désolé pour toi; subjonctif: que je parte, que tu fasses, qu’il soit, qu’il aille',
					it: 'sono contento che, ho paura che + congiuntivo; congiuntivo: che io parli, che tu venga, che sia, che abbia; mi rende triste; mi dispiace per te; volersi bene',
					pl: 'cieszyć się z, bać się + genitive; złościć się na, martwić się o + accusative; przykro mi, że …; tak …, że …'
				}
			},
			{
				id: 'missing-word',
				title: 'When a word is missing',
				goal: 'Keep talking when you do not know the word.',
				can: [
					'Can explain what they mean without the exact word',
					'Can ask for the word and use it at once',
					'Can keep talking while they look for a word',
					'Can check that they have understood another person'
				],
				words: 'kinds of things; purposes; fillers; checking',
				grammar: {
					en: 'a kind of, something you use to …; the person who, the place where, the thing which …; What do you call …?; so you mean …',
					es: 'una especie de, algo para …; la cosa con la que …, el sitio en el que …; ¿cómo se llama …?; o sea que …',
					de: 'eine Art …, so etwas wie …; irgendein, irgendwo; etwas, womit man …; der Ort, an dem …; Wie nennt man …?; du meinst also, dass …',
					fr: 'une sorte de, un truc pour …; ce qui, ce que; l’endroit où, la chose avec laquelle …; comment on appelle … ?; tu veux dire que …',
					it: 'una specie di, una cosa per …; la cosa con cui …, il posto in cui …; come si chiama …?; vuoi dire che …',
					pl: 'coś w rodzaju + genitive; coś, czym się …; ktoś, kto …; to, co …; jak się nazywa …?; czyli chodzi ci o to, że …'
				}
			},
			{
				id: 'a-life-story',
				title: 'A life story',
				goal: 'Tell the life of somebody you admire.',
				can: [
					'Can tell the life story of a person they admire',
					'Can read a short biography and pick out what matters',
					'Can write a short life story in the right order'
				],
				understanding: [1],
				words: 'being born, growing up, marrying, moving; work and success; years and ages',
				grammar: {
					en: 'was born, grew up; at the age of, in her thirties; after leaving school; while, during, until; became famous',
					es: 'nació, se mudó, se casó; a los veinte años, al cabo de un año; después de terminar; durante dos años',
					de: 'wurde geboren, zog um, heiratete: Präteritum; mit zwanzig, im Jahr …; bevor, nachdem, seitdem; das Leben meiner Großmutter: genitive',
					fr: 'il est né, elle a vécu, il s’est installé; à l’âge de vingt ans; après avoir quitté; pendant, au bout de',
					it: 'è nato, si è trasferita, ha vissuto; a vent’anni, dopo un anno; dopo aver finito; nacque, visse: only to read',
					pl: 'urodził się, przeprowadziła się, ożenił się, wyszła za mąż; w wieku dwudziestu lat, w latach dziewięćdziesiątych; po studiach; przez dwa lata'
				}
			}
		],
		review: {
			id: 'an-evening-of-stories',
			title: 'An evening of stories',
			goal: 'Tell a story from beginning to end, and listen well to others.',
			can: [
				'Can tell a story of several minutes that has a beginning, a middle and an end',
				'Can show that they are listening, ask back and comfort somebody',
				'Can write to a friend about something that has moved them'
			]
		}
	},
	{
		title: 'Opinions and advice',
		goal: 'Say what you think and why, disagree without a quarrel, and give good advice.',
		units: [
			{
				id: 'agreeing',
				title: 'Agreeing and disagreeing',
				goal: 'Say what you think and why, and disagree politely.',
				can: [
					'Can give a view and back it up',
					'Can disagree politely',
					'Can ask others what they think'
				],
				words: 'opinions; reasons; agreeing in part',
				grammar: {
					en: 'although, however, because of; It’s cheaper, isn’t it?; I see what you mean, but …; I’d say',
					es: 'no creo que + subjuntivo, but creo que + indicativo; aunque, sin embargo; tienes razón en que …',
					de: 'obwohl, trotzdem; Ich finde es wichtig, … zu + verb; meiner Meinung nach ist …; Das stimmt schon, aber …',
					fr: 'je ne pense pas que + subjonctif, but je pense que + indicatif; pourtant, même si; tu as raison, mais …',
					it: 'penso che, credo che + congiuntivo; anche se, però, invece; hai ragione, ma …; non è vero che …; congiuntivo passato: credo che sia già partito',
					pl: 'zgadzam się z + instrumental; nie sądzę, żeby …; chociaż, jednak, ponieważ; masz rację, ale …'
				}
			},
			{
				id: 'city-or-country',
				title: 'City or country?',
				goal: 'Compare two ways of living, and say what matters to you.',
				can: [
					'Can compare two ways of living, with good and bad sides',
					'Can say what matters most to them and why',
					'Can take part in a talk about where to live'
				],
				words: 'town and country; traffic, quiet, culture; advantages and disadvantages',
				grammar: {
					en: 'much cheaper, far less stressful; just as … as, not nearly as … as; both … and, neither … nor; while, whereas',
					es: 'mucho más barato; tanto … como, no tan … como; lo bueno es que …, lo malo; mientras que; ni … ni',
					de: 'viel billiger, eine ruhigere Gegend; sowohl … als auch, weder … noch, entweder … oder; während',
					fr: 'bien moins cher; autant de … que; meilleur or mieux; l’avantage, c’est que …; tandis que; ni … ni',
					it: 'molto meno caro; migliore or meglio; il vantaggio è che …; mentre, invece; né … né',
					pl: 'dużo taniej, o wiele spokojniej; im …, tym …; zarówno …, jak i …; ani …, ani …; w porównaniu z + instrumental'
				}
			},
			{
				id: 'advice',
				title: 'Giving advice',
				goal: 'Describe a problem, and help somebody with theirs.',
				can: [
					'Can describe a problem',
					'Can give and weigh advice',
					'Can explain how they would act'
				],
				words: 'problems; solutions; what one could do',
				grammar: {
					en: 'If I were you, I’d …; You’d better …, you ought to …; suggest + -ing; it’s worth + -ing; What would you do?',
					es: 'condicional: yo que tú, hablaría …; deberías …; no te preocupes, no lo hagas: no + subjuntivo; te recomiendo que + subjuntivo; ¿y si …?',
					de: 'an deiner Stelle würde ich …; wäre, hätte, könnte, sollte; Ich rate dir, … zu + verb; Es wäre besser, wenn …',
					fr: 'conditionnel: à ta place, je parlerais …; tu devrais, tu pourrais; il vaut mieux + verb; il faut que tu + subjonctif',
					it: 'condizionale: al posto tuo parlerei …; dovresti, potresti; ti consiglio di + verb; sarebbe meglio …',
					pl: 'na twoim miejscu porozmawiałbym / porozmawiałabym …; radzę ci, żebyś …; mógłbyś / mogłabyś …; lepiej nie + verb'
				}
			},
			{
				id: 'living-well',
				title: 'Living well',
				goal: 'Talk about good and bad habits, and how to change them.',
				can: [
					'Can talk about their good and bad habits',
					'Can explain how they have changed a habit or could change it',
					'Can sum up tips from an article or a podcast'
				],
				words: 'sleep, stress, food, exercise; habits; body and mind',
				grammar: {
					en: 'stop smoking, try to sleep, avoid eating: -ing or to; by walking to work; instead of; I’ve been sleeping better',
					es: 'es importante que + subjuntivo; dejar de, evitar + verb; llevo un mes corriendo; en vez de; caminando',
					de: 'um … zu, ohne … zu, statt … zu; anfangen, aufhören, versuchen + zu; auf Zucker verzichten; es fällt mir leicht',
					fr: 'en marchant: gérondif; essayer de, éviter de, arriver à; au lieu de; il est important de + verb, que + subjonctif',
					it: 'camminando: gerundio; cercare di, evitare di, riuscire a; invece di; è importante che + congiuntivo',
					pl: 'zamiast + verb; starać się, unikać + genitive; coraz lepiej, coraz częściej; dzięki + dative'
				}
			},
			{
				id: 'hopes',
				title: 'Hopes and wishes',
				goal: 'Say what you hope for, and wish others well.',
				can: [
					'Can talk about goals and what is needed for them',
					'Can say what they want from others',
					'Can write a personal message with wishes'
				],
				words: 'goals; wishes; what stands in the way',
				grammar: {
					en: 'I want you to …; I hope it works, I wish it worked; so that, in order to; I’m looking forward to + -ing',
					es: 'quiero que, espero que, ojalá + subjuntivo; para + verb, para que + subjuntivo; ¡que tengas suerte!',
					de: 'um … zu, damit; ich hätte gern, ich wäre gern, wenn ich nur …; Ich möchte, dass du …; hoffentlich',
					fr: 'je veux que, je voudrais que, pour que + subjonctif; j’espère que + indicatif; si seulement …; pourvu que as a phrase',
					it: 'voglio che, spero che + congiuntivo; per + verb, perché + congiuntivo; magari! as a phrase; in bocca al lupo!',
					pl: 'chcę, żebyś przyszedł / przyszła; marzyć o + locative; żeby + verb; oby!, powodzenia!; gdyby się udało'
				}
			}
		],
		review: {
			id: 'a-friend-asks',
			title: 'A friend asks what to do',
			goal: 'Help a friend decide, face to face and in a letter.',
			can: [
				'Can talk a decision over with a friend, for and against',
				'Can give advice by letter and explain it',
				'Can say what they would add to an advice column'
			]
		}
	},
	{
		title: 'When things go wrong',
		goal: 'Get out of trouble: a cancelled journey, a bad purchase, a misunderstanding, an emergency.',
		units: [
			{
				id: 'travel-trouble',
				title: 'Travel trouble',
				goal: 'Sort out a cancelled train or a wrong booking.',
				can: [
					'Can sort out a cancelled journey or a bad booking',
					'Can explain what they expected',
					'Can find another solution'
				],
				words: 'delays; cancellations; tickets and refunds; other ways to get there',
				grammar: {
					en: 'Could you tell me when it leaves?, Do you know where it is?: no question order in the second part; due to; I was expecting …; instead',
					es: '¿sabe si …?, ¿me puede decir cuándo …?; debido a, por culpa de; esperaba que … as a phrase; en lugar de',
					de: 'Könnten Sie nachsehen, ob …?; wegen des Streiks, statt des Zuges (genitive); eigentlich sollte …; stattdessen',
					fr: 'savez-vous si … ?, je voudrais savoir quand …; à cause de; je m’attendais à; il me l’a dit, je le lui ai montré; à la place; ma valise, je l’ai perdue',
					it: 'sa se …?, mi può dire quando …?; a causa di; mi aspettavo …; me lo può cambiare?, glielo mostro; invece',
					pl: 'czy pan wie, czy …?, kiedy …?; z powodu + genitive; odwołany, opóźniony; miał być o piątej; zamiast + genitive'
				}
			},
			{
				id: 'complaining',
				title: 'Making a complaint',
				goal: 'Get your money back, and stay polite.',
				can: [
					'Can explain what is wrong with a purchase or a service',
					'Can say what they want: money back, a repair, a new one',
					'Can stay polite and firm when somebody refuses',
					'Can write a short complaint'
				],
				words: 'faults; guarantees and receipts; customer service',
				grammar: {
					en: 'It was supposed to …, it hasn’t arrived yet; I’d like a refund; I’m afraid that …; have it repaired; If not, I’ll …',
					es: 'todavía no ha llegado; quiero que me devuelvan …; dígame, no me cuelgue: usted commands; estropeado, equivocado',
					de: 'ich hätte gern mein Geld zurück; Das kann doch nicht sein; innerhalb einer Woche; Sorgen Sie bitte dafür, dass …',
					fr: 'je voudrais être remboursé; il devait arriver …; il manque …; je vous demande de + verb; sinon',
					it: 'doveva arrivare …; vorrei un rimborso; mancano due pezzi; mi dica, mi mandi: Lei commands; altrimenti',
					pl: 'chcę złożyć reklamację; proszę o zwrot pieniędzy, o wymianę; miało działać, a nie działa; w ciągu tygodnia; w takim razie'
				}
			},
			{
				id: 'misunderstandings',
				title: 'That is not what I meant',
				goal: 'Clear up a misunderstanding, and say sorry.',
				can: [
					'Can clear up a misunderstanding',
					'Can say again in other words what they mean',
					'Can apologise and accept an apology'
				],
				words: 'meaning; tone; apologising; making up',
				grammar: {
					en: 'What I meant was …; I thought you said …; I didn’t mean to + verb; not … but …; I shouldn’t have as a phrase',
					es: 'lo que quería decir es que …; pensaba que + imperfecto; no … sino …; es decir; sin querer',
					de: 'Ich habe gemeint, dass …; ich dachte, du …; nicht …, sondern …; mit anderen Worten; Das war nicht so gemeint',
					fr: 'ce que je voulais dire, c’est que …; je croyais que + imparfait; non pas … mais …; autrement dit; je ne l’ai pas fait exprès',
					it: 'quello che volevo dire è che …; credevo che … as a phrase; non … ma …; cioè, anzi; non l’ho fatto apposta; avrei dovuto dirtelo as a phrase',
					pl: 'chodziło mi o to, że …; myślałem / myślałam, że …; nie …, tylko …; to znaczy; nie chciałem / nie chciałam cię urazić'
				}
			},
			{
				id: 'emergency',
				title: 'An emergency',
				goal: 'Call for help, and say where you are and what happened.',
				can: [
					'Can call for help and say where they are and what has happened',
					'Can follow instructions in an emergency',
					'Can tell the police or a doctor what they saw'
				],
				understanding: [1],
				words: 'accidents; fire, police, ambulance; injuries; first aid',
				grammar: {
					en: 'There’s been an accident; Stay calm, don’t move him; until, as soon as; He was crossing when …; I’ve hurt myself, she cut herself; in case',
					es: 'ha habido un accidente; llame, no lo mueva; en cuanto, hasta que as phrases; estaba cruzando cuando …',
					de: 'Es gab einen Unfall; Rufen Sie …, bewegen Sie ihn nicht; sobald, bis, bevor; Er wollte gerade …, als …',
					fr: 'il y a eu un accident; appelez, ne le bougez pas; dès que, jusqu’à ce que as a phrase; il venait de …, il allait …, quand …',
					it: 'c’è stato un incidente; chiami, non lo muova; appena, finché; stava attraversando quando …; stava per …',
					pl: 'zdarzył się wypadek; niech pan dzwoni, niech ktoś pomoże; nie ruszać!; zanim, dopóki nie; ktoś, coś, gdzieś'
				}
			},
			{
				id: 'guesses',
				title: 'What could it be?',
				goal: 'Guess what is going on, and say how sure you are.',
				can: [
					'Can guess what is behind something strange',
					'Can say how sure they are',
					'Can rule something out and say why'
				],
				words: 'certain, likely, impossible; clues; explanations',
				grammar: {
					en: 'It might be, could be, must be, can’t be; He’s probably …; It looks as if …; maybe, definitely',
					es: 'estará en casa: future for guesses; debe de ser, puede que + subjuntivo; a lo mejor, seguro que; parece que …',
					de: 'Er wird wohl krank sein; Das könnte, das muss, das kann nicht … sein; wahrscheinlich, bestimmt; Es sieht so aus, als ob … as a phrase',
					fr: 'il doit être, il pourrait être; peut-être que …, sans doute; il est possible que + subjonctif; on dirait que …; il aura oublié as a phrase',
					it: 'sarà a casa: future for guesses; deve essere, potrebbe essere; può darsi che, sembra che + congiuntivo; di sicuro',
					pl: 'chyba, pewnie, na pewno; to musi być, to może być, to nie może być; wydaje mi się, że …; wygląda na to, że …'
				}
			}
		],
		review: {
			id: 'a-day-gone-wrong',
			title: 'The day it all went wrong',
			goal: 'Get through a day when nothing works, and report it.',
			can: [
				'Can solve a problem they did not expect, on the phone and face to face',
				'Can report what happened in the right order and answer questions',
				'Can write to ask for their money back'
			]
		}
	},
	{
		title: 'Work and learning',
		goal: 'Get a job, work with others, write to an office and give a short talk.',
		units: [
			{
				id: 'getting-a-job',
				title: 'Getting the job',
				goal: 'Talk about what you can do, and write a short application.',
				can: [
					'Can describe their experience and strengths',
					'Can answer ordinary interview questions',
					'Can write a short application'
				],
				words: 'jobs and duties; skills; applications; working hours and pay',
				grammar: {
					en: 'I’ve been working there since …, I’ve finished …; for, since, ago; responsible for; I’m writing to apply for …',
					es: 'llevo dos años trabajando en …; he trabajado or trabajé; desde hace; encargado de; formal usted',
					de: 'der Kollege, den Kollegen: some nouns take -(e)n; die Firma, bei der …; seit, vor, bis; Sehr geehrte …, Mit freundlichen Grüßen',
					fr: 'j’y travaille depuis, j’y ai travaillé pendant; le poste dont je parle; chargé de; Madame, Monsieur; cordialement',
					it: 'lavoro qui da …, ho lavorato per …; l’azienda in cui, per cui …; responsabile di; formal Lei; cordiali saluti',
					pl: 'pracuję od, pracowałem / pracowałam przez; odpowiadać za, znać się na; Szanowni Państwo; z poważaniem'
				}
			},
			{
				id: 'working-together',
				title: 'Working as a team',
				goal: 'Share out a task, and say how far you have got.',
				can: [
					'Can plan a task with others and share it out',
					'Can say how far they have got and what is missing',
					'Can suggest something and react to suggestions'
				],
				words: 'tasks; deadlines; suggestions; who does what',
				grammar: {
					en: 'Why don’t we …?, What if we …?; by Friday, until Friday; I’ll have to …; be in charge of; I’ve almost finished',
					es: '¿y si + presente?, ¿qué tal si …?; para el viernes; encargarse de; que lo haga Ana; ya casi está; hace falta',
					de: 'Wollen wir …?, Wie wäre es, wenn …?; bis Freitag, spätestens; sich kümmern um; du brauchst nicht … zu; fast fertig',
					fr: 'et si on + imparfait ?; d’ici vendredi, avant; s’occuper de; c’est à Anna de + verb; il reste à + verb; on n’a plus qu’à',
					it: 'e se lo facessimo insieme? as a phrase, che ne dici di …?; entro venerdì; occuparsi di; tocca ad Anna; manca ancora …; farcela',
					pl: 'może zrobimy …, zróbmy …; niech Ania to zrobi; do piątku, na piątek; zająć się + instrumental; zostało nam …; damy radę'
				}
			},
			{
				id: 'learning',
				title: 'Learning something new',
				goal: 'Say what was hard to learn, and ask until you get it.',
				can: [
					'Can say how they learned something and what was hard',
					'Can ask for an explanation and say what they do not get',
					'Can choose a course and give reasons'
				],
				words: 'courses and training; exams; talent and practice; success and failure',
				grammar: {
					en: 'manage to, be able to, succeed in; the more … the better; get used to + -ing; I could or I was able to',
					es: 'conseguir, lograr + verb; seguir + gerundio; cuanto más …, mejor; aprender a; sin + verb; no entiendo por qué …',
					de: 'es gelingt mir, … zu; je mehr …, desto besser; während, sobald; Es macht Spaß, … zu; Ich verstehe nicht, warum …',
					fr: 'réussir à, arriver à, apprendre à; plus …, mieux …; en faisant; sans + verb; je ne comprends pas pourquoi …',
					it: 'riuscire a, imparare a; più …, meglio …; facendo; senza + verb; non capisco perché …; me la cavo',
					pl: 'udało mi się + verb; nauczyć się or uczyć się; im więcej …, tym lepiej; nie rozumiem, dlaczego …; dać radę'
				}
			},
			{
				id: 'offices',
				title: 'Letters to an office',
				goal: 'Write to an office, and understand what it answers.',
				can: [
					'Can write a formal enquiry',
					'Can understand the main points of an official letter',
					'Can explain their case at a counter and ask what comes next'
				],
				understanding: [1],
				words: 'official words; documents; deadlines; requests',
				grammar: {
					en: 'I am writing to ask whether …; I would be grateful if …; Please find attached …; must be sent by …; Yours sincerely',
					es: 'le escribo para …; quisiera saber si …; le agradecería … as a phrase; adjunto; debe presentarse antes de …; un cordial saludo',
					de: 'hiermit, anbei; Könnten Sie mir bitte mitteilen, ob …?; der Antrag wird geprüft, muss abgegeben werden: Passiv; innerhalb + genitive; laut Vertrag',
					fr: 'je vous écris au sujet de …; pourriez-vous me dire si … ?; veuillez trouver ci-joint; doit être envoyé avant … as a phrase; je vous prie de as a phrase',
					it: 'Le scrivo per …; vorrei sapere se …; in allegato; deve essere presentato entro … as a phrase; La ringrazio; distinti saluti',
					pl: 'zwracam się z prośbą o + accusative; uprzejmie proszę o …; w załączniku; należy złożyć do …; w związku z + instrumental; z poważaniem'
				}
			},
			{
				id: 'short-talk',
				title: 'A short talk',
				goal: 'Give a short talk about something you know well.',
				can: [
					'Can give a short prepared talk on something they know well',
					'Can lead listeners through it: beginning, points, end',
					'Can answer simple questions after it'
				],
				words: 'ordering points; examples; asking and answering',
				grammar: {
					en: 'I’d like to talk about …; first of all, next, finally; for example, as you can see; That brings me to …; Good question',
					es: 'voy a hablar de …; en primer lugar, además, por último; por ejemplo, como veis; en cuanto a; buena pregunta',
					de: 'Ich möchte über … sprechen; zuerst, außerdem, zum Schluss; zum Beispiel, wie Sie sehen; Was … betrifft; Gute Frage',
					fr: 'je vais vous parler de …; d’abord, de plus, pour finir; par exemple, comme vous voyez; en ce qui concerne; bonne question',
					it: 'vorrei parlarvi di …; prima di tutto, inoltre, infine; per esempio, come vedete; per quanto riguarda; bella domanda',
					pl: 'chciałbym / chciałabym opowiedzieć o …; po pierwsze, poza tym, na koniec; na przykład, jak widać; jeśli chodzi o + accusative; dobre pytanie'
				},
				sounds: {
					en: 'pauses instead of fillers; the loud word that carries the point',
					es: 'pauses instead of fillers; a voice that falls at the end of a point',
					de: 'pauses instead of fillers; long words loud on their first part: HAUPTbahnhof',
					fr: 'pauses instead of fillers; one breath for one group of words',
					it: 'pauses instead of fillers; a voice that falls at the end of a point',
					pl: 'pauses instead of fillers; hard groups at an easy pace: wszystko, przede wszystkim'
				}
			}
		],
		review: {
			id: 'the-new-job',
			title: 'The new job',
			goal: 'Get through the interview and the first days.',
			can: [
				'Can get through a job interview that they have prepared',
				'Can present themselves and an idea to a new team',
				'Can write the messages that go with it: application, question, thanks'
			]
		}
	},
	{
		title: 'Changes',
		goal: 'Talk about new stages in life: moving, money, life online, and how things work.',
		units: [
			{
				id: 'life-changes',
				title: 'Changes in life',
				goal: 'Tell what has changed in your life, and why.',
				can: [
					'Can talk about turning points',
					'Can say what has changed and why',
					'Can compare ways of living'
				],
				words: 'decisions; family; giving up and starting again',
				grammar: {
					en: 'get older, become, turn into; used to live, get used to living; more and more; since I moved',
					es: 'volver a, ponerse a + verb; hacerse, volverse, quedarse; cada vez más; desde que …',
					de: 'werden: älter, Vater, anders; je …, desto …; seitdem, bis, bevor; nicht mehr, immer noch',
					fr: 'arrêter de, se mettre à, recommencer à; devenir; de plus en plus; depuis que …; ne … plus',
					it: 'smettere di, cominciare a, tornare a; diventare; sempre più; da quando …; non … più',
					pl: 'zostać, stać się + instrumental; odkąd; już nie, nadal; kiedyś …, a dziś …; z czasem, stopniowo'
				}
			},
			{
				id: 'moving-house',
				title: 'Moving house',
				goal: 'Plan a move, and talk to the landlord.',
				can: [
					'Can plan a move and say what has to be done when',
					'Can talk about a contract, costs and rules with a landlord',
					'Can describe the home they would like to have'
				],
				words: 'contracts; repairs and painting; furniture; costs',
				grammar: {
					en: 'have the walls painted; needs painting, needs to be fixed; before moving in, once we’ve moved; a place that’s big enough to …',
					es: 'buscamos un piso que tenga …: subjuntivo for what one is looking for; cuando nos mudemos; hay que pintar; antes de + verb',
					de: 'die Wände streichen lassen; muss repariert werden; bevor, nachdem; aus der Wohnung, in die Wohnung; die Kaution, der Mietvertrag',
					fr: 'faire repeindre, faire réparer; avant de déménager, après avoir signé; un appartement qui soit … as a phrase; il faudra …',
					it: 'far dipingere, far riparare; prima di firmare, dopo aver firmato; una casa che sia … as a phrase; ci vogliono, ci metto',
					pl: 'przeprowadzić się, wprowadzić się, wynieść, przewieźć: prefixes of motion; zanim, jak tylko; trzeba będzie …; umowa na rok'
				}
			},
			{
				id: 'money',
				title: 'Money',
				goal: 'Talk about spending and saving, and compare offers.',
				can: [
					'Can talk about spending, saving and borrowing',
					'Can compare offers and explain which is better value',
					'Can understand the main points of a bill or a contract'
				],
				understanding: [2],
				words: 'income and costs; offers; bills; subscriptions',
				grammar: {
					en: 'spend on, save up for, afford to; It costs twice as much; at least, up to; without paying; per month; cancel by',
					es: 'gastar en, ahorrar para; el doble, la mitad; sin pagar; al mes; me sale más barato; hasta el día …; lo que cuesta',
					de: 'ausgeben für, sparen auf; doppelt so viel, die Hälfte; ohne zu bezahlen; pro Monat, monatlich; sich lohnen; inklusive',
					fr: 'dépenser en, économiser pour; deux fois plus, la moitié; sans payer; par mois; j’en ai besoin, je n’en ai plus; ça vaut le coup',
					it: 'spendere per, risparmiare per; il doppio, la metà; senza pagare; al mese; ne ho bisogno, non ne ho più; conviene',
					pl: 'wydawać na, oszczędzać na + accusative; dwa razy więcej, połowa; stać mnie na …; około stu złotych; miesięcznie; opłaca się'
				}
			},
			{
				id: 'online-life',
				title: 'Life online',
				goal: 'Say what you like and what bothers you online.',
				can: [
					'Can talk about how they use the internet and what bothers them',
					'Can weigh up what is good and bad about it',
					'Can write a comment that stays friendly'
				],
				words: 'social media; privacy; news and friends online; time',
				grammar: {
					en: 'Sharing photos is …: -ing as a subject; on the one hand, on the other; thanks to, because of; spend hours + -ing; unless',
					es: 'compartir fotos es …; por un lado, por otro; gracias a, por culpa de; me molesta que + subjuntivo; pasar horas + gerundio',
					de: 'Fotos zu teilen ist …; einerseits, andererseits; dank, wegen; es stört mich, dass …; ohne dass; Zeit damit verbringen, … zu',
					fr: 'partager des photos, c’est …; d’un côté, de l’autre; grâce à, à cause de; ça m’énerve que + subjonctif; ne … que; passer des heures à',
					it: 'condividere foto è …; da una parte, dall’altra; grazie a, per colpa di; mi dà fastidio che + congiuntivo; passare ore a',
					pl: 'z jednej strony …, z drugiej …; dzięki + dative, przez + accusative; przeszkadza mi, że …; spędzać czas na + locative; niektórzy, wszyscy'
				}
			},
			{
				id: 'how-it-works',
				title: 'How it works',
				goal: 'Explain step by step how something is done.',
				can: [
					'Can explain step by step how to do something',
					'Can describe a thing without its exact word',
					'Can check that somebody has understood'
				],
				words: 'machines; steps; parts; instructions',
				grammar: {
					en: 'It is made of, it is used for: present passive; the button which …; once you’ve …; Make sure that …; Is that clear?',
					es: 'se abre, se enciende, se usan; el botón que hay que pulsar; una vez que …; asegúrate de que …; ¿me explico?',
					de: 'wird geöffnet, wird benutzt; man drückt …; der Knopf, mit dem …; sobald; dadurch, dass … as a phrase; Alles klar?',
					fr: 'est utilisé, est fabriqué par …: the passive; on appuie sur …; le bouton avec lequel …; une fois que …; pour que ça marche, il faut …; c’est clair ?',
					it: 'si apre, si usano, viene usato: the passive; il tasto con cui …; una volta che …; per farlo funzionare …; è chiaro?',
					pl: 'naciska się przycisk, wlewa się wodę: się without a person; służyć do + genitive; przycisk, którym …; jak już …; upewnij się, że …; jasne?'
				}
			}
		],
		review: {
			id: 'a-new-start',
			title: 'A new start',
			goal: 'Explain a big decision, and how life has been since.',
			can: [
				'Can explain a big decision, with what spoke for and against it',
				'Can organise a move or another big project with others',
				'Can write about how their life has changed in the last years'
			]
		}
	},
	{
		title: 'The wider world',
		goal: 'Follow the news, talk about the environment and the past, and write what you think.',
		units: [
			{
				id: 'news',
				title: 'In the news',
				goal: 'Sum up a piece of news, and say what surprised you.',
				can: [
					'Can sum up a news item',
					'Can say what surprised them in it',
					'Can separate facts from opinions'
				],
				understanding: [2],
				words: 'politics, accidents, sport, weather in the news; numbers; sources',
				grammar: {
					en: 'was opened, has been cancelled, will be built: passive; according to; It says that …; I was surprised that …',
					es: 'se ha abierto, fue inaugurado in reading; según; dice que …; me sorprende que + subjuntivo; el pasado lunes',
					de: 'wurde eröffnet, ist abgesagt worden; Präteritum in the news; laut, nach Angaben; Es hat mich überrascht, dass …',
					fr: 'a été ouvert, sera construit; l’ouverture de …: nouns for events; selon; l’homme aurait … in reading; ça m’a étonné que as a phrase',
					it: 'è stato aperto, verrà costruito; secondo; passato remoto in reading; mi ha sorpreso che + congiuntivo as a phrase',
					pl: 'został otwarty, jest zamknięty; otwarcie, zamknięcie: nouns for events; według + genitive; podobno; zaskoczyło mnie, że …'
				}
			},
			{
				id: 'environment',
				title: 'The environment',
				goal: 'Talk about a problem in nature, and what could be done.',
				can: [
					'Can talk about a problem in nature and what causes it',
					'Can say what people, towns and firms could do',
					'Can understand a short report about it'
				],
				understanding: [2],
				words: 'climate; waste and energy; animals; saving and wasting',
				grammar: {
					en: 'If we don’t …, there will be …; unless; should be banned, must be protected; too much waste, fewer cars; lead to',
					es: 'es necesario que, para que + subjuntivo; si no …, habrá …; deberíamos; cada vez menos; provocar, causar',
					de: 'sollte verboten werden, muss geschützt werden; falls, sonst; statt … zu; immer weniger; führen zu',
					fr: 'il faudrait que + subjonctif; si on ne … pas, il y aura …; sinon; de moins en moins; provoquer, entraîner',
					it: 'bisognerebbe, si dovrebbe; affinché, perché + congiuntivo as phrases; se non …, ci sarà …; sempre meno; causare',
					pl: 'powinno się, należy + verb; jeśli nie …, to …; coraz mniej + genitive; segregowanie, oszczędzanie: nouns from verbs; prowadzić do'
				}
			},
			{
				id: 'history',
				title: 'How it used to be',
				goal: 'Tell the story of a building or a town.',
				can: [
					'Can tell the history of a building or a town',
					'Can compare how people lived then and now',
					'Can follow a guided tour'
				],
				understanding: [2],
				words: 'centuries; building and destroying; kings, wars, trades; daily life long ago',
				grammar: {
					en: 'was built in, was destroyed by; there used to be …; people would + verb; in the 19th century; had to, weren’t allowed to',
					es: 'fue construido, se construyó en; en el siglo XIX; la gente vivía …; había que …; en aquella época; hasta que',
					de: 'wurde gebaut, wurde zerstört; im 19. Jahrhundert; während des Krieges (genitive); damals; nachdem … worden war in reading',
					fr: 'a été construit, a été détruit par; au XIXe siècle; à l’époque, les gens …; il fallait; on n’avait pas le droit de',
					it: 'è stato costruito, fu distrutto in reading; nell’Ottocento; all’epoca la gente …; bisognava; non si poteva',
					pl: 'został zbudowany, zniszczony; w XIX wieku; za króla, za czasów + genitive; ludzie musieli, nie mogli; dawniej, wtedy'
				}
			},
			{
				id: 'other-customs',
				title: 'Other countries, other customs',
				goal: 'Explain what is polite at home, and ask about elsewhere.',
				can: [
					'Can explain what is polite and what is not where they come from',
					'Can talk about something that surprised them abroad',
					'Can ask about a custom without judging it'
				],
				words: 'manners; meals, visits, time; what is normal; prejudice',
				grammar: {
					en: 'You’re supposed to …; It’s rude to …; I’m used to + -ing; whereas; people tend to …; Is it normal to …?',
					es: 'es normal que, está mal visto que + subjuntivo; mientras que; se considera …; me llama la atención que + subjuntivo',
					de: 'es ist üblich, … zu; es gilt als unhöflich; während; anders als bei uns; ich bin gewohnt, … zu; Wie macht man das bei euch?',
					fr: 'il est mal vu de; on a l’habitude de; alors que, tandis que; contrairement à; ce qui m’a surpris, c’est …; tous, toute, chacun',
					it: 'si usa + verb, è normale che + congiuntivo; di solito, avere l’abitudine di; mentre; a differenza di; mi ha colpito che …',
					pl: 'wypada, nie wypada; przyzwyczaić się do + genitive; Polacy, Niemcy, Hiszpanie, u nas; podczas gdy; w przeciwieństwie do + genitive'
				}
			},
			{
				id: 'your-opinion',
				title: 'Writing your opinion',
				goal: 'Write a short text for or against something.',
				can: [
					'Can write a short text for or against something',
					'Can give reasons and examples in a clear order',
					'Can write a beginning and an end that belong together'
				],
				words: 'linking words; reasons, examples, conclusions',
				grammar: {
					en: 'in my opinion, I am convinced that; firstly, moreover, however, therefore; not only … but also; to sum up',
					es: 'en mi opinión; está claro que + indicativo, no está claro que + subjuntivo; además, sin embargo, por lo tanto; en resumen',
					de: 'meiner Meinung nach; außerdem, jedoch, deshalb, daher: the verb comes next; nicht nur …, sondern auch …; zusammenfassend',
					fr: 'à mon avis, selon moi; d’une part, d’autre part; de plus, cependant, par conséquent; non seulement … mais aussi; en conclusion',
					it: 'secondo me, a mio parere; innanzitutto, inoltre, tuttavia, quindi; non solo … ma anche; in conclusione',
					pl: 'moim zdaniem, jestem przekonany / przekonana, że …; po pierwsze, ponadto, jednak, dlatego; nie tylko …, ale także …; podsumowując'
				}
			}
		],
		review: {
			id: 'a-letter-to-the-paper',
			title: 'A letter to the paper',
			goal: 'Write to a newspaper, and explain what you think.',
			can: [
				'Can discuss something they have read in the news',
				'Can write a letter to a newspaper with a clear opinion',
				'Can explain a topic from their country to somebody from another one'
			]
		}
	},
	{
		title: 'Culture and imagination',
		goal: 'Recommend a book, go out, pass on what was said, and imagine another life.',
		units: [
			{
				id: 'books-and-films',
				title: 'Worth reading, worth seeing',
				goal: 'Recommend a book or a series, and keep the end to yourself.',
				can: [
					'Can tell what a book or a series is about without giving away the end',
					'Can say what is good and what is weak about it',
					'Can recommend it to the right person'
				],
				words: 'plots and characters; genres; praise and criticism',
				grammar: {
					en: 'the present to retell: She meets …; who, which, whose; the book, which I loved, …: extra facts between commas; the best film I’ve ever seen; It’s set in …; a bit too long',
					es: 'el presente to retell; la película trata de …, se trata de una historia …; está ambientada en; la mejor película que he visto; lo que más me gusta es …; cuyo in reading',
					de: 'das Präsens to retell; Es geht um; der beste Film, den ich je gesehen habe; das Buch, dessen …; spannend, gelungen, enttäuschend',
					fr: 'le présent to retell; ça se passe à …; le roman dont on parle; ce qui me plaît, c’est …; le meilleur film que j’aie vu as a phrase',
					it: 'il presente to retell; è ambientato a …; il libro di cui parlo; quello che mi piace è …; il più bel film che abbia mai visto as a phrase',
					pl: 'the present to retell; akcja toczy się w …; najlepszy film, jaki widziałem / widziałam; mimo że; świetnie zagrany; polecam + dative'
				}
			},
			{
				id: 'a-night-out',
				title: 'A night out',
				goal: 'Agree where to go, and talk about it afterwards.',
				can: [
					'Can agree with friends on where to go',
					'Can talk about a concert, a match or a play they have seen',
					'Can start a talk with somebody they do not know'
				],
				words: 'concerts, theatre, sport; tickets and seats; mood; paying',
				grammar: {
					en: 'I’d rather …, I’d prefer to …; I feel like + -ing; It was worth + -ing; the best … I’ve ever …; What did you think of …?',
					es: '¿te apetece que + subjuntivo?; prefiero que …; vale la pena; me lo pasé genial; ¿qué te pareció …?; quedar en',
					de: 'Lust haben, … zu; lieber; Es lohnt sich, … zu; es hat sich gelohnt; Wie wäre es mit …?; Wie fandest du …?',
					fr: 'ça te dirait de … ?; j’aimerais mieux …; ça vaut la peine de; qu’est-ce que tu as pensé de … ?; on s’est bien amusés',
					it: 'ti andrebbe di …?; preferirei …; avere voglia di; vale la pena; che ne pensi di …?; ci siamo divertiti',
					pl: 'może byśmy poszli …; wolałbym / wolałabym …; warto było; jak ci się podobało?; dobrze się bawić'
				}
			},
			{
				id: 'passing-on',
				title: 'Passing it on',
				goal: 'Tell somebody what others said or asked.',
				can: [
					'Can pass on what somebody said or asked',
					'Can sum up a talk for a person who missed it',
					'Can explain a notice or a message to somebody'
				],
				words: 'saying, asking, promising, warning; messages; the main point',
				grammar: {
					en: 'She said she was …, he asked if I …; say or tell; told me to + verb; the main thing is that …; reported tenses',
					es: 'dice que …, dijo que + imperfecto; preguntó si …; dice que vayas: subjuntivo for requests; en resumen',
					de: 'Sie hat gesagt, dass …; er hat gefragt, ob …; Du sollst ihn anrufen: sollen for what somebody asks; Es geht darum, dass …',
					fr: 'elle dit que …, elle a dit que + imparfait, qu’il viendrait; il m’a demandé si, ce que …; il te demande de + verb; l’essentiel, c’est que …',
					it: 'dice che …, ha detto che + imperfetto; ha chiesto se …; ti dice di + verb; l’importante è che …',
					pl: 'powiedział, że jest chory: the present stays; zapytała, czy …; prosił, żebyś zadzwonił / zadzwoniła; chodzi o to, że …'
				}
			},
			{
				id: 'crime-story',
				title: 'Who did it?',
				goal: 'Follow a crime story, and say who you suspect.',
				can: [
					'Can say who they suspect in a crime story, and why',
					'Can put clues together and explain what must have happened',
					'Can retell a case in their own words'
				],
				words: 'crimes; witnesses and clues; police; lies and truth',
				grammar: {
					en: 'had been stolen, was seen; He must have been …, he can’t have …: first look; before, after, by the time; whoever … as a phrase',
					es: 'había desaparecido, fue detenido; habrá sido …, debió de ser … as phrases; antes de que as a phrase; ni … ni',
					de: 'ist gestohlen worden, war verschwunden; nachdem; Er könnte es gewesen sein as a phrase; der Zeuge, dessen …; niemand',
					fr: 'avait disparu, a été arrêté; c’est lui qui …, ce n’est pas elle qui …; il a dû + verb; avant que as a phrase; ni … ni',
					it: 'era sparito, è stato arrestato; è lui che …; deve essere stato … as a phrase; prima che as a phrase; né … né',
					pl: 'ktoś ukradł, skradziono in reading; nikt nic nie widział; to musiał być …; zanim, po tym jak; podejrzany o + accusative'
				}
			},
			{
				id: 'what-if',
				title: 'What if?',
				goal: 'Imagine another life, and what you would do.',
				can: [
					'Can imagine another life',
					'Can talk about likely and unlikely cases',
					'Can suggest changes to a place or a rule'
				],
				words: 'dreams; chance and luck; changing things',
				grammar: {
					en: 'If I had more time, I would …; If I were …; unless, as long as; What would you do if …?',
					es: 'si tuviera más tiempo, viajaría: imperfecto de subjuntivo + condicional; ¿qué harías si …?; en ese caso',
					de: 'Wenn ich mehr Zeit hätte, würde ich …; Wenn ich fliegen könnte, …; Was würdest du machen, wenn …?; falls',
					fr: 'si j’avais plus de temps, je voyagerais: imparfait + conditionnel; qu’est-ce que tu ferais si … ?; au cas où as a phrase',
					it: 'se avessi più tempo, viaggerei: congiuntivo imperfetto + condizionale; che cosa faresti se …?; in quel caso',
					pl: 'gdybym miał / miała więcej czasu, podróżowałbym / podróżowałabym; jeśli or gdyby; co byś zrobił / zrobiła, gdyby …?; w takim razie'
				}
			}
		],
		review: {
			id: 'a-story-of-your-own',
			title: 'A story of your own',
			goal: 'Invent a story and tell it.',
			can: [
				'Can invent a short story with others and tell it',
				'Can talk for a few minutes about something that never happened',
				'Can present a book or a film and answer questions about it',
				'Can read a simple story to the end without looking up every word'
			],
			understanding: [3]
		}
	}
];
