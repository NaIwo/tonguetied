import type { ChapterDraft } from './chapter.ts';

export const C1: ChapterDraft[] = [
	{
		title: 'In front of people',
		goal: 'Give a talk that holds a room, explain hard things simply, and lead a discussion.',
		units: [
			{
				id: 'presenting',
				title: 'Holding an audience',
				goal: 'Give a talk that is easy to follow, and handle the questions.',
				can: [
					'Can give a clear, structured talk on a complex topic',
					'Can handle difficult questions',
					'Can signpost and come back after digressions'
				],
				words: 'signposts; digressions; questions from the floor',
				grammar: {
					en: 'Not only does this …, Only then did …: inversion; What I’d like to show is …; turning to …; to come back to my point',
					es: 'fue entonces cuando …; lo que quiero mostrar es …; en lo que respecta a; volviendo a lo anterior; no es sino …',
					de: 'long noun phrases unpacked for speech; Was … angeht, so …; Darauf komme ich zurück; the order inside the sentence: known things first; Es kamen viele Gäste: es only to fill the first place',
					fr: 'quant à, pour ce qui est de; ce n’est qu’alors que …; j’en viens à; pour en revenir à; toujours est-il que',
					it: 'quanto a, per quanto concerne; è solo allora che …; veniamo a; per tornare a; fatto sta che',
					pl: 'jeśli chodzi o, co do + genitive; dopiero wtedy …; przejdę teraz do; wracając do + genitive; otóż, mianowicie'
				}
			},
			{
				id: 'in-plain-words',
				title: 'Hard things in plain words',
				goal: 'Turn a technical text into everyday language.',
				can: [
					'Can explain something complex so that a newcomer gets it',
					'Can find a comparison that really helps',
					'Can turn a technical text into everyday language',
					'Can notice what listeners have not understood'
				],
				understanding: [3],
				words: 'comparisons; definitions; everyday words for technical ones',
				grammar: {
					en: 'Think of it as …, it’s a bit like …; just as …, so …; that is, namely; a noise reduction system: nouns in a row undone',
					es: 'es como si …, imagínate que …; así como …, así …; es decir, a saber; nouns turned back into verbs: la obtención de, obtener',
					de: 'Das ist so, als ob …; so wie …, so …; das heißt, und zwar; nouns turned back into verbs: nach Öffnung, nachdem man es geöffnet hat',
					fr: 'c’est comme si …, imagine que …; de même que …, de même …; c’est-à-dire, à savoir; nouns turned back into verbs',
					it: 'è come se …, immagina che …; così come …, così …; vale a dire, ovvero; nouns turned back into verbs',
					pl: 'to tak, jakby …; podobnie jak, tak samo jak; to znaczy, a mianowicie; nouns in -anie and -enie turned back into verbs'
				}
			},
			{
				id: 'saying-it-with-effect',
				title: 'Saying it with effect',
				goal: 'Say it so that people remember it.',
				can: [
					'Can put a flat sentence in a stronger order',
					'Can use repetition and pauses on purpose',
					'Can open and close a talk so that people remember it',
					'Can notice what makes a well-known speech work'
				],
				understanding: [3],
				aloud: [1],
				words: 'beginnings and endings; contrast; repetition',
				grammar: {
					en: 'Never have I …, So great was …: inversion; This I can’t accept: moved to the front; It was not until … that …; groups of three',
					es: 'Eso no lo acepto: moved to the front; bien sabe usted que …; no … sino …; nunca antes había …; groups of three',
					de: 'Akzeptieren kann ich das nicht: the infinitive in first place; what comes after the verb at the end; nicht etwa, geschweige denn; groups of three',
					fr: 'ça, je ne l’accepte pas: moved to the front; peut-être a-t-il, sans doute faut-il: inversion; il n’y a que lui pour …; groups of three',
					it: 'mai avrei pensato che …; bella, questa casa!: what it is about comes last; groups of three',
					pl: 'tego nie zaakceptuję: moved to the front; nigdy bym nie …; to nie …, lecz …; bynajmniej, wręcz, aż; groups of three'
				},
				sounds: {
					en: 'the weight at the end; a falling voice that closes, a rising one that holds on',
					es: 'groups of words with a rise before the pause; a fall that closes',
					de: 'one loud word for each thought; a rise that holds the verb back',
					fr: 'a loud first syllable for effect: c’est IMpossible; pauses that build up',
					it: 'long loud vowels for effect; a rise before the pause',
					pl: 'a loud first part for effect: NIEsamowite; a pause before the word that counts'
				}
			},
			{
				id: 'leading-a-discussion',
				title: 'Leading a discussion',
				goal: 'Keep a discussion on topic, with room for everybody.',
				can: [
					'Can open a discussion, keep it on the topic and close it',
					'Can give everybody room, the quiet ones too',
					'Can sum up in between so that all agree',
					'Can deal with somebody who talks too much'
				],
				words: 'turns; summing up; time; politeness under pressure',
				grammar: {
					en: 'If I could just bring in …; Could I ask you to hold that thought?; So what we’ve established is …; that said',
					es: 'si me permiten …; me gustaría dar la palabra a …; quedamos en que …; cabe preguntarse si …; dicho esto',
					de: 'Darf ich kurz einhaken?; Ich würde gern … das Wort geben; Halten wir fest: …; Bevor wir …, sollten wir …; davon abgesehen',
					fr: 'si je peux me permettre; je donne la parole à …; retenons que …; reste à savoir si …; cela dit',
					it: 'se posso inserirmi; do la parola a …; ricapitolando; resta da chiedersi se …; detto questo',
					pl: 'czy mogę się wtrącić?; oddaję głos + dative; ustaliliśmy zatem, że …; zanim przejdziemy dalej; niemniej jednak'
				}
			},
			{
				id: 'long-talks',
				title: 'Two hours of listening',
				goal: 'Follow a long talk that wanders, and keep what matters.',
				can: [
					'Can follow a long talk that wanders',
					'Can take notes on it that are of use afterwards',
					'Can recognise how a speaker marks what matters',
					'Can retell a line of thought in their own words'
				],
				understanding: [0, 2],
				words: 'markers of speech; digressions; terms; references back',
				grammar: {
					en: 'mind you, by the way, anyway, as it were; this approach, such claims; what he’s saying, in effect, is …',
					es: 'por cierto, en fin, ahora bien, total; dicho planteamiento, tal idea; lo que viene a decir es …',
					de: 'übrigens, jedenfalls, wie gesagt, nun; dieser Ansatz, derartige Fragen; Er will damit sagen, dass …',
					fr: 'd’ailleurs, au fait, bref, en somme; une telle démarche, cette idée; ce qu’il veut dire en gros, c’est …',
					it: 'tra l’altro, a proposito, insomma, comunque; tale approccio, questa idea; quello che intende, in sostanza, è …',
					pl: 'zresztą, swoją drogą, w każdym razie; takie podejście, owa teza; w gruncie rzeczy chodzi mu o to, że …'
				}
			}
		],
		review: {
			id: 'your-talk',
			title: 'Your talk',
			goal: 'Speak for ten minutes, then lead the discussion.',
			can: [
				'Can give a talk of ten minutes and lead the discussion after it',
				'Can answer a question they did not see coming',
				'Can write a text for the programme that makes people come',
				'Can sum up somebody else’s talk fairly'
			]
		}
	},
	{
		title: 'Between the lines',
		goal: 'Hear what is meant and not said, enjoy irony, and watch films without subtitles.',
		units: [
			{
				id: 'between-the-lines',
				title: 'Between the lines',
				goal: 'Hear the hints, and drop some yourself.',
				can: [
					'Can notice irony, hints and attitude',
					'Can explain what a text implies',
					'Can say things indirectly themselves'
				],
				understanding: [0],
				words: 'hints; attitude; understatement',
				grammar: {
					en: 'It’s not exactly cheap, hardly surprising: understatement; a so-called expert; That’s one way of putting it; stance: frankly, oddly enough',
					es: 'no es precisamente barato; el hecho de que …: the mood takes a side; un supuesto experto; que digamos; curiosamente',
					de: 'dürfte, mag, will: how sure, and whose claim; nicht gerade billig; wohl, ja, schon; ein sogenannter Experte; merkwürdigerweise',
					fr: 'ce n’est pas franchement donné, ne … guère; un expert, si l’on peut dire; on ne peut pas dire que …; curieusement',
					it: 'non è proprio regalato; un sedicente esperto; a suo dire; volevo dire: imperfetto that softens; stranamente',
					pl: 'nie jest to może tanie; tak zwany ekspert, niby; nie powiem, żeby …; można by pomyśleć, że …; o dziwo'
				}
			},
			{
				id: 'humour-and-irony',
				title: 'Humour and irony',
				goal: 'Be ironic in a way that people get.',
				can: [
					'Can use irony in a way that people get',
					'Can follow stand-up comedy or satire',
					'Can play with exaggeration and understatement',
					'Can say when a joke would be out of place and why'
				],
				understanding: [1],
				words: 'irony; exaggeration; what one may joke about',
				grammar: {
					en: 'Oh, great; Just what I needed; as if!; could hardly be worse; Isn’t that lovely?: praise that means the opposite',
					es: '¡mira qué bien!, ¡lo que faltaba!; como si no …; para colmo; ni que decir tiene; menudo favor',
					de: 'Na toll!, Das hat mir gerade noch gefehlt; ausgerechnet; von wegen!; Du bist mir ja einer; nicht übel',
					fr: 'c’est malin, il ne manquait plus que ça; comme par hasard; tu m’étonnes; charmant: praise that means the opposite',
					it: 'ci mancava solo questa; ma che bravo; figuriamoci, come no; guarda caso; alla faccia di + noun',
					pl: 'no to ładnie!, tego jeszcze brakowało; akurat!, już to widzę; też mi ekspert; jak na złość; mądrala'
				}
			},
			{
				id: 'fact-and-opinion',
				title: 'Fact or opinion?',
				goal: 'See how an article steers its readers.',
				can: [
					'Can recognise how a commentary steers its readers',
					'Can compare how two papers tell the same story',
					'Can write a commentary',
					'Can back up their criticism of a source'
				],
				understanding: [0],
				words: 'commentary; framing; judging words; evidence',
				grammar: {
					en: 'predictably, conveniently; It comes as no surprise that …; Mistakes were made: who made them?; one might argue; so-called',
					es: 'como era de esperar; se produjo un recorte: who did it?; no deja de ser + adjective; cabe señalar; el llamado …',
					de: 'bekanntlich, bezeichnenderweise, immerhin; Es kam zu …: who did it?; Wer … glaubt, der irrt; nicht umsonst',
					fr: 'force est de constater que …; on a assisté à …: who did it ?; le prétendu …; n’en déplaise à; il n’en reste pas moins que …',
					it: 'non a caso; si è verificato …: who did it?; c’è da chiedersi se …; resta il fatto che …; il cosiddetto …',
					pl: 'nie bez powodu, jak było do przewidzenia; doszło do + genitive: who did it?; trudno się dziwić, że …; rzecz jasna; nie sposób nie zauważyć'
				}
			},
			{
				id: 'figures-of-speech',
				title: 'Speaking in pictures',
				goal: 'Use images and sayings, and know when they fit.',
				can: [
					'Can use an image where a plain word would be flat',
					'Can work out an idiom from the context',
					'Can explain a saying and when one uses it',
					'Can tell which images do not go together'
				],
				words: 'idioms of the body, weather, food and sport; comparisons; sayings',
				grammar: {
					en: 'iron out, boil down to, water down: verbs with a picture; as clear as mud; a flood of, a grain of truth; the tip of the iceberg',
					es: 'tirar la toalla, ser pan comido, irse por las ramas; más lento que …; un mar de dudas, una pizca de',
					de: 'den Nagel auf den Kopf treffen, durch die Blume; durchblicken, sich durchbeißen; eine Flut von, ein Funken Wahrheit; wie gerufen',
					fr: 'jeter l’éponge, tourner autour du pot; bête comme chou; un flot de, un brin de; mettre les points sur les i',
					it: 'gettare la spugna, menare il can per l’aia; sano come un pesce; un mare di, un briciolo di; acqua in bocca',
					pl: 'wziąć byka za rogi, owijać w bawełnę; zdrowy jak ryba; morze łez, odrobina prawdy, szczypta ironii; bułka z masłem'
				}
			},
			{
				id: 'without-subtitles',
				title: 'Films without subtitles',
				goal: 'Follow a film with all its accents.',
				can: [
					'Can follow a film without subtitles',
					'Can recognise the main accents of the language',
					'Can describe what a way of speaking says about a person',
					'Can discuss how a film is made: pictures, sound, cut'
				],
				understanding: [0, 1],
				words: 'cinema; accents; strong words and softer ones; mood',
				grammar: {
					en: 'ain’t, we was, them books: to recognise; bloody hell and blimey: strong and softer words; half-finished sentences',
					es: 'vos tenés, vosotros tenéis, ustedes tienen; coche, carro, auto; strong words and softer ones: jolín, miércoles; half-finished sentences',
					de: 'ick, net, nix, i mog: to recognise; Brötchen, Semmel, Schrippe; strong words and softer ones: Mist; half-finished sentences',
					fr: 'meuf, ouf, relou: words turned round; septante, chocolatine; strong words and softer ones: punaise; half-finished sentences',
					it: 'mo’, ’sti, ciò: to recognise; anguria, cocomero; strong words and softer ones: cavolo; half-finished sentences',
					pl: 'na dwór or na pole, ziemniaki, pyry, kartofle; strong words and softer ones: kurczę, cholera; half-finished sentences'
				}
			}
		],
		review: {
			id: 'what-was-meant',
			title: 'What was really meant',
			goal: 'Show what a scene says, and what it means.',
			can: [
				'Can analyse a scene or a text: what is said, what is meant, how one can tell',
				'Can talk about a film with people who love films',
				'Can write a piece with irony that no one takes the wrong way'
			]
		}
	},
	{
		title: 'The right tone',
		goal: 'Sound casual or formal as it fits, and use words the way native speakers do.',
		units: [
			{
				id: 'changing-tone',
				title: 'The right tone',
				goal: 'Spot the word that does not fit, and change the tone of a text.',
				can: [
					'Can move between casual, neutral and formal',
					'Can rewrite a text for another reader',
					'Can spot a word that does not fit'
				],
				understanding: [2],
				words: 'pairs of casual and formal words; forms of address',
				grammar: {
					en: 'get / obtain, ask / enquire, kids / children; I’d or I would; find out or ascertain; the person I spoke to, to whom I spoke',
					es: 'empezar / iniciar, pedir / solicitar; tú, vos, usted; nouns or verbs; pues or por consiguiente; el tío, el señor, el caballero',
					de: 'kriegen / bekommen / erhalten; wegen dem / wegen des; würde kommen or käme; nouns or verbs; also, daher, somit',
					fr: 'bosser / travailler / œuvrer; tu fais quoi ?, qu’est-ce que tu fais ?, que faites-vous ?; ne kept or dropped; on or nous; car, lorsque',
					it: 'cominciare / avviare; penso che è or penso che sia; gli or loro; lui or egli; perché or poiché, se or qualora',
					pl: 'dostać / otrzymać, fajny / udany / znakomity; bo / ponieważ / gdyż; słuchaj, proszę posłuchać; ty, pan, państwo'
				}
			},
			{
				id: 'how-people-talk',
				title: 'How people really talk',
				goal: 'Follow slang, and tell a story the way friends do.',
				can: [
					'Can follow a relaxed talk full of slang',
					'Can tell an anecdote the way one tells it to friends',
					'Can use a colloquial word where it fits',
					'Can say which words have no place in a formal text'
				],
				understanding: [0],
				words: 'slang; vague words; reactions; retelling a talk',
				grammar: {
					en: 'and he’s like …, so I go …; loads of; in Britain dead good, proper cold; stuff, thingy, -ish; You what?',
					es: 'y va y me dice …; mogollón, un montón de; que si esto, que si lo otro; el chisme, la cosa esa; ¿a que no sabes …?',
					de: 'und ich so: …, und er dann: …; total, voll, echt; Dings; der Peter, die Anna; Weißt du, was der gemacht hat?',
					fr: 'et là il me fait …; vachement, grave, trop; truc, machin; y en a qui …; elle, sa sœur, elle a …',
					it: 'e lui fa: …; un sacco di; coso, roba; il giorno che …: che for almost anything; a me mi piace; mica male',
					pl: 'a on na to: …; masa ludzi, strasznie fajny; jakiś tam, takie coś; żeśmy poszli; weź przestań'
				},
				sounds: {
					en: 'a drawl, a mumble, a squeak: what the voice adds; weak forms everywhere',
					es: 'long vowels for effect: muuucho; words that run together',
					de: 'long vowels for effect: sooo; half-swallowed endings',
					fr: 'long last syllables for effect; heu, bah, pff',
					it: 'long loud vowels for effect: bellissssimo; boh, beh, mah',
					pl: 'long vowels for effect: baaardzo; half-swallowed endings; yyy, no, hmm'
				}
			},
			{
				id: 'words-that-belong-together',
				title: 'Words that belong together',
				goal: 'Choose the words that native speakers put together.',
				can: [
					'Can use the usual partner of a word: verb with noun, adjective with noun',
					'Can replace very, big and good by something better',
					'Can correct a combination that sounds translated',
					'Can write a text that does not sound translated'
				],
				words: 'fixed pairs; strong adverbs; verbs for decisions, mistakes, problems',
				grammar: {
					en: 'make a decision, heavy rain, raise a question; highly likely, bitterly cold, deeply sorry; have, take, give + noun',
					es: 'tomar una decisión, lluvia torrencial, plantear un problema; rotundamente falso, sumamente difícil; dar, echar, hacer + noun',
					de: 'eine Frage aufwerfen, strömender Regen, Kritik üben; todmüde, hochinteressant; in Frage stellen, zur Sprache bringen',
					fr: 'prendre une décision, pluie battante, poser un problème; grièvement blessé, follement amoureux; mettre, prendre, tenir + noun',
					it: 'prendere una decisione, pioggia battente, sollevare un problema; gravemente ferito, follemente innamorato; fare, dare, prendere + noun',
					pl: 'podjąć decyzję, ulewny deszcz, popełnić błąd; ciężko ranny, głęboko poruszony; odnieść sukces, ponieść klęskę, wywrzeć wpływ'
				}
			},
			{
				id: 'false-friends',
				title: 'False friends',
				goal: 'Find where your first language still shows through.',
				can: [
					'Can spot words that look alike and mean something else',
					'Can find where their first language shows through',
					'Can correct a typical mistake and explain it',
					'Can rework a stiff translation until it sounds natural'
				],
				understanding: [0],
				words: 'false friends; borrowed phrases; typical mistakes',
				grammar: {
					en: 'actually, eventually, sensible; advice and information without a plural; depend on, arrive at; phrases copied word for word',
					es: 'constipado, asistir, embarazada; ser or estar, por or para in hard cases; soñar con, depender de; phrases copied word for word',
					de: 'bekommen, Gift, also; denken an, abhängen von; the verb at the end in a long sentence; phrases copied word for word',
					fr: 'assister à, sensible, librairie; dépendre de, manquer à; articles in hard cases; phrases copied word for word',
					it: 'attualmente, camera, parenti; dipendere da, pensare a; ci and ne in hard cases; phrases copied word for word',
					pl: 'aktualnie, ewentualnie, dywan; zależeć od, myśleć o; genitive after a negated verb in long sentences; phrases copied word for word'
				}
			},
			{
				id: 'official-style',
				title: 'The official tone',
				goal: 'Understand official letters, and write one.',
				can: [
					'Can understand a letter from a court or a ministry',
					'Can put official language into plain words',
					'Can write a formal application or a statement',
					'Can use an official phrase where it is needed, and only there'
				],
				understanding: [0],
				words: 'official phrases; deadlines; rights; procedures',
				grammar: {
					en: 'hereby, pursuant to, prior to, in the event of; the undersigned; Applicants shall …, You are to report to …; No action is required',
					es: 'por la presente, de conformidad con; el abajo firmante; se procederá a + noun; habida cuenta de; en el plazo de',
					de: 'hiermit, gemäß, seitens; Widerspruch einlegen, in Kraft treten; die zu erbringende Leistung: zu + present participle; binnen',
					fr: 'par la présente, en vertu de; je soussigné; il sera procédé à; susmentionné; dans un délai de; aux fins de',
					it: 'con la presente, ai sensi di; il sottoscritto; si provvederà a; di cui all’articolo …; entro il termine di',
					pl: 'stosownie do, na podstawie, na mocy + genitive; wnoszę o + accusative; niżej podpisany / podpisana; iż, celem + genitive; w terminie'
				}
			}
		],
		review: {
			id: 'one-message-three-readers',
			title: 'One message, three readers',
			goal: 'Say the same to a friend, a manager and an authority.',
			can: [
				'Can say the same thing to a friend, a manager and an authority',
				'Can edit a text until every word fits its tone',
				'Can move with ease from a formal talk to a chat at the coffee machine'
			]
		}
	},
	{
		title: 'Winning people over',
		goal: 'Persuade without pressure, write an essay, and hold your ground when it gets rough.',
		units: [
			{
				id: 'persuading',
				title: 'Winning people over',
				goal: 'Win people over without pressure.',
				can: [
					'Can persuade without pressure',
					'Can concede a point and turn it round',
					'Can write a strong opinion piece'
				],
				words: 'conceding; appealing; calling to action',
				grammar: {
					en: 'Much as I admire …; Granted, …, but …; Isn’t it time we …ed?; Were we to …, Had I known …; Not until … will …',
					es: 'por mucho que, por más que + subjuntivo; si bien; sea como sea, pase lo que pase; ¿no va siendo hora de …?; ni mucho menos',
					de: 'wie gut es auch klingen mag, …; zugegeben, freilich, gleichwohl; wohingegen; Wäre es nicht an der Zeit, … zu …?',
					fr: 'quoi qu’on dise, qui que vous soyez; si séduisant que soit …; ne serait-il pas temps de … ?; encore faut-il que + subjonctif',
					it: 'comunque vada: comunque + congiuntivo; costi quel che costi; ammesso che; non sarebbe ora di …?; tanto più che',
					pl: 'choćby, jakkolwiek; co prawda …, niemniej jednak …; cokolwiek by się stało; czy nie czas, żeby …?; tym bardziej że'
				}
			},
			{
				id: 'the-essay',
				title: 'The essay',
				goal: 'Write an essay that follows one thought to its end.',
				can: [
					'Can write an essay with a thesis and a line of thought',
					'Can open without clichés and end on a thought',
					'Can use a quotation and take it further',
					'Can read a demanding essay and sum up its argument'
				],
				understanding: [3],
				words: 'thesis; turns of thought; conclusions',
				grammar: {
					en: 'That … is beyond doubt; admittedly …, yet …; Seen in this light, …; hence, thus; What is at issue is not … but …',
					es: 'cabe preguntarse si …; si bien es cierto que …, no lo es menos que …; visto así; el hecho de que + subjuntivo; de ahí que',
					de: 'Dass …, steht außer Frage; Es stellt sich die Frage, inwiefern …; zwar …, doch …; so gesehen; infolgedessen; zu …, als dass …',
					fr: 'on peut se demander si …; certes …, il n’en demeure pas moins que …; vu sous cet angle; que + subjonctif …, nul n’en doute; dès lors',
					it: 'c’è da chiedersi se …; è pur vero che …, eppure …; visto così; che + congiuntivo …, è fuori dubbio; ne consegue che …',
					pl: 'nasuwa się pytanie, czy …; co prawda …, jednakże …; tak rozumiany …; to, że …, nie ulega wątpliwości; zatem, tym samym'
				}
			},
			{
				id: 'under-fire',
				title: 'Under fire',
				goal: 'Stay calm and clear when several people attack your view.',
				can: [
					'Can keep to their line when several people attack it',
					'Can take a hostile question apart and answer its core',
					'Can interrupt, and refuse to be interrupted, politely',
					'Can correct a false claim on the spot'
				],
				words: 'attack and defence; false claims; staying polite',
				grammar: {
					en: 'With all due respect, …; That’s simply not the case; If I may finish; What you’re implying is …; be that as it may; far from it',
					es: 'con todo el respeto; déjeme terminar; eso no es así; lo que usted insinúa es …; permítame que le corrija; insisto en que …',
					de: 'bei allem Respekt; Lassen Sie mich bitte ausreden; Davon kann keine Rede sein; Sie unterstellen mir, …; wie dem auch sei',
					fr: 'sauf votre respect; laissez-moi terminer; il n’en est rien; ce que vous sous-entendez, c’est …; quoi qu’il en soit; loin de là',
					it: 'con tutto il rispetto; mi lasci finire; non è affatto così; quello che Lei insinua è …; sia come sia; tutt’altro',
					pl: 'z całym szacunkiem; proszę pozwolić mi skończyć; nic podobnego; sugeruje pan / pani, że …; tak czy inaczej; wręcz przeciwnie'
				}
			},
			{
				id: 'right-and-wrong',
				title: 'Right and wrong',
				goal: 'Discuss a question that has no easy answer.',
				can: [
					'Can discuss a moral question from several sides',
					'Can put a principle into words and test it on a case',
					'Can explain why they cannot decide',
					'Can show respect for a view they reject'
				],
				words: 'values; duties; dilemmas; blame',
				grammar: {
					en: 'supposing that, were it the case that; be justified in + -ing; at the expense of; to what extent; one ought to',
					es: 'suponiendo que, en el supuesto de que + subjuntivo; ¿hasta qué punto …?; a costa de; por el mero hecho de; uno debería',
					de: 'angenommen, …; gesetzt den Fall, dass …; um des Friedens willen; auf Kosten + genitive; Es gehört sich nicht, … zu; man sollte',
					fr: 'à supposer que, en admettant que + subjonctif; dans la mesure du possible; au détriment de; du seul fait que; on se doit de',
					it: 'posto che + congiuntivo; fino a che punto; a scapito di; per il solo fatto di; si dovrebbe',
					pl: 'załóżmy, że …; na ile; kosztem + genitive; z samego faktu, że …; należałoby, nie godzi się + verb'
				}
			},
			{
				id: 'the-interview',
				title: 'Asking the right questions',
				goal: 'Ask until you get a real answer, and write it up.',
				can: [
					'Can prepare and lead an interview',
					'Can ask on until a real answer comes',
					'Can turn an interview into a text',
					'Can quote fairly and shorten what was said'
				],
				words: 'questions; evasive answers; quoting; verbs of saying',
				grammar: {
					en: 'Would you say that …?; What was it that made you …?; She conceded, hinted, insisted that …; no quotation marks: Yes, he had known',
					es: '¿diría usted que …?; ¿qué fue lo que le llevó a …?; matizó, admitió, dejó entrever que …; all the shifts of reported speech',
					de: 'Würden Sie sagen, dass …?; Was hat Sie dazu gebracht, … zu …?; räumte ein, deutete an; er sei, sie hätten: Konjunktiv I and its stand-ins',
					fr: 'diriez-vous que … ?; qu’est-ce qui vous a poussé à … ?; a concédé, nuancé, laissé entendre que …; all the shifts of reported speech',
					it: 'direbbe che …?; che cosa L’ha spinta a …?; ha ammesso, precisato, lasciato intendere che …; ha chiesto di: commands reported',
					pl: 'czy powiedziałby pan / powiedziałaby pani, że …?; co pana / panią skłoniło do …?; przyznał, zastrzegł, dał do zrozumienia, że …'
				}
			}
		],
		review: {
			id: 'the-hearing',
			title: 'The public hearing',
			goal: 'Defend a proposal before people who are against it.',
			can: [
				'Can defend a proposal before critical people and win some over',
				'Can write the opinion piece that goes with it',
				'Can sum up what speaks against their view so that opponents would agree'
			]
		}
	},
	{
		title: 'Writing that holds together',
		goal: 'Write reports and longer texts that are clear, careful and well built.',
		units: [
			{
				id: 'research-writing',
				title: 'Writing up research',
				goal: 'Sum up hard texts, and connect their sources.',
				can: [
					'Can summarise long, demanding texts',
					'Can cite and connect sources',
					'Can write a clear, well-organised essay'
				],
				words: 'findings; methods; sources; academic verbs',
				grammar: {
					en: 'the rise in …, a growing body of research; based on, drawing on; It has been shown that …; as Smith argues, …',
					es: 'se ha demostrado que …, conviene señalar; concluido el análisis, …; el aumento de; cuyo; según señala López, …',
					de: 'die stark gestiegene Zahl der …: long attributes; Berücksichtigung finden; dabei, hierzu; Müller weist darauf hin, dass …; es wurde gezeigt, dass …',
					fr: 'il convient de, il ressort que …; l’analyse terminée, …; la hausse de; dont, duquel; comme le souligne Martin, …',
					it: 'è stato dimostrato che …, occorre notare; conclusa l’analisi, …; come sostiene Rossi, …',
					pl: 'wykazano, stwierdzono, że …; opierając się na + locative; wzrost, zmiana + genitive; powyższy, niniejszy; jak zauważa Nowak, …'
				}
			},
			{
				id: 'holding-together',
				title: 'A text in one piece',
				goal: 'Write a long text in which one thing leads to the next.',
				can: [
					'Can lead a reader through a long text',
					'Can link paragraphs without repeating the same words',
					'Can repair a text whose parts do not fit together',
					'Can follow what this, such and the latter refer to in a hard text'
				],
				understanding: [3],
				words: 'linking words; summary nouns; paragraphs',
				grammar: {
					en: 'this trend, such a step, the latter; do so, those who; yet, thus, meanwhile; the same idea in other words',
					es: 'este hecho, dicha medida, lo anterior, ello; lo cual, cosa que; así pues, de hecho, por su parte',
					de: 'dieser Schritt, dies, letzterer; dabei, darüber hinaus, hingegen; …, was dazu führt, dass …; folglich, somit',
					fr: 'ce phénomène, cette mesure, ce dernier; ce qui, ce dont; y, en for whole ideas; or, ainsi, par ailleurs, en outre',
					it: 'tale fenomeno, ciò; il primo …, il secondo …; il che; ci, ne for whole ideas; infatti, dunque, inoltre, peraltro',
					pl: 'to zjawisko, ów krok, ten ostatni; …, co prowadzi do …; zatem, ponadto, przy czym, z kolei; tenże to recognise'
				}
			},
			{
				id: 'careful-claims',
				title: 'Careful claims',
				goal: 'Say exactly how sure you are, and no more.',
				can: [
					'Can say exactly how far a claim goes',
					'Can present results without overselling',
					'Can question somebody’s conclusions politely',
					'Can notice when a text sounds surer than it should'
				],
				understanding: [3],
				words: 'certainty and doubt; limits; exceptions',
				grammar: {
					en: 'would appear to, tends to, may well; arguably, to some extent, by and large; there is little to suggest that …; not necessarily',
					es: 'parecería que, podría deberse a; en cierta medida, por lo general; no necesariamente; hasta donde se sabe; cabría pensar que …',
					de: 'dürfte, scheint … zu, lässt vermuten, dass …; weitgehend, tendenziell; nicht zwangsläufig; soweit bekannt',
					fr: 'il semblerait que, tout porte à croire que …; dans une certaine mesure, en règle générale; pas forcément; serait dû à',
					it: 'sembrerebbe che, si direbbe che + congiuntivo; in una certa misura, per lo più; non necessariamente; sarebbe dovuto a',
					pl: 'wydaje się, że …, może wskazywać na + accusative; w pewnym stopniu, na ogół; niekoniecznie; o ile wiadomo; zdawałoby się, że …'
				}
			},
			{
				id: 'the-report',
				title: 'Reports that get read',
				goal: 'Write a report that people read, on one page if need be.',
				can: [
					'Can write a report with findings and recommendations',
					'Can boil down long material to one page',
					'Can describe results so that a newcomer sees the point',
					'Can present the result in two minutes'
				],
				words: 'findings; recommendations; tables; summaries',
				grammar: {
					en: 'It is recommended that he be informed; with a view to; the findings indicate that …; respectively; lists in the same form',
					es: 'se recomienda que + subjuntivo; con vistas a, a raíz de; los resultados apuntan a; respectivamente; lists in the same form',
					de: 'Wir empfehlen, … zu; angesichts, mangels, zwecks + genitive; Die Ergebnisse deuten darauf hin, dass …; jeweils; lists in the same form',
					fr: 'il est recommandé que + subjonctif; en vue de, compte tenu de; les résultats indiquent que …; respectivement; lists in the same form',
					it: 'si raccomanda che + congiuntivo; in vista di, alla luce di; i risultati indicano che …; rispettivamente; lists in the same form',
					pl: 'przeprowadzono, zbadano, ustalono; zaleca się + noun; w celu, w świetle + genitive; wyniki wskazują na + accusative; odpowiednio'
				}
			},
			{
				id: 'small-print',
				title: 'The small print',
				goal: 'Read a contract, and object to it if you must.',
				can: [
					'Can read a contract and find what matters',
					'Can ask an expert about a clause',
					'Can explain rights and duties to somebody else',
					'Can object in writing and give the reason'
				],
				understanding: [0],
				words: 'contracts; liability; notice; exceptions',
				grammar: {
					en: 'shall, may not, be liable for; unless otherwise agreed; in the event that; give notice, breach, terminate',
					es: 'deberá, queda prohibido; salvo pacto en contrario; en caso de que + subjuntivo; sin perjuicio de; rescindir, incumplir',
					de: 'ist verpflichtet, … zu; hat … zu erfolgen; sofern nicht anders vereinbart; haften für, kündigen; vorbehaltlich + genitive',
					fr: 'est tenu de; sauf disposition contraire; dans le cas où + conditionnel; sous réserve de, sous peine de; résilier',
					it: 'è tenuto a; salvo diverso accordo; qualora + congiuntivo; fermo restando che; recedere da; a pena di',
					pl: 'zobowiązuje się do + genitive; o ile nie ustalono inaczej; w przypadku + genitive; pod warunkiem; wypowiedzieć, rozwiązać umowę; ponosić odpowiedzialność'
				}
			}
		],
		review: {
			id: 'the-long-text',
			title: 'The long text',
			goal: 'Write several pages, and work in what readers criticise.',
			can: [
				'Can write a text of several pages that stays clear to the end',
				'Can explain how it is built and why',
				'Can take criticism of it and work it in',
				'Can read a long specialist text and check whether its conclusions hold'
			],
			understanding: [3]
		}
	},
	{
		title: 'Difficult conversations',
		goal: 'Say hard things with care, settle conflicts, and find the words when it matters.',
		units: [
			{
				id: 'delicate-talks',
				title: 'Delicate conversations',
				goal: 'Raise a hard subject, and give bad news with care.',
				can: [
					'Can raise a sensitive subject',
					'Can calm a conflict between others',
					'Can refuse or give bad news with care'
				],
				words: 'softening; sympathy; bad news',
				grammar: {
					en: 'I was wondering whether you might …; There’s something I’ve been meaning to say; It’s not so much … as …; I’m afraid',
					es: 'quisiera, hubiera querido decirte antes que …; no es tanto … como …; me temo que …; no sé cómo decírtelo',
					de: 'Ich hätte da etwas, was …; weniger … als vielmehr …; eben, wohl; Ich fürchte, …; Es fällt mir nicht leicht',
					fr: 'j’aurais voulu te parler de …; ce n’est pas tant … que …; je crains qu’il ne soit trop tard: ne without a no; ce n’est pas facile à dire',
					it: 'volevo parlarti di …; non è tanto … quanto …; temo che + congiuntivo; non so come dirtelo',
					pl: 'chciałbym / chciałabym o czymś porozmawiać; nie tyle …, ile …; obawiam się, że …; niełatwo mi to powiedzieć'
				}
			},
			{
				id: 'honest-feedback',
				title: 'Honest feedback',
				goal: 'Say what was good and what was not, so that it helps.',
				can: [
					'Can say what was good and what was not, so that it helps',
					'Can ask for criticism and deal with it',
					'Can write an assessment of somebody’s work',
					'Can notice when praise is only politeness'
				],
				understanding: [3],
				words: 'praise and criticism; strengths; room to grow; code words of references',
				grammar: {
					en: 'would benefit from, could have done with; What worked for me was …; not without its merits; on the whole, if anything',
					es: 'habría ganado con …; se echa en falta …; lo que mejor funciona es …; no está mal, pero …; quizá convendría que lo revisaras',
					de: 'hätte mehr … vertragen; es fehlt an + dative; durchaus gelungen, ausbaufähig; hat sich stets bemüht; im Großen und Ganzen',
					fr: 'aurait gagné à + verb; on regrette que + subjonctif; ce qui m’a convaincu, c’est …; dans l’ensemble; peut mieux faire',
					it: 'avrebbe guadagnato in chiarezza; si sente la mancanza di; ciò che mi ha convinto è …; nel complesso; non privo di',
					pl: 'przydałoby się więcej + genitive; zabrakło mi + genitive; można było + verb; na ogół, w sumie; nie bez zalet'
				}
			},
			{
				id: 'between-two-sides',
				title: 'Between two sides',
				goal: 'Help two people to understand each other again.',
				can: [
					'Can pass on what one side means in words the other can accept',
					'Can name what a quarrel is really about',
					'Can lead two people to a wording both accept',
					'Can stay neutral and show it'
				],
				words: 'interests; misunderstandings; neutral words; common ground',
				grammar: {
					en: 'What I think she’s getting at is …; Would it be fair to say …?; without taking sides',
					es: 'lo que creo que quiere decir es …; ¿sería justo decir que …?; ni uno ni otro, el uno al otro; sin tomar partido',
					de: 'Wenn ich es richtig verstehe, geht es ihr darum, dass …; Könnte man sagen, …?; keiner von beiden, einander; ohne Partei zu ergreifen',
					fr: 'si je comprends bien, ce qu’elle veut dire, c’est …; serait-il juste de dire que … ?; ni l’un ni l’autre; sans prendre parti',
					it: 'se ho capito bene, quello che intende è …; sarebbe giusto dire che …?; né l’uno né l’altro, l’un l’altro; senza schierarsi',
					pl: 'jeśli dobrze rozumiem, chodzi jej o to, że …; oboje, obaj, obie, żadne z was; nawzajem; nie stając po niczyjej stronie'
				}
			},
			{
				id: 'reaching-agreement',
				title: 'Reaching an agreement',
				goal: 'Negotiate pay or a contract, without bad blood.',
				can: [
					'Can negotiate pay or a contract',
					'Can find out how far the other side would go',
					'Can suggest a wording that leaves room',
					'Can break off talks without bad blood'
				],
				words: 'positions; concessions; conditions; wording',
				grammar: {
					en: 'Suppose we were to …; on the understanding that; subject to; I could live with …; at this stage; let’s leave it open',
					es: 'supongamos que + subjuntivo; en el supuesto de que; ceder en, insistir en; por el momento; dejarlo abierto',
					de: 'Nehmen wir einmal an, …; unter Vorbehalt; auf … bestehen, bei … nachgeben; Es ließe sich …; vorerst, gegebenenfalls',
					fr: 'supposons que + subjonctif; moyennant; céder sur, tenir à; on pourrait envisager de; pour l’heure, le cas échéant',
					it: 'poniamo che + congiuntivo; con riserva di; cedere su, insistere su; si potrebbe pensare a; per il momento, eventualmente',
					pl: 'przyjmijmy, że …; z zastrzeżeniem, że …; ustąpić w sprawie + genitive, obstawać przy + locative; dałoby się …; na razie, ewentualnie'
				}
			},
			{
				id: 'difficult-letters',
				title: 'Letters that are hard to write',
				goal: 'Find the words for condolence, refusal and apology.',
				can: [
					'Can write a letter of condolence',
					'Can refuse in writing and still keep the contact',
					'Can apologise in writing for something serious',
					'Can answer an angry letter calmly'
				],
				words: 'sympathy; regret; apology; formal warmth',
				grammar: {
					en: 'We were deeply saddened to hear …; I regret to inform you …; much as I would like to; Please accept my …; on reflection',
					es: 'le acompaño en el sentimiento; lamento comunicarle que …; muy a mi pesar; le ruego que me disculpe; tras reflexionar',
					de: 'in aufrichtiger Anteilnahme; Zu meinem Bedauern muss ich …; so gern ich es täte; Ich bitte Sie um Verzeihung; nach reiflicher Überlegung',
					fr: 'mes sincères condoléances; j’ai le regret de …; à mon grand regret; je vous prie de bien vouloir m’excuser; après mûre réflexion',
					it: 'sentite condoglianze; sono spiacente di doverLe …; mio malgrado; La prego di accettare le mie scuse; dopo attenta riflessione',
					pl: 'proszę przyjąć wyrazy współczucia; z przykrością informuję, że …; z wielkim żalem; proszę o wybaczenie; po namyśle; Pan, Ci, Wam with a capital'
				}
			}
		],
		review: {
			id: 'peace-in-the-house',
			title: 'Peace in the house',
			goal: 'Get two people who have fallen out talking again.',
			can: [
				'Can lead a talk between two people who no longer speak to each other',
				'Can give bad news and stay with somebody through the first reaction',
				'Can put what was agreed in writing so that both sides sign it'
			]
		}
	},
	{
		title: 'Your world in depth',
		goal: 'Talk about your field with experts, read novels, and tell stories vividly.',
		units: [
			{
				id: 'your-field',
				title: 'Your own field',
				goal: 'Talk shop with experts, and explain it to newcomers.',
				can: [
					'Can talk with specialists in their field',
					'Can explain the same thing to a newcomer',
					'Can read a professional text without help'
				],
				understanding: [2],
				words: 'the terms of one’s field; defining; classifying',
				grammar: {
					en: 'a risk assessment tool: nouns in a row; is defined as, falls into, comprises; -ity, -ness, -wise; the plural of terms: criteria',
					es: 'se entiende por, se clasifica en; -ción, -miento, -idad; laboral, hídrico: adjectives for a field; short forms: EE. UU., IVA',
					de: 'Krankenversicherungsbeitrag: long nouns; man versteht unter …, gliedert sich in; -ung, -heit, -keit; be-, ent-, er-, ver-',
					fr: 'on entend par, se divise en; -tion, -ité, -isme; fiscal, hydrique: adjectives for a field; la prise en charge des frais de gestion: chains of nouns',
					it: 'si intende per, si suddivide in; -zione, -ità, -ismo; fiscale, idrico: adjectives for a field; macchina da cucire, tazza di caffè',
					pl: 'rozumie się przez + accusative, dzieli się na; -ość, -anie, -acja; podatkowy, wodny: adjectives for a field; short forms: w PKP, z ZUS-u'
				}
			},
			{
				id: 'making-words',
				title: 'Word families',
				goal: 'Work out new words from their parts, and build your own.',
				can: [
					'Can work out a word they have never seen from its parts',
					'Can form the noun, the verb or the adjective they need',
					'Can choose between two words from the same family',
					'Can make up a word that people understand at once'
				],
				words: 'beginnings and endings of words; families of words',
				grammar: {
					en: 'out-, over-, under-, mis-; -ee, -hood, -ify; economic / economical; to google, to pocket: nouns as verbs; brunch',
					es: 're-, des-, sobre-; -dor, -ista, -azo, -ón; enriquecer, aclarar: verbs from adjectives; histórico / historiado',
					de: 'ver-, zer-, ent-, miss-; hin- and her-; kindlich / kindisch; das Lesen, der Lauf; new compounds: Feierabendlaune',
					fr: 're-, dé-, mé-; -eur, -age, -ement; rougir, agrandir: verbs from adjectives; an / année, jour / journée; maisonnette; convaincant / convainquant, négligent / négligeant',
					it: 's-, ri-, dis-; -tore, -aio, -ata; arricchire, ingrandire: verbs from adjectives; fogliame, sudiciume: -ame, -ume',
					pl: 'pisać: przepisać, dopisać, podpisać, wypisać; -arz, -nik, -stwo, -ość; dziecięcy / dziecinny; domek, domisko; lekarka, posłanka'
				}
			},
			{
				id: 'two-languages',
				title: 'Living in two languages',
				goal: 'Talk about what it is like to live in two languages.',
				can: [
					'Can talk about what languages do to thinking and belonging',
					'Can explain a word that cannot be translated',
					'Can describe their own way with the language, its limits included',
					'Can help out as an interpreter in an everyday situation'
				],
				words: 'language and identity; untranslatable words; mixing languages',
				grammar: {
					en: 'the or no article in hard cases; I did or I’ve done by viewpoint; my speaking Polish; be it … or …; cosy, awkward, fair',
					es: 'ser or estar, subjuntivo or indicativo by viewpoint; tú, vos, usted between people; lo + adjective; sobremesa, estrenar, madrugar',
					de: 'gender of borrowed words: das Handy, die E-Mail; articles in hard cases; du or Sie between people; Heimat, Feierabend, doch',
					fr: 'subjonctif or indicatif by viewpoint; j’ai bien mangé, un bien beau livre: the place of adverbs; tu or vous between people; que ce soit … ou …; dépaysement, flâner',
					it: 'congiuntivo or indicativo by viewpoint; articles with names; tu or Lei between people; sia … sia …; magari, abbiocco, menefreghismo',
					pl: 'aspect in hard cases: czytałeś? or przeczytałeś?; pan or ty between people; foreign names in all cases; kombinować, załatwić, żal'
				}
			},
			{
				id: 'novels',
				title: 'Novels and their time',
				goal: 'Read a modern novel, and talk about its time.',
				can: [
					'Can read a modern novel without a dictionary',
					'Can place a book in its time and country',
					'Can discuss a narrator and what is left unsaid',
					'Can perform a passage aloud, with expression'
				],
				understanding: [0],
				aloud: [3],
				words: 'narrators; eras; atmosphere; literary words',
				grammar: {
					en: 'Where was he now?: thoughts without quotation marks; his hands in his pockets, he …; whilst, upon: literary words; long past perfect stretches',
					es: 'thoughts without quotation marks; terminada la guerra, …; cantara for había cantado, to read; the imperfecto that tells',
					de: 'thoughts without quotation marks: Wo war er jetzt?; seiner Sache gewiss, …; long sentences with several clauses; rief er, meinte sie; in Berlin angekommen, ging er …',
					fr: 'passé simple and passé antérieur, to read; la guerre finie, …; thoughts without quotation marks; il ne savait que dire: ne without pas',
					it: 'passato remoto in full, to read; finita la guerra, …; thoughts without quotation marks; egli, ella, essi; the imperfetto that tells',
					pl: 'wróciwszy, ujrzawszy, nie patrząc; thoughts without quotation marks; the present for the past; rzekł, wszak, jął: literary words'
				}
			},
			{
				id: 'vivid-stories',
				title: 'Telling it vividly',
				goal: 'Tell a story so that people can see it.',
				can: [
					'Can tell a story with rhythm and detail',
					'Can play with viewpoint and time',
					'Can read modern fiction for pleasure'
				],
				understanding: [2],
				words: 'ways of moving, looking and speaking; atmosphere',
				grammar: {
					en: 'So he walks in and says …; Having lost everything, she …; stagger, stroll, dash: verbs with a picture; short sentences for speed',
					es: 'y entonces entra y dice …; al día siguiente moría: the imperfecto that tells; trepar, deslizarse: verbs with a picture; short sentences for speed',
					de: 'Da kommt er plötzlich herein und …; huschen, stapfen, hereinplatzen: verbs with a picture; Präteritum for rhythm; short sentences for speed',
					fr: 'et là, il entre et il dit …; surgir, se faufiler: verbs with a picture; l’année suivante, il mourait; short sentences for speed',
					it: 'ed ecco che entra e dice …; sgattaiolare, barcollare: verbs with a picture; passato remoto for pace; short sentences for speed',
					pl: 'a tu nagle wchodzi i mówi …; szedł, szedł, aż doszedł: aspect for pace; czmychnąć, wlec się: verbs with a picture; short sentences for speed'
				}
			}
		],
		review: {
			id: 'your-evening',
			title: 'An evening with you',
			goal: 'Keep a whole table listening, and follow every guest.',
			can: [
				'Can keep guests listening with stories from their work and life',
				'Can talk about a novel, its author and its time',
				'Can write a text about their field that a magazine would print',
				'Can follow every guest at the table, whatever the topic'
			],
			understanding: [3]
		}
	}
];
