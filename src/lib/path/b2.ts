import type { ChapterDraft } from './chapter.ts';

export const B2: ChapterDraft[] = [
	{
		title: 'Arguing well',
		goal: 'Build an argument, answer objections and think on your feet.',
		units: [
			{
				id: 'making-a-case',
				title: 'Making a case',
				goal: 'Build an argument with examples, and answer objections.',
				can: [
					'Can build an argument with examples',
					'Can weigh up both sides',
					'Can answer objections'
				],
				words: 'claims, reasons, examples; strong and weak points',
				grammar: {
					en: 'despite + -ing, even though, whereas; which is why …; It is often said that …; not only because …',
					es: 'aunque llueve or aunque llueva: the mood by what one means; dado que, puesto que; no solo … sino que además',
					de: 'zwar …, aber …; da, zumal; nicht nur …, sondern auch; Dafür spricht, dass …',
					fr: 'bien que, sans que + subjonctif; puisque, d’ailleurs, en revanche; si … que ça',
					it: 'benché, nonostante, sebbene + congiuntivo; dato che, tuttavia, d’altronde; non solo … ma',
					pl: 'choć, mimo że, gdyż, natomiast; wprawdzie …, ale …; nie tylko …, lecz także …; za tym przemawia to, że …'
				}
			},
			{
				id: 'for-and-against',
				title: 'For and against',
				goal: 'Weigh both sides, and come to a conclusion.',
				can: [
					'Can weigh the good and the bad sides of a proposal',
					'Can write a balanced text that comes to a conclusion',
					'Can order arguments from the weakest to the strongest',
					'Can say on what condition they would agree'
				],
				words: 'advantages and disadvantages; conditions; conclusions',
				grammar: {
					en: 'provided that, as long as, unless; While it is true that …, …; the advantage of + -ing; on balance',
					es: 'siempre que, a condición de que, a no ser que + subjuntivo; como no lo firmes, …: como + subjuntivo; si bien, ahora bien; en definitiva',
					de: 'sofern, vorausgesetzt, dass …; es sei denn, …; je nachdem, ob …; einerseits …, andererseits; letztlich',
					fr: 'à condition que, à moins que, pourvu que + subjonctif; certes …, mais; or; tout bien considéré',
					it: 'a patto che, purché, a meno che non + congiuntivo; da un lato …, dall’altro; è vero che …, ma; tutto sommato',
					pl: 'pod warunkiem, że …; o ile; chyba że …; argumenty za + instrumental, przeciw + dative; z jednej strony …; ostatecznie'
				}
			},
			{
				id: 'yes-but',
				title: 'Yes, but …',
				goal: 'Give way on one point, and still hold your view.',
				can: [
					'Can answer an objection without losing the thread',
					'Can grant a point and still hold their view',
					'Can ask politely what a claim is based on',
					'Can notice when somebody avoids the question'
				],
				understanding: [3],
				words: 'doubt; proof; giving way and standing firm',
				grammar: {
					en: 'That may be so, but …; even if, even so; It’s not that …, it’s just that …; What makes you think …?; Surely …',
					es: 'puede que tengas razón, pero …; aun así, incluso si; no es que + subjuntivo, es que …; ¿en qué te basas?',
					de: 'Das mag sein, aber …; selbst wenn, dennoch; nicht weil …, sondern weil …; Worauf stützen Sie sich?',
					fr: 'c’est possible, mais …; même si, quand même, tout de même; ce n’est pas que + subjonctif, c’est que …; sur quoi vous basez-vous ?',
					it: 'può darsi, ma …; anche se, eppure, comunque; non è che + congiuntivo, è che …; su che cosa si basa?',
					pl: 'być może, ale …; nawet jeśli, nawet gdyby; a jednak, mimo to; nie dlatego, że …, lecz dlatego, że …; skąd pan to wie?'
				}
			},
			{
				id: 'emphasis',
				title: 'Stressing what matters',
				goal: 'Make people hear what matters in your sentence.',
				can: [
					'Can stress one part of a sentence, by word order or by voice',
					'Can put right who, when or what somebody got wrong',
					'Can point listeners to what matters in a longer turn',
					'Can notice what a speaker stresses and why'
				],
				understanding: [3],
				words: 'only, even, exactly; correcting; what matters most',
				grammar: {
					en: 'What I need is …, It was Anna who …; I do like it; the only thing that …, the reason why …; so … that',
					es: 'fue Ana quien …, es aquí donde …; lo que necesito es …; el café lo tomo solo; sí que me gusta',
					de: 'the first place for what matters: Das weiß ich nicht, Gestern war …; Was mir fehlt, ist …; ausgerechnet, sogar, gerade, erst',
					fr: 'c’est Anna qui …, c’est demain que …; ce dont j’ai besoin, c’est …; le café, je le bois noir; moi, je …',
					it: 'è stata Anna a + verb, è domani che …; quello di cui ho bisogno è …; il caffè lo prendo amaro; proprio, addirittura',
					pl: 'the new thing goes last: Wczoraj widziałem Annę, Annę widziałem wczoraj; to właśnie Anna …; dopiero, aż, nawet, akurat'
				},
				sounds: {
					en: 'moving the weight: I said that, I SAID that, I said THAT',
					es: 'moving words more than the voice; the weight on the last word',
					de: 'moving the weight inside the sentence; loud sogar, nur, auch',
					fr: 'moving words more than the voice; a pause after what comes first',
					it: 'the end of the sentence is loud; a break after what was moved',
					pl: 'the end of the sentence is loud; a loud word anywhere else means a contrast'
				}
			},
			{
				id: 'thinking-aloud',
				title: 'Thinking on your feet',
				goal: 'Talk for two minutes about something you did not expect.',
				can: [
					'Can talk for two minutes about a question they did not expect',
					'Can win time without falling silent',
					'Can start a sentence again in another way',
					'Can bring a quiet person into the talk'
				],
				words: 'fillers; saying it another way; taking and giving turns',
				grammar: {
					en: 'the thing is, I mean, sort of; let me put it another way; as far as I know; come to think of it; What’s your take?',
					es: 'a ver, pues, es que, digamos; mejor dicho, quiero decir; que yo sepa; ahora que lo dices; ¿tú cómo lo ves?',
					de: 'also, na ja, sagen wir mal, eigentlich; besser gesagt, anders gesagt; soweit ich weiß; Wie siehst du das?',
					fr: 'enfin, disons, en fait, du coup; ou plutôt, je veux dire; que je sache; maintenant que tu le dis; et toi, tu en penses quoi ?',
					it: 'insomma, diciamo, cioè, ecco; o meglio, voglio dire; che io sappia; ora che ci penso; tu che ne dici?',
					pl: 'no więc, właściwie, powiedzmy; a raczej, to znaczy; o ile wiem, z tego, co wiem; jak tak teraz o tym myślę; a ty jak to widzisz?'
				}
			}
		],
		review: {
			id: 'the-debate',
			title: 'The debate',
			goal: 'Hold your own in a debate, whatever side you are on.',
			can: [
				'Can hold their own in a debate, even for a view they do not share',
				'Can sum up what was said on both sides',
				'Can write a text for a debate that takes the other side seriously'
			]
		}
	},
	{
		title: 'Looking back',
		goal: 'Talk about what might have been, guess what happened, and tell a story with suspense.',
		units: [
			{
				id: 'regrets',
				title: 'Regrets and hindsight',
				goal: 'Say what you would do differently today.',
				can: [
					'Can say what they would have done differently',
					'Can criticise and take criticism fairly',
					'Can guess why something happened'
				],
				words: 'missed chances; blame and excuse; learning from it',
				grammar: {
					en: 'If I had known, I would have …; If I’d studied, I’d be …; I wish I had …, I wish you would …, if only; should have, could have, needn’t have',
					es: 'si lo hubiera sabido, habría …; ojalá hubiera …; tendría que haber …; de haberlo sabido; si hubiera estudiado, ahora tendría …',
					de: 'Wenn ich das gewusst hätte, wäre ich …; ich hätte … sollen, du hättest … können; fast wäre ich …; Hätte ich doch nur …!',
					fr: 'si j’avais su, je serais venu / venue; j’aurais dû, tu aurais pu; je regrette de + past infinitive; si seulement j’avais …',
					it: 'se avessi saputo, sarei venuto / venuta; avrei dovuto, avresti potuto; magari avessi …; mi pento di aver …; se avessi studiato, ora sarei medico',
					pl: 'gdybym wcześniej wiedział / wiedziała, przyszedłbym / przyszłabym; trzeba było + verb; powinienem był / powinnam była; szkoda, że nie …'
				}
			},
			{
				id: 'what-must-have-happened',
				title: 'What must have happened',
				goal: 'Work out from a few facts what happened.',
				can: [
					'Can work out from a few facts what must have happened',
					'Can say how sure they are about something in the past',
					'Can take back a guess when something new turns up',
					'Can follow a report in which not everything is certain'
				],
				understanding: [3],
				words: 'clues; certainty; mistakes and accidents',
				grammar: {
					en: 'must have, can’t have, might have + participle; He can’t have been sleeping; was bound to; apparently',
					es: 'habrá salido, habría salido; debe de haber …, puede que haya + participle; no puede haber sido …; por lo visto',
					de: 'muss … gewesen sein, kann … nicht gesehen haben, könnte, dürfte; wird wohl … haben; anscheinend, vermutlich, offenbar',
					fr: 'il a dû oublier, il a pu se tromper; il aura oublié; il se peut qu’il ait …; apparemment, sans doute',
					it: 'deve aver dimenticato, può essersi sbagliato; sarà uscito; può darsi che abbia …; a quanto pare',
					pl: 'musiał zapomnieć, nie mógł wiedzieć; zapewne, prawdopodobnie, widocznie; możliwe, że …; jakiś, ktokolwiek, cokolwiek'
				}
			},
			{
				id: 'generations',
				title: 'Between generations',
				goal: 'Talk about what parents and children expect of each other.',
				can: [
					'Can talk about what parents and children expect of each other',
					'Can explain how family life has changed',
					'Can put the view of the other side fairly',
					'Can interview an older person about the past'
				],
				words: 'upbringing; freedom and duty; growing old; taking after somebody',
				grammar: {
					en: 'would for habits: she would wait up; be made to, be allowed to, let; bring up, look up to, take after; no longer',
					es: 'me pedían que volviera, no querían que saliera: imperfecto de subjuntivo after the past; me hacían / dejaban + verb; parecerse a',
					de: 'meine Eltern ließen mich …; ich wurde streng erzogen; sich streiten über, abhängen von; es war verboten, … zu; ähneln + dative',
					fr: 'on me laissait, on me faisait + verb; il fallait que je + subjonctif; exiger que; tenir de, s’entendre avec; alors qu’aujourd’hui …',
					it: 'volevano che studiassi: congiuntivo imperfetto after the past; mi facevano, mi lasciavano + verb; assomigliare a; ormai; pensavo che fosse già partito',
					pl: 'kazali mi, nie pozwalali mi + verb; chcieli, żebym …; wychowywać, dorastać; różnić się od, być podobnym do; bywało, że …'
				}
			},
			{
				id: 'suspense',
				title: 'A story with suspense',
				goal: 'Tell a story that builds up to a surprise.',
				can: [
					'Can tell a story that builds up to a surprise',
					'Can keep scene, event and what came before apart',
					'Can describe a place so that one can see it',
					'Can write a short story or a scene'
				],
				words: 'places and moods; movement; fear and relief',
				grammar: {
					en: 'had been waiting, was about to; Opening the door, he saw …; by the time; little by little, all of a sudden',
					es: 'llevaba horas esperando, estaba a punto de, acababa de; al abrir la puerta; en cuanto, de pronto',
					de: 'gerade wollte sie …, da …; kaum war er …, als …; hinein, heraus, hinauf: which way; Plusquamperfekt for what came before',
					fr: 'il était sur le point de, elle venait de; en ouvrant la porte; à peine … que; ça faisait des heures que …; imparfait, passé composé and plus-que-parfait in one story',
					it: 'aspettava da ore, stava per, aveva appena …; aprendo la porta; non appena; all’improvviso',
					pl: 'już miał wyjść, kiedy …; ledwo …, gdy …; idąc, czekając: two things at once; podejść, wybiec, zbiec: prefixes of motion'
				}
			},
			{
				id: 'characters',
				title: 'What makes somebody tick',
				goal: 'Describe a person, contradictions included.',
				can: [
					'Can describe a character with its contradictions',
					'Can explain what drives a person',
					'Can talk about what has shaped them',
					'Can write a portrait of somebody they know'
				],
				words: 'character; habits and moods; influence; strengths and flaws',
				grammar: {
					en: 'good-natured, short-tempered: adjectives in two parts; tend to, come across as; He’s always losing things; stubborn as he is, …',
					es: 'ser listo / estar listo, ser aburrido / estar aburrido; por muy amable que sea; resultar, mostrarse; tener mal genio',
					de: 'adjectives in -lich, -sam, -haft, -los; dazu neigen, … zu; wirken, gelten als; so freundlich er auch ist, …',
					fr: 'un grand homme / un homme grand: place and meaning; avoir tendance à; passer pour, se montrer; avoir beau + verb',
					it: 'per quanto sia gentile, …; avere la tendenza a; mostrarsi, passare per; un tipo alla mano, un buono a nulla',
					pl: 'words in -liwy, -ny, -aty; mieć skłonność do + genitive; sprawiać wrażenie + genitive; bywa złośliwy; człowiek o dobrym sercu'
				}
			}
		],
		review: {
			id: 'looking-back-together',
			title: 'Looking back together',
			goal: 'Talk about a turning point, and what might have been.',
			can: [
				'Can talk about a turning point in their life and what might have been',
				'Can discuss with others why something went wrong, without blaming anybody',
				'Can write a story from life that keeps readers to the end',
				'Can follow a long interview about somebody’s life'
			],
			understanding: [3]
		}
	},
	{
		title: 'Culture and taste',
		goal: 'Talk about art and books, get the joke, and follow people who talk fast.',
		units: [
			{
				id: 'reviews',
				title: 'Reviewing culture',
				goal: 'Write a review, and say who will like it.',
				can: [
					'Can write a review with a clear judgement',
					'Can discuss style, plot and acting',
					'Can recommend for a certain taste'
				],
				words: 'film, theatre, music, exhibitions; praise and criticism; taste',
				grammar: {
					en: 'the director, whose first film …; utterly convincing, slightly long: adverbs with adjectives; What lets it down is …',
					es: 'cuyo, el cual; lo bien que actúa, lo que más destaca; está muy bien contada: estar + participle; no me convence que + subjuntivo',
					de: 'der Regisseur, dessen …; was mich stört, wo man merkt, dass …; überzeugend, gelungen, langatmig; ausgesprochen, eher',
					fr: 'dont, auquel, dans laquelle; ce qui frappe, c’est …; plutôt, franchement; le meilleur film que j’aie vu, le seul qui vaille le détour: subjonctif',
					it: 'il cui primo film, nel quale; ciò che colpisce è …; davvero, piuttosto; un filmaccio, una storiella: endings that judge',
					pl: 'reżyser, którego pierwszy film …; to, co uderza, to …; przekonujący, udany, przegadany; dość, wyjątkowo, nieco'
				}
			},
			{
				id: 'art-and-taste',
				title: 'Art and taste',
				goal: 'Describe a picture, and say what it does to you.',
				can: [
					'Can describe a picture or a building so that one can see it',
					'Can say what a work does to them',
					'Can discuss what makes something art',
					'Can follow an audio guide'
				],
				understanding: [3],
				words: 'painting, sculpture, buildings; colours and light; effect',
				grammar: {
					en: 'in the foreground, on the far left; a painting showing …, painted in …; It looks as though …; it reminds me of',
					es: 'en primer plano, al fondo; un cuadro pintado por, que representa …; como si + imperfecto de subjuntivo; lo bello; recordar a',
					de: 'im Vordergrund, im Hintergrund; das in Wien gemalte Bild, der lachende Mann: participles before the noun; als ob er schliefe; erinnern an',
					fr: 'au premier plan, à l’arrière-plan; un tableau peint par, représentant …; on dirait que …, comme si + imparfait; faire penser à',
					it: 'in primo piano, sullo sfondo; un quadro dipinto da, che raffigura …; come se + congiuntivo imperfetto; ricordare',
					pl: 'na pierwszym planie, w tle; obraz namalowany przez …; śmiejący się mężczyzna: participles in -ący, -ny, -ty; jakby, jak gdyby; przypominać'
				}
			},
			{
				id: 'reading-fiction',
				title: 'Short stories',
				goal: 'Read a short story, and find what it leaves unsaid.',
				can: [
					'Can read a short story and get what it does not say',
					'Can describe who is telling it and how',
					'Can pick out a sentence and say why it matters',
					'Can write how the story might go on'
				],
				understanding: [0],
				words: 'narrators; mood; ways of speaking: whisper, sigh, shout',
				grammar: {
					en: 'as if, as though; Not knowing what to say, she …; muttered, sighed: verbs of saying; yet, for',
					es: 'murmuró, suspiró; imperfecto for what goes on in a head; como si; el cual, cuyo; al + verb',
					de: 'schwieg, griff, verschwand: Präteritum of strong verbs; flüsterte, seufzte; indem, wobei; Konjunktiv II in thoughts',
					fr: 'il fut, elle vit, ils prirent: passé simple, only to read; dit-il, murmura-t-elle; lorsque, tandis que',
					it: 'fu, vide, presero, disse: passato remoto, mainly to read; sussurrò, sospirò; mentre, finché, come se',
					pl: 'szepnął, westchnęła; zaś, albowiem; usiadłszy, zrobiwszy: only to read; milcząc, nie odwracając się'
				}
			},
			{
				id: 'getting-the-joke',
				title: 'Getting the joke',
				goal: 'Understand jokes, and tell one yourself.',
				can: [
					'Can understand most jokes in a talk, a series or a cartoon',
					'Can tell a joke or a funny story',
					'Can explain why something is funny',
					'Can save a joke that has gone wrong'
				],
				understanding: [0],
				words: 'jokes; exaggeration; double meanings; embarrassment',
				grammar: {
					en: 'A man walks into a bar: the present in jokes; words with two meanings: bank, light; I’ve told you a million times; not bad at all',
					es: 'va un hombre y dice …: the present in jokes; words with two meanings; ni que fuera …; me muero de risa; -azo, -ito for effect',
					de: 'Kommt ein Mann zum Arzt: the verb first in jokes; words with two meanings; Das ist vielleicht ein Wetter!; zum Totlachen',
					fr: 'c’est l’histoire d’un homme qui …; words that sound alike: vert, verre, vers; mort de rire; tu parles; n’importe quoi',
					it: 'c’è un signore che …: the present in jokes; words with two meanings; da morire, stra-; macché, figurati',
					pl: 'przychodzi baba do lekarza: the present in jokes; words with two meanings: zamek; umieram ze śmiechu; też mi coś!; no pięknie!'
				}
			},
			{
				id: 'full-speed',
				title: 'Speech at full speed',
				goal: 'Follow friends who all talk at once.',
				can: [
					'Can follow friends who talk fast and all at once',
					'Can recognise the short forms of everyday speech',
					'Can ask back about just the part they missed',
					'Can follow a series with subtitles in the same language'
				],
				understanding: [0, 1, 3],
				words: 'everyday reactions; fillers; words of the young and the old',
				grammar: {
					en: 'gonna, wanna, dunno; words left out: Want some?, Sounds good; right?, you know, in Britain innit; like',
					es: '¿y eso?, ¡anda ya!; words left out; o sea, en plan, tío, che, güey: fillers by country; pa’, na’',
					de: 'hab, is, ’ne, haste; words left out: Kann nicht, Komme gleich; weil + main clause in speech; ne?, gell?, halt',
					fr: 't’as, y a, chais pas; no ne; faut voir, pas grave: words left out; quoi, genre, hein',
					it: '’sto, ’sta, c’ho; che for almost anything; mica, boh, tipo, dai; words left out',
					pl: 'no, weź, co nie?, nie?; words left out: Idziesz?, Nie wiem; tak jakby, w sumie, generalnie; żebyś, żeś: endings that move'
				},
				sounds: {
					en: 'lost and linked sounds: nex(t) day, a cuppa; weak of, for, can',
					es: 'lost d and s, by region: cansao, loh niños; vowels that melt: l’ha dicho',
					de: 'lost e: gehn, ham; words that melt: aufm, mitm, kannste',
					fr: 'lost e: p’tit, sam’di; sounds that melt: chuis, j’peux',
					it: 'dropped vowels: son andato, dottor Rossi; doubled consonants between words: a casa',
					pl: 'groups that melt: jabłko, sześćset, pięćdziesiąt; the end of robię, będę without a nose sound'
				}
			}
		],
		review: {
			id: 'a-culture-weekend',
			title: 'A weekend of culture',
			goal: 'Talk a whole evening about books, films and art.',
			can: [
				'Can plan a cultural weekend with others who have a different taste',
				'Can talk a whole evening about books, films and art, with some humour',
				'Can write a tip for a magazine that makes people want to go'
			]
		}
	},
	{
		title: 'How we live together',
		goal: 'Discuss politics, law and living between cultures, and help to settle an argument.',
		units: [
			{
				id: 'society',
				title: 'Questions of our time',
				goal: 'Follow a debate, and defend a solution.',
				can: [
					'Can follow a debate on a social issue',
					'Can describe causes and effects',
					'Can propose and defend a solution'
				],
				understanding: [0],
				words: 'housing, work, equality, age; causes, effects, solutions',
				grammar: {
					en: 'as a result of, lead to, bring about; have something done, get people to do; the young, the unemployed; there’s no point in + -ing',
					es: 'es injusto que, hace falta que + subjuntivo; de ahí que + subjuntivo, por lo que; causar, dar lugar a; los jóvenes',
					de: 'infolge, aufgrund + genitive; sodass, weshalb; die Zunahme der Kosten: nouns for what happens; dazu führen, dass …; Jugendliche, Arbeitslose',
					fr: 'il est injuste que, il est temps que + subjonctif; si bien que, d’où; entraîner; la hausse des prix; les plus pauvres',
					it: 'è ingiusto che, è ora che + congiuntivo; affinché + congiuntivo, cosicché + indicativo; portare a; l’aumento dei prezzi; i più poveri',
					pl: 'w wyniku, na skutek + genitive; toteż, w związku z czym; doprowadzić do; wzrost cen, brak pracy; bezrobotni, młodzi'
				}
			},
			{
				id: 'politics',
				title: 'How a country is run',
				goal: 'Explain how a country is governed, and discuss it calmly.',
				can: [
					'Can explain how their country is governed',
					'Can follow the news before an election',
					'Can discuss politics without offending anybody',
					'Can compare two systems'
				],
				understanding: [1],
				words: 'parliament, government, elections; parties; rights',
				grammar: {
					en: 'is elected by, has been in power since; is expected to, is said to have …; stand for, step down, bring in; be opposed to',
					es: 'fue elegido, se aprobó; se prevé que …; me alegra que hayan …, es una pena que no haya …; votar a, oponerse a',
					de: 'wird gewählt, soll verabschiedet werden; stimmen für, sich einsetzen für; die Abgeordneten, die Angestellten; hinsichtlich + genitive',
					fr: 'a été élu, sera voté; il est prévu que …; le fait que + subjonctif; voter pour, s’opposer à, lutter contre',
					it: 'è stato eletto, verrà approvata; si prevede che vincerà; votare per, opporsi a, battersi per; il fatto che + congiuntivo',
					pl: 'wybrano, ogłoszono: -no, -to, with nobody named; ma zostać uchwalona; głosować na, opowiadać się za + instrumental; posłowie, wyborcy'
				}
			},
			{
				id: 'law-and-justice',
				title: 'Law and justice',
				goal: 'Talk about a trial, and whether a punishment is fair.',
				can: [
					'Can report on a crime or a trial',
					'Can discuss whether a punishment is fair',
					'Can understand rights and duties in a simple legal text',
					'Can argue about a case that has no easy answer'
				],
				understanding: [2],
				words: 'crimes; courts and judges; guilt and punishment; rights',
				grammar: {
					en: 'be accused of, be sentenced to, get away with; should have been + participle; whether or not; anyone who …',
					es: 'acusar de, condenar a; por haber robado; debería haber sido …; salvo que, a menos que + subjuntivo; quien …',
					de: 'wegen Diebstahls verurteilt; hätte bestraft werden müssen; der Angeklagte, ein Angeklagter; wer …, der …; jemandem etwas vorwerfen',
					fr: 'être accusé de, condamné à; pour avoir volé; aurait dû être …; sauf si, hormis; celui qui …, ceux qui …',
					it: 'accusare di, condannare a; per aver rubato; avrebbe dovuto essere …; salvo che + congiuntivo; chi …',
					pl: 'oskarżony o + accusative, skazany na; za to, że …; powinien był zostać …; ten, kto …; zgodnie z prawem, wbrew prawu'
				}
			},
			{
				id: 'home-and-away',
				title: 'Between two cultures',
				goal: 'Talk about living between two cultures.',
				can: [
					'Can talk about living between two cultures',
					'Can explain something from home that has no word elsewhere',
					'Can question a stereotype with examples',
					'Can describe how a place has changed them'
				],
				words: 'home; belonging; being a stranger; stereotypes',
				grammar: {
					en: 'be used to, miss + -ing; wherever, whenever, no matter how; unlike, as opposed to; as if I were …',
					es: 'acostumbrarse a, echar de menos; dondequiera que, como si fuera …; a diferencia de; hacerse, volverse, sentirse',
					de: 'sich gewöhnen an, sich zu Hause fühlen; wo auch immer; im Gegensatz zu; als wäre ich …: without ob; mir fehlt …',
					fr: 's’habituer à, manquer à: mon pays me manque; où que je sois; contrairement à; comme si j’étais …; se sentir chez soi',
					it: 'abituarsi a, mi manca, mi mancano; ovunque vada; a differenza di; come se fossi …; sentirsi a casa',
					pl: 'przyzwyczaić się do, tęsknić za + instrumental; gdziekolwiek jestem; w odróżnieniu od; jakbym był / była …; czuć się jak u siebie'
				}
			},
			{
				id: 'settling-an-argument',
				title: 'Settling an argument',
				goal: 'Hear both sides, and find a way out.',
				can: [
					'Can hear both sides and say what each side wants',
					'Can criticise without hurting',
					'Can suggest a way out that both sides can live with',
					'Can stay calm when somebody is angry'
				],
				words: 'anger; needs; giving way; making peace',
				grammar: {
					en: 'What I’m hearing is …; I’d rather you didn’t, I’d rather you came; How would you feel if …?; Could we agree that …?; meet halfway',
					es: 'preferiría que no + imperfecto de subjuntivo; entiendo que te moleste, pero …; ¿y si lo hiciéramos …?; llegar a un acuerdo',
					de: 'Es wäre mir lieber, wenn …; Ich kann verstehen, dass …; Könnten wir uns darauf einigen, dass …?; einander entgegenkommen',
					fr: 'j’aimerais mieux que tu + subjonctif; je comprends que tu sois …; et si on se mettait d’accord ?; faire un pas vers',
					it: 'preferirei che tu non + congiuntivo imperfetto; capisco che tu sia …; e se ci mettessimo d’accordo su …?; venirsi incontro',
					pl: 'wolałbym / wolałabym, żebyś nie …; rozumiem, że …, ale …; może umówmy się, że …; pogodzić się z, dojść do porozumienia'
				}
			}
		],
		review: {
			id: 'the-town-meeting',
			title: 'The town meeting',
			goal: 'Speak up in front of others, and help a group to decide.',
			can: [
				'Can speak up at a public meeting and answer questions',
				'Can help a group with different interests to reach a decision',
				'Can write a proposal to a town council',
				'Can follow a public debate with many voices'
			],
			understanding: [3]
		}
	},
	{
		title: 'Science, nature and health',
		goal: 'Explain discoveries and processes, follow a lecture, and talk about body, mind and climate.',
		units: [
			{
				id: 'science-and-technology',
				title: 'Science and technology',
				goal: 'Explain a discovery, and weigh its risks and benefits.',
				can: [
					'Can explain a process or a discovery to a non-expert',
					'Can discuss risks and benefits',
					'Can speculate about the future'
				],
				words: 'research; inventions; risks; the future',
				grammar: {
					en: 'can be used to, might be replaced by; will be doing, will have done, will have been working; is likely to, is bound to; allow people to',
					es: 'podrá usarse, será sustituido por; cuando esté …, en cuanto se pueda: subjuntivo for the future; permitir que; es probable que',
					de: 'kann eingesetzt werden, lässt sich nutzen, ist zu erwarten; wird … ersetzt haben: Futur II; es ermöglicht uns, … zu',
					fr: 'pourra être utilisé, aura remplacé; permettre de; il est probable que + indicatif, il est possible que + subjonctif; grâce auquel',
					it: 'potrà essere usato, avrà sostituito; permettere di; è probabile che + congiuntivo; quando sarà …; grazie al quale',
					pl: 'może być używany, zostanie zastąpiony; dzięki czemu, umożliwiać + accusative; przy założeniu, że …; prawdopodobnie, z pewnością; badania nad + instrumental'
				}
			},
			{
				id: 'climate',
				title: 'A changing climate',
				goal: 'Explain causes and effects, and read the figures.',
				can: [
					'Can explain what causes a change in nature and what follows from it',
					'Can understand a longer report with figures',
					'Can discuss who should do what, and who pays',
					'Can compare two possible futures'
				],
				understanding: [1],
				words: 'climate; energy; natural disasters; responsibility',
				grammar: {
					en: 'By 2050 it will have risen by …; due to, contribute to, result in; If we had acted, there would be …; the longer …, the more …',
					es: 'para 2050 habrá subido; a medida que, debido a; si se hubiera actuado …; provocar que + subjuntivo; cuanto más …, más …',
					de: 'bis 2050 wird … gestiegen sein; verursacht durch, beitragen zu; je länger …, umso …; Hätte man früher gehandelt, …',
					fr: 'd’ici 2050, elle aura augmenté de …; au fur et à mesure que; être dû à, contribuer à; si l’on avait agi …; faute de',
					it: 'entro il 2050 sarà aumentata di …; man mano che; essere dovuto a, contribuire a; se si fosse agito …; a causa di',
					pl: 'do 2050 roku wzrośnie o …; w miarę jak; przyczyniać się do + genitive; ocieplenie, topnienie; gdyby wcześniej działano, …'
				}
			},
			{
				id: 'body-and-mind',
				title: 'Body and mind',
				goal: 'Describe exactly how you feel, and discuss a treatment.',
				can: [
					'Can describe exactly how they feel, in body and mind',
					'Can discuss a treatment and its risks',
					'Can understand a leaflet that comes with medicine',
					'Can talk about stress and what helps against it'
				],
				understanding: [2],
				words: 'symptoms; treatment; stress and rest; side effects',
				grammar: {
					en: 'suffer from, cope with, be prone to; stop to rest or stop resting; It’s high time you …; I’d been feeling …; unless advised otherwise',
					es: 'padecer, enfrentarse a; conviene que, es aconsejable que + subjuntivo; ya es hora de que; acabar + gerundio; en caso de que, por si te mareas',
					de: 'leiden an or unter, umgehen mit; Es empfiehlt sich, … zu; Es wird Zeit, dass …; ohne dass; bei Fieber, zur Vorbeugung',
					fr: 'souffrir de, faire face à; il est conseillé de; il est indispensable que + subjonctif; à force de; finir par; en cas de',
					it: 'soffrire di, affrontare; è consigliabile che + congiuntivo; a forza di; finire per; in caso di',
					pl: 'cierpieć na + accusative, radzić sobie z + instrumental; zaleca się, wskazane jest; najwyższy czas, żeby …; w razie + genitive; skutki uboczne'
				}
			},
			{
				id: 'how-it-is-made',
				title: 'How it is made',
				goal: 'Explain how something you use every day is made.',
				can: [
					'Can explain a process with many steps in the right order',
					'Can write instructions that somebody can follow',
					'Can say what happens when a step is left out',
					'Can explain how something they use every day is made'
				],
				words: 'materials; machines; steps; care and mistakes',
				grammar: {
					en: 'is being mixed, has been dried, must be kept; so as not to, so that; after which, otherwise; by means of',
					es: 'se mezcla, ha sido mezclado, está mezclado; una vez seco; de modo que, para que no; mediante; de lo contrario',
					de: 'wird gemischt, muss getrocknet werden, ist gemischt; lässt sich lösen, löslich, ist zu lösen; indem, wodurch; sonst, andernfalls',
					fr: 'est mélangé, doit être séché, une fois sec; se dissoudre, se conserver; afin de, afin que + subjonctif; faute de quoi',
					it: 'viene mescolato, va tenuto al fresco: andare + participle; una volta asciutto; in modo da + verb, in modo che + congiuntivo; altrimenti',
					pl: 'jest mieszany or został wymieszany: going on or done; po wysuszeniu, przed użyciem: nouns from verbs; za pomocą + genitive; tak, żeby; w przeciwnym razie'
				}
			},
			{
				id: 'lectures',
				title: 'Following a lecture',
				goal: 'Follow a talk, take notes, ask a good question.',
				can: [
					'Can follow a lecture on a topic they know a little about',
					'Can take notes that somebody who missed it can use',
					'Can sum up a lecture for somebody who was not there',
					'Can ask a question that takes the talk further'
				],
				understanding: [0],
				words: 'study; terms and definitions; examples; signposts of a speaker',
				grammar: {
					en: 'as I mentioned, to put it another way, this brings us to; the effect of … on …; the extent to which; the former, the latter',
					es: 'como decíamos, dicho de otro modo, pasemos a; el efecto de … en …; hasta qué punto; este último',
					de: 'wie bereits erwähnt, das heißt, kommen wir zu; die Wirkung von … auf …; inwiefern, inwieweit; ersterer, letzterer',
					fr: 'comme je l’ai dit, autrement dit, venons-en à; l’effet de … sur …; dans quelle mesure; ce dernier, celui-ci',
					it: 'come dicevo, in altre parole, passiamo a; l’effetto di … su …; in che misura; quest’ultimo',
					pl: 'jak już wspomniałem / wspomniałam, innymi słowy, przejdźmy do; wpływ + genitive + na; w jakim stopniu; ten ostatni; np., tzn., itd.'
				}
			}
		],
		review: {
			id: 'science-for-everybody',
			title: 'Science for everybody',
			goal: 'Explain something hard so that a child would get it.',
			can: [
				'Can explain something complicated so that a child would get it',
				'Can discuss a scientific question with arguments and figures',
				'Can write a clear summary of a long article'
			]
		}
	},
	{
		title: 'Serious work',
		goal: 'Lead a meeting, apply for a job in earnest, negotiate, and write formal letters.',
		units: [
			{
				id: 'meetings',
				title: 'Running a meeting',
				goal: 'Lead a meeting, and find a compromise.',
				can: [
					'Can lead and sum up a meeting',
					'Can negotiate and reach a compromise',
					'Can give feedback tactfully'
				],
				words: 'agenda; decisions; feedback; who does what',
				grammar: {
					en: 'I was wondering if …, It might be better to …; Let’s move on to …; carry out, put off, come up with; It has been decided that …',
					es: 'quería proponer …, convendría …; pasemos a …; sería mejor que + imperfecto de subjuntivo; encargarse de, contar con',
					de: 'Ich würde vorschlagen, dass …; Kommen wir zu …; eine Entscheidung treffen, zur Verfügung stehen; doch, mal, vielleicht for a softer tone',
					fr: 'je proposerais que + subjonctif; passons à …; il vaudrait mieux …; se charger de, tenir compte de; me le dire, le leur envoyer',
					it: 'proporrei di, proporrei che + congiuntivo; passiamo a …; converrebbe …; occuparsi di, tenere conto di; formal Lei: mi dica, ce lo mandi',
					pl: 'proponowałbym / proponowałabym, żebyśmy …; kolejny punkt to …; warto by …; podjąć decyzję, zająć się; ustalono, że …'
				}
			},
			{
				id: 'working-life',
				title: 'The world of work',
				goal: 'Discuss pay, time, and what is fair at work.',
				can: [
					'Can compare ways of working: office, home, on one’s own',
					'Can discuss pay, time and what is fair at work',
					'Can understand an article about the job market',
					'Can talk about a career with its ups and downs'
				],
				understanding: [2],
				words: 'careers; contracts; pay and time off; losing a job',
				grammar: {
					en: 'had been working for …; rather than; despite having …; be entitled to, be in charge of; get promoted, be laid off; the skills required',
					es: 'llevaba años trabajando, llevo meses sin …; a pesar de que; tener derecho a; ascender, quedarse en paro, hacerse autónomo',
					de: 'befördert werden, entlassen werden; trotz + genitive; Anspruch auf; -los, -reich, -fähig; je nach + dative',
					fr: 'malgré, quoique; après avoir travaillé; avoir droit à, être licencié; à temps partiel, à son compte; en tant que',
					it: 'nonostante; dopo aver lavorato; avere diritto a, essere licenziato; part-time, in proprio; in qualità di',
					pl: 'pomimo + genitive; awansować, zostać zwolnionym; mieć prawo do; na pół etatu, na własny rachunek; pracownik, pracodawca, zleceniodawca'
				}
			},
			{
				id: 'applying',
				title: 'A strong application',
				goal: 'Write an application that fits, and answer hard questions.',
				can: [
					'Can write an application that fits the job',
					'Can answer hard questions in an interview with examples',
					'Can talk about a weakness or a gap and turn it into a strength',
					'Can ask questions that show they have prepared'
				],
				words: 'strengths; results; reasons for a change; formal phrases',
				grammar: {
					en: 'Having worked as …, I …; I would welcome the opportunity to …; led, achieved, introduced; what attracts me is …',
					es: 'habiendo trabajado como …; cuento con …; dirigí, logré, puse en marcha; me gustaría que me explicaran …; quedo a su disposición',
					de: 'nach Abschluss meines Studiums; verfügen über; Erfahrungen sammeln, Verantwortung übernehmen; Über eine Einladung würde ich mich freuen',
					fr: 'ayant travaillé comme …; disposer de, faire preuve de; j’ai mené, j’ai mis en place; je serais ravi de; dans l’attente de votre réponse',
					it: 'avendo lavorato come …; disporre di; ho gestito, ho avviato; sarei lieto / lieta di; in attesa di un Suo riscontro',
					pl: 'w odpowiedzi na ogłoszenie; posiadać doświadczenie w + locative; kierowałem / kierowałam, wdrożyłem / wdrożyłam; będę wdzięczny / wdzięczna za …'
				}
			},
			{
				id: 'negotiating',
				title: 'Making a deal',
				goal: 'Make an offer, say no, and still come to a deal.',
				can: [
					'Can make an offer and answer one',
					'Can hold on to what matters and give way elsewhere',
					'Can say no without closing the door',
					'Can put in writing what was agreed'
				],
				words: 'prices and terms; offers; deadlines; conditions',
				grammar: {
					en: 'If you could …, we would be able to …; provided that; in return for; I’m afraid that’s out of the question; no later than',
					es: 'si nos hicieran …, podríamos …; siempre y cuando + subjuntivo; a cambio de; estar dispuesto a; a más tardar',
					de: 'Wenn Sie uns … entgegenkämen, könnten wir …; unter der Bedingung, dass …; im Gegenzug; Das kommt leider nicht infrage; spätestens',
					fr: 'si vous acceptiez …, nous pourrions …; à condition de; en échange de; être prêt à; il n’en est pas question; au plus tard',
					it: 'se ci veniste incontro, potremmo …; a condizione che + congiuntivo; in cambio di; essere disposti a; entro e non oltre',
					pl: 'gdyby państwo zgodzili się na …, moglibyśmy …; jesteśmy skłonni …, jeśli …; w zamian za + accusative; to nie wchodzi w grę; najpóźniej'
				}
			},
			{
				id: 'formal-writing',
				title: 'Formal letters',
				goal: 'Write a letter that gets results.',
				can: [
					'Can write a complaint that gets results',
					'Can make a formal request',
					'Can choose the right tone for the reader'
				],
				words: 'formal phrases; requests; deadlines; polite pressure',
				grammar: {
					en: 'I am writing with regard to …; Should you require …; I would appreciate it if …; furthermore, consequently',
					es: 'me dirijo a ustedes para …; le rogaría que + imperfecto de subjuntivo; con respecto a; por consiguiente; a la espera de su respuesta',
					de: 'in Bezug auf Ihr Schreiben vom …; Ich möchte Sie bitten, … zu; in Rechnung stellen, zur Kenntnis nehmen; bezüglich, gemäß',
					fr: 'je me permets de vous écrire …; je vous saurais gré de …; suite à, conformément à; après avoir reçu, n’ayant pas reçu …; veuillez agréer …',
					it: 'mi rivolgo a Voi per …; La pregherei di …; in merito a, in seguito a; non avendo ricevuto …; porgo distinti saluti',
					pl: 'zwracam się z uprzejmą prośbą o …; w nawiązaniu do + genitive; proszę o rozpatrzenie, o udzielenie: nouns from verbs; w wyznaczonym terminie; niniejszym'
				}
			}
		],
		review: {
			id: 'a-project-from-start-to-end',
			title: 'A project from start to finish',
			goal: 'Win others over, share out the work, and report on it.',
			can: [
				'Can win others over to a project and share out the work',
				'Can solve a conflict about time and money',
				'Can write the letters and the short report that go with it',
				'Can take part in a phone conference and make themselves heard'
			]
		}
	},
	{
		title: 'Facts, figures and phrases',
		goal: 'Report who said what, question the media, read figures, and talk like locals.',
		units: [
			{
				id: 'reporting',
				title: 'Who said what',
				goal: 'Report who said what, without taking sides.',
				can: [
					'Can report a discussion with different views',
					'Can bring together information from several sources',
					'Can show distance from a claim'
				],
				words: 'claiming, denying, admitting; sources; agreement and dispute',
				grammar: {
					en: 'She admitted having …, he denied that …, they urged us to …; had said, would come; claim or point out',
					es: 'dijo que vendría, pidió que fuéramos, preguntó si habíamos …; según, por lo visto; negar que + subjuntivo; dice que viene, dice que vengas: meaning by mood',
					de: 'Er sagte, er habe …, sie sei …: Konjunktiv I; laut, zufolge; behaupten, bestreiten, zugeben; dem Minister zufolge',
					fr: 'il a dit qu’il viendrait, qu’il était venu; la veille, le lendemain; selon, d’après; nier, prétendre, reconnaître',
					it: 'ha detto che sarebbe venuto, che era venuto; chiese se fosse …; il giorno dopo; secondo, a detta di; negare che + congiuntivo',
					pl: 'kazał, prosił, żeby …; twierdzić, zaprzeczać, przyznać, że …; zdaniem + genitive; jakoby, rzekomo; powiedział, że przyjdzie'
				}
			},
			{
				id: 'can-you-trust-it',
				title: 'Can you trust it?',
				goal: 'Find out where a story comes from, and whether it is true.',
				can: [
					'Can compare two reports of the same event',
					'Can spot how a headline leads its readers',
					'Can find out where a piece of news comes from and say how good the source is',
					'Can explain to somebody why a story is not true'
				],
				understanding: [1],
				words: 'news and rumours; sources; proof; loaded words',
				grammar: {
					en: 'allegedly, reportedly; is thought to have …; PM to resign: the grammar of headlines; There is no evidence that …; loaded words',
					es: 'habría + participle for what is not confirmed; presuntamente, al parecer; no está demostrado que + subjuntivo; headlines without verbs',
					de: 'soll … haben, will … gesehen haben; angeblich, mutmaßlich; Es gibt keinen Beleg dafür, dass …; headlines without verbs',
					fr: 'il serait en fuite, elle aurait nié: conditionnel for what is not confirmed; soi-disant, présumé; rien ne prouve que + subjonctif; headlines without verbs',
					it: 'avrebbe + participle for what is not confirmed; presunto, stando a; non è dimostrato che + congiuntivo; headlines without verbs',
					pl: 'miał ukraść, miała powiedzieć: what is claimed; rzekomy, domniemany; nie ma dowodów na to, że …; headlines without verbs'
				}
			},
			{
				id: 'numbers-and-trends',
				title: 'Trends and figures',
				goal: 'Describe a chart, and say what it shows and what it does not.',
				can: [
					'Can describe a chart and what it shows',
					'Can compare developments',
					'Can draw careful conclusions'
				],
				words: 'rising and falling; shares and averages; careful words',
				grammar: {
					en: 'rose by 5% to …, a sharp fall in …; twice as many, half the number; the majority of; This suggests that …; compared with',
					es: 'subir un 5 %, bajar al …; el doble de, la mayoría de + plural; cuanto más …, menos …; un aumento del …; de lo cual se deduce que …',
					de: 'um 5 % auf … steigen; doppelt so viele, ein Drittel der Befragten; der Anstieg, der Rückgang; im Vergleich zu; Daraus lässt sich schließen, dass …',
					fr: 'augmenter de 5 %, passer de … à …; deux fois plus de, la plupart des + plural; la hausse, la baisse; par rapport à; on peut en conclure que …',
					it: 'aumentare del 5 %, passare da … a …; il doppio di, la maggior parte di; il calo, la crescita; rispetto a; se ne può dedurre che …',
					pl: 'wzrosnąć o 5% do …; dwukrotnie, większość + genitive; dwóch, trzech, pięciu badanych: numbers with men; w porównaniu z; wynika z tego, że …; z pięcioma, o dwie trzecie; dwoje, troje: collective numbers'
				}
			},
			{
				id: 'adverts',
				title: 'What adverts promise',
				goal: 'Take an advert apart, then write one.',
				can: [
					'Can take an advert apart: what it says and what it does',
					'Can discuss how adverts work on them',
					'Can write a short advert or a slogan',
					'Can understand the small print of an offer'
				],
				understanding: [3],
				words: 'products; promises; wishes and fears; conditions',
				grammar: {
					en: 'whiter, faster, better – than what?; sugar-free, eco-friendly; make you feel, let you + verb; whatever you choose; subject to availability',
					es: 'siente, descubre, no te pierdas; hacer que + subjuntivo; -ísimo, super-, eco-; elijas lo que elijas; hasta fin de existencias',
					de: 'zuckerfrei, kinderleicht, hautfreundlich; Entdecken Sie …, Gönn dir …; allerbeste; egal, was …; solange der Vorrat reicht',
					fr: 'découvrez, laissez-vous tenter; se faire + verb: se faire chouchouter; hyper-, éco-; quel que soit votre style; dans la limite des stocks disponibles',
					it: 'scopri, lasciati tentare; far + verb; super-, extra-, iper-; qualunque sia il tuo stile; fino a esaurimento scorte',
					pl: 'odkryj, poczuj, nie czekaj; sprawić, że …; naj-, eko-, bezcukrowy; cokolwiek wybierzesz; do wyczerpania zapasów'
				}
			},
			{
				id: 'everyday-idiom',
				title: 'Talking like locals',
				goal: 'Chat and joke with the words people really use.',
				can: [
					'Can follow a lively talk between friends',
					'Can use common idioms and fillers',
					'Can joke and tease without offending'
				],
				understanding: [0],
				words: 'idioms; reactions; teasing; fillers',
				grammar: {
					en: 'put up with, run out of, get away with; Been there!, Told you so; I would if I could; I did say that; idioms with body and weather',
					es: 'se me ha olvidado, se me hace tarde; echar una mano, tomar el pelo; menudo lío; un poquito, in Mexico ahorita; in Spain anda, venga, hombre',
					de: 'doch, mal, halt, eben, ja: small words that set the tone; die Daumen drücken, die Nase voll haben; Hab ich doch gesagt',
					fr: 'ça, on, y, en in idioms: je m’en fiche, ça y est, on y va; poser un lapin; ton frère, il est où; bof, tiens, dis donc',
					it: 'farcela, andarsene, cavarsela, prendersela; in bocca al lupo; ma dai, figurati, magari; tuo fratello dov’è?',
					pl: 'dać radę, mieć dość + genitive, trzymać kciuki; no co ty!, daj spokój, przecież, że niby; kawka, chwilka: small forms; ale numer!'
				}
			}
		],
		review: {
			id: 'the-whole-picture',
			title: 'The whole picture',
			goal: 'Make one clear picture out of many sources.',
			can: [
				'Can present a topic from several sources and say which ones convince',
				'Can explain figures to people who do not like figures',
				'Can write an article with a headline, facts and voices',
				'Can chat with several native speakers without being left behind'
			]
		}
	}
];
