// Answers of learners in every language, and what they have to be called. A right answer called wrong
// is the worst that can happen; where nobody can tell it is `close`, and the right one is shown.
import { describe, expect, it } from 'vitest';
import { compare, isSame, type Asked } from './compare.ts';

type Case = [given: string, right: string | string[]];
const resultOf = (language: string, given: string, right: string | string[], asked?: Asked, strictAccents = false) =>
	compare(given, [right].flat(), { language, strictAccents }, asked).result;
const nfd = (text: string) => text.normalize('NFD');

const SENTENCE = { isSentence: true };
const NOTE = { isNote: true };

describe('right, however it is written', () => {
	it.each<[string, Case[]]>([
		[
			'en',
			[
				['I am 20 years old', 'I am twenty years old.'],
				['I have twenty-one cats', 'I have 21 cats.'],
				["I've got 2 cats", 'I have got two cats.'],
				['OK, see you', 'Okay, see you.'],
				['colour', 'color'],
				['My favorite theater', 'My favourite theatre'],
				['I realise it', 'I realize it.'],
				['She travelled a lot', 'She traveled a lot.'],
				['practise', 'practice'],
				['a grey programme', 'a gray program'],
				['I learned it', 'I learnt it.'],
				[
					'He said it is late, she has gone, he will not come and that is it',
					"He said it's late, she's gone, he won't come and that's it."
				],
				["It's what he's said, isn't it", 'It is what he has said, is it not?'],
				["Aren't you coming?", 'Are you not coming?'],
				["it isn't", "it's not"],
				["he'd've gone", 'he would have gone'],
				["I'm going to go", "I'm gonna go"],
				['We cannot stay', "We can't stay."],
				["Let's go", 'Let us go.'],
				['ﬁne', 'fine']
			]
		],
		[
			'es',
			[
				['Tengo 3 hermanos', 'Tengo tres hermanos.'],
				['Tiene sesenta y dos años', 'Tiene 62 años.'],
				['Nos vemos a las 8', 'Nos vemos a las ocho.'],
				['Tengo veintidós', 'Tengo 22.'],
				['Sólo quiero uno', 'Solo quiero uno.'],
				['Quiero éste', 'Quiero este.'],
				[nfd('tú estás aquí'), 'Tú estás aquí.'],
				['ma\u00adñana\u200b', 'mañana'],
				['okey', 'ok']
			]
		],
		[
			'de',
			[
				['Ich bin 20 Jahre alt', 'Ich bin zwanzig Jahre alt.'],
				['Sie ist einundzwanzig', 'Sie ist 21.'],
				['dreissig Euro', '30 Euro'],
				['Ich hab es', 'Ich habe es.'],
				['Hab’ ich', 'Habe ich'],
				["Ich hab's", 'Ich habe es.'],
				['Wir gehen in das Kino', 'Wir gehen ins Kino.'],
				['aufs Dach', 'auf das Dach'],
				['Wie geht es dir', "Wie geht's dir?"],
				['Wie gehts', 'Wie geht es?'],
				[nfd('schön'), 'schön']
			]
		],
		[
			'fr',
			[
				['à 8 heures', 'à huit heures'],
				['quatre-vingt-dix-neuf ans', '99 ans'],
				['soixante et onze', '71'],
				['nonante euros', '90 euros'],
				['A bientôt', 'À bientôt !'],
				['Etes-vous prêt', 'Êtes-vous prêt ?'],
				['Ecole', 'École'],
				['connaitre', 'connaître'],
				['le 5 aout', 'le cinq août'],
				['un évènement', 'un événement'],
				['ma soeur', 'ma sœur']
			]
		],
		[
			'it',
			[
				['Ho 3 fratelli', 'Ho tre fratelli.'],
				['ventotto', ['28 anni', '28']],
				["perche'", 'perché'],
				["e' bello", 'è bello'],
				['dove è', 'dov’è'],
				['come è', "com'è"],
				['un po di pane', "un po' di pane"]
			]
		],
		[
			'pl',
			[
				['Mam 3 braci', 'Mam trzech braci.'],
				['Mam 2 siostry', 'Mam dwie siostry.'],
				['Ma dwadzieścia jeden lat', 'Ma 21 lat.'],
				['Kosztuje sześćdziesiąt pięć złotych', 'Kosztuje 65 złotych.'],
				['Spotkajmy się o ósmej', 'Spotkajmy się o 8.'],
				['dwudziestego pierwszego maja', '21 maja'],
				['Trzeciego maja', '3 maja'],
				['Dzień dobry Panu', 'Dzień dobry panu!'],
				[nfd('Żółta łódź'), 'Żółta łódź.']
			]
		]
	])('%s', (language, cases) => {
		for (const [given, right] of cases) {
			// Where the number is the whole answer, the word is shown.
			const all = [right].flat();
			const best = resultOf(language, given, all);
			expect([given, best]).toEqual([given, /^(soixante et onze|ventotto)$/.test(given) ? best : 'right']);
			expect([given, resultOf(language, given, all, {}, true)]).toEqual([given, best]);
			expect([given, best]).not.toEqual([given, 'wrong']);
		}
	});

	it('shows the word where a number is all there is to write', () => {
		expect(resultOf('es', '8', 'ocho')).toBe('close');
		expect(resultOf('es', '8', 'ocho', NOTE)).toBe('right');
		expect(resultOf('es', '9', 'ocho')).toBe('wrong');
	});
});

describe('close, as nobody can tell', () => {
	it.each<[string, Case[]]>([
		['en', [['dont', "don't"], ['Ana is late', "Ana's late"], ['its cold', "it's cold"], ['were tired', "we're tired"]]],
		['es', [['Ayer hablo con Ana', 'Ayer habló con Ana.'], ['manana', 'mañana']]],
		['de', [['Ich gehe zu dem Arzt', 'Ich gehe zum Arzt.'], ['schon', 'schön'], ['schoen', 'schön']]],
		['fr', [['Il a mange', 'Il a mangé.'], ['l’ete', 'l’été']]],
		['it', [["un'amico", 'un amico'], ['un amica', 'un’amica'], ["qual'è", 'qual è'], ['perchè', 'perché']]],
		[
			'pl',
			[
				['Lubie zolty kolor', 'Lubię żółty kolor.'],
				['Ide do szkoly', 'Idę do szkoły.'],
				['z mną', 'ze mną'],
				['w Wrocławiu', 'we Wrocławiu'],
				['przypraszam', 'przepraszam'],
				['restaurcja', 'restauracja'],
				['polskego', 'polskiego']
			]
		]
	])('%s', (language, cases) => {
		for (const [given, right] of cases) expect([given, resultOf(language, given, right)]).toEqual([given, 'close']);
	});
});

describe('another form or another word, and no typing mistake', () => {
	it.each<[string, Case[]]>([
		[
			'en',
			[
				['quite', 'quiet'],
				['It was quiet cold', 'It was quite cold.'],
				['though', 'through'],
				['desert', 'dessert'],
				['hoping', 'hopping'],
				['advise', 'advice'],
				['thirteen', 'thirty'],
				['sixteen', 'sixty'],
				['four', 'for']
			]
		],
		[
			'es',
			[
				['Vivimos en Madrid', 'Vivíamos en Madrid.'],
				['Comimos en casa', 'Comíamos en casa.'],
				['hablaremos', 'hablaríamos'],
				['hablara', 'hablaron'],
				['cuarto', 'cuatro'],
				['sesenta', 'setenta'],
				['Tiene sesenta y dos', 'Tiene setenta y dos.'],
				['Quiero una café', 'Quiero un café.']
			]
		],
		[
			'de',
			[
				['Ich hatte gern einen Kaffee', 'Ich hätte gern einen Kaffee.'],
				['Ich wurde kommen', 'Ich würde kommen.'],
				['konnten', 'könnten'],
				['Mutter', 'Mütter'],
				['Kirsche', 'Kirche'],
				['betten', 'beten'],
				['dreizehn', 'dreißig']
			]
		],
		[
			'fr',
			[
				['nous parlons', 'nous parlions'],
				['nous serons', 'nous serions'],
				['nous avions', 'nous avons'],
				['vous parliez', 'vous parlez'],
				['poison', 'poisson'],
				['cousin', 'coussin']
			]
		],
		[
			'it',
			[
				['saremo', 'saremmo'],
				['Andremo al mare', 'Andremmo al mare.'],
				['parleremo', 'parleremmo'],
				['capelli', 'cappelli'],
				['cammino', 'camino'],
				['sessanta', 'settanta']
			]
		],
		[
			'pl',
			[
				['Piję kawa', 'Piję kawę.'],
				['Nie mam czas', 'Nie mam czasu.'],
				['Robię to jutro', 'Zrobię to jutro.'],
				['Często spotkałem Anię', 'Często spotykałem Anię.'],
				['wysłać', 'wysyłać'],
				['zapomniałem', 'zapominałem'],
				['opowiadać', 'odpowiadać'],
				['Przyjechał do Krakowa', 'Przejechał do Krakowa.'],
				['przechodzić', 'przychodzić'],
				['Czytacie głośno', 'Czytajcie głośno.'],
				['Chciałabym kawę', 'Chciałbym kawę.'],
				['studentami', 'studentkami'],
				['robiliśmy', 'robiłyśmy'],
				['nowego', 'nowemu'],
				['karty', 'kraty'],
				['dwanaście', 'dwadzieścia'],
				['piętnaście', 'pięćdziesiąt'],
				['siedemnaście', 'siedemdziesiąt'],
				['ósma', 'siódma']
			]
		]
	])('%s', (language, cases) => {
		for (const [given, right] of cases) {
			expect([given, resultOf(language, given, right)]).toEqual([given, 'wrong']);
			expect([right, resultOf(language, String(right), given)]).toEqual([right, 'wrong']);
		}
	});

	it('still lets typing mistakes pass', () => {
		const slips: [string, string, string][] = [
			['es', 'Poloniia', 'Polonia'],
			['es', 'restaurnte', 'restaurante'],
			['fr', 'aujourdhui', "aujourd'hui"],
			['de', 'Krankenwgen', 'Krankenwagen'],
			['it', 'ristornte', 'ristorante'],
			['en', 'recieved', 'received']
		];
		for (const [language, given, right] of slips)
			expect([given, resultOf(language, given, right)]).not.toEqual([given, 'wrong']);
	});
});

describe('pronouns that the verb makes needless', () => {
	it.each<[string, Case[]]>([
		[
			'es',
			[
				['Hoy yo trabajo en casa', 'Hoy trabajo en casa.'],
				['Hoy trabajo en casa', 'Hoy yo trabajo en casa.'],
				['Usted habla muy bien', 'Habla muy bien.'],
				['Vive en Madrid', 'Él vive en Madrid.'],
				['No, yo no fumo', 'No, no fumo.'],
				['tu vives aquí', 'Vives aquí.'],
				[nfd('tú vives aquí'), 'Vives aquí.'],
				['Nosotras vamos', 'Nosotros vamos.'],
				['Yo antes vivía aquí', 'Antes vivía aquí.'],
				['Él hizo la cena', 'Hizo la cena.']
			]
		],
		['it', [['Lei abita a Roma', 'Abita a Roma.'], ['Oggi lavoro', 'Oggi io lavoro.'], ['Loro vanno', 'Vanno.']]],
		[
			'pl',
			[
				['Ja mieszkam w Krakowie', 'Mieszkam w Krakowie.'],
				['Mieszkam w Krakowie', 'Ja mieszkam w Krakowie.'],
				['Dzisiaj my nie pracujemy', 'Dzisiaj nie pracujemy.'],
				['Ona ma na imię Ewa', 'Ma na imię Ewa.'],
				['Ja chyba wiem', 'Chyba wiem.'],
				['On zrobił obiad', 'Zrobił obiad.'],
				['Ty jesteś zmęczona', 'Jesteś zmęczona.'],
				['Oni są w domu', 'Są w domu.']
			]
		]
	])('%s: right with and without', (language, cases) => {
		for (const [given, right] of cases)
			expect([given, resultOf(language, given, right, SENTENCE)]).toEqual([given, 'right']);
	});

	it.each<[string, Case[]]>([
		[
			'es',
			[
				['Yo vives aquí', 'Tú vives aquí.'],
				['Nosotros vivo en Madrid', 'Vivo en Madrid.'],
				['Yo no lo tienes', 'No lo tienes.'],
				['Él viven aquí', 'Ellos viven aquí.'],
				['Tú habló con Ana', 'Habló con Ana.'],
				['Voy con ella', 'Voy con él.'],
				['también', 'Yo también']
			]
		],
		['it', [['Tu abito a Roma', 'Io abito a Roma.'], ['Io abitate a Roma', 'Abitate a Roma.']]],
		[
			'pl',
			[
				['Ja mieszkasz tutaj', 'Ty mieszkasz tutaj.'],
				['Ty mieszkam tutaj', 'Mieszkam tutaj.'],
				['On zrobiła obiad', 'Zrobiła obiad.'],
				['My nie macie czasu', 'Nie macie czasu.'],
				['Ja też', 'Ty też'],
				['Pan mieszka tutaj', 'Mieszka tutaj.']
			]
		],
		['de', [['wohne in Berlin', 'Ich wohne in Berlin.']]],
		['fr', [['parle bien', 'Je parle bien.']]]
	])('%s: but not another one', (language, cases) => {
		for (const [given, right] of cases)
			expect([given, resultOf(language, given, right, SENTENCE)]).toEqual([given, 'wrong']);
	});

	it('shows which one it should have been', () => {
		const shown = (given: string, right: string) =>
			compare(given, [right], { language: 'es', strictAccents: false }, SENTENCE).yours;
		expect(shown('Yo vives aquí', 'Tú vives aquí.')).toEqual([{ text: 'Yo', right: 'Tú' }, { text: ' vives aquí' }]);
		expect(shown('Nosotros vivo aquí', 'Vivo aquí.')).toEqual([{ text: 'Nosotros', right: '' }, { text: ' vivo aquí' }]);
	});
});

describe('notes', () => {
	it.each<[string, Case[]]>([
		[
			'en',
			[
				['8:30pm', '8:30'],
				['8.30 p.m.', '20:30'],
				['20:30', '8:30'],
				['8 am', '8:00'],
				['at half past 8', 'half past 8'],
				['15th May', '15 May'],
				['May 15', '15 May'],
				['£3.50', '3.50'],
				['1,000 people', '1000']
			]
		],
		[
			'es',
			[
				['08:30', ['8:30', 'ocho y media']],
				['a las 8.30 h', '8:30'],
				['a las ocho y media de la tarde', 'ocho y media'],
				['3,5', '3,50'],
				['3.5 euros', '3,50'],
				['3€50', '3,50'],
				['612-345-678', '612 345 678'],
				['estación', 'la estación'],
				['en la calle Mayor', 'calle Mayor']
			]
		],
		['fr', [['8h30', '8:30'], ['8 h 30', '8h30'], ['20h', '20:00'], ['3 euros 50', '3,50']]],
		['de', [['um 8.30 Uhr', '8:30'], ['1.000 €', '1000'], ['um acht', 'acht'], ['8', 'acht']]],
		['it', [['alle 9.15', '9:15'], ['in via Roma', 'via Roma']]],
		[
			'pl',
			[
				['o 8.30', '8:30'],
				['o ósmej', '8:00'],
				['o godz. 20', '8:00'],
				['o ósmej wieczorem', 'ósmej'],
				['3,50 zł', '3,50'],
				['3 zł 50', '3,50'],
				['5 maja', 'piątego maja'],
				['na dworcu', 'dworcu']
			]
		]
	])('%s: the same thing', (language, cases) => {
		for (const [given, right] of cases)
			expect([given, resultOf(language, given, right, NOTE)]).toEqual([given, 'right']);
	});

	it.each<[string, string]>([
		['8:30', '8'],
		['8:30', '30'],
		['3,50', '3'],
		['350', '3,50'],
		['18', '8'],
		['8:30 9:30 10:30', '9:30'],
		['8:30 am', '20:30'],
		['el parque', 'la plaza'],
		['las 8 de la noche', 'las 8 de la tarde'],
		['la tarde', 'la mañana'],
		['el', 'la'],
		['la', 'la plaza'],
		['no es Ana sino Marta', 'Ana'],
		['Ana Marta Eva Juan', 'Ana'],
		['cerca de la estación no', 'la estación']
	])('%s is not %s', (given, right) => {
		expect(resultOf('es', given, right, NOTE)).toBe('wrong');
	});
});

describe('the same words in another order', () => {
	const checked = (given: string, right: string | string[], asked: Asked = SENTENCE, language = 'pl') =>
		compare(given, [right].flat(), { language, strictAccents: false }, { ...asked, canMove: true });

	it.each<Case>([
		['O piątej miał być pociąg', 'Pociąg miał być o piątej.'],
		['Pociąg o piątej miał przyjechać', ['Pociąg miał być o piątej.', 'Pociąg miał przyjechać o piątej.']],
		['Zamiast bonu chcę zwrot pieniędzy', 'Chcę zwrot pieniędzy zamiast bonu.'],
		['Jego pociąg spóźnił się', 'Jego pociąg się spóźnił.'],
		['Spóźnił się jego pociąg', 'Jego pociąg się spóźnił.'],
		['Nową kurtkę kupiłem wczoraj', 'Wczoraj kupiłem nową kurtkę.'],
		['Ja kupiłam wczoraj nową kurtkę', ['Wczoraj kupiłem nową kurtkę.', 'Wczoraj kupiłam nową kurtkę.']],
		['Od roku się uczę polskiego', 'Uczę się polskiego od roku.'],
		['W Krakowie mieszka moja siostra', 'Moja siostra mieszka w Krakowie.'],
		['Czasu dzisiaj nie mam', 'Nie mam dzisiaj czasu.'],
		['Czy masz czas dzisiaj', 'Czy masz dzisiaj czas?'],
		['Marka kocha Anna', 'Anna kocha Marka.'],
		['Jutro ci to dam', 'Dam ci to jutro.'],
		['U mnie nic nowego', 'Nic nowego u mnie.']
	])('%s, for %s', (given, right) => {
		expect(checked(given, right)).toMatchObject({ result: 'right', yours: [{ text: given }], isMoved: true });
	});

	it.each<Case>([
		// Another ending, another word.
		['O szóstej miał być pociąg', 'Pociąg miał być o piątej.'],
		['Marek kocha Anna', 'Anna kocha Marka.'],
		['Dzisiaj nie mam czas', 'Nie mam dzisiaj czasu.'],
		['Kupowałem wczoraj nową kurtkę', 'Wczoraj kupiłem nową kurtkę.'],
		['Ty nie miałem czasu wczoraj', 'Nie miałem wczoraj czasu.'],
		// What belongs together.
		['Autobus jedzie z Warszawy do Krakowa', 'Autobus jedzie z Krakowa do Warszawy.'],
		['Herbata jest lepsza niż kawa', 'Kawa jest lepsza niż herbata.'],
		['Dzisiaj mam nie czasu', 'Nie mam dzisiaj czasu.'],
		['Pije kawę tylko Ola', 'Ola pije tylko kawę.'],
		['Nową wczoraj kupiłem kurtkę', 'Wczoraj kupiłem nową kurtkę.'],
		['Siostra mieszka moja w Krakowie', 'Moja siostra mieszka w Krakowie.'],
		['Dobry dzień panu', 'Dzień dobry panu.'],
		// What has its place.
		['Się spóźnił jego pociąg', 'Jego pociąg się spóźnił.'],
		['Uczę polskiego od roku się', 'Uczę się polskiego od roku.'],
		['Jak masz się dzisiaj', 'Jak się dzisiaj masz?'],
		['Jak nazywasz się', 'Jak się nazywasz?'],
		['Dzisiaj czy masz czas', 'Czy masz dzisiaj czas?'],
		['Robisz co po pracy', 'Co robisz po pracy?'],
		// Two sentences in one.
		['Chcę iść, ale nie muszę', 'Nie chcę iść, ale muszę.'],
		['Ola nie lubi mleka, a Tomek lubi', 'Tomek nie lubi mleka, a Ola lubi.']
	])('but not %s, for %s', (given, right) => {
		expect(checked(given, right).result).toBe('wrong');
	});

	it('puts slips right where they stand', () => {
		expect(checked('O piatej miał być pociag', 'Pociąg miał być o piątej.')).toEqual({
			result: 'close',
			yours: [
				{ text: 'O ' },
				{ text: 'piatej', right: 'piątej' },
				{ text: ' miał być ' },
				{ text: 'pociag', right: 'pociąg' }
			],
			right: 'Pociąg miał być o piątej.',
			isMoved: true
		});
	});

	it('takes tiles as they are', () => {
		const exact = { isExact: true };
		expect(checked('w domu nigdy nie jem śniadania', 'nigdy nie jem śniadania w domu', exact).result).toBe('right');
		expect(checked('nigdy nie jem w domu śniadanie', 'nigdy nie jem śniadania w domu', exact).result).toBe('wrong');
		expect(checked('w nigdy nie jem domu śniadania', 'nigdy nie jem śniadania w domu', exact).result).toBe('wrong');
	});

	it.each([
		['en', 'Every day I read', 'I read every day.'],
		['es', 'Mañana voy al cine', 'Voy al cine mañana.'],
		['de', 'Heute habe ich Zeit', 'Ich habe heute Zeit.'],
		['fr', 'Demain je travaille', 'Je travaille demain.'],
		['it', 'Domani vado al mare', 'Vado al mare domani.']
	])('stays wrong unless it is listed, in %s', (language, given, right) => {
		expect(checked(given, right, SENTENCE, language).result).toBe('wrong');
	});
});

it('compares tiles as they are', () => {
	const exact = { isExact: true };
	const cases: [string, string, string][] = [
		['es', 'Ana esta en casa', 'Ana está en casa'],
		['fr', 'il a mange une pomme', 'il a mangé une pomme'],
		['fr', 'ou vas tu', 'où vas tu'],
		['en', "its' cold", "it's cold"]
	];
	for (const [language, given, right] of cases) {
		expect([given, resultOf(language, given, right, exact)]).toEqual([given, 'wrong']);
		expect(resultOf(language, right.toUpperCase(), right, exact)).toBe('right');
	}
});

it('knows what is the same word', () => {
	expect(isSame('colour', 'Color', 'en')).toBe(true);
	expect(isSame('un', 'una', 'es')).toBe(false);
	expect(isSame('8', 'ocho', 'es')).toBe(false);
});

it('takes no time, whatever is sent', () => {
	const wrote = "i'd ".repeat(100);
	const accepted = [
		"I'd say it's what he's done, isn't it?",
		"I'd say it's something he's done.",
		"I'd say he's the one who's done it."
	];
	const before = process.cpuUsage();
	for (let round = 0; round < 12; round++) {
		compare(wrote, accepted, { language: 'en', strictAccents: false }, SENTENCE);
		compare('8:30 '.repeat(80), ['8:30'], { language: 'es', strictAccents: false }, NOTE);
	}
	// As long as an exercise can be.
	compare(wrote, Array(6).fill("i'd ".repeat(75)), { language: 'en', strictAccents: false }, SENTENCE);
	const { user, system } = process.cpuUsage(before);
	expect((user + system) / 1000).toBeLessThan(1500);
});
