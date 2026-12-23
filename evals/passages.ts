// What learners open in short.ts: old texts that are in the public domain, and simple ones full of words
// that mean something else than usual.

export const PASSAGES: Record<string, { title: string; body: string; taps: string[] }> = {
	beginner: {
		title: 'El sombrero',
		body: `Lucía entra en el bar de la esquina y pide un café con leche. El camarero se llama Andrés y hoy tiene mucha prisa.

—¿Quieres algo más? —pregunta.

—Sí, una tostada con tomate, por favor.

Andrés vuelve con dos tostadas.

—Perdona, solo quiero una.

—La otra es para el señor del sombrero. Dice que te conoce.

Lucía mira la mesa del fondo. No hay nadie. En la silla queda un sombrero gris y debajo, un papel: «Te espero en la parada de siempre». Lucía no lleva reloj, pero ya es tarde. Deja el dinero de la cuenta en la barra y sale a la calle. El autobús acaba de salir.`,
		taps: ['prisa', 'acaba']
	},
	free: {
		title: 'El piso de arriba',
		body: `Llevo tres años viviendo en este piso y todavía echo de menos el silencio de mi pueblo. El vecino de arriba toca la trompeta. No se le da mal, la verdad, pero ensaya a las once de la noche, justo cuando me acuesto.

Ayer subí a hablar con él. Me abrió una señora mayor que llevaba un pijama de rayas.

—¿Es usted la de la trompeta? —le pregunté.

—Desde que me quedé viuda —me contestó—. Mi marido la tocaba fatal. Me he propuesto acabar la canción que él dejó a medias.

No supe qué decir. Me puse colorado y le dije que solo venía por si le hacía falta algo. Se echó a reír.

—Pues ya que está aquí, pase. A ver si da usted con la nota que me falta.

Volví a casa a la una. Esta noche hemos quedado otra vez.`,
		taps: ['menos', 'medias']
	},
	german: {
		title: 'Der süße Brei',
		body: `Es war einmal ein armes, frommes Mädchen, das lebte mit seiner Mutter allein, und sie hatten nichts mehr zu essen. Da ging das Kind hinaus in den Wald, und es begegnete ihm da eine alte Frau, die wusste seinen Jammer schon und schenkte ihm ein Töpfchen, zu dem sollte es sagen: „Töpfchen, koche“, so kochte es guten, süßen Hirsebrei, und wenn es sagte: „Töpfchen, steh“, so hörte es wieder auf zu kochen.

Das Mädchen brachte den Topf seiner Mutter heim, und nun waren sie ihrer Armut und ihres Hungers ledig und aßen süßen Brei, sooft sie wollten.

Auf eine Zeit war das Mädchen ausgegangen, da sprach die Mutter: „Töpfchen, koche“, da kocht es, und sie isst sich satt; nun will sie, dass das Töpfchen wieder aufhören soll, aber sie weiß das Wort nicht. Also kocht es fort, und der Brei steigt über den Rand hinaus und kocht immerzu, die Küche und das ganze Haus voll.`,
		taps: ['hörte', 'ledig']
	},
	climber: {
		title: 'Three Men in a Boat',
		body: `There were four of us—George, and William Samuel Harris, and myself, and Montmorency. We were sitting in my room, smoking, and talking about how bad we were—bad from a medical point of view I mean, of course.

We were all feeling seedy, and we were getting quite nervous about it. Harris said he felt such extraordinary fits of giddiness come over him at times, that he hardly knew what he was doing; and then George said that he had fits of giddiness too, and hardly knew what he was doing. With me, it was my liver that was out of order. I knew it was my liver that was out of order, because I had just been reading a patent liver-pill circular, in which were detailed the various symptoms by which a man could tell when his liver was out of order. I had them all.

It is a most extraordinary thing, but I never read a patent medicine advertisement without being impelled to the conclusion that I am suffering from the particular disease therein dealt with in its most virulent form.`,
		taps: ['seedy', 'come']
	},
	polish: {
		title: 'Kapelusz',
		body: `Ola wchodzi do kawiarni na rogu i zamawia kawę z mlekiem. Kelner ma na imię Marek i bardzo się dziś spieszy.

– Coś jeszcze? – pyta.

– Tak, poproszę szarlotkę.

Marek wraca z dwiema szarlotkami.

– Przepraszam, chciałam tylko jedną.

– Druga jest dla pana w kapeluszu. Mówi, że panią zna.

Ola patrzy na stolik pod oknem. Nie ma tam nikogo. Na krześle leży szary kapelusz, a pod nim kartka: „Czekam na przystanku, tam gdzie zawsze”. Ola nie ma zegarka, ale wie, że jest późno. Zostawia pieniądze na stole i wychodzi na ulicę. Autobus właśnie odjechał.`,
		taps: ['spieszy', 'rogu']
	},
	'polish-german': {
		title: 'Katarynka',
		body: `Na ulicy Miodowej co dzień około południa można było spotkać jegomościa w pewnym wieku, który chodził z placu Krasińskich ku ulicy Senatorskiej. Latem nosił on wykwintne, ciemnogranatowe palto, popielate spodnie od pierwszorzędnego krawca, buty połyskujące jak zwierciadła — i nieco wyszarzany cylinder.

Jegomość miał twarz rumianą, szpakowate faworyty i siwe, łagodne oczy. Chodził pochylony, trzymając ręce w kieszeniach. W dzień pogodny nosił pod pachą laskę, w pochmurny — dźwigał jedwabny parasol angielski.

Był zawsze głęboko zamyślony i posuwał się z wolna.`,
		taps: ['wyszarzany', 'pewnym']
	},
	advanced: {
		title: 'La Parure',
		body: `C'était une de ces jolies et charmantes filles, nées, comme par une erreur du destin, dans une famille d'employés. Elle n'avait pas de dot, pas d'espérances, aucun moyen d'être connue, comprise, aimée, épousée par un homme riche et distingué ; et elle se laissa marier avec un petit commis du ministère de l'Instruction publique.

Elle fut simple, ne pouvant être parée, mais malheureuse comme une déclassée ; car les femmes n'ont point de caste ni de race, leur beauté, leur grâce et leur charme leur servant de naissance et de famille. Leur finesse native, leur instinct d'élégance, leur souplesse d'esprit sont leur seule hiérarchie, et font des filles du peuple les égales des plus grandes dames.`,
		taps: ['point', 'espérances']
	}
};
