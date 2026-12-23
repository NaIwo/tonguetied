// Words as they should be said, and as somebody who has trouble with the language may say them. Written
// down without looking at what Claude says about them, so that evals/ear.ts can tell what that is worth.

/** The voices of macOS to say them, by the beginning of their names. */
export const VOICES: Record<string, string[]> = {
	...{ it: ['Alice', 'Flo'], es: ['Mónica', 'Flo'], de: ['Anna', 'Flo'], fr: ['Thomas', 'Jacques'], en: ['Samantha'] },
	...{ pt: ['Luciana', 'Flo'], nl: ['Xander'], sv: ['Alva'], fi: ['Satu', 'Flo'], pl: ['Zosia'], ru: ['Milena'] },
	...{ ar: ['Majed'], hi: ['Lekha'], ja: ['Kyoko', 'Flo'], ko: ['Yuna', 'Flo'], zh: ['Tingting', 'Flo'], vi: ['Linh'] }
};

/** The right one first, one line for each language. In a short text only one word goes wrong. */
export const PAIRS: Record<string, string> = {
	it: 'famiglia familia, notte note, gnocchi nocchi, sbaglio sbalio, anno ano, scena schena, cappello capello, Buona notte/Buona note',
	es: 'perro pero, año ano, calle cale, jamón gamón, cuatro cuarto, rojo roco, noche nose, El perro come/El pero come',
	de: 'schön schon, Tür Tur, Kirche Kirsche, Haus aus, Zeit seit, Höhle Hölle, wichtig wischtig, Die Tür ist zu/Die Tur ist zu',
	fr: 'rue roue, vin vent, poisson poison, feu fou, vide vite, peur pire, choux joue, Je mange du poisson/Je mange du poison',
	en: 'three tree, ship sheep, think sink, west vest, bad bed, hair air, bag back, I think so/I sink so',
	pt: 'avó avô, pão pau, filho filo, carro caro, senhor senor, chuva suva',
	nl: 'huis hoes, uur oer, goed koed, man maan, deur door, zee see',
	sv: 'tak tack, sju su, ny nu, ful full, kött kått, dyr dur',
	fi: 'tuli tuuli, takka taka, kyllä kulla, mato matto, työ tuo, hän han',
	pl: 'być bić, kasza kasa, żaba zaba, ręka reka, czas cas, ryba riba',
	ru: 'мы ми, угол уголь, мел мель, хлеб клеб, рад ряд, жить зить',
	ar: 'قلب كلب, حال هال, صيف سيف, طين تين, عين أين, حمام همام',
	hi: 'खाना काना, ताली थाली, डाल दाल, फल पल, घर गर, भाई बाई',
	ja: 'おばあさん おばさん, きって きて, びょういん びよういん, つき すき, こうこう ここ, りょこう りよこう',
	ko: '딸 달, 방 빵, 불 풀, 쌀 살, 공 콩, 어머니 오머니',
	zh: '买 卖, 四 十, 睡觉 水饺, 吃 七, 鱼 雨, 女 努',
	vi: 'má mà, cơm com, nước nuóc, đi di, bốn bón, ngon non'
};
