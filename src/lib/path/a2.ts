import type { ChapterDraft } from './chapter.ts';

export const A2: ChapterDraft[] = [
	{
		title: 'Keeping in touch',
		goal: 'Chat about what is new, your trips and your free time, and write to friends.',
		units: [
			{
				id: 'small-talk',
				title: 'Small talk',
				goal: 'Start a chat, react to news, and end it kindly.',
				can: [
					'Can start and end a chat',
					'Can say what is new and what they are doing at the moment',
					'Can react to good and bad news'
				],
				words: 'news; how things are going; reactions',
				grammar: {
					en: 'I live here, but I’m staying with friends; I live in Leeds. – Oh, do you?; How long are you here for?; What a pity!',
					es: 'estoy trabajando mucho; estar contento, ser simpático; ¡qué bien!, ¡qué pena!; desde hace un año',
					de: 'Mir geht’s gut (dative); seit + present: ich lerne seit einem Jahr; und, aber, denn, oder',
					fr: 'je suis en train de + verb; depuis + present: j’habite ici depuis un an; quelle bonne idée !, quel dommage !',
					it: 'sto lavorando molto; che bello!, che peccato!; da + present: studio italiano da un anno',
					pl: 'co u ciebie?, u mnie dobrze (u + genitive); uczę się od roku: od + present; Aniu!, Marku!: calling people by name'
				},
				sounds: {
					en: 'the melody of questions; weak do you, are you',
					es: 'the melody of questions; words that run together: va a hablar',
					de: 'the melody of questions; the loud word in a sentence',
					fr: 'questions by melody alone; words that run together: vous avez',
					it: 'questions by melody alone; words that run together: com’è',
					pl: 'the melody of questions; short words that lean on others: nie wiem, u mnie'
				}
			},
			{
				id: 'trips',
				title: 'Trips and holidays',
				goal: 'Tell where you went, how, and with whom.',
				can: [
					'Can tell somebody about a trip',
					'Can say where they went, how and with whom',
					'Can ask for details'
				],
				words: 'holidays; transport; sights; people one meets',
				grammar: {
					en: 'past simple, regular and irregular: visited, saw, took; two years ago; Where did you stay?, but Who paid?',
					es: 'indefinido: viajé, comiste, fuimos, estuvo; hace dos años; en 2020, el verano pasado',
					de: 'Perfekt with haben or sein: ich habe besucht, ich bin geflogen; vor zwei Jahren; nach Rom, ans Meer, in die Berge',
					fr: 'passé composé: nous avons visité, elle est partie, ils sont restés, on s’est promenés; il y a deux ans, pendant une semaine',
					it: 'passato prossimo: abbiamo visitato, sono partita, siamo rimasti, ci siamo riposati; due anni fa, per una settimana',
					pl: 'zwiedzałem / zwiedzałam or zwiedziłem / zwiedziłam: going on or finished; dwa lata temu; nad morzem, w górach, na Mazurach; pojechaliśmy, pojechałyśmy; z przyjaciółmi, z rodzicami'
				},
				sounds: {
					en: 'three ways to say -ed: worked, played, visited',
					es: 'hablo / habló: which part is loud',
					de: 'gefahren, besucht: quiet ge-, be- and -en',
					fr: 'je mange / j’ai mangé',
					it: 'papa / papà; double consonants: messo, fatto, detto',
					pl: 'był / byli, mały / mali: ł and l'
				}
			},
			{
				id: 'have-you-ever',
				title: 'Have you ever …?',
				goal: 'Tell what you have tried before, and ask others.',
				can: [
					'Can say what they have already done and what not yet',
					'Can ask about experiences',
					'Can talk about something special they have tried'
				],
				words: 'experiences; food, places and sports to try; already, never, once',
				grammar: {
					en: 'present perfect: Have you ever …?, I’ve never …; already, yet, just; I’ve been to Rome. – When did you go? – In 2020',
					es: 'perfecto: ¿has … alguna vez?, nunca he …; ya, todavía no; visto, hecho, escrito; ya comí in much of America',
					de: 'schon einmal, noch nie, schon, noch nicht; ausprobiert, gegessen, gesehen; nur einmal',
					fr: 'déjà, pas encore, jamais with the passé composé; vu, fait, pris, écrit; une fois',
					it: 'già, non … ancora, non … mai with the passato prossimo; visto, fatto, preso, scritto; una volta',
					pl: 'już, jeszcze nie, nigdy nie; jadłeś / jadłaś kiedyś …?, but zjadłem / zjadłam wszystko; raz, dwa razy, pięć razy'
				}
			},
			{
				id: 'free-time',
				title: 'Free time and sport',
				goal: 'Talk about your sport or hobby, and join a club.',
				can: [
					'Can say how long and how often they have done something',
					'Can explain what they need for a sport or a hobby',
					'Can join a class or a club and ask about the details'
				],
				words: 'sports; music; courses and clubs; how often, how long',
				grammar: {
					en: 'go swimming, play tennis, do yoga; for three years, since May; once a week; I’m good at …',
					es: 'jugar al …, tocar la …; desde hace tres años, desde mayo; una vez por semana; se me da bien; suelo + verb',
					de: 'ich treffe mich, ich interessiere mich für; seit drei Jahren; einmal pro Woche; Tennis spielen, ins Kino gehen',
					fr: 'jouer au tennis, jouer du piano, faire du yoga; depuis trois ans; une fois par semaine; tous les jours',
					it: 'giocare a tennis, suonare il piano, fare yoga; da tre anni; una volta alla settimana; ogni giorno',
					pl: 'grać w tenisa, but grać na pianinie; zajmować się + instrumental; od trzech lat; raz w tygodniu, co dwa dni'
				}
			},
			{
				id: 'messages',
				title: 'Messages and greetings',
				goal: 'Thank, apologise and congratulate in writing.',
				can: [
					'Can thank, apologise and congratulate in writing',
					'Can write to somebody they know and to somebody they do not know',
					'Can understand the short forms people use in chats'
				],
				understanding: [2],
				words: 'beginnings and endings of messages; thanks and apologies; feelings',
				grammar: {
					en: 'Hi Tom, Dear Ms Hill; Thanks for + -ing; Sorry I’m late; Could you …?; I’m looking forward to it',
					es: 'Hola, Ana: / Estimada señora:; gracias por + noun or verb; te escribo para …; me, te, le, nos',
					de: 'Liebe Anna, Lieber Tom, Sehr geehrte Frau Hill; ich danke dir, ich wünsche dir: mir, dir, ihm, ihr; Viele Grüße',
					fr: 'Salut Tom, Bonjour Madame; merci pour, merci de + verb; me, te, lui, leur: je t’écris, je lui réponds; à bientôt',
					it: 'Ciao Anna, Gentile signora; grazie per / di; mi, ti, gli, le: ti scrivo, le rispondo; a presto',
					pl: 'Cześć, Tomku!, Szanowna Pani!; dziękuję ci, dziękuję pani (dative); przepraszam za + accusative; pozdrawiam'
				}
			}
		],
		review: {
			id: 'catching-up',
			title: 'Catching up',
			goal: 'Meet an old friend again and tell what is new.',
			can: [
				'Can catch up with a friend after a long time',
				'Can tell the story of a trip and answer questions about it',
				'Can write a message with news and an invitation'
			]
		}
	},
	{
		title: 'People and places',
		goal: 'Describe people, things and places, and say which you like better and why.',
		units: [
			{
				id: 'people',
				title: 'What people are like',
				goal: 'Say what somebody looks like and what they are like.',
				can: [
					'Can describe looks and character',
					'Can say how people know each other',
					'Can compare two people'
				],
				words: 'looks; character; relationships',
				grammar: {
					en: 'What’s she like?, What does she look like?; taller than, more patient than, as tall as; my friend who lives in …',
					es: 'es alta, lleva gafas, tiene el pelo corto; más … que, menos … que, tan … como; mi amigo que vive en …; conozco a Ana, but conozco Madrid: a before people',
					de: 'ein netter Kollege, eine nette Kollegin, nette Kollegen; größer als, so groß wie; ähnlich',
					fr: 'plus … que, moins … que, aussi … que; il a les cheveux courts; mon ami qui habite à …, que je connais',
					it: 'più … di, meno … di; più alto di me, alto come me; ha i capelli corti, porta gli occhiali; il mio amico che abita a …',
					pl: 'wyższy niż ja, starszy ode mnie; mili studenci, but miłe studentki: men and all others; z brodą, w okularach'
				}
			},
			{
				id: 'describing-things',
				title: 'What is it like?',
				goal: 'Describe a thing, even when you do not know its name.',
				can: [
					'Can describe the size, shape, colour and material of a thing',
					'Can say what something is for',
					'Can ask for something without knowing its name'
				],
				words: 'shapes; materials; tools and things at home',
				grammar: {
					en: 'It’s made of wood, they’re sold everywhere; a small round thing; It’s for cutting bread, you use it to …; something, anything',
					es: 'es de madera; sirve para + verb; una cosa redonda que …; algo, nada; el rojo, la grande',
					de: 'aus Holz, aus Glas; zum Schreiben, zum Kochen; einen roten Stift, ein rundes Glas; etwas, nichts',
					fr: 'en bois, en verre; ça sert à + verb; une petite chose ronde; quelque chose, ne … rien; celui-ci, celle-là',
					it: 'di legno, di vetro; serve per + verb; una cosa rotonda che …; qualcosa, niente; quello rosso, but quel libro, quei libri; un bel tavolo',
					pl: 'z drewna, ze szkła (z + genitive); do krojenia, do chleba; taki okrągły, taka mała; coś małego, nic'
				}
			},
			{
				id: 'choosing',
				title: 'Choosing and comparing',
				goal: 'Compare two things, choose one, and take it back if it is wrong.',
				can: [
					'Can compare things before buying',
					'Can say why they prefer one',
					'Can ask to change or return something'
				],
				words: 'shopping; quality and price; receipts and returns',
				grammar: {
					en: 'the cheapest, the most useful; too small, not big enough; Which one?; Can I change it?',
					es: 'el más barato, el mejor; demasiado; lo compro, la cambio, los devuelvo; ¿cuál?',
					de: 'billiger, am billigsten, der billigste; besser, lieber; gefallen, passen, gehören + dative; Welcher?',
					fr: 'le moins cher, le meilleur; trop, assez; je le prends, je la change, je les rends; lequel ?, laquelle ?',
					it: 'il più economico, il migliore; troppo, abbastanza; lo prendo, la cambio, li restituisco; l’ho presa, li ho già restituiti; quale?',
					pl: 'tańszy, lepszy, najlepszy; podoba mi się (dative); który?; wezmę go, ją, je: him, her, it and them in the accusative; wymienić na większy, zwrócić'
				}
			},
			{
				id: 'my-town',
				title: 'My town, my country',
				goal: 'Tell visitors what to see where you live.',
				can: [
					'Can describe a town or a region and where it is',
					'Can recommend what to see and do there',
					'Can say what they like and miss there'
				],
				words: 'landscape and buildings; north and south; sights; life in town and in the country',
				grammar: {
					en: 'in the north of, near, on the coast; the oldest town in …; You should see …: advice; a place where …',
					es: 'está en el norte de, cerca de; la ciudad más antigua de …; se puede visitar …; un lugar donde …',
					de: 'im Norden von, an der Küste; die älteste Stadt, die schönen Häuser; in einem kleinen Dorf, in der alten Stadt: endings in the dative; man kann …',
					fr: 'au nord de, près de, au bord de; la plus vieille ville de …; on peut visiter …; un endroit où …',
					it: 'nel nord, vicino a, sul mare; la città più antica di …; si può visitare …; un posto dove …',
					pl: 'na północy, nad Wisłą, niedaleko + genitive; najstarsze miasto; w starych domach (locative plural); warto zobaczyć'
				}
			},
			{
				id: 'nature',
				title: 'Out in nature',
				goal: 'Describe a walk, and what you saw on the way.',
				can: [
					'Can describe a walk and what there was to see',
					'Can talk about animals and plants',
					'Can understand simple signs and rules outdoors'
				],
				understanding: [2],
				words: 'landscape; animals and plants; walks; what to take along',
				grammar: {
					en: 'through, along, across, up, down; many trees, a lot of birds, a few, a little; It was so quiet',
					es: 'por el bosque, hacia el lago; muchos, pocos, algún, ningún; había mucha gente as a phrase',
					de: 'in den Wald gehen, im Wald sein: where to or where; durch, um + accusative; am See, auf dem Berg',
					fr: 'à travers, le long de, vers; beaucoup d’arbres, peu de gens, quelques oiseaux; c’était calme as a phrase',
					it: 'attraverso, lungo, verso; molti alberi, poca gente, qualche uccello; c’era silenzio as a phrase',
					pl: 'do lasu, w lesie, przez las, po lesie; wejść, wyjść, przejść, dojść; dużo drzew, ptaków (genitive plural)'
				}
			}
		],
		review: {
			id: 'a-guest-in-town',
			title: 'A guest in your town',
			goal: 'Show a visitor around and help them choose.',
			can: [
				'Can show a visitor around their town',
				'Can help somebody choose between two places or two things',
				'Can write a short description of a place for a visitor'
			]
		}
	},
	{
		title: 'Food and company',
		goal: 'Eat out, cook together, have guests and get on with the neighbours.',
		units: [
			{
				id: 'eating-out',
				title: 'Eating out',
				goal: 'Book a table, order for everybody, and say when something is wrong.',
				can: [
					'Can book a table',
					'Can ask about a dish and order for others',
					'Can say that something is wrong with the order'
				],
				words: 'the menu; tastes; ways of cooking; the bill',
				grammar: {
					en: 'Could we have …?, Would you like …?; some water, a glass of water; without onions; What’s in it?',
					es: 'quería …, ¿podría …?; con, sin; le traigo, nos trae; para mí, para ella; ¿qué lleva?',
					de: 'Könnten wir …?, ich hätte gern; mit + dative, ohne + accusative; für mich den Fisch; Was ist da drin?',
					fr: 'je voudrais, on pourrait … ?; j’en prends deux; un peu de, plus de; sans sel; c’est fait avec quoi ?',
					it: 'vorrei, potremmo …?; ne prendo due; con, senza; per me la pasta, per lei il pesce; che cosa c’è dentro?',
					pl: 'chciałbym / chciałabym; z cytryną, bez cukru: z + instrumental, bez + genitive; dla mnie, dla niej; coś do picia'
				}
			},
			{
				id: 'cooking',
				title: 'Cooking from a recipe',
				goal: 'Follow a recipe, and explain how to make a dish.',
				can: [
					'Can follow a simple recipe',
					'Can explain step by step how to make a dish',
					'Can talk about food they grew up with'
				],
				understanding: [0],
				words: 'ingredients; kitchen things; cutting, boiling, baking; tastes',
				grammar: {
					en: 'Cut, add, don’t stir; first, then, after that, finally; until it’s soft; enough salt, too much sugar',
					es: 'corta, añade, pon, haz: tú commands; se corta, se añade; primero, después, al final; durante diez minutos',
					de: 'schneide, gib, nimm; Schneiden Sie …; zuerst, dann, danach, zum Schluss; bis es weich ist as a phrase',
					fr: 'coupe, coupez, ajoute, mets; d’abord, ensuite, enfin; il en faut trois; pendant dix minutes',
					it: 'taglia, aggiungi, metti; si taglia, si aggiunge; prima, poi, alla fine; ne servono tre; per dieci minuti',
					pl: 'pokrój, dodaj, wymieszaj, nie dodawaj; trzeba + verb; łyżka oliwy, dwie szklanki mąki; najpierw, potem, na koniec'
				}
			},
			{
				id: 'guests',
				title: 'Having guests',
				goal: 'Welcome guests, and be a good one yourself.',
				can: [
					'Can welcome guests and offer something to eat and drink',
					'Can thank for an invitation and say something nice about the food',
					'Can say goodbye politely when it is time to go'
				],
				words: 'welcoming; food and drink; compliments; what one brings along',
				grammar: {
					en: 'Come in, have a seat; Shall I …?, Would you like some more?; That was delicious; I should be going',
					es: 'pasa, siéntate, toma; ¿te pongo …?, ¿quieres más?; está buenísimo; me tengo que ir',
					de: 'Komm rein, setz dich, nimm doch noch etwas; Soll ich …?; mir, dir, uns, euch, Ihnen; Das war lecker; ich muss los',
					fr: 'entre, assieds-toi, sers-toi; je te sers …, encore un peu de …; c’était délicieux; il faut que j’y aille as a phrase',
					it: 'entra, siediti, prendi; ti porto …?, ancora un po’ di …?; era buonissimo as a phrase; devo andare',
					pl: 'wejdź, siadaj, proszę się częstować; może jeszcze trochę + genitive; daj mu, pokaż jej (dative); będę się zbierać'
				}
			},
			{
				id: 'neighbours',
				title: 'Neighbours',
				goal: 'Introduce yourself, borrow a ladder, ask for less noise.',
				can: [
					'Can introduce themselves to new neighbours',
					'Can ask a favour, and lend and borrow things',
					'Can complain kindly about something small'
				],
				words: 'the building; everyday favours; noise, keys, parcels',
				grammar: {
					en: 'Could you possibly …?, Would you mind turning it down?; lend me, borrow from; give it to her; a bit loud',
					es: '¿podrías …?, ¿te importa …?; me lo prestas, se lo doy; un poco alto; perdona, es que …; ¿es tuyo?, no, es suyo',
					de: 'Könntest du …?, Könnten Sie …?; ich leihe dir das Rad (dative, then accusative); wenn es geht; ein bisschen laut',
					fr: 'tu pourrais … ?, vous pourriez … ?; me prêter, lui rendre; un peu fort; c’est à vous ?, oui, c’est le mien; ça vous dérange si … ?',
					it: 'potresti …?, potrebbe …?; mi presti …?, gli do …; un po’ forte; ti dispiace se …?',
					pl: 'czy mógłbyś / mogłabyś …?, czy mógłby pan …?; pożyczyć coś komuś, but od kogoś; trochę za głośno; swój'
				}
			},
			{
				id: 'customs',
				title: 'Celebrations and customs',
				goal: 'Tell how a holiday is celebrated, and ask what one does.',
				can: [
					'Can describe how a holiday is celebrated',
					'Can ask what one does and does not do as a guest',
					'Can talk about a family custom'
				],
				words: 'holidays; food and music; giving; what is polite',
				grammar: {
					en: 'at Christmas, on New Year’s Eve; people give each other …; When it’s …, we always …; must, don’t have to',
					es: 'en Navidad, el día de …; la gente se regala …; se come, se canta; cuando es …, hay que …',
					de: 'zu Weihnachten, zu Ostern, in the south an Ostern; man isst, man singt; Wenn jemand Geburtstag hat, …: wenn sends the verb to the end; sich, einander',
					fr: 'à Noël, le jour de l’an; on s’offre …, on mange; quand c’est …, il faut + verb; chacun, tout le monde',
					it: 'a Natale, a Capodanno; ci si scambia … as a phrase, si mangia; quando è …, bisogna …; ognuno, tutti',
					pl: 'w Wigilię, na Wielkanoc, w święta; dzielimy się, śpiewamy; życzyć + dative + genitive: życzę ci zdrowia; sobie'
				}
			}
		],
		review: {
			id: 'dinner-for-friends',
			title: 'Dinner for friends',
			goal: 'Plan a dinner, and keep the conversation at the table going.',
			can: [
				'Can plan a dinner: whom to invite, what to buy, who does what',
				'Can keep a talk at the table going',
				'Can answer a message from a guest'
			]
		}
	},
	{
		title: 'Health and errands',
		goal: 'See a doctor, make appointments, and sort things out at the bank and the post office.',
		units: [
			{
				id: 'feeling-ill',
				title: 'Feeling ill',
				goal: 'Say what hurts and since when, and understand the advice.',
				can: [
					'Can say what hurts and since when',
					'Can understand simple advice',
					'Can ask for something at a pharmacy'
				],
				understanding: [1],
				words: 'the body; illnesses; medicine; the doctor',
				grammar: {
					en: 'I’ve got a sore throat; since yesterday, for two days; You should rest; something for a cough',
					es: 'me duele desde ayer; tiene que descansar; tome, tomad, toma: commands by person; algo para la tos',
					de: 'mir tut der Rücken weh; seit gestern; ich soll viel trinken; Nehmen Sie …; etwas gegen Husten',
					fr: 'j’ai mal au dos depuis hier; prenez, reposez-vous; il ne faut pas + verb; quelque chose contre la toux',
					it: 'ho mal di gola da ieri; prenda, riposi: Lei commands as phrases; bisogna + verb; qualcosa per la tosse',
					pl: 'boli mnie gardło od wczoraj; powinien pan / powinna pani + verb; proszę brać dwa razy dziennie; coś na kaszel'
				}
			},
			{
				id: 'staying-well',
				title: 'Staying well',
				goal: 'Talk about sleep, food and exercise, and give a tip.',
				can: [
					'Can talk about sleep, food and exercise',
					'Can give a friend simple advice',
					'Can say what they want to change and how'
				],
				words: 'habits; healthy food; sport; stress and rest',
				grammar: {
					en: 'you shouldn’t …; too much, too many, enough; less sugar, fewer cars; If you’re tired, go to bed',
					es: 'deberías …, tienes que …; demasiado, suficiente; dejar de, empezar a; si estás cansado, descansa',
					de: 'du solltest …; zu viel, genug, weniger; ich bewege mich, ich ruhe mich aus; Wenn du müde bist, …',
					fr: 'tu devrais …, il faut …; trop de, assez de, moins de; arrêter de, commencer à; si tu es fatigué, repose-toi',
					it: 'dovresti …, bisogna …; troppo, abbastanza, meno; smettere di, cominciare a; se sei stanco, riposati',
					pl: 'powinieneś / powinnaś …; więcej, mniej + genitive: mniej cukru; częściej, zdrowiej, lepiej; jeśli …, to …'
				}
			},
			{
				id: 'appointments',
				title: 'Calls and appointments',
				goal: 'Make an appointment, move it, or cancel it.',
				can: [
					'Can make, move or cancel an appointment',
					'Can leave a short message',
					'Can write a short practical email'
				],
				words: 'phone calls; free and busy; reasons',
				grammar: {
					en: 'I’m meeting her at four: present continuous for plans; Could we move it to …?, Shall we …?, How about + -ing?; before, after, until; because, so',
					es: '¿podemos cambiar la cita?; quedar, me va bien; antes de, después de; soy …, le llamo para …',
					de: 'weil, dass: the verb goes to the end; vor, nach dem Termin; einen Termin absagen, verschieben; Passt es dir?',
					fr: 'est-ce qu’on pourrait … ?; avant de, après; je lui laisse un message, je les rappelle; parce que, donc',
					it: 'potremmo spostare …?; prima di, dopo; gli lascio un messaggio, la richiamo; perché, quindi',
					pl: 'przyjdę, zadzwonię: one thing in the future, perfective verbs; przed, po + the time; umówić się na + accusative; bo, dlatego że, więc'
				}
			},
			{
				id: 'bank-and-post',
				title: 'Bank and post office',
				goal: 'Say what you need at a counter, and fill in the form.',
				can: [
					'Can say what they need at a counter',
					'Can fill in a form and ask what a word on it means',
					'Can understand what they have to bring and when'
				],
				understanding: [2],
				words: 'money and cards; letters and parcels; documents; forms',
				grammar: {
					en: 'I’d like to open …; I need to + verb; to for a purpose: I’m here to collect …; What does … mean?',
					es: 'necesito + verb, quería abrir …; para + verb; hay que rellenar …; se lo mando a mi hermana; ¿qué significa …?',
					de: 'ein Formular ausfüllen, ein Konto eröffnen; ich schicke meiner Schwester ein Paket; mein, unser, Ihr in all cases so far; Was bedeutet …?',
					fr: 'j’ai besoin de + noun or verb; pour + verb; il faut remplir …; je l’envoie à ma sœur, je lui envoie le formulaire; ça veut dire quoi ?',
					it: 'ho bisogno di + noun or verb; per + verb; bisogna compilare …; lo mando a mia sorella, le mando …; che cosa significa …?',
					pl: 'chcę założyć konto, wysłać paczkę: perfective for one thing done; wysłać coś siostrze, rodzicom (dative)'
				}
			},
			{
				id: 'services',
				title: 'Haircuts and repairs',
				goal: 'Say what you want done, how long it takes and what it costs.',
				can: [
					'Can say what they want done',
					'Can ask how long it takes and what it costs',
					'Can say whether they are happy with the result'
				],
				words: 'the hairdresser; repairs; cleaning; before and after',
				grammar: {
					en: 'I’d like my hair cut, it needs a new battery as phrases; How long does it take?; shorter here; by Friday',
					es: 'quiero cortarme el pelo; se ha roto as a phrase; ¿cuánto tarda?; más corto, así está bien; para el viernes',
					de: 'schneiden lassen, reparieren lassen as phrases; … ist kaputt; Wie lange dauert es?; etwas kürzer; bis Freitag',
					fr: 'je voudrais me faire couper les cheveux as a phrase; … ne marche plus; ça prend combien de temps ?; plus court; pour vendredi',
					it: 'vorrei tagliarmi i capelli; si è rotto as a phrase; quanto ci vuole?, ci vogliono due ore; più corto; per venerdì',
					pl: 'proszę mi skrócić włosy (dative); naprawić, wyczyścić; ile to potrwa?, na kiedy będzie gotowe?; trochę krócej; na piątek'
				}
			}
		],
		review: {
			id: 'a-busy-day',
			title: 'A day full of errands',
			goal: 'Sort out three things in one day, by phone and at the counter.',
			can: [
				'Can sort out three errands in one day, by phone and at the counter',
				'Can explain a problem with their health and answer questions about it',
				'Can write to say that they cannot come, with a reason and another time'
			]
		}
	},
	{
		title: 'Work, travel and rules',
		goal: 'Travel on your own, talk about your work, and understand what is allowed.',
		units: [
			{
				id: 'travelling',
				title: 'Trains and hotels',
				goal: 'Book a room or a ticket, change trains, check in.',
				can: [
					'Can book a room or a ticket',
					'Can ask about times and changes',
					'Can deal with check-in'
				],
				words: 'stations and airports; tickets; luggage; reservations',
				grammar: {
					en: 'The train leaves at six: present for timetables; Do I have to change?; into, out of, onto; a single, a return, in the US one-way, round-trip',
					es: 'salir de, llegar a, pasar por; por la mañana, para el lunes: por or para; ¿tengo que cambiar?; vamos a llegar tarde',
					de: 'Können Sie mir sagen, wann der Zug fährt, ob er pünktlich ist?: the verb goes to the end; im Hotel, ins Hotel; über, ab, von … bis',
					fr: 'j’y vais, j’y reste; au Japon, en Italie, aux Pays-Bas; il faut changer à …; partir de, arriver à',
					it: 'ci vado, ci resto; in Italia, negli Stati Uniti; parto da, arrivo a; bisogna cambiare a …; fra due ore',
					pl: 'do hotelu, but w hotelu; na lotnisko, but na lotnisku; przesiadać się w …; odjeżdżać, przyjeżdżać; za dwie godziny'
				}
			},
			{
				id: 'work-and-study',
				title: 'Work and study',
				goal: 'Describe your job or studies, and what you do well.',
				can: [
					'Can describe their job or studies',
					'Can say what they must and may do there',
					'Can talk about what they can do well'
				],
				words: 'tasks; colleagues; subjects and exams; strengths',
				grammar: {
					en: 'have to, don’t have to, can, must; quickly, carefully, well; I’ve worked here for two years',
					es: 'debo, no debo + verb; rápidamente, bien, mal; trabajo aquí desde 2020',
					de: 'dürfen, müssen, sollen, nicht müssen; ich musste, konnte, wollte; ich werde Lehrerin; schnell, genau',
					fr: 'je dois, je peux, on doit; savoir or connaître; rapidement, bien, mieux; je travaille ici depuis 2020',
					it: 'devo, posso, bisogna; sapere or conoscere; velocemente, bene, meglio; lavoro qui dal 2020',
					pl: 'powinienem / powinnam; pracuję jako …, pracuję nad …; szybko, dobrze, dokładnie; zostać lekarzem'
				}
			},
			{
				id: 'learning-a-language',
				title: 'Learning a language',
				goal: 'Say how you learn, and ask what a word means.',
				can: [
					'Can say how they learn and what helps them',
					'Can pass on a tip that works',
					'Can ask about the meaning and the use of a word'
				],
				words: 'learning; memory; mistakes; books, films, talking',
				grammar: {
					en: 'I listen to music to learn words; learning is easier when …; What’s the difference between …?; easy to, hard to',
					es: 'para aprender, para recordar; me ayuda, me cuesta + verb; ¿cuál es la diferencia entre …?; lo más difícil es …',
					de: 'es hilft mir, wenn …; ich finde, dass …; deshalb: the verb second again; Was ist der Unterschied zwischen …?',
					fr: 'pour apprendre, pour retenir; ça m’aide à + verb; quelle est la différence entre … ?; le plus dur, c’est …; facile à dire',
					it: 'per imparare, per ricordare; mi aiuta a + verb; qual è la differenza tra …?; la cosa più difficile è …; riesco a …',
					pl: 'uczyć się + genitive: uczę się słów; pomaga mi …; żeby lepiej mówić, słucham …; jaka jest różnica między … a …?; łatwo, trudno'
				}
			},
			{
				id: 'rules',
				title: 'What is allowed',
				goal: 'Understand signs and rules, and explain some yourself.',
				can: [
					'Can understand rules and notices in public places',
					'Can say what is allowed and what is not',
					'Can explain the rules of a house, a school or a game'
				],
				understanding: [0],
				words: 'signs; traffic; games; doing and not doing',
				grammar: {
					en: 'mustn’t or don’t have to; You’re not allowed to …; No smoking; anybody, nobody, everybody',
					es: 'se puede, no se puede, está prohibido + verb; no hay que …; nadie, todo el mundo; prohibido fumar',
					de: 'nicht dürfen or nicht müssen; man darf hier nicht …; Rauchen verboten; jeder, niemand; sonst',
					fr: 'il est interdit de, on n’a pas le droit de; il ne faut pas or on n’est pas obligé de; personne, tout le monde; interdiction de fumer',
					it: 'è vietato, non si può; non bisogna or non è necessario; nessuno, tutti; vietato fumare',
					pl: 'wolno, nie wolno, nie trzeba; zakaz palenia, zakaz wstępu; nie dotykaj, nie wchodź: imperfective after nie; nikt nie, każdy'
				}
			},
			{
				id: 'phone-and-apps',
				title: 'Phones and apps',
				goal: 'Ask for help with a phone, and show somebody how it works.',
				can: [
					'Can ask for help with a phone or an app',
					'Can explain in a few steps how to do something on it',
					'Can write a short review of an app or a shop'
				],
				words: 'phone and computer; tapping, sending, saving; what goes wrong',
				grammar: {
					en: 'Turn it off, log in, tap; If it doesn’t work, restart it; My phone keeps + -ing as a phrase; You have to … first',
					es: 'haz clic, descárgalo, no lo abras as a phrase; si no funciona, …; primero hay que …; acabo de + verb',
					de: 'Schalte das Handy aus, lade die App herunter; wenn …, musst du …; zuerst, danach; Es geht nicht',
					fr: 'clique, télécharge-la, ne l’ouvre pas; si ça ne marche pas, …; je viens de + verb; il faut d’abord …',
					it: 'clicca, scaricala, non aprirla; se non funziona, …; ho appena + participle; prima bisogna …',
					pl: 'kliknij, włącz, zapisz, but nie klikaj; najpierw …, a potem …; jeśli nie działa, …; w telefonie, na ekranie'
				}
			}
		],
		review: {
			id: 'a-first-week-abroad',
			title: 'A first week abroad',
			goal: 'Travel, arrive, and find your feet in a new job or school.',
			can: [
				'Can organise a journey from booking to arrival',
				'Can introduce themselves at a new job or a new school',
				'Can follow a short explanation of rules and tasks'
			],
			understanding: [2]
		}
	},
	{
		title: 'Then, now and next',
		goal: 'Tell how life used to be, what went wrong, what you think and what you hope for.',
		units: [
			{
				id: 'life-at-home',
				title: 'Life at home',
				goal: 'Share the housework, and offer help.',
				can: [
					'Can share out housework',
					'Can agree on simple rules',
					'Can ask for and offer help'
				],
				words: 'housework; who does what; helping',
				grammar: {
					en: 'do the dishes, make the bed; I’ll do it: offers with will; You must …, Let’s not …',
					es: 'ponlo, dámela, no lo hagas as a phrase; te toca a ti, me toca a mí; ya está; ¿te ayudo?',
					de: 'legen or liegen, stellen or stehen: auf den Tisch, auf dem Tisch; Ich gebe es dir; Soll ich dir helfen?',
					fr: 'aide-moi, ne le fais pas; donne-le-moi, je te le donne as phrases; ne … plus, ne … pas encore; à toi de + verb',
					it: 'aiutami, non farlo; dammelo, te lo do as phrases; non … più, niente, nessuno; tocca a te',
					pl: 'posprzątaj, but nie sprzątaj; pomogę ci, pomóż mi (dative); swój pokój; już nie, jeszcze nie; nikt, nic, nigdzie nie'
				}
			},
			{
				id: 'renting',
				title: 'Finding a flat',
				goal: 'Understand an advert, and ask about rent and size.',
				can: [
					'Can understand an advert for a flat',
					'Can ask about rent, size and what is included',
					'Can describe the home they are looking for'
				],
				understanding: [0],
				words: 'adverts; rent and bills; furniture; the neighbourhood',
				grammar: {
					en: 'I’m looking for a flat with …; a flat that has …; How much is the rent?; furnished; near the station; at least',
					es: 'busco un piso con …; un piso que tiene …; ¿cuánto es el alquiler?; amueblado, luminoso; al menos',
					de: 'helle Wohnung, großer Balkon: endings without an article; die Miete, die Monatsmiete: long nouns; mindestens; ab sofort',
					fr: 'je cherche un appartement avec …, qui a …, où …; le loyer est de …; meublé, lumineux; au moins',
					it: 'cerco un appartamento con …, che ha …; quant’è l’affitto?; arredato, luminoso; almeno',
					pl: 'szukam mieszkania, potrzebuję … (genitive); z balkonem, bez mebli; dwupokojowe; ile wynosi czynsz?; od zaraz, co najmniej'
				}
			},
			{
				id: 'looking-ahead',
				title: 'Looking ahead',
				goal: 'Talk about plans and dreams, and what will probably happen.',
				can: [
					'Can talk about plans and dreams',
					'Can say what will probably happen',
					'Can say what depends on something else'
				],
				words: 'dreams; work and family; the next years; maybe and certainly',
				grammar: {
					en: 'will or going to; probably, maybe, might; If it rains, we’ll stay here; I’d like to + verb',
					es: 'voy a, pienso, quiero + verb; seguramente, a lo mejor; si llueve, nos quedamos; me gustaría + verb; futuro: lloverá, iré, tendré, habrá',
					de: 'nächstes Jahr mache ich …; ich werde + verb; wenn es regnet, …; vielleicht, bestimmt; ich möchte / würde gern',
					fr: 'future: je travaillerai, il y aura, nous serons; s’il pleut, on restera ici; peut-être, sûrement; j’aimerais + verb',
					it: 'future: lavorerò, ci sarà, saremo; se piove, restiamo; forse, sicuramente; mi piacerebbe + verb',
					pl: 'będę pisał / pisała, będę pisać, but napiszę: going on or done; jeśli będzie padać, zostaniemy; chciałbym / chciałabym …; może, na pewno; mam nadzieję, że …'
				}
			},
			{
				id: 'childhood',
				title: 'When I was little',
				goal: 'Tell what life was like when you were small.',
				can: [
					'Can say what life used to be like',
					'Can describe places and people from the past',
					'Can compare then and now'
				],
				words: 'childhood; school; games; how things have changed',
				grammar: {
					en: 'I used to …, I didn’t use to …; when I was ten; I could swim, I couldn’t read; There was, there were; not … any more',
					es: 'imperfecto: vivía, jugaba, era, iba; cuando era pequeño / pequeña; antes, ahora; ya no',
					de: 'als ich klein war; früher; ich war, ich hatte, es gab; ich durfte, musste, wollte; nicht mehr',
					fr: 'imparfait: j’habitais, je jouais, c’était, il y avait; quand j’étais petit / petite; avant, maintenant; ne … plus',
					it: 'imperfetto: abitavo, giocavo, ero, c’era; da bambino / bambina; prima, adesso; non … più',
					pl: 'habits in the past: chodziłem / chodziłam, bawiłem się; kiedy byłem mały / byłam mała; dawniej, teraz; oni mieszkali, one mieszkały; urodziłem się / urodziłam się w 1998 roku'
				}
			},
			{
				id: 'what-i-think',
				title: 'Films, books, music',
				goal: 'Say what a film is about, and what you think of it.',
				can: [
					'Can say what a film or a book is about',
					'Can give an opinion with a reason',
					'Can agree or disagree simply'
				],
				words: 'films, books and music; good and bad; reasons',
				grammar: {
					en: 'It’s about …; I think that …; because, but, so; boring or bored; life is short, people are …: no the for things in general; the film that …; So do I, me neither',
					es: 'trata de …; creo que, me parece que …; porque, pero, por eso; la película que …; estoy de acuerdo; a mí tampoco',
					de: 'es geht um …; ich finde, dass …; weil …; der Film, der …, das Buch, das …; das stimmt; ich auch nicht',
					fr: 'ça parle de …; je trouve que, je pense que …; parce que, mais, donc; le film qui …, que …, où …; je suis d’accord; moi non plus',
					it: 'parla di …; secondo me, penso di sì; perché, ma, quindi; il film che …; sono d’accordo; neanche a me',
					pl: 'film o miłości (o + locative); moim zdaniem, uważam, że …; bo, dlatego że, ale; film, który …; podobał mi się / podobała mi się; ja też nie'
				}
			},
			{
				id: 'mishaps',
				title: 'When things go wrong',
				goal: 'Report what is lost, broken or late, and get it fixed.',
				can: [
					'Can report something lost, broken or late',
					'Can tell what happened step by step',
					'Can ask somebody to fix it'
				],
				words: 'losing, breaking, being late; the police; repairs',
				grammar: {
					en: 'I was walking home when I fell; while, when, suddenly; It’s broken, it’s gone; Somebody has taken …',
					es: 'iba a casa cuando …: imperfecto for the scene, indefinido for what happened; he perdido, se me ha roto as a phrase; alguien, nadie; de repente',
					de: 'kaputtgegangen, verloren, telefoniert, passiert; plötzlich, dann, danach; deshalb, trotzdem; jemand hat …',
					fr: 'je rentrais quand …: imparfait for the scene, passé composé for what happened; j’ai perdu, on m’a volé …; tout à coup',
					it: 'tornavo a casa quando …: imperfetto for the scene, passato prossimo for what happened; ho perso, mi hanno rubato …; qualcuno, nessuno; all’improvviso',
					pl: 'szedłem / szłam do domu, kiedy …: imperfective for the scene, perfective for what happened; zgubiłem / zgubiłam, zepsuło się; nagle, wtedy; ktoś, coś'
				}
			}
		],
		review: {
			id: 'then-and-now',
			title: 'Then and now',
			goal: 'Talk about your life so far, and where you want it to go.',
			can: [
				'Can talk about their life so far for a few minutes',
				'Can compare how they live now with how they want to live',
				'Can understand the main points of a short talk about somebody’s life',
				'Can write about something that went wrong and how it ended'
			],
			understanding: [2]
		}
	}
];
