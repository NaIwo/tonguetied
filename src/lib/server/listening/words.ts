// The words of a recording that are worth saving: no names, and none of the small words that hold
// every sentence together, which say little on a flashcard.
const SMALL: Record<string, string> = {
	en: `a an the and or but so if as than that this these those there here not no yes of to in on at by for
		from with about into out up down off over is are am was were be been being do does did have has had
		will would can could may might must shall should i you he she it we they me him her us them my your
		his its our their mine yours what which who whom whose how when where why just very too also then
		all any some i'm you're he's she's it's we're they're i've you've we've they've i'll you'll he'll
		she'll it'll we'll they'll i'd you'd he'd she'd we'd they'd don't doesn't didn't isn't aren't
		wasn't weren't can't couldn't won't wouldn't haven't hasn't hadn't shouldn't let's that's
		there's what's oh ah ok okay well`,
	es: `el la los las un una unos unas lo al del y e o u pero si que qué como cómo cuando cuándo donde dónde
		quien quién cual cuál por para con sin de en a ante desde hasta sobre entre no sí ni ya muy más
		menos tan también tampoco me te se nos os le les mi mis tu tus su sus mí ti yo tú él ella ello
		nosotros nosotras vosotros vosotras ellos ellas usted ustedes este esta esto estos estas ese esa
		eso esos esas aquel aquella es son soy eres somos sois era eran fue está están estoy estás estaba
		he has ha hemos han había hay ser estar haber ah oh eh ay pues bueno`,
	de: `der die das den dem des ein eine einen einem einer eines und oder aber denn weil dass wenn als ob wie
		wo wer was wann warum nicht kein keine keinen keinem keiner ja nein doch auch nur schon noch sehr
		so zu zum zur in im ins an am ans auf aus bei beim mit nach von vom vor für über unter um durch
		gegen ohne bis seit ich du er sie es wir ihr mich dich sich uns euch mir dir ihm ihn ihnen mein
		meine meinen dein deine deinen sein seine seinen ihre ihren unser unsere dieser diese dieses
		diesen diesem ist sind bin bist seid war waren hat haben habe hast habt hatte hatten wird werden
		werde wirst man da hier dann ach oh na mal`,
	fr: `le la les un une des du de au aux et ou mais donc car si que qui quoi dont où quand comment pourquoi
		comme ne pas plus moins très trop aussi non oui à en dans sur sous avec sans pour par chez vers
		entre je tu il elle on nous vous ils elles me te se lui leur leurs moi toi eux y mon ma mes ton ta
		tes son sa ses notre nos votre vos ce cet cette ces ça cela c'est est sont suis es sommes êtes
		était étaient ai as a avons avez ont avait avaient être avoir j'ai t'as l'a d'accord qu'il
		qu'elle qu'on n'est n'ai s'il ah oh eh ben bon alors`,
	it: `il lo la i gli le un uno una e ed o ma se che chi cui come quando dove perché quale non no sì più meno
		molto anche di a da in con su per tra fra del dello della dei degli delle al allo alla ai agli
		alle dal dallo dalla dai dagli dalle nel nello nella nei negli nelle sul sullo sulla sui sugli
		sulle mi ti si ci vi ne io tu lui lei noi voi loro me te mio mia miei mie tuo tua tuoi tue suo sua
		suoi sue nostro nostra vostro vostra questo questa questi queste quello quella quelli quelle è
		sono sei siamo siete era erano ho hai ha abbiamo avete hanno aveva avevano essere avere ah oh eh
		allora`,
	pl: `i a ale o oraz albo lub czy że żeby bo więc jak jako kiedy gdy gdzie skąd dokąd kto kogo komu co
		czego czemu dlaczego ile jaki jaka jakie który która które nie tak już też także jeszcze tylko
		bardzo tu tam to ten ta te ci tego tej tę tą tych tym temu się siebie sobie w we z ze na do od po
		za pod nad przed przez przy dla bez u ku ja ty on ona ono my wy oni one mnie mi mną ciebie cię ci
		tobie tobą jego go jemu mu niego niemu nim jej ją niej nią nas nam nami was wam wami ich im nich
		nimi mój moja moje mojego mojej twój twoja twoje twojego twojej swój swoja swoje nasz nasza nasze
		wasz wasza wasze jest są jestem jesteś jesteśmy jesteście był była było byli były być będę będziesz
		będzie będziemy będziecie będą mam masz ma mamy macie mają mieć by niech no ach oj och aha hm ok
		dobrze`
};
const smallOf = new Map(
	Object.entries(SMALL).map(([language, words]) => [language, new Set(words.split(/\s+/))])
);

const IS_CAPITAL = /^\p{Lu}/u;
const IS_START = /(^|[.!?…:]\s*["“”«»„')\]–—-]*|[¿¡"“«„]|[–—]\s*)$/u;

type Said = { speaker: string; text: string };

/** The words of every line that are worth saving, each once in its line. */
export function wordsToSave(lines: Said[], language: string) {
	const small = smallOf.get(language);
	const segmenter = new Intl.Segmenter(language, { granularity: 'word' });
	const words = (text: string) =>
		[...segmenter.segment(text)].flatMap(({ segment, isWordLike, index }) =>
			isWordLike && /\p{L}/u.test(segment)
				? [{ word: segment, isFirst: IS_START.test(text.slice(0, index).trimEnd()) }]
				: []
		);
	const found = lines.map(({ text }) => words(text));

	const names = new Set(lines.flatMap(({ speaker }) => words(speaker).map(({ word }) => word)));
	// A capital in the middle of a sentence is a name, but for German, which has it on every noun.
	if (language !== 'de')
		for (const { word, isFirst } of found.flat()) if (!isFirst && IS_CAPITAL.test(word)) names.add(word);

	return found.map((line) => {
		const kept = line.flatMap(({ word }) => {
			const key = word.toLocaleLowerCase(language).replace(/’/g, "'");
			return names.has(word) || small?.has(key) ? [] : [[key, word] as const];
		});
		return [...new Map(kept).values()];
	});
}
