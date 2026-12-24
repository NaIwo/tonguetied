import type { ChapterDraft } from './chapter.ts';

export const A1: ChapterDraft[] = [
	{
		title: 'Hello',
		goal: 'Meet somebody, say who you are and order a coffee.',
		units: [
			{
				id: 'first-words',
				title: 'First words',
				goal: 'Say hello, thank you, and that you did not understand.',
				can: [
					'Can say hello and goodbye',
					'Can say please, thank you and sorry',
					'Can say they do not understand and ask to hear it again'
				],
				words: 'greetings; polite words; yes and no',
				grammar: {
					en: 'How are you? – Fine, thanks; I don’t understand; Can you say that again, please?',
					es: 'tú or usted; ¿cómo estás?, ¿cómo está?; no entiendo; ¿puede repetir, por favor?',
					de: 'du or Sie; Wie geht’s?; ich verstehe nicht; noch einmal, bitte; Entschuldigung, tut mir leid',
					fr: 'tu or vous; ça va ?; je ne comprends pas; vous pouvez répéter, s’il vous plaît ?',
					it: 'tu or Lei; come stai?, come sta?; non capisco; può ripetere, per favore?',
					pl: 'ty or pan / pani; cześć or dzień dobry; nie rozumiem; proszę powtórzyć; co to znaczy?'
				}
			},
			{
				id: 'about-me',
				title: 'About me',
				goal: 'Say your name, where you are from and what you do.',
				can: [
					'Can say their name, where they are from and what they do',
					'Can ask somebody the same',
					'Can introduce another person'
				],
				words: 'names; countries; a few jobs; question words',
				grammar: {
					en: 'I’m, you’re, he’s, she’s, we’re, they’re; I’m not, Are you …?; What’s your name?; Where are you from?; I’m a teacher',
					es: 'soy, eres, es, somos, sois, son; yo, tú, él, ella, usted, vosotros, ustedes; me llamo …, ¿cómo te llamas?; soy de …, ¿de dónde eres?; este es …, esta es …; español / española',
					de: 'ich bin, du bist, er / sie ist, wir sind, ihr seid, sie sind; ich heiße …, Wie heißt du?; ich komme aus …, Woher kommst du?; das ist …; the verb comes second',
					fr: 'je suis, tu es, il / elle est, nous sommes, vous êtes, ils sont; je m’appelle …, tu t’appelles comment ?; français / française; c’est …; tu es d’où ?',
					it: 'sono, sei, è, siamo, siete, sono; mi chiamo …, come ti chiami?; sono di …, di dove sei?; lui è …, lei è …; italiano / italiana',
					pl: 'jestem, jesteś, jest, jesteśmy, jesteście, są; mam na imię …, nazywam się …; jak masz na imię?, skąd jesteś?; jestem z … as a phrase; to jest …'
				}
			},
			{
				id: 'how-it-sounds',
				title: 'How it sounds',
				goal: 'Say the sounds that are new to you, and ask how to say a word.',
				can: [
					'Can say the sounds that are new to them',
					'Can ask how a word is said or written',
					'Can write down a simple word they hear'
				],
				understanding: [2],
				aloud: [0],
				words: 'letters; names of people and towns; words that are alike in many languages',
				grammar: {
					en: 'How do you say …?; How do you spell that?; the: the cat, the apple',
					es: '¿cómo se dice …?; ¿cómo se escribe?; el and la before a noun',
					de: 'Wie heißt das auf Deutsch?; Wie schreibt man das?; nouns with a capital letter',
					fr: 'comment on dit … ?; comment ça s’écrit ?; le, la and l’ before a noun',
					it: 'come si dice …?; come si scrive?; il and la before a noun',
					pl: 'jak się mówi …?; jak to się pisze?; no words for a and the'
				},
				sounds: {
					en: 'one letter, several sounds: name, cat, father; th; ship / sheep; one loud part in a word',
					es: 'five clear vowels; ñ, ll, j, r / rr; silent h; the accent shows the loud part: café',
					de: 'ä, ö, ü, ß; ch in ich and in acht; w, v, z; long and short: Staat / Stadt',
					fr: 'silent endings: Paris, petit; é / è; an, on, in through the nose; u / ou; r',
					it: 'ci / chi, gi / ghi; gn, gli; one or two consonants: nono / nonno',
					pl: 'sz, cz, rz / ż and ś, ć, ź; ą, ę; ł, w, y; the last part but one is loud'
				}
			},
			{
				id: 'numbers',
				title: 'Numbers and details',
				goal: 'Count to 100, give a phone number and spell your name.',
				can: [
					'Can count to 100',
					'Can give and note down a phone number, an address and an age',
					'Can spell their name'
				],
				words: 'numbers; phone, address, e-mail; age',
				grammar: {
					en: 'numbers to 100; the alphabet; I’m thirty: be + age; How old are you?',
					es: 'numbers to 100; the alphabet; tengo treinta años: tener + age; ¿cuál es tu número?',
					de: 'numbers to 100, ones first: einundzwanzig; the alphabet; ich wohne, du wohnst, er wohnt; ich bin dreißig, Wie alt bist du?',
					fr: 'numbers to 100, with 70 to 99; the alphabet; j’ai trente ans: avoir + age',
					it: 'numbers to 100; the alphabet; ho trent’anni: avere + age; qual è il tuo numero?',
					pl: 'numbers to 100; the alphabet; mam, masz, ma; rok, dwa lata, pięć lat'
				},
				sounds: {
					en: 'thirteen / thirty: which part is loud',
					es: 'dos / doce, sesenta / setenta',
					de: 'zwei / drei, sechzehn / sechzig',
					fr: 'deux / douze, six / dix, deux ans in one breath',
					it: 'sei / sette, sessanta / settanta',
					pl: 'trzy, cztery, sześć; dziewięć / dziesięć'
				}
			},
			{
				id: 'at-the-cafe',
				title: 'At the café',
				goal: 'Order, ask what it costs, pay.',
				can: [
					'Can order something to eat and drink',
					'Can ask what it costs',
					'Can pay'
				],
				words: 'drinks and snacks; prices; paying',
				grammar: {
					en: 'I’d like …, Can I have …?; a / an; one coffee, two coffees; How much is it?',
					es: 'quiero …, ¿me pone …?; un / una; un café, dos cafés; ¿cuánto es?',
					de: 'der, die, das; ein Tee, eine Cola, ein Wasser; ich möchte einen Tee as a phrase; Was macht das?',
					fr: 'je voudrais … as a phrase; un / une; un café, deux cafés; c’est combien ?',
					it: 'vorrei … as a phrase; un / una; un caffè, due birre; quant’è?',
					pl: 'poproszę …: kawę, sok, piwo (accusative of things); on, ona, ono by the ending; ile płacę?'
				}
			}
		],
		review: {
			id: 'a-first-conversation',
			title: 'A first conversation',
			goal: 'Talk with somebody new for a few minutes.',
			can: [
				'Can keep a first conversation going for a few minutes',
				'Can fill in a form with their name, address and country',
				'Can get by in a café, from hello to goodbye'
			]
		}
	},
	{
		title: 'My world',
		goal: 'Talk about your family, your work and what you like.',
		units: [
			{
				id: 'family-and-friends',
				title: 'Family and friends',
				goal: 'Say who is in your family and what they are like.',
				can: [
					'Can say who is in their family',
					'Can say what somebody is like in a few words',
					'Can ask about somebody’s family'
				],
				words: 'family; friends; what people are like',
				grammar: {
					en: 'have / has; my, your, his, her, our, their; Anna’s brother; he’s tall and funny',
					es: 'tengo, tienes, tiene; mi / mis, tu / tus, su / sus, nuestro / nuestra, vuestro / vuestra; alto / alta, simpático / simpática',
					de: 'ich habe, du hast, er hat; mein / meine, dein, sein, ihr; er ist nett',
					fr: 'j’ai, tu as, il a; mon / ma / mes, ton / ta / tes, son / sa / ses, notre / nos, votre / vos, leur / leurs; mon amie; grand / grande, sympa',
					it: 'ho, hai, ha; il mio amico, la tua amica, i suoi amici, but mia madre; il nostro, il vostro, il loro; alto / alta, simpatico / simpatica',
					pl: 'mój / moja / moje, twój, nasz; jego, jej, ich; miły / miła / miłe; mam brata, mam siostrę (accusative of people)'
				}
			},
			{
				id: 'countries-and-languages',
				title: 'Countries and languages',
				goal: 'Say where you live and which languages you speak.',
				can: [
					'Can name countries, nationalities and languages',
					'Can say which languages they speak and how well',
					'Can say which country and town they live in'
				],
				words: 'countries; nationalities; languages; town and country',
				grammar: {
					en: 'I speak, she speaks; Do you speak …? – Yes, I do, No, I don’t; a little, very well; I live in …',
					es: 'hablo, hablas, habla, hablamos, habláis, hablan; to friends habláis in Spain, hablan in America; ¿hablas …?; un poco, muy bien; vivo en …',
					de: 'ich spreche, du sprichst, wir sprechen; Sprichst du …?: the verb first; ein bisschen, sehr gut; in Polen, but in der Schweiz',
					fr: 'je parle, tu parles, nous parlons, vous parlez, ils parlent; un peu, très bien; j’habite en France, au Portugal, à Paris',
					it: 'parlo, parli, parla, parliamo, parlate, parlano; parli …?; un po’, molto bene; in Italia, a Roma',
					pl: 'mówię, mówisz, mówi po polsku; trochę, bardzo dobrze; czy …?; Polak / Polka; mieszkam w … as a phrase'
				}
			},
			{
				id: 'my-things',
				title: 'My things',
				goal: 'Name what is around you, and ask what something is.',
				can: [
					'Can name everyday things',
					'Can say what they have and do not have',
					'Can ask what something is'
				],
				words: 'things in a bag and on a desk; colours',
				grammar: {
					en: 'this / these, that / those; a key, two keys, but men, women, children; I don’t have …; Do you have …?; Whose is this? – It’s mine, yours',
					es: 'los / las; libro, libros, ciudad, ciudades; no tengo …; ¿qué es esto?',
					de: 'plurals: Bücher, Taschen, Handys; ich habe einen Stift, ich habe keinen Stift: the accusative; Was ist das?',
					fr: 'un livre, des livres; le / la / les; je n’ai pas de …; qu’est-ce que c’est ?',
					it: 'il / lo / la, i / gli / le; libro, libri, penna, penne; non ho …; che cos’è?',
					pl: 'ten / ta / to; książka, książki, telefon, telefony; co to jest?; nie mam telefonu (genitive after nie)'
				}
			},
			{
				id: 'work-and-school',
				title: 'Work and school',
				goal: 'Say where you work or study, and ask for help there.',
				can: [
					'Can say where they work or study',
					'Can say what they do there in a few words',
					'Can ask for help or for a thing they need'
				],
				words: 'jobs; places of work; subjects; what one does all day',
				grammar: {
					en: 'I work, she works; in an office, at a school; What do you do?; Can you help me?',
					es: 'trabajo, but como, vivo: three kinds of verbs; soy médico, without un; en una oficina; ¿me ayudas?',
					de: 'ich arbeite, du arbeitest; ich bin Arzt / Ärztin, without ein; im Büro, bei … as phrases',
					fr: 'je travaille, vous travaillez; je suis médecin, without un; dans un bureau, à l’école',
					it: 'lavoro, lavori, lavora; faccio il medico; in ufficio, a scuola; mi aiuti?',
					pl: 'jestem lekarzem / lekarką (instrumental after być); pracuję, pracujesz; w biurze, w szkole as phrases'
				}
			},
			{
				id: 'likes',
				title: 'Likes and dislikes',
				goal: 'Say what you like and do not like, and ask others.',
				can: [
					'Can say what they like and do not like',
					'Can talk about hobbies',
					'Can ask what others like'
				],
				words: 'hobbies; sport; music; food',
				grammar: {
					en: 'I like, I don’t like; I like cooking; Do you like …?; me too',
					es: 'me gusta / me gustan; me gusta cocinar; ¿te gusta …?; a mí también, a mí no; ¿por qué?, porque …',
					de: 'ich koche gern; ich mag …; nicht gern; ich lese, du liest; ich fahre, du fährst',
					fr: 'j’aime, je n’aime pas; j’aime le café, j’aime cuisiner; verbs in -er; moi aussi; pourquoi ?, parce que …',
					it: 'mi piace / mi piacciono; mi piace cucinare; ti piace …?; anche a me; perché?, perché …',
					pl: 'lubię muzykę, lubię gotować; nie lubię + genitive; interesuję się sportem; ja też; dlaczego?, bo …'
				}
			}
		],
		review: {
			id: 'this-is-me',
			title: 'This is me',
			goal: 'Tell somebody about yourself, and write it down.',
			can: [
				'Can talk with somebody about family, work and hobbies',
				'Can write a short profile of themselves',
				'Can understand a short profile of another person'
			],
			understanding: [2]
		}
	},
	{
		title: 'Every day',
		goal: 'Talk about your day, the time and the weather, and wish somebody a happy birthday.',
		units: [
			{
				id: 'days-and-times',
				title: 'Days and times',
				goal: 'Tell the time, name the day, say when something opens.',
				can: [
					'Can ask and tell the time',
					'Can say when something happens or opens',
					'Can give a date'
				],
				words: 'the clock; days and months; opening hours',
				grammar: {
					en: 'What time is it?; at three, on Monday, in May; from nine to five; the first of May',
					es: '¿qué hora es?, es la una, son las dos; ¿a qué hora …?, a las tres, el lunes, en mayo; de nueve a cinco; hoy es tres de mayo',
					de: 'Wie spät ist es?; um drei, am Montag, im Mai; von neun bis fünf; halb vier is 3:30; Am Montag arbeite ich: the verb stays second; heute ist der dritte Mai',
					fr: 'il est trois heures; à trois heures, lundi, en mai; de neuf heures à midi; quelle heure est-il ?, quel jour ?; on est le trois mai',
					it: 'che ore sono?, è l’una, sono le due; a che ora …?, alle tre, lunedì, a maggio; dalle nove alle cinque; oggi è il tre maggio',
					pl: 'która jest godzina?; o trzeciej; w poniedziałek, w sobotę; od … do …; pierwszy, drugi, trzeci; dziś jest trzeci maja'
				}
			},
			{
				id: 'my-day',
				title: 'My day',
				goal: 'Describe an ordinary day, from getting up to going to bed.',
				can: [
					'Can describe an ordinary day',
					'Can say how often they do things',
					'Can ask about somebody’s routine'
				],
				words: 'getting up, working, resting; meals; how often',
				grammar: {
					en: 'she gets up, he goes; Does she …?, she doesn’t …; always, usually, sometimes, never',
					es: 'me levanto, me ducho; empiezo, vuelvo, pido; siempre, a veces, nunca; hago, salgo, pongo',
					de: 'ich stehe um sieben auf: the end of the verb goes last; immer, oft, manchmal, nie',
					fr: 'je me lève, je me couche; je finis, je prends, je sors; toujours, souvent, ne … jamais',
					it: 'mi alzo, mi vesto; prendo, dormo, finisco; sempre, spesso, non … mai',
					pl: 'three kinds of verbs in all persons: czytam, czytają; robię, robią; pracuję, pracują; budzę się, myję się; zawsze, często, nigdy nie'
				}
			},
			{
				id: 'right-now',
				title: 'What is happening now',
				goal: 'Say what you are doing at this moment.',
				can: [
					'Can say what they are doing right now',
					'Can describe what is going on in a picture',
					'Can say what is usual and what is different today'
				],
				words: 'things people do at home and in town; now, today, usually',
				grammar: {
					en: 'I’m working, she’s sleeping; What are you doing?; I usually walk, today I’m driving',
					es: 'estoy comiendo, está durmiendo; ahora, hoy, normalmente; leyendo, durmiendo',
					de: 'ich arbeite gerade; er liest ein Buch, sie trinkt einen Tee; jetzt, heute, normalerweise',
					fr: 'je mange, both now and usually; en ce moment, d’habitude; je fais, vous faites',
					it: 'sto mangiando, sta dormendo; adesso, oggi, di solito; facendo, bevendo',
					pl: 'now or usually: idę / chodzę, jadę / jeżdżę; teraz, dzisiaj, zwykle; jem, piję, śpię, piszę'
				}
			},
			{
				id: 'weather',
				title: 'Weather and seasons',
				goal: 'Say what the weather is like, and understand a forecast.',
				can: [
					'Can say what the weather is like',
					'Can understand a simple forecast',
					'Can talk about the seasons where they live'
				],
				understanding: [1],
				words: 'weather; seasons; temperatures; what to do when it rains',
				grammar: {
					en: 'it’s raining, it’s cold; What’s the weather like?; in summer; very, quite',
					es: 'hace frío, hace sol; llueve, está nublado; en verano; mucho calor, muy bonito',
					de: 'es regnet, es ist kalt; im Sommer, im Norden; sehr, ziemlich; minus fünf Grad',
					fr: 'il fait froid, il pleut; en été, au printemps; très, un peu; il y a du vent as a phrase',
					it: 'fa freddo, piove, c’è il sole; d’estate, in inverno; molto, un po’',
					pl: 'jest zimno, but zimny dzień; pada, świeci słońce; latem, zimą, w lipcu; bardzo, trochę'
				}
			},
			{
				id: 'birthdays',
				title: 'Birthdays and celebrations',
				goal: 'Congratulate somebody, give a present, write a card.',
				can: [
					'Can say when a birthday or a holiday is',
					'Can congratulate somebody and give a present',
					'Can write a short card'
				],
				words: 'dates; presents; wishes; holidays where the language is spoken',
				grammar: {
					en: 'on the third of May; me, you, him, her, it, us, them; Here you are; Happy birthday!',
					es: 'el tres de mayo; para mí, para ti, para ella; ¡feliz cumpleaños!, ¡felicidades!',
					de: 'am dritten Mai; für dich, für meinen Bruder (für + accusative); Alles Gute zum Geburtstag!',
					fr: 'le trois mai, le premier mai; pour toi, pour lui, pour elle; bon anniversaire !',
					it: 'il tre maggio, il primo maggio; per te, per lui, per lei; tanti auguri!',
					pl: 'trzeciego maja: dates in the genitive; dla mamy, dla brata (dla + genitive); wszystkiego najlepszego!'
				}
			}
		],
		review: {
			id: 'an-ordinary-week',
			title: 'An ordinary week',
			goal: 'Tell somebody about your week, and ask about theirs.',
			can: [
				'Can tell somebody about an ordinary week',
				'Can find out how another person spends the week',
				'Can write a message about where they are and what they are doing'
			]
		}
	},
	{
		title: 'Around town',
		goal: 'Shop, find your way, buy a ticket, check in, and show somebody your home.',
		units: [
			{
				id: 'buying-food',
				title: 'Buying food',
				goal: 'Ask for a kilo of this and a bottle of that.',
				can: [
					'Can ask for things and amounts in a shop or at a market',
					'Can understand prices',
					'Can say how much they need'
				],
				understanding: [1],
				words: 'fruit and vegetables; bread, milk, meat; amounts and packets; prices',
				grammar: {
					en: 'some / any; How much …?, How many …?; a kilo of, a bottle of',
					es: '¿cuánto cuesta?, ¿cuánto cuestan?; un kilo de, una botella de; mucho, poco; lo quiero, la quiero as phrases; cien, doscientos, mil',
					de: 'einen Apfel, zwei Äpfel, ein paar Äpfel; ein Kilo Äpfel, without von; Was kosten …?; hundert, tausend',
					fr: 'du pain, de la salade, des œufs; pas de pain; un kilo de, une bouteille de; combien ?; cent, deux cents, mille',
					it: 'del pane, della frutta as phrases; un chilo di, una bottiglia di; quanto costa?, quanto costano?',
					pl: 'amounts with the genitive: kilogram jabłek, butelka wody, dużo mleka; nie ma chleba; ile kosztuje?, ile kosztują?; dwa złote, pięć złotych; sto, dwieście, tysiąc'
				}
			},
			{
				id: 'around-town',
				title: 'Around town',
				goal: 'Ask the way and follow what you are told.',
				can: [
					'Can say what there is in a place',
					'Can ask the way',
					'Can follow simple directions'
				],
				understanding: [2],
				words: 'places in a town; shops; left and right; near and far',
				grammar: {
					en: 'Excuse me, where is …?, How do I get to …?; there is, there are; next to, opposite, behind; Go straight on, turn left',
					es: '¿dónde está …?, ¿cómo llego a …?; hay un banco, but el banco está …; al lado de, enfrente de; sigue recto, gira as phrases; la primera calle, el segundo piso',
					de: 'Wo ist …?, Wie komme ich zum Bahnhof? as a phrase; es gibt einen Park; neben dem Hotel, am Markt as phrases; Gehen Sie geradeaus',
					fr: 'où est … ?, pour aller à … ?; il y a; à côté de, en face de; au, à la, à l’, aux; allez tout droit, tournez à gauche',
					it: 'dov’è …?, come arrivo a …?; c’è, ci sono; vicino a, di fronte a; al, alla, in; vada dritto, giri a destra as phrases',
					pl: 'gdzie jest …?; w parku, na ulicy, w banku (locative); obok, koło, blisko + genitive; proszę iść prosto, proszę skręcić w lewo'
				}
			},
			{
				id: 'getting-around',
				title: 'Getting around',
				goal: 'Buy a ticket and get on the right train.',
				can: [
					'Can say how they get somewhere',
					'Can buy a ticket',
					'Can understand simple announcements and signs'
				],
				understanding: [2],
				words: 'transport; stations and stops; tickets; signs',
				grammar: {
					en: 'by bus, on foot; go to, get to; from … to …; you have to change as a phrase',
					es: 'voy, vas, va; ir a, al; en autobús, a pie; tomar or coger, by country; de … a …',
					de: 'mit dem Bus, mit der U-Bahn (mit + dative); nach Berlin, zum Bahnhof; ich nehme, du nimmst',
					fr: 'je vais, je prends, je viens; en bus, à pied; de Paris à Lyon; je viens du marché, de la gare: de + le = du',
					it: 'vado, vieni, prendo; in autobus, a piedi; da Roma a Milano; dal, dalla',
					pl: 'autobusem, pociągiem (instrumental), but pieszo; do Krakowa, do centrum (do + genitive); na dworzec, na lotnisko'
				}
			},
			{
				id: 'a-place-to-stay',
				title: 'A place to stay',
				goal: 'Ask for a room, and say when something does not work.',
				can: [
					'Can ask for a room and say for how long',
					'Can ask what is included and when things are open',
					'Can say that something is missing or does not work'
				],
				words: 'hotel and hostel; room and bathroom; nights; things that break',
				grammar: {
					en: 'Is there …?, Do you have …?; for two nights; The shower doesn’t work; There’s no …',
					es: '¿tienen …?, ¿hay …?; para dos noches; no funciona, no hay toallas',
					de: 'Haben Sie …?; für zwei Nächte; die Dusche funktioniert nicht; es gibt kein …',
					fr: 'est-ce que vous avez … ?, vous avez … ?; pour deux nuits; la douche ne marche pas; il n’y a pas de …',
					it: 'avete …?, c’è …?; per due notti; centoventi, duecento, mille, duemila; non funziona, non c’è, non ci sono',
					pl: 'czy jest …?, czy są …?; na dwie noce, na pięć nocy; nie działa; nie ma ręcznika, nie ma ręczników'
				}
			},
			{
				id: 'my-home',
				title: 'My home',
				goal: 'Describe your rooms, and say where things are.',
				can: [
					'Can say where they live',
					'Can describe rooms and furniture',
					'Can say where things are'
				],
				words: 'kinds of homes; rooms; furniture; where things are',
				grammar: {
					en: 'there is, there are with rooms; in, on, under, between; a big kitchen; on the second floor',
					es: 'está en, encima de, debajo de, entre; una mesa pequeña: adjectives after the noun; es grande, está limpio',
					de: 'in der Küche, auf dem Tisch, unter dem Bett: where, with the dative; das Zimmer ist groß',
					fr: 'dans, sur, sous, entre; un grand lit, une table ronde: before or after the noun; au premier, au deuxième étage',
					it: 'in, su, sotto, tra; nel, nella, sul, sulla; un tavolo rotondo, una bella casa',
					pl: 'w dużym pokoju, w małej kuchni (locative with adjectives); na stole, pod stołem; stoi, leży, wisi'
				}
			}
		],
		review: {
			id: 'a-day-in-town',
			title: 'A day in a new town',
			goal: 'Find your way and get what you need in a new town.',
			can: [
				'Can find the way and buy what they need in a new town',
				'Can understand signs, opening hours and simple notices',
				'Can explain how to get to their home'
			],
			understanding: [1]
		}
	},
	{
		title: 'Plans and memories',
		goal: 'Say how you feel and what you can do, make plans, and tell what you did.',
		units: [
			{
				id: 'clothes',
				title: 'Buying clothes',
				goal: 'Ask for a size and a colour, and say what you like better.',
				can: [
					'Can ask for a size and a colour',
					'Can say what they prefer',
					'Can describe what somebody is wearing'
				],
				words: 'clothes; colours; sizes; trying things on',
				grammar: {
					en: 'this one, the blue ones; She’s wearing …; too big; Can I try it on?',
					es: 'este / esta, estos / estas, ese; una camisa roja; me queda grande; prefiero …',
					de: 'dieser / diese / dieses, welcher?; ihn, sie, es; zu groß; das gefällt mir as a phrase',
					fr: 'ce / cet / cette / ces; une chemise bleue, un pantalon noir; trop grand; je préfère …',
					it: 'questo, quello; una camicia rossa, i pantaloni neri; troppo grande; preferisco …; lo prendo, la provo, li prendo',
					pl: 'czarną kurtkę, niebieski sweter (accusative with adjectives); ten, tę, to; za duży, za mała; spodnie, okulary: always plural'
				}
			},
			{
				id: 'how-i-feel',
				title: 'How are you feeling?',
				goal: 'Say that you are tired, hungry or cold, and what hurts.',
				can: [
					'Can say how they feel: tired, hungry, cold, happy',
					'Can name parts of the body and say what hurts',
					'Can offer something to somebody who needs it'
				],
				words: 'the body; feelings; being hungry, thirsty, cold',
				grammar: {
					en: 'I’m tired, I’m hungry, I’m cold; My back hurts, I have a headache; Would you like …?',
					es: 'estoy cansado / cansada; tengo hambre, sed, frío; me duele la cabeza, me duelen los pies; ¿quieres …?',
					de: 'ich bin müde, ich habe Hunger; mir ist kalt as a phrase; mein Kopf tut weh, ich habe Kopfschmerzen; Möchtest du …?, Trink etwas!, Iss etwas!',
					fr: 'je suis fatigué / fatiguée; j’ai faim, soif, froid; j’ai mal à la tête, au dos; tu veux … ?',
					it: 'sono stanco / stanca; ho fame, sete, freddo; ho mal di testa, mi fa male il piede; vuoi …?',
					pl: 'jestem zmęczony / zmęczona, głodny / głodna; zimno mi as a phrase; boli mnie głowa, bolą mnie nogi; chcesz …?'
				}
			},
			{
				id: 'what-i-can',
				title: 'What I can do',
				goal: 'Say what you can do, what you must do, and ask if you may.',
				can: [
					'Can say what they can and cannot do',
					'Can ask if something is allowed',
					'Can say what they have to do'
				],
				words: 'skills; music and sport; duties; permission',
				grammar: {
					en: 'can / can’t; Can I …? – Of course; have to; not at all, a little, quite well',
					es: 'sé nadar, but hoy no puedo nadar; ¿puedo …?, ¿se puede …?; tengo que …',
					de: 'können, dürfen, müssen with the verb at the end: ich kann gut schwimmen; Darf ich …?; er kann, without -t',
					fr: 'je sais nager, but aujourd’hui je ne peux pas; on peut …; je dois …',
					it: 'so nuotare, but oggi non posso; posso …?, si può …?; devo …',
					pl: 'umiem pływać, but dziś nie mogę; można, nie można; muszę …; wiem or znam'
				}
			},
			{
				id: 'making-plans',
				title: 'Making plans',
				goal: 'Invite somebody and agree on a time and a place.',
				can: [
					'Can invite somebody, accept or turn down politely',
					'Can agree on a time and a place',
					'Can talk about the weather'
				],
				words: 'going out; times and places; saying yes and no kindly',
				grammar: {
					en: 'I’m going to …; Let’s …; Do you want to …?; I’d love to, I’m sorry, I can’t',
					es: 'voy a + verb; ¿quieres …?, ¿quedamos a las …?; me gustaría, pero …; lo siento',
					de: 'wollen, können, müssen; Hast du Lust?; morgen koche ich: the present for tomorrow; mit dir, ohne mich',
					fr: 'je vais + verb; tu veux … ?, on peut … ?; ça te dit ?, j’ai envie de + verb; avec plaisir, désolé',
					it: 'voglio, posso, devo + verb; stasera vado …; ti va di …?; volentieri, mi dispiace',
					pl: 'będę gotować, będziemy gotować; pójdę, pojadę; z tobą, z kolegą (z + instrumental); chętnie, niestety; masz ochotę na …?'
				}
			},
			{
				id: 'last-weekend',
				title: 'Last weekend',
				goal: 'Tell what you did yesterday or at the weekend.',
				can: [
					'Can say what they did yesterday or at the weekend',
					'Can ask somebody what they did',
					'Can put a few events in order'
				],
				words: 'free time; places; yesterday, last week, then',
				grammar: {
					en: 'was / were; I went, I had, I worked; Did you …?, I didn’t …; first, then; I was born in …',
					es: 'first past forms: fui, comí, hice, estuve; ayer, el sábado; in Spain ayer fui, but hoy he ido; primero, luego',
					de: 'ich habe gekocht, ich bin gefahren; war, hatte; gestern, am Wochenende; zuerst, dann',
					fr: 'j’ai mangé, je suis allé / allée; hier, samedi dernier; d’abord, après',
					it: 'ho mangiato, sono andato / andata; ieri, sabato scorso; prima, poi',
					pl: 'byłem / byłam, robiłem / robiłam; poszedłem / poszłam; wczoraj, w weekend; najpierw, potem'
				}
			}
		],
		review: {
			id: 'a-weekend-together',
			title: 'A weekend together',
			goal: 'Plan a weekend with somebody, then tell how it was.',
			can: [
				'Can arrange a weekend with somebody: what, when and where',
				'Can tell afterwards what they did and how it was',
				'Can write a short message from a trip',
				'Can understand a simple message about a plan'
			],
			understanding: [3]
		}
	}
];
