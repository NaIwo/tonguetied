// The very words of the first topics, for each language that can be learned: what people say in them,
// as they say it. `words` of a unit only names what it is about, which is not enough for whoever writes
// something that a beginner is to follow. From the third chapter on there are too many to list.
// Between two of them stands a semicolon, between two forms of one a slash.

export const FIRST_WORDS: Record<string, Record<string, string>> = {
	'first-words': {
		en: 'hello; hi; good morning; good evening; bye; see you tomorrow; how are you?; fine, thanks; and you?; please; thank you; you’re welcome; sorry; excuse me; no problem; yes; no; I don’t understand; can you say that again, please?; slowly, please',
		es: 'hola; buenos días; buenas tardes; buenas noches; adiós; hasta mañana; hasta luego; ¿qué tal?; ¿cómo estás?; ¿cómo está?; bien, gracias; muy bien; ¿y tú?; ¿y usted?; por favor; gracias; de nada; perdón; lo siento; sí; no; no entiendo; ¿puede repetir, por favor?; más despacio',
		de: 'hallo; guten Morgen; guten Tag; guten Abend; tschüss; auf Wiedersehen; bis morgen; wie geht’s?; wie geht es Ihnen?; gut, danke; und dir?; und Ihnen?; bitte; danke; Entschuldigung; tut mir leid; kein Problem; ja; nein; ich verstehe nicht; noch einmal, bitte; langsam, bitte',
		fr: 'bonjour; bonsoir; salut; au revoir; à demain; à bientôt; ça va ?; comment allez-vous ?; ça va bien, merci; et toi ?; et vous ?; s’il vous plaît; s’il te plaît; merci; de rien; pardon; excusez-moi; désolé / désolée; oui; non; je ne comprends pas; vous pouvez répéter, s’il vous plaît ?; plus lentement',
		it: 'ciao; buongiorno; buonasera; arrivederci; a domani; a presto; come stai?; come sta?; bene, grazie; tutto bene; e tu?; e lei?; per favore; grazie; prego; scusa; scusi; mi dispiace; sì; no; non capisco; può ripetere, per favore?; più piano',
		pl: 'cześć; dzień dobry; dobry wieczór; do widzenia; pa; do jutra; co słychać?; jak się masz?; dobrze, dziękuję; w porządku; a ty?; a pan?; a pani?; proszę; dziękuję; przepraszam; nie szkodzi; tak; nie; nie rozumiem; proszę powtórzyć; proszę powoli; co to znaczy?'
	},
	'about-me': {
		en: 'my name is Anna; what’s your name?; nice to meet you; I’m Anna; I’m from London; where are you from?; who is that?; this is Tom; he’s; she’s; a friend; what do you do?; I’m a teacher; a doctor; a student; a cook; and; too; but; here; very',
		es: 'me llamo Ana; ¿cómo te llamas?; ¿cómo se llama?; encantado / encantada; soy Ana; soy de Madrid; soy de España; ¿de dónde eres?; ¿quién es?; este es Luis; esta es Eva; un amigo / una amiga; ¿a qué te dedicas?; soy profesor / profesora; médico / médica; estudiante; cocinero / cocinera; y; también; pero; aquí; muy',
		de: 'ich heiße Anna; mein Name ist …; wie heißt du?; wie heißen Sie?; freut mich; ich bin Anna; ich komme aus Berlin; aus Deutschland; woher kommst du?; woher kommen Sie?; wer ist das?; das ist Tom; ein Freund / eine Freundin; was machst du beruflich?; ich bin Lehrer / Lehrerin; Arzt / Ärztin; Student / Studentin; Koch / Köchin; und; auch; aber; hier; sehr',
		fr: 'je m’appelle Anne; tu t’appelles comment ?; vous vous appelez comment ?; enchanté / enchantée; je suis Anne; je suis de Paris; tu es d’où ?; vous êtes d’où ?; c’est qui ?; c’est Paul; un ami / une amie; tu fais quoi dans la vie ?; je suis professeur; médecin; étudiant / étudiante; cuisinier / cuisinière; et; aussi; mais; ici; très',
		it: 'mi chiamo Anna; come ti chiami?; come si chiama?; piacere; sono Anna; sono di Roma; di dove sei?; di dov’è?; sono italiano / italiana; chi è?; lui è Marco; lei è Sara; un amico / un’amica; che lavoro fai?; sono insegnante; medico; studente / studentessa; cuoco / cuoca; e; anche; ma; qui; molto',
		pl: 'mam na imię Anna; nazywam się Anna Nowak; jak masz na imię?; jak pan / pani się nazywa?; miło mi; jestem Anna; jestem z Krakowa; jestem z Polski; skąd jesteś?; skąd pan / pani jest?; kto to jest?; to jest Marek; to mój kolega; to moja koleżanka; on; ona; czym się zajmujesz?; jestem studentem / studentką; jestem lekarzem / lekarką; jestem nauczycielem / nauczycielką; i; a; ale; też; tutaj; bardzo'
	},
	'how-it-sounds': {
		en: 'how do you say …?; how do you spell that?; with; a word; the name; a letter; right; okay; the phone; a hotel; a taxi; music; the cinema; a museum; the bus; a pizza',
		es: '¿cómo se dice …?; ¿cómo se escribe?; se escribe con …; una palabra; el nombre; la letra; vale; el teléfono; el hotel; el taxi; la música; el cine; el museo; el bar; el chocolate',
		de: 'wie heißt das auf Deutsch?; wie schreibt man das?; mit; ein Wort; der Name; der Buchstabe; richtig; genau; das Telefon; das Hotel; das Taxi; die Musik; das Kino; das Museum; das Café; die Pizza',
		fr: 'comment on dit … ?; comment ça s’écrit ?; ça s’écrit avec …; un mot; le nom; la lettre; d’accord; le téléphone; l’hôtel; le taxi; la musique; le cinéma; le musée; le café; le chocolat',
		it: 'come si dice …?; come si scrive?; si scrive con …; una parola; il nome; la lettera; giusto; ecco; il telefono; l’hotel; il taxi; la musica; il cinema; il museo; il bar; la pizza',
		pl: 'jak się mówi …?; jak to się pisze?; pisze się przez …; słowo; imię; litera; zgadza się; telefon; hotel; taksówka; muzyka; kino; muzeum; autobus; pizza; problem'
	},
	numbers: {
		en: 'the numbers from one to a hundred; the number; the address; a street; an e-mail; how old are you?; I’m thirty; what’s your number?; my number is …; where do you live?; I live in King Street; one moment; wait',
		es: 'los números de uno a cien; el número; el móvil; la dirección; la calle; el correo; ¿cuántos años tienes?; tengo treinta años; ¿cuál es tu número?; mi número es el …; ¿dónde vives?; vivo en la calle …; un momento; a ver',
		de: 'die Zahlen von eins bis hundert; die Nummer; das Handy; die Adresse; die Straße; die E-Mail; wie alt bist du?; ich bin dreißig; wie ist deine Nummer?; meine Nummer ist …; wo wohnst du?; ich wohne in der Goethestraße; einen Moment',
		fr: 'les nombres de un à cent; le numéro; le portable; l’adresse; la rue; l’e-mail; tu as quel âge ?; j’ai trente ans; c’est quoi, ton numéro ?; mon numéro, c’est le …; tu habites où ?; j’habite rue …; un instant; attends',
		it: 'i numeri da uno a cento; il numero; il cellulare; l’indirizzo; la via; l’e-mail; quanti anni hai?; ho trent’anni; qual è il tuo numero?; il mio numero è …; dove abiti?; abito in via …; un momento; ripeto',
		pl: 'liczby od jeden do sto; numer; adres; ulica; mejl; ile masz lat?; mam trzydzieści lat; jaki masz numer?; mój numer to …; gdzie mieszkasz?; mieszkam na ulicy Długiej; chwileczkę; moment'
	},
	'at-the-cafe': {
		en: 'I’d like a coffee; can I have a tea?; water; a juice; a beer; milk; a sandwich; a cake; anything else?; that’s all; how much is it?; one pound; two pounds; the bill, please; by card; cash; here you are; good; a table; free; for you',
		es: 'quiero un café; ¿me pone un café?; un café con leche; un té; un agua; una cerveza; un zumo; un bocadillo; una tostada; una tarta; ¿qué quiere?; ¿algo más?; nada más; ¿cuánto es?; un euro; la cuenta, por favor; con tarjeta; en efectivo; aquí tiene; bueno; la mesa; libre',
		de: 'ich möchte einen Kaffee; einen Tee; ein Wasser; ein Bier; einen Saft; ein Brötchen; ein Stück Kuchen; was möchten Sie?; noch etwas?; das ist alles; was macht das?; ein Euro; zahlen, bitte; mit Karte; bar; stimmt so; bitte schön; lecker; der Tisch; frei',
		fr: 'je voudrais un café; un thé; une eau; une bière; un jus d’orange; un sandwich; un croissant; une part de tarte; vous désirez ?; et avec ça ?; c’est tout; c’est combien ?; un euro; l’addition, s’il vous plaît; par carte; en espèces; voilà; bon; la table; libre',
		it: 'vorrei un caffè; un cappuccino; un tè; un’acqua; una birra; un succo; un panino; un cornetto; una torta; per me; altro?; basta così; quant’è?; un euro; due euro; il conto, per favore; con la carta; in contanti; ecco a lei; buono; il tavolo; libero',
		pl: 'poproszę kawę; herbatę; wodę; sok; piwo; kanapkę; ciasto; kawałek ciasta; z mlekiem; co dla pana / pani?; coś jeszcze?; to wszystko; ile płacę?; ile to kosztuje?; jeden złoty; pięć złotych; rachunek, poproszę; kartą; gotówką; proszę bardzo; dobry / dobra / dobre; stolik; wolny'
	},
	'family-and-friends': {
		en: 'the family; my mother; mum; my father; dad; parents; brother; sister; son; daughter; husband; wife; a child; grandma; grandpa; a dog; a cat; do you have brothers or sisters?; what’s he like?; nice; funny; tall; small; young; old',
		es: 'la familia; mi madre; mi padre; los padres; el hermano; la hermana; el hijo; la hija; el marido; la mujer; el abuelo; la abuela; el niño; el perro; el gato; ¿tienes hermanos?; ¿cómo es?; simpático; guapo; alto; joven; pequeño; grande; mayor',
		de: 'die Familie; meine Mutter; mein Vater; die Eltern; der Bruder; die Schwester; der Sohn; die Tochter; der Mann; die Frau; das Kind; der Opa; die Oma; der Hund; die Katze; hast du Geschwister?; wie ist er?; nett; lustig; groß; klein; jung; alt; schön',
		fr: 'la famille; ma mère; mon père; les parents; le frère; la sœur; le fils; la fille; le mari; la femme; l’enfant; le grand-père; la grand-mère; le chien; le chat; tu as des frères et sœurs ?; il est comment ?; sympa; drôle; grand; petit; jeune; beau / belle',
		it: 'la famiglia; mia madre; mio padre; la mamma; il papà; il fratello; la sorella; il figlio; la figlia; il marito; la moglie; i genitori; il nonno; la nonna; il bambino; il cane; il gatto; hai fratelli?; com’è?; simpatico; bello; alto; giovane; piccolo; grande',
		pl: 'rodzina; mama; tata; rodzice; brat; siostra; syn; córka; mąż; żona; dziecko; dzieci; babcia; dziadek; pies; kot; masz rodzeństwo?; jaki on jest?; jaka ona jest?; miły; wysoki; młody; mały; duży; ładny; wesoły'
	},
	'countries-and-languages': {
		en: 'England; Spain; Italy; Germany; France; Poland; English; Spanish; Italian; German; French; Polish; I speak English; do you speak Spanish?; a little; well; very well; a language; a town; a country; a village; I live in Leeds; near; far; hard; easy',
		es: 'España; Italia; Alemania; Francia; Inglaterra; Polonia; español; italiano; alemán; francés; inglés; polaco; hablo español; ¿hablas inglés?; un poco; la lengua; la ciudad; el país; el pueblo; vivo en Madrid; cerca; lejos; difícil; fácil',
		de: 'Deutschland; Österreich; die Schweiz; Spanien; Italien; Frankreich; England; Polen; Deutsch; Spanisch; Italienisch; Französisch; Englisch; Polnisch; ich spreche Deutsch; sprichst du Englisch?; ein bisschen; sehr gut; die Sprache; die Stadt; das Land; das Dorf; ich wohne in Berlin; schwer; leicht',
		fr: 'la France; l’Espagne; l’Italie; l’Allemagne; l’Angleterre; la Pologne; français; espagnol; italien; allemand; anglais; polonais; je parle français; tu parles anglais ?; un peu; très bien; la langue; la ville; le pays; le village; j’habite à Paris; loin; près; difficile; facile',
		it: 'l’Italia; la Spagna; la Germania; la Francia; l’Inghilterra; la Polonia; italiano; spagnolo; tedesco; francese; inglese; polacco; parlo italiano; parli inglese?; un po’; molto bene; la lingua; la città; il paese; abito a Roma; in Italia; vicino; lontano; difficile; facile',
		pl: 'Polska; Hiszpania; Włochy; Niemcy; Francja; Anglia; po polsku; po hiszpańsku; po włosku; po niemiecku; po francusku; po angielsku; mówię po polsku; mówisz po angielsku?; trochę; bardzo dobrze; język; miasto; kraj; wieś; mieszkam w Krakowie; daleko; blisko; trudny; łatwy'
	},
	'my-things': {
		en: 'a key; a wallet; a bag; a backpack; a book; a pen; a notebook; glasses; an umbrella; a computer; a photo; what’s this?; it’s a book; whose is this?; it’s mine; I have a pen; I don’t have an umbrella; where is …?; red; black; white; blue; green; new; old',
		es: 'la llave; la cartera; el bolso; la mochila; el libro; el boli; el cuaderno; las gafas; el paraguas; el ordenador; la foto; ¿qué es esto?; es un libro; ¿de quién es?; es mío / mía; tengo un boli; no tengo paraguas; ¿dónde está?; rojo; negro; blanco; azul; verde; nuevo; viejo',
		de: 'der Schlüssel; das Portemonnaie; die Tasche; der Rucksack; das Buch; der Stift; das Heft; die Brille; der Regenschirm; der Computer; das Foto; was ist das?; das ist ein Buch; ich habe einen Stift; ich habe keinen Schirm; wo ist …?; rot; schwarz; weiß; blau; grün; neu; alt',
		fr: 'la clé; le portefeuille; le sac; le sac à dos; le livre; le stylo; le cahier; les lunettes; le parapluie; l’ordinateur; la photo; qu’est-ce que c’est ?; c’est un livre; c’est à qui ?; c’est à moi; j’ai un stylo; je n’ai pas de parapluie; c’est où ?; rouge; noir; blanc; bleu; vert; nouveau; vieux',
		it: 'la chiave; il portafoglio; la borsa; lo zaino; il libro; la penna; il quaderno; gli occhiali; l’ombrello; il computer; la foto; che cos’è?; è un libro; di chi è?; è mio / mia; ho una penna; non ho l’ombrello; dov’è?; rosso; nero; bianco; blu; verde; nuovo; vecchio',
		pl: 'klucz; klucze; portfel; torba; plecak; książka; długopis; zeszyt; okulary; parasol; komputer; zdjęcie; co to jest?; to jest książka; czyj to telefon?; mój / moja / moje; mam długopis; nie mam parasola; gdzie jest …?; czerwony; czarny; biały; niebieski; zielony; nowy; stary'
	},
	'work-and-school': {
		en: 'work; a job; a school; a university; an office; a hospital; a shop; a restaurant; a colleague; a boss; a waiter; I work in an office; I study maths; do you work a lot?; a meeting; can you help me?; do you have a pen?; of course; today; always; interesting',
		es: 'el trabajo; la escuela; la universidad; la oficina; el hospital; la tienda; el restaurante; el compañero / la compañera; el jefe / la jefa; el camarero; trabajo en una oficina; estudio matemáticas; ¿trabajas mucho?; la reunión; ¿me ayudas?; ¿tienes un boli?; claro; hoy; siempre; interesante',
		de: 'die Arbeit; die Schule; die Uni; das Büro; das Krankenhaus; das Geschäft; das Restaurant; der Kollege / die Kollegin; der Chef / die Chefin; der Kellner; ich arbeite im Büro; ich studiere Mathe; arbeitest du viel?; das Meeting; kannst du mir helfen?; hast du einen Stift?; klar; heute; immer; interessant',
		fr: 'le travail; l’école; l’université; le bureau; l’hôpital; le magasin; le restaurant; le collègue / la collègue; le chef; le serveur; je travaille dans un bureau; j’étudie les maths; tu travailles beaucoup ?; la réunion; tu m’aides ?; tu as un stylo ?; bien sûr; aujourd’hui; toujours; intéressant',
		it: 'il lavoro; la scuola; l’università; l’ufficio; l’ospedale; il negozio; il ristorante; il collega / la collega; il capo; il cameriere; lavoro in un ufficio; studio matematica; lavori molto?; la riunione; mi aiuti?; hai una penna?; certo; oggi; sempre; interessante',
		pl: 'praca; szkoła; uniwersytet; biuro; szpital; sklep; restauracja; szef / szefowa; lekarz / lekarka; nauczyciel / nauczycielka; kelner / kelnerka; pracuję w biurze; uczę się w szkole; studiuję matematykę; dużo pracujesz?; spotkanie; pomożesz mi?; masz długopis?; jasne; dzisiaj; zawsze; ciekawy'
	},
	likes: {
		en: 'sport; football; books; films; chocolate; fruit; fish; I like music; I don’t like football; do you like cooking?; reading; dancing; singing; travelling; swimming; a lot; me too; not me; why?; because; fun; boring',
		es: 'el deporte; el fútbol; los libros; las películas; la fruta; el pescado; me gusta la música; me gustan los gatos; no me gusta el fútbol; ¿te gusta cocinar?; leer; bailar; cantar; viajar; nadar; mucho; a mí también; a mí no; ¿por qué?; porque',
		de: 'der Sport; Fußball; Bücher; Filme; Schokolade; Obst; Fisch; ich mag Musik; ich koche gern; ich koche nicht gern; was machst du gern?; lesen; tanzen; singen; reisen; schwimmen; ich auch; ich nicht; warum?',
		fr: 'le sport; le foot; les livres; les films; la cuisine; les fruits; le poisson; j’aime la musique; je n’aime pas le foot; tu aimes cuisiner ?; lire; danser; chanter; voyager; nager; beaucoup; moi aussi; pas moi; pourquoi ?; parce que',
		it: 'lo sport; il calcio; i libri; i film; il cioccolato; la frutta; il pesce; mi piace la musica; mi piacciono i gatti; non mi piace il calcio; ti piace cucinare?; leggere; ballare; cantare; viaggiare; nuotare; moltissimo; anche a me; a me no; perché?',
		pl: 'sport; piłka nożna; książki; filmy; czekolada; owoce; ryby; lubię muzykę; nie lubię sportu; lubisz gotować?; czytać; tańczyć; śpiewać; podróżować; pływać; ja też; ja nie; dlaczego?; bo; fajny; nudny'
	}
};
