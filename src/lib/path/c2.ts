import type { ChapterDraft } from './chapter.ts';

export const C2: ChapterDraft[] = [
	{
		title: 'Exactly what you mean',
		goal: 'Find the one word that fits, and say how sure you are to the finest degree.',
		units: [
			{
				id: 'shades-of-meaning',
				title: 'Shades of meaning',
				goal: 'Tell words apart that mean almost the same.',
				can: [
					'Can choose exactly between near synonyms',
					'Can correct a small misunderstanding smoothly',
					'Can express doubt or certainty in fine steps'
				],
				words: 'near synonyms; correcting oneself; degrees of certainty',
				grammar: {
					en: 'might, may, could well, is bound to; childish / childlike, slim / skinny; not that I mind; if anything; or rather',
					es: 'quizá viene / quizá venga; un viejo amigo / un amigo viejo; ignorar: not to know, or to take no notice; no descarto que + subjuntivo; me inclino a pensar que …',
					de: 'könnte, dürfte, müsste, muss: from possible to sure; scheinbar / anscheinend; doch wohl, ja eben: particles together',
					fr: 'il se peut qu’il vienne, il pourrait venir; un ancien ami / un meuble ancien; se douter de, soupçonner; ou plutôt, encore que',
					it: 'forse viene, che venga?; un vecchio amico / un amico vecchio; casetta, casina, casuccia; non è che non voglia; anzi',
					pl: 'może, chyba, bodaj, z pewnością; ludzki / humanitarny; nie to, żebym nie chciał / nie chciała; a ściślej; ziemski, ziemny, ziemisty'
				}
			},
			{
				id: 'the-right-word',
				title: 'The one word that fits',
				goal: 'Find the word that says it, and know why.',
				can: [
					'Can say what a word sets off besides its meaning',
					'Can replace a word that wounds or sounds wrong',
					'Can notice what the choice of a word gives away about the writer',
					'Can defend their choice of a word'
				],
				understanding: [2],
				words: 'overtones; softened and hard words; words with a history',
				grammar: {
					en: 'pass away, die, kick the bucket; stubborn, determined, pig-headed; -ish, -esque, -like; home or house, freedom or liberty',
					es: 'fallecer, morir, estirar la pata; terco, tenaz, cabezota; -ucho, -ejo, -uelo and what they add; desear, ansiar, anhelar',
					de: 'entschlafen, sterben, abkratzen; hartnäckig, stur, beharrlich; -lich, -haft, -isch and what they add; Gesicht, Antlitz, Visage',
					fr: 's’éteindre, mourir, casser sa pipe; têtu, tenace, obstiné; -âtre, -aud, -ard and what they add; visage, figure, gueule',
					it: 'spegnersi, morire, tirare le cuoia; testardo, tenace, cocciuto; -uccio, -astro, -accio and what they add; viso, volto, muso',
					pl: 'odejść, umrzeć, wyciągnąć kopyta; uparty, wytrwały, zawzięty; -isko, -idło, -uchna and what they add; twarz, oblicze, gęba'
				}
			},
			{
				id: 'fine-tuning',
				title: 'A little more, a little less',
				goal: 'Make a statement a little stronger or weaker.',
				can: [
					'Can tone a statement down or up without changing what it says',
					'Can limit a promise so precisely that no one can misread it',
					'Can say in what respect something is true',
					'Can comment on their own words while speaking'
				],
				words: 'limits; exceptions; conditions; comments on what is said',
				grammar: {
					en: 'inasmuch as, insofar as; barring, save for; to all intents and purposes; for want of a better word; nothing short of',
					es: 'en la medida en que, en tanto que; con la salvedad de que, salvo en lo que respecta a; por así decirlo; poco menos que; valga la expresión',
					de: 'insofern als, insoweit; gewissermaßen, sozusagen, schlechthin; um nicht zu sagen; allenfalls, bestenfalls, zumindest',
					fr: 'dans la mesure où, en tant que; à moins que … ne; pour ainsi dire; si tant est que + subjonctif; ni plus ni moins; quasiment',
					it: 'nella misura in cui, in quanto; sempre che + congiuntivo; per così dire; se non altro; a dir poco; tutt’al più',
					pl: 'o tyle, o ile; pod tym względem, że …; z wyjątkiem + genitive; poniekąd, że tak powiem; co najwyżej, bez mała; by nie powiedzieć'
				}
			},
			{
				id: 'abstract-ideas',
				title: 'What is freedom?',
				goal: 'Say what an idea is, and what it is not.',
				can: [
					'Can define an abstract idea and mark it off from its neighbours',
					'Can develop a thought step by step without examples',
					'Can follow a philosophical text',
					'Can show where a line of thought breaks'
				],
				understanding: [2],
				words: 'freedom, justice, time, truth; terms; logic',
				grammar: {
					en: 'the good, the unknown; that which …, whatever is …; it follows that; be tantamount to; if and only if; -ness, -hood, -ity',
					es: 'lo bueno, lo absoluto; aquello que …, cuanto …; de ello se sigue que; equivale a; si y solo si; -ez, -itud, -idad',
					de: 'das Gute, das Unbekannte; dasjenige, was …; daraus folgt, dass …; gleichbedeutend sein mit; das Sein; -heit, -keit, -schaft',
					fr: 'le beau, l’inconnu; ce qui …, quiconque; il s’ensuit que; revenir à; si et seulement si; -itude, -esse, -ité',
					it: 'il bello, l’ignoto; ciò che …, quanto …, chiunque; equivale a; se e solo se; -itudine, -ezza, -ità',
					pl: 'dobro, piękno, nieznane; to, co …, wszelki; stąd wynika, że …; być równoznacznym z + instrumental; wtedy i tylko wtedy; -ość, -stwo, -izm'
				}
			},
			{
				id: 'in-one-sentence',
				title: 'All of it in one sentence',
				goal: 'Put something complicated into one clear sentence.',
				can: [
					'Can pack a complicated matter into one clear sentence',
					'Can take an overlong sentence apart and rebuild it',
					'Can find a headline that says it all',
					'Can read the densest prose without losing the thread'
				],
				understanding: [3],
				words: 'headlines; summaries; dense prose',
				grammar: {
					en: 'With the deadline looming, …; Asked why, he …; whereby, whereupon; verbless headlines: Talks off; commas, dashes and semicolons',
					es: 'dicho lo cual, …; una vez firmado el acuerdo, …; con lo que, por lo que; headlines: detenido el autor; subir el IVA, a debate; commas, dashes and semicolons',
					de: 'die von allen seit Jahren geforderte Reform; wobei, woraufhin, wodurch; Wer wagt, gewinnt; dashes and semicolons',
					fr: 'sitôt arrivé, …; ce faisant; moyennant quoi, d’où + noun; nouns stacked in a headline: réforme des retraites; dashes and semicolons',
					it: 'detto ciò, …; firmato l’accordo, …; donde, laddove to recognise; headlines without verbs; commas, dashes and semicolons',
					pl: 'zapytany / zapytana, dlaczego …; po czym, wskutek czego, przy czym; ustawa przyjęta wczoraj przez Sejm; headlines with a colon; dashes'
				}
			}
		],
		review: {
			id: 'to-the-letter',
			title: 'Not a word too many',
			goal: 'Agree on a wording in which every word counts.',
			can: [
				'Can agree on a wording with others in which every word counts',
				'Can explain the differences between three versions of a text',
				'Can write a definition that experts and newcomers accept'
			]
		}
	},
	{
		title: 'Wit',
		goal: 'Get the joke, make one back, and hear what a phrase alludes to.',
		units: [
			{
				id: 'wordplay',
				title: 'Humour and wordplay',
				goal: 'Get the pun, and make one that fits the company.',
				can: [
					'Can get and explain a pun',
					'Can use humour that fits the company',
					'Can recognise a quotation or an allusion'
				],
				understanding: [2],
				words: 'puns; double meanings; twisted sayings',
				grammar: {
					en: 'words that sound alike: flour, flower; a sentence with two readings; portmanteau words: hangry; proverbs with a new ending',
					es: 'one word with two meanings: banco, cura; proverbs with a new ending; made-up words; se me hizo la boca agua: idioms taken literally',
					de: 'words with two meanings: Schloss, Bank; made-up compounds; proverbs with a new ending; umfahren and umfahren',
					fr: 'la mer / la mère, les héros / les zéros; made-up words; proverbs with a new ending; la contrepèterie: swapped sounds',
					it: 'one word with two meanings: riso, tasso; made-up words; proverbs with a new ending; idioms taken literally',
					pl: 'words with two meanings: zamek, para; made-up words; proverbs with a new ending; masło maślane; idioms taken literally'
				}
			},
			{
				id: 'satire',
				title: 'Satire and parody',
				goal: 'See whom a satire is aimed at, and write one.',
				can: [
					'Can recognise whom a satire is aimed at and by what means',
					'Can write a parody of a text everybody knows',
					'Can exaggerate until it is funny and still true',
					'Can discuss how far satire may go'
				],
				understanding: [0],
				words: 'parody; caricature; cabaret; taboos',
				grammar: {
					en: 'mock-serious tone: It is with great regret …; a modest proposal; official style for silly things; as we all know',
					es: 'mock-serious tone: tengo el honor de …; official style for silly things; no va y dice que …; ¡habrase visto!',
					de: 'mock-serious tone: Mit Bestürzung nehmen wir zur Kenntnis …; official style for silly things; bekanntermaßen; man höre und staune',
					fr: 'mock-serious tone: j’ai l’insigne honneur de …; official style for silly things; ne voilà-t-il pas que …; comme chacun sait',
					it: 'mock-serious tone: ho l’onore di …; official style for silly things; e che ti fa? to retell; si dà il caso che …; pensate un po’',
					pl: 'mock-serious tone: z nieukrywanym żalem …; official style for silly things; ni mniej, ni więcej, tylko …; jak powszechnie wiadomo'
				}
			},
			{
				id: 'understatement',
				title: 'Saying less, meaning more',
				goal: 'Say less, and let people hear more.',
				can: [
					'Can praise or criticise through what they leave out',
					'Can recognise when politeness means a clear no',
					'Can turn a sharp remark into a dry one',
					'Can keep a straight face in words'
				],
				understanding: [1],
				words: 'understatement; compliments with a sting; diplomatic no',
				grammar: {
					en: 'not unattractive, no mean feat; I might have known; with the greatest respect; brave, interesting: what they may mean; quite',
					es: 'no es poca cosa, nada desdeñable; no me disgusta; ya veremos: when it means no; digamos que …; tiene su aquel',
					de: 'nicht ohne, nicht unklug; kein Kind von Traurigkeit; Das ist ja interessant; Da ist noch Luft nach oben; man kann es so sehen',
					fr: 'ce n’est pas rien, pas mal du tout; va, je ne te hais point; on verra: when it means no; c’est intéressant; sans vouloir vous vexer',
					it: 'non è poco, niente male; non mi dispiace; vedremo: when it means no; diciamo che …; non è un’aquila',
					pl: 'niczego sobie, nie najgorzej; nie grzeszy skromnością; zobaczymy: when it means no; powiedzmy; dość odważny pomysł'
				}
			},
			{
				id: 'allusions',
				title: 'What everybody there knows',
				goal: 'Recognise the line that everybody there knows.',
				can: [
					'Can recognise what a headline or a remark alludes to',
					'Can use a quotation in passing without showing off',
					'Can explain why a line from a film or a song became a saying',
					'Can ask about an allusion without spoiling the moment'
				],
				understanding: [0],
				words: 'famous lines; school classics; songs, films and adverts; history in phrases',
				grammar: {
					en: 'to be or not to be, catch-22, a Scrooge; as the saying goes; Shakespeare, the Bible, films and adverts in daily speech',
					es: 'quijotesco, un donjuán, vuelva usted mañana; como dice el refrán; Cervantes, songs and adverts in daily speech',
					de: 'des Pudels Kern, die Gretchenfrage, Wir schaffen das; frei nach Goethe; Luther, Schiller, Loriot in daily speech',
					fr: 'un Tartuffe, revenons à nos moutons, l’enfer, c’est les autres; pour parler comme …; La Fontaine and Molière in daily speech',
					it: 'galeotto fu il libro, gattopardesco, un azzeccagarbugli; come diceva …; Dante, opera and cinema in daily speech',
					pl: 'koń, jaki jest, każdy widzi; kobieta mnie bije; jak mawiał …; Mickiewicz, the films of Bareja and Seksmisja in daily speech'
				}
			},
			{
				id: 'quick-replies',
				title: 'Quick replies',
				goal: 'Answer a joke with a better one.',
				can: [
					'Can answer a joke with a better one',
					'Can turn a remark at their expense around with charm',
					'Can keep up when several people talk at once',
					'Can end a verbal duel so that both come out well'
				],
				words: 'teasing; retorts; table talk',
				grammar: {
					en: 'Says who?, You should talk!; That makes two of us; answers that pick up a word: Tired? – Of you, yes; Touché',
					es: '¡mira quién habla!, ¡y tú más!; ni falta que hace; answers that pick up a word: ¿lista?, listísima; ahí me has pillado',
					de: 'Das sagt der Richtige!; Das musst ausgerechnet du sagen; answers that pick up a word; eins zu null für dich; Und ob!',
					fr: 'tu peux parler !; c’est celui qui le dit qui l’est; answers that pick up a word; un point pour toi; à qui le dis-tu !',
					it: 'senti chi parla!; da che pulpito!; answers that pick up a word: stanco? stanchissimo; uno a zero per te; altroché!',
					pl: 'i kto to mówi!, przyganiał kocioł garnkowi; answers that pick up a word; jeden zero dla ciebie; a jakże!, żebyś wiedział / wiedziała'
				}
			}
		],
		review: {
			id: 'the-long-table',
			title: 'The long table',
			goal: 'Be good company among quick and funny people.',
			can: [
				'Can be good company at a table of quick, funny people',
				'Can write a funny piece that people pass on',
				'Can explain a country’s humour to somebody who does not get it'
			]
		}
	},
	{
		title: 'Literature and stage',
		goal: 'Read the great books, hear what a poem does, and bring a text into another language.',
		units: [
			{
				id: 'great-writing',
				title: 'Great writing',
				goal: 'Read great books, and find out how they do it.',
				can: [
					'Can read demanding literature',
					'Can discuss how a style works',
					'Can imitate a style'
				],
				understanding: [0],
				words: 'style; images; rhythm of prose; literary terms',
				grammar: {
					en: 'Nor did she …, Little did he know: inversion; were it not for; thou, hath, ’twas: to recognise; long and short sentences as style',
					es: 'la verde pradera: the adjective first, as style; hubiere, amare: to recognise; del árbol caído: verse order in prose; long and short sentences as style',
					de: 'Wohl dem, der …; ward, sprach’s: to recognise; sich seiner erinnern: genitive objects; Thomas Mann’s sentences, Kafka’s sentences',
					fr: 'qu’il fût, qu’elle eût: subjonctif imparfait, to read; il eut fini, il eût fini; inversion in stories; long and short sentences as style',
					it: 'ebbe finito, fossero giunti; ei, sen va, il dirlo: to recognise; cantava ella: verb first; long and short sentences as style',
					pl: 'rzekłszy, był przyszedł: to recognise; onże, azaliż, wżdy; the verb at the end; Sienkiewicz’s sentences, Gombrowicz’s sentences'
				}
			},
			{
				id: 'poetry',
				title: 'Poems and songs',
				goal: 'Read a poem aloud, and say what its sound does.',
				can: [
					'Can perform a poem so that it works',
					'Can discuss sound, rhythm and image in a poem',
					'Can follow a song that plays with the language',
					'Can write a few lines in which the sound matters'
				],
				understanding: [2],
				aloud: [0],
				words: 'verse; rhyme; image; mood',
				grammar: {
					en: 'into the night rode he: order bent for the rhyme; o’er, ne’er; words doing two jobs; what poems leave out',
					es: 'del salón en el ángulo oscuro: order bent for the verse; vowels joined across words; what poems leave out',
					de: 'Röslein auf der Heiden: old forms; order bent for the rhyme; ew’ge, geh’n: syllables dropped; what poems leave out',
					fr: 'the silent e that counts in a verse; order bent for the rhyme; adjectives in rare places; what poems leave out',
					it: 'amor, cor, fior: vowels dropped; order bent for the verse; sovra, augelli; what poems leave out',
					pl: 'order bent for the rhyme; me serce, twej: short forms; mą, swą; new words of poets: Leśmian; what poems leave out'
				},
				sounds: {
					en: 'stressed beats and light ones; alliteration; a line that runs on',
					es: 'counting syllables: vowels that melt together; rhyme in vowels only',
					de: 'light and heavy syllables; alliteration; a line that runs on',
					fr: 'twelve syllables and the pause in the middle; links between words: les‿ans‿ont',
					it: 'eleven syllables; vowels that melt together; double consonants in rhythm',
					pl: 'thirteen syllables and the pause after the seventh; stress on the last but one; rhymes'
				}
			},
			{
				id: 'narrators',
				title: 'Who is telling this?',
				goal: 'Hear whose voice a text speaks with.',
				can: [
					'Can recognise whose voice a text speaks with, line by line',
					'Can discuss whether a narrator can be trusted',
					'Can tell the same event through two very different people',
					'Can write the inner voice of a character'
				],
				understanding: [0],
				words: 'viewpoint; unreliable narrators; inner monologue; time in stories',
				grammar: {
					en: 'She would leave tomorrow: her thoughts in the narrator’s words; this, now, here in the past; tense shifts; broken sentences for thoughts',
					es: 'se iría mañana: her thoughts in the narrator’s words; ahora, aquí in the past; tense shifts; broken sentences for thoughts',
					de: 'Morgen ging ihr Zug: her thoughts in the narrator’s words; jetzt, hier in the past; er habe, er hätte: distance; broken sentences',
					fr: 'elle partirait demain: her thoughts in the narrator’s words; maintenant, ici in the past; tense shifts; broken sentences for thoughts',
					it: 'sarebbe partita domani: her thoughts in the narrator’s words; adesso, qui in the past; tense shifts; broken sentences for thoughts',
					pl: 'jutro wyjedzie: her thoughts in the narrator’s words; teraz, tu in the past; past and present mixed; broken sentences for thoughts'
				}
			},
			{
				id: 'on-stage',
				title: 'On stage',
				goal: 'Follow a play, and act a part in one.',
				can: [
					'Can follow a play on stage, a classic too',
					'Can play a part with expression and give reasons for it',
					'Can write a dialogue in which people talk past each other',
					'Can review a performance'
				],
				understanding: [0],
				aloud: [1],
				words: 'theatre; roles; staging; pauses and gestures',
				grammar: {
					en: 'Will you, or won’t you?; Oh, do sit down; Enter Hamlet; half-sentences and silences; wherefore, prithee: to recognise',
					es: '¡que se vaya!; ¡ay de mí!; vos sois, vuestra merced: who says it to whom; vase, sale: stage directions; half-sentences and silences',
					de: 'Er setze sich!; Weh mir!; Ihr as the old polite form; ab, tritt auf: stage directions; half-sentences and silences',
					fr: 'que vois-je !; plût au ciel que …; il sort, à part: stage directions; the alexandrine; half-sentences and silences',
					it: 'ahimè!, che dite mai!; Voi as the old polite form; entra, esce, a parte: stage directions; half-sentences and silences',
					pl: 'biada mi!; niechaj wejdzie; Waćpan, Waćpani: old polite forms; wchodzi, na stronie: stage directions; half-sentences and silences'
				}
			},
			{
				id: 'translating',
				title: 'Translating',
				goal: 'Translate a page so that it does not sound translated.',
				can: [
					'Can translate a page from their first language so that it sounds written here',
					'Can compare two translations and say what each one gains and loses',
					'Can save a joke or an image in another language',
					'Can decide when to stay close to the words and when to move away'
				],
				words: 'loss and gain; equivalents; notes; rhythm of languages',
				grammar: {
					en: 'cognates that mislead; articles, tenses and continuous forms that others lack; you for several forms; verbs instead of nouns',
					es: 'ser, estar and lo in translation; tú, vos, usted for one you; fewer passives, more se; gerundio only where it fits',
					de: 'doch, halt, mal in translation; long sentences rebuilt round the verb; du, ihr, Sie for one you; compounds taken apart',
					fr: 'on in translation; tu and vous for one you; nouns where others have verbs: dès son arrivée; more links between sentences',
					it: 'magari, ci and ne in translation; tu, Lei, voi for one you; subjects left out; the gerundio where others have clauses',
					pl: 'aspect in translation; ty, pan, pani for one you; participles instead of clauses; diminutives; no articles, so word order'
				}
			}
		],
		review: {
			id: 'literary-evening',
			title: 'A literary evening',
			goal: 'Present a book, and answer for your view of it.',
			can: [
				'Can present a book, read from it and answer for their view of it',
				'Can place a work among others of its time',
				'Can write a short text that could stand in a collection'
			]
		}
	},
	{
		title: 'The whole language',
		goal: 'Understand people from every region and age, from old letters to today’s slang.',
		units: [
			{
				id: 'many-voices',
				title: 'Accents and eras',
				goal: 'Understand people from every region and age.',
				can: [
					'Can follow speakers from different regions',
					'Can recognise older and regional forms',
					'Can explain differences to others'
				],
				understanding: [0, 1],
				words: 'regions; dialects; words for the same thing; attitudes to accents',
				grammar: {
					en: 'youse, y’all; I’m after eating (Ireland), might could (southern US); the car needs washed (Scotland); gotten or got',
					es: 'vos sos, vos tenés; ustedes or vosotros; hoy comí or he comido; le or lo; tú sabe: to recognise; ahorita, recién',
					de: 'ich bin gesessen (south); ich habe kalt (Swiss); der Butter, das Teller; heuer, Jänner, Velo; dem Mann sein Hut: to recognise',
					fr: 'nonante, huitante; dîner or souper; c’est-tu loin ? (Quebec), tantôt; il a eu mangé (south); y for le; magasiner, courriel',
					it: 'andai or sono andato; tengo fame, sto a fare; son dietro a lavorare; the voi of the south; stasera or stanotte',
					pl: 'chodźta, róbta, my som, jo żech, robiom: to recognise; dej, weź ino; bez, przez; the words of Silesia and Podhale'
				},
				sounds: {
					en: 'an r after a vowel or not; bath and grass; a t that becomes a d or a catch in the throat',
					es: 's that fades at the end; ll and y as in Buenos Aires; c and z as s or as th',
					de: 'ich as isch or ik; rolled r; a p that sounds like a b; the melody of Austria and Switzerland',
					fr: 'the southern final e; an and on in Quebec; r rolled or not; pâte and patte',
					it: 'la hasa in Tuscany; open and closed e and o; single and double consonants in the north',
					pl: 'sz and s mixed: Lesser Poland, Kurpie and the mountains; the melody of the east; ę and ą as em and om'
				}
			},
			{
				id: 'older-language',
				title: 'Letters from another time',
				goal: 'Read letters that are 200 years old.',
				can: [
					'Can read letters and papers that are 200 years old',
					'Can recognise words whose meaning has changed',
					'Can explain how one spoke to whom in those days',
					'Can put an old text into the language of today'
				],
				understanding: [0, 1],
				words: 'old words; titles and forms of address; old spellings; changes of meaning',
				grammar: {
					en: 'thou art, he doth, whence, hither; I am come; I pray you; your humble servant; awful, nice, gay: what they once meant',
					es: 'vuestra merced, vos; díjole, hame dado; hubiere, fuere; do, agora; ha tiempo; muger, xefe: old spelling',
					de: 'Euer Gnaden, Er, Ihr; ward, sey, Thür; dünkt mich; billig, Weib, gemein: what they once meant; -e in dem Manne',
					fr: 'je vous prie d’agréer, votre serviteur; il étoit; point, guère, mie; souffrir que, ennui: what they once meant; dût-il',
					it: 'Vossignoria, Ella; egli è vero che; dissemi, trovossi; cotesto; donna, villano: what they once meant; il di Lei fratello',
					pl: 'Waszmość, Dobrodziej; przyszedłem był; onej, tegoż; kobieta, dziewka: what they once meant; jako, iżby, aliści; w tem mieście'
				}
			},
			{
				id: 'new-words-and-slang',
				title: 'The newest words',
				goal: 'Follow the slang of today, and know where it comes from.',
				can: [
					'Can follow what teenagers and people online write to each other',
					'Can explain where a new word comes from and who uses it',
					'Can discuss how a language changes and whether that is bad',
					'Can sense which slang does not suit them'
				],
				understanding: [0],
				words: 'youth slang; internet; borrowings; fair and careful language',
				grammar: {
					en: 'because + noun; to ghost, to adult; lowkey, slay, no cap: how fast they age; singular they; -gate, -core, -splain',
					es: 'random, cringe, crush; stalkear, tuitear; verbs from English in -ear; todes and other fair forms; anglicismos and the RAE',
					de: 'gegoogelt, geupdatet or upgedatet; cringe, Digga; Studierende, Lehrer:innen; -en, -t on English verbs; das or der Blog',
					fr: 'liker, spoiler; wesh, le seum, askip; celles et ceux, étudiant·e; divulgâcher: the French answer; verlan twice turned',
					it: 'whatsappare, bloggare; scialla, cringe, boomer; ministra, sindaca, the schwa; anglicismi and the Crusca',
					pl: 'zgooglować, lajkować, ogarnąć; sztos, cringe, essa; ministra, gościni, naukowczyni; w or na; English words with Polish endings'
				}
			},
			{
				id: 'law-and-power',
				title: 'Laws, treaties, power',
				goal: 'Read a law, and say what it means in practice.',
				can: [
					'Can read a law or a judgement and say what it means in practice',
					'Can show how one word changes who is obliged to do what',
					'Can write a clause without a gap',
					'Can explain why legal language is as it is'
				],
				understanding: [0],
				words: 'laws; judgements; obligations; definitions',
				grammar: {
					en: 'shall or may; any person who …; notwithstanding, thereof, hereinafter; null and void; the comma that decides a case',
					es: 'el que matare …, si hubiere lugar: the futuro de subjuntivo of laws; otrosí, a tenor de; dicho, el citado; nulo de pleno derecho',
					de: 'Wer … wegnimmt, wird … bestraft; unbeschadet + genitive; ist zu gewähren; soll, muss, kann in laws; im Sinne des Gesetzes',
					fr: 'quiconque …; nonobstant, attendu que, ledit; est puni de; peut or doit; nul et non avenu; the present that commands',
					it: 'chiunque … è punito con; fatto salvo, nonché, di cui al comma 2; ove, qualora; nullo e privo di effetti; the present that commands',
					pl: 'kto …, podlega karze + genitive; z zastrzeżeniem art. 5; o którym mowa w; może, powinien, jest obowiązany; niniejsza ustawa; chyba że'
				}
			},
			{
				id: 'switching',
				title: 'One person, many tones',
				goal: 'Change your tone in mid-conversation, and know why.',
				can: [
					'Can switch tone in the middle of a talk and get what they want by it',
					'Can write the same news for a paper, a friend and a chronicle',
					'Can break a rule of style on purpose',
					'Can notice when somebody changes tone and what for'
				],
				understanding: [3],
				words: 'registers; roles; breaks in style; closeness and distance',
				grammar: {
					en: 'one casual word in a formal text; full forms for distance: I do not; upper-class vowels and street words; whom, for once',
					es: 'from usted to tú and back; one casual word in a formal text; a sus órdenes; learned words for a joke; oye, mire',
					de: 'from Sie to du and back; one casual word in a formal text; dem or des on purpose; learned words for a joke; Präteritum in speech',
					fr: 'from vous to tu and back; ne kept for distance; one casual word in a formal text; imparfait du subjonctif for a joke',
					it: 'from Lei to tu and back; congiuntivo dropped on purpose; one casual word in a formal text; learned words for a joke',
					pl: 'from pan / pani to ty and back; panie Marku, proszę pana: distance; one casual word in a formal text; old words for a joke'
				}
			}
		],
		review: {
			id: 'journey-through-the-language',
			title: 'A journey through the language',
			goal: 'Guide others through a dialect, an era or a scene.',
			can: [
				'Can place a person by accent and words, without judging',
				'Can guide others through a dialect, an era or a scene',
				'Can write a text in which several voices can be told apart'
			]
		}
	},
	{
		title: 'Thinking aloud',
		goal: 'Write and speak about the hardest questions so that others want to follow.',
		units: [
			{
				id: 'the-long-essay',
				title: 'A thought and where it leads',
				goal: 'Follow a thought over many pages, and take readers along.',
				can: [
					'Can develop their own idea over many pages without losing the reader',
					'Can use doubt and detours as a part of the argument',
					'Can weave in what others have thought',
					'Can answer a dense essay with one of their own'
				],
				words: 'ideas; detours; doubts; conclusions',
				grammar: {
					en: 'Which brings me to …; or so it seemed; To say X is not to say Y; the colon and the dash as turns; one, we, I: who is speaking',
					es: 'lo cual me lleva a …; o eso creía; decir X no es decir Y; huelga decir; the colon and the dash as turns; uno, nosotros, yo',
					de: 'Womit wir bei … wären; so schien es jedenfalls; was nicht heißt, dass …; the colon and the dash as turns; man, wir, ich',
					fr: 'ce qui m’amène à …; du moins le croyais-je; dire X, ce n’est pas dire Y; the colon and the dash as turns; on, nous, je',
					it: 'il che mi porta a …; o così pareva; dire X non è dire Y; va da sé che; the colon and the dash as turns; si, noi, io',
					pl: 'co prowadzi mnie do …; tak się przynajmniej zdawało; powiedzieć X to nie to samo co …; the colon and the dash as turns; my, ja, verbs with się'
				}
			},
			{
				id: 'taking-it-apart',
				title: 'Taking an argument apart',
				goal: 'Find what an argument quietly takes for granted.',
				can: [
					'Can find the unspoken assumption an argument rests on',
					'Can name a fallacy in words anybody understands',
					'Can make the strongest case for a view before answering it',
					'Can admit being wrong and rebuild their case'
				],
				words: 'assumptions; fallacies; burden of proof; counterexamples',
				grammar: {
					en: 'This presupposes that …; It does not follow that …; even granting that; only if, unless, all but; begs the question',
					es: 'esto presupone que …; de ahí no se sigue que + subjuntivo; aun concediendo que; solo si; petición de principio; a contrario',
					de: 'Das setzt voraus, dass …; Daraus folgt keineswegs, dass …; selbst wenn man zugesteht, dass …; nur dann, wenn; Zirkelschluss',
					fr: 'cela présuppose que …; il ne s’ensuit pas que + subjonctif; quand bien même + conditionnel; ne … que si; pétition de principe',
					it: 'ciò presuppone che …; non ne consegue che + congiuntivo; quand’anche + congiuntivo; solo se; petizione di principio',
					pl: 'zakłada to, że …; nie wynika z tego bynajmniej, że …; nawet jeśli przyznamy, że …; tylko wtedy, gdy; błędne koło'
				}
			},
			{
				id: 'speeches',
				title: 'Speeches that move',
				goal: 'Give a speech that moves people, without cheap tricks.',
				can: [
					'Can give a speech that moves people without cheap tricks',
					'Can analyse how a great speech is built',
					'Can write for the ear, for somebody else to speak too',
					'Can spot when rhetoric takes the place of reasons'
				],
				understanding: [3],
				words: 'rhetoric; pathos; repetition; appeals',
				grammar: {
					en: 'We shall fight …, we shall fight …: the same start; ask not what …; questions that need no answer; let us; from … to …',
					es: 'the same start again and again; no por …, sino por …; questions that need no answer; ojalá, que nadie …; hagamos, digamos',
					de: 'the same start again and again; nicht …, sondern …; questions that need no answer; möge, lasst uns; crossed pairs of words',
					fr: 'the same start again and again: Paris outragé, Paris brisé; questions that need no answer; que chacun …, vive …; osons',
					it: 'the same start again and again; non per …, ma per …; questions that need no answer; che nessuno …; facciamo, diciamo',
					pl: 'the same start again and again; nie po to …, żeby …; questions that need no answer; niech, oby; Drodzy Państwo, Rodacy: the vocative'
				}
			},
			{
				id: 'hard-questions',
				title: 'Questions without an answer',
				goal: 'Talk with respect about faith, death and meaning.',
				can: [
					'Can talk about faith, death and meaning with respect',
					'Can follow a debate among thinkers and place the positions',
					'Can ask a question that takes a conversation further',
					'Can say that they do not know, and what hangs on it'
				],
				understanding: [1],
				words: 'faith and doubt; death; progress; conscience',
				grammar: {
					en: 'what if, supposing; Who is to say …?; lest; there is no telling; may well never',
					es: '¿y si …?; ¿quién sabe si …?; como si nunca hubiera existido; no sea que; quiérase o no; por más vueltas que se le dé',
					de: 'Was, wenn …?; Wer will schon sagen, ob …?; sei es …, sei es …; ob …, sei dahingestellt; es bleibt offen, ob …',
					fr: 'et si … ?; qui sait si … ?; comme si; de peur que … ne; soit …, soit …; qu’on le veuille ou non; nul ne sait si …',
					it: 'e se …?; chissà se …; quasi che + congiuntivo; non sia mai che …; volente o nolente; sia che … sia che …',
					pl: 'a co, jeśli …?; któż wie, czy …; jak gdyby, niczym; oby nie; chcąc nie chcąc; czy to …, czy to …; nie wiadomo, czy …'
				}
			},
			{
				id: 'the-column',
				title: 'The column',
				goal: 'Write something small that stands for something big.',
				can: [
					'Can write a pointed column about something small that stands for something big',
					'Can begin so that nobody stops reading',
					'Can attack a position without hurting a person',
					'Can answer angry readers with wit'
				],
				words: 'everyday life; politics; irony; last lines',
				grammar: {
					en: 'Enough already.; And yet.: sentences of two words; Reader, I bought it: talking to the reader; the last line that turns it all round',
					es: 'Y punto.: sentences of two words; lector amigo; dichoso, bendito + noun with irony; the last line that turns it all round',
					de: 'Geschenkt.: sentences of one word; Sie ahnen es; dieser unser + noun; ach ja; the last line that turns it all round',
					fr: 'Passons.: sentences of one word; vous l’aurez compris; satané, fichu + noun; the last line that turns it all round',
					it: 'Appunto.: sentences of one word; caro lettore; benedetto, beato + noun with irony; the last line that turns it all round',
					pl: 'No właśnie.: sentences of two words; drogi czytelniku; ów, tenże with irony; słowem; the last line that turns it all round'
				}
			}
		],
		review: {
			id: 'the-big-question',
			title: 'The big question',
			goal: 'Lead an evening on a big question.',
			can: [
				'Can lead an evening on a big question before an audience',
				'Can put the best of all sides into one text',
				'Can hold a view of their own against first-rate opponents'
			]
		}
	},
	{
		title: 'Between people',
		goal: 'Interpret, settle quarrels, and make difficult things clear to everybody.',
		units: [
			{
				id: 'bridging',
				title: 'Between experts',
				goal: 'Make one clear account out of experts who disagree.',
				can: [
					'Can bring together conflicting sources in one account',
					'Can interpret between people who disagree',
					'Can reshape a dense text for the public'
				],
				words: 'sources; positions; neutral verbs of saying',
				grammar: {
					en: 'argue, maintain, contend, concede: neutral or not; whereas A holds that …, B …; in other words; nouns turned back into verbs',
					es: 'sostiene, alega, admite: neutral or not; mientras que A …, B …; es decir, o sea; reported speech over a whole text',
					de: 'behauptet, betont, räumt ein: neutral or not; Konjunktiv I kept up over a whole text; mit anderen Worten; im Klartext heißt das',
					fr: 'soutient, prétend, concède: neutral or not; tandis que A …, B …; autrement dit; selon A, il s’agirait de …',
					it: 'sostiene, pretende, ammette: neutral or not; mentre A …, B …; ossia, vale a dire; secondo A si tratterebbe di …',
					pl: 'twierdzi, utrzymuje, przyznaje: neutral or not; podczas gdy A …, B …; według jednych …, według innych …'
				}
			},
			{
				id: 'interpreting',
				title: 'Interpreting on the spot',
				goal: 'Interpret a talk as it goes, tone included.',
				can: [
					'Can interpret a conversation as it goes, tone included',
					'Can repair a misunderstanding between two cultures',
					'Can pass on something rude so that the talk can go on',
					'Can take notes and give back a long statement in full'
				],
				words: 'tone; politeness; gaps and rescues; notes',
				grammar: {
					en: 'I as the speaker’s I; What he’s asking is …; the gist of it is …; for want of an exact word, …; tenses kept as they were',
					es: 'yo as the speaker’s yo; lo que pregunta es si …; viene a decir que …; a falta de una palabra exacta, …; usted or tú passed on',
					de: 'ich as the speaker’s ich; Er fragt, ob …; sinngemäß; waiting for the verb at the end; Sie or du passed on; wörtlich etwa',
					fr: 'je as the speaker’s je; ce qu’il demande, c’est …; en substance; faute d’un mot exact, …; tu or vous passed on',
					it: 'io as the speaker’s io; quello che chiede è …; in sostanza; in mancanza di una parola esatta, …; tu or Lei passed on',
					pl: 'ja as the speaker’s ja; pyta, czy …; mówi w zasadzie, że …; w braku lepszego słowa; ty or pan / pani passed on; dosłownie'
				}
			},
			{
				id: 'in-the-chair',
				title: 'In the chair',
				goal: 'Save a meeting that is falling apart.',
				can: [
					'Can chair a meeting that is falling apart',
					'Can sum up a tangled discussion so that a decision is possible',
					'Can keep strong characters in check with tact',
					'Can write minutes that nobody disputes'
				],
				words: 'motions; votes; order; tact',
				grammar: {
					en: 'I move that he be heard; Point of order; Let the record show …; If there are no objections, …; I must ask you to …',
					es: 'propongo que se vote; pido la palabra; que conste en acta; si no hay objeciones, …; ruego a los presentes que + subjuntivo',
					de: 'Ich stelle den Antrag, dass …; zur Geschäftsordnung; Es wird festgehalten, dass …; Ich darf Sie bitten, …; Enthaltungen?',
					fr: 'je propose que l’on vote; je demande la parole; il est acté que …; s’il n’y a pas d’objection, …; je vous prie de + verb',
					it: 'propongo che si voti; chiedo la parola; si mette a verbale che …; se non ci sono obiezioni, …; prego i presenti di + verb',
					pl: 'składam wniosek o + accusative; proszę o głos; stwierdza się, że …; wobec braku sprzeciwu …; kto jest za?, kto się wstrzymał?'
				}
			},
			{
				id: 'high-stakes',
				title: 'When a lot is at stake',
				goal: 'Negotiate for others when a lot hangs on it.',
				can: [
					'Can negotiate on behalf of others when a lot hangs on it',
					'Can make a threat or a concession without saying it outright',
					'Can recognise an offer inside a refusal',
					'Can find words that let the other side save face'
				],
				understanding: [2],
				words: 'diplomacy; ultimatums; face; hidden offers',
				grammar: {
					en: 'We would be hard put to …; It would be regrettable if …; should you see your way to …; without prejudice; not at this point',
					es: 'nos veríamos en la obligación de …; sería lamentable que …; si tuvieran a bien …; hoy por hoy; no estaríamos en contra de',
					de: 'Wir sähen uns gezwungen, …; Es wäre bedauerlich, wenn …; nicht grundsätzlich ausgeschlossen; zum jetzigen Zeitpunkt; Sollten Sie …',
					fr: 'nous nous verrions contraints de …; il serait regrettable que …; en l’état actuel; nous ne saurions accepter; si d’aventure …',
					it: 'ci vedremmo costretti a …; sarebbe spiacevole se …; allo stato attuale; non saremmo contrari a …; qualora riteniate opportuno …',
					pl: 'bylibyśmy zmuszeni …; byłoby nam przykro, gdyby …; na obecnym etapie; nie mówimy „nie”; gdyby zechcieli Państwo …; w duchu + genitive'
				}
			},
			{
				id: 'explaining-a-culture',
				title: 'Explaining a country',
				goal: 'Explain what goes without saying in a country.',
				can: [
					'Can explain to outsiders what goes without saying in a country',
					'Can take a cliché apart without a lecture',
					'Can show how history still sits in habits and phrases',
					'Can hold up a mirror to both cultures with humour'
				],
				words: 'clichés; unwritten rules; memory; pride and shame',
				grammar: {
					en: 'would for habits, will for what is typical: They’ll say sorry when …; there’s this idea that …; not so much … as …; words that tell class: napkin or serviette',
					es: 'los hay que …; se suele, se da por hecho que …; como Dios manda, de toda la vida; aquí uno …; the weight of words: madre, fiesta',
					de: 'Es gilt als …; man pflegt zu …; nicht etwa weil …, sondern weil …; the weight of words: Ordnung, Heimat, gemütlich',
					fr: 'il est de bon ton de; on a coutume de; non que + subjonctif, mais …; the weight of words: laïcité, terroir, l’apéro',
					it: 'si è soliti, si dà per scontato che …; non che + congiuntivo, ma …; the weight of words: campanile, bella figura',
					pl: 'przyjęło się, że …; zwykło się + verb; bierze się to stąd, że …; the weight of words: kresy, załatwić, imieniny'
				}
			}
		],
		review: {
			id: 'the-summit',
			title: 'Two worlds at one table',
			goal: 'Bring people of two languages to one result.',
			can: [
				'Can lead a talk between people of two languages and cultures to a result',
				'Can write the statement that both sides publish',
				'Can explain afterwards where it nearly failed'
			]
		}
	},
	{
		title: 'Your own voice',
		goal: 'Write and speak in a way that people recognise as yours.',
		units: [
			{
				id: 'own-voice',
				title: 'Your own voice',
				goal: 'Write so that people know it is you.',
				can: [
					'Can write with a recognisable style',
					'Can edit a text down to what matters',
					'Can speak off the cuff with elegance'
				],
				words: 'style; rhythm; cutting; favourite words',
				grammar: {
					en: 'long sentence, long sentence, short one; strong verbs for verb and adverb; there is, very, just: what to cut; and, but at the start',
					es: 'long sentence, long sentence, short one; nada de gerundios de más; phrases copied from English; que … que … que: what to cut',
					de: 'long sentence, long sentence, short one; the two parts of the verb close together; verbs instead of -ung; eigentlich, quasi: what to cut',
					fr: 'long sentence, long sentence, short one; être, avoir, faire replaced; repetition avoided, or meant; qui … que … dont: what to cut',
					it: 'long sentence, long sentence, short one; verbs instead of effettuare + noun; -mente, molto: what to cut; the full stop',
					pl: 'long sentence, long sentence, short one; verbs instead of dokonać + noun; który … który …, bardzo: what to cut; pronouns left out'
				}
			},
			{
				id: 'a-few-words',
				title: 'Would you say a few words?',
				goal: 'Give a toast, a thank-you or a farewell.',
				can: [
					'Can give a toast that is about the person and not about words',
					'Can speak at a funeral',
					'Can say thank you in public without clichés',
					'Can rescue a speech when something goes wrong'
				],
				words: 'weddings; farewells; funerals; thanks',
				grammar: {
					en: 'If you’ll raise your glasses: to …!; may she …; few people have …; those of us who knew her; not a day went by when …',
					es: 'levantemos la copa por …; que seáis, que sean muy felices; quienes la conocimos; no había día en que no …; en paz descanse',
					de: 'Erheben wir das Glas auf + accusative; Wir sind heute hier, um … zu; wer sie kannte, …; Es verging kein Tag, an dem …; das Brautpaar lebe hoch',
					fr: 'levons notre verre à …; puissiez-vous …; ceux qui l’ont connue; il ne se passait pas un jour sans que …; vive les mariés',
					it: 'alziamo il calice a …; che siate felici; chi l’ha conosciuta; non passava giorno senza che …; viva gli sposi',
					pl: 'wznieśmy toast za + accusative; oby, niech; ci, którzy ją znali; nie było dnia, żeby …; Drogi Marku, Kochani: the vocative; sto lat'
				}
			},
			{
				id: 'a-portrait',
				title: 'A portrait in words',
				goal: 'Catch a person on one page.',
				can: [
					'Can catch a person in one page: voice, gestures, contradictions',
					'Can choose the detail that tells more than a list',
					'Can write about somebody fairly, weak sides included',
					'Can recognise in a great portrait how it is made'
				],
				understanding: [3],
				words: 'faces; gestures; voices; contradictions; quirks',
				grammar: {
					en: 'a man of few words; she has a way of + -ing; the kind of person who …; stooped, soft-spoken, long-limbed; would for habits',
					es: 'hombre de pocas palabras; es de los que …; tiene un no sé qué; ojeroso, cabizbajo, pelirrojo; de andar pausado, de mirada huidiza',
					de: 'ein Mann von wenigen Worten; Er hat etwas + noun from an adjective: etwas Verletzliches; hochgewachsen, wortkarg; pflegte zu',
					fr: 'un homme de peu de mots; il est de ceux qui pensent que …; un je-ne-sais-quoi; le regard vif, la voix basse; il lui arrivait de …, il n’était pas rare que + subjonctif',
					it: 'uomo di poche parole; è uno di quelli che …; un non so che di + adjective; dagli occhi chiari; era solito + verb',
					pl: 'człowiek małomówny; ma w sobie coś + genitive; niebieskooki, długonogi, przygarbiony; o jasnych oczach; bywał, siadywał, mawiał'
				}
			},
			{
				id: 'only-you',
				title: 'The story only you can tell',
				goal: 'Write about your own life for people who do not know you.',
				can: [
					'Can write about their own life so that strangers want to read it',
					'Can weigh what to tell, what to leave out and what to protect',
					'Can bring back a place with smell, sound and light',
					'Can present it to others and take what comes back'
				],
				words: 'memory; childhood places; senses; silence',
				grammar: {
					en: 'I remember her saying …; I must have been six; used to, would, was always + -ing; the present for a moment that stays; what I didn’t know then was …',
					es: 'recuerdo que decía …; tendría yo seis años; solía; the present for a moment that stays; lo que entonces no sabía era que …',
					de: 'Ich sehe sie noch stehen; Ich mag sechs gewesen sein; immer wenn; the present for a moment that stays; Was ich damals nicht wusste: …',
					fr: 'je la revois encore + -ant or qui …; je devais avoir six ans; the present for a moment that stays; ce que j’ignorais alors, c’est que …',
					it: 'la rivedo che …; avrò avuto sei anni; the present for a moment that stays; quello che allora non sapevo era che …; ricordo di aver …',
					pl: 'pamiętam, jak mówiła …; mogłem / mogłam mieć sześć lat; chodziło się, jadało się; the present for a moment that stays; nie wiedziałem wtedy, że …'
				}
			},
			{
				id: 'passing-it-on',
				title: 'Passing the language on',
				goal: 'Show others how the language works.',
				can: [
					'Can explain a point of the language that native speakers only feel',
					'Can correct a text and leave the writer’s voice in it',
					'Can show others the way with clear examples and patience',
					'Can judge when a mistake matters and when it does not'
				],
				words: 'rules and exceptions; examples; encouraging; editing',
				grammar: {
					en: 'why big red balls and not red big balls; the present perfect explained; some and any; at, on, in: what one can say about them',
					es: 'ser and estar explained; por and para; imperfecto and indefinido: what one can say about them; why se me cayó and not lo caí',
					de: 'word order in the middle explained; why doch and not ja; der, die, das: what one can say about them; hin and her',
					fr: 'c’est and il est explained; passé composé and imparfait; when the subjonctif has a meaning; des and de: what one can say about them',
					it: 'passato prossimo and imperfetto explained; ci and ne; da: what one can say about it; when the congiuntivo has a meaning',
					pl: 'aspect explained; why dwaj panowie but dwie panie and pięciu panów; swój and jego; idę, chodzę, pójdę: what one can say about them'
				}
			}
		],
		review: {
			id: 'your-book',
			title: 'Your book',
			goal: 'Finish a longer text, and bring it before readers.',
			can: [
				'Can finish a longer text of their own and bring it before readers',
				'Can speak about it so that people want to read it',
				'Can answer critics, the unfair ones too',
				'Can move through any conversation in the language as at home'
			]
		}
	}
];
