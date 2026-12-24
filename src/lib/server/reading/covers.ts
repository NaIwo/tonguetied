// Covers of ours, for as long as there are no ideas for somebody in particular. What stands under "Good to
// know" has to be true wherever a language is spoken that one can learn here: the writer finds the case.
import type { Drawing } from '../../drawings.ts';
import type { Level } from '../../levels.ts';
import type { Idea, Section } from '../../reading.ts';

type Shelves = Record<Section, [title: string, drawing: Drawing][]>;

const FIRST: Shelves = {
	story: [
		['Somebody took the wrong coat', 'coat'],
		['The man in seat fourteen', 'train'],
		['A letter that came ten years late', 'letter'],
		['The house with two front doors', 'door'],
		['One key too many', 'key'],
		['The last table in the restaurant', 'plate']
	],
	article: [
		['The bridge that nobody needed', 'bridge'],
		['The dish every family makes differently', 'pot'],
		['How a street got its strange name', 'place'],
		['A train ride worth missing a plane for', 'train'],
		['The oldest restaurant that is still open', 'plate'],
		['What you do not bring to a dinner', 'wine']
	],
	letter: [
		['To the neighbour who plays at night', 'music'],
		['Sorry about your car', 'car'],
		['A message to the wrong number', 'phone'],
		['I am not coming to the wedding', 'ring'],
		['To whoever took my umbrella', 'umbrella'],
		['To my new flatmate, about the kitchen', 'pot']
	]
};
const MIDDLE: Shelves = {
	story: [
		['The guest who never left', 'bed'],
		['A wedding without a groom', 'ring'],
		['The boat that came back empty', 'boat'],
		['Two brothers and one house', 'house'],
		['What the neighbour saw that night', 'moon'],
		['The ticket nobody came for', 'ticket']
	],
	article: [
		['A robbery that almost worked', 'bank'],
		['Who pays when the train is late', 'train'],
		['The match people still argue about', 'ball'],
		['A law that everybody breaks', 'scales'],
		['The tower that took a hundred years', 'tower'],
		['What a flat in the capital really costs', 'money']
	],
	letter: [
		['Why I am giving the money back', 'money'],
		['You left this on the train', 'suitcase'],
		['To the landlord, for the last time', 'key'],
		['An answer after seven years', 'letter'],
		['A goodbye on the kitchen table', 'cup'],
		['Something I saw, and you should know', 'eye']
	]
};
const LAST: Shelves = {
	story: [
		['The witness who changed his mind', 'scales'],
		['Everything she left to a stranger', 'key'],
		['The man who printed his own obituary', 'newspaper'],
		['Nobody asked about the second glass', 'wine'],
		['The village that agreed to keep quiet', 'people'],
		['A copy better than the original', 'eye']
	],
	article: [
		['The forger who fooled the museums', 'eye'],
		['Who really owns the beach', 'umbrella'],
		['The trial that divided a country', 'scales'],
		['First it was banned, then taught at school', 'book'],
		['The strike that nobody had planned', 'people'],
		['Why a small town turned down a fortune', 'money']
	],
	letter: [
		['An apology that is not one', 'mask'],
		['A resignation nobody expected', 'door'],
		['To the daughter I have never met', 'heart'],
		['To the next people in this house', 'house'],
		['What I could not say at the funeral', 'tree'],
		['From a reader who is not amused', 'newspaper']
	]
};
const OURS: Record<Level, Shelves> = { A1: FIRST, A2: FIRST, B1: MIDDLE, B2: MIDDLE, C1: LAST, C2: LAST };

export const oursFor = (level: Level, kind: Section): Idea[] =>
	OURS[level][kind].map(([title, drawing]) => ({ title, drawing, isOurs: true }));
