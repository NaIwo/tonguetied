import { cut, NAME_MAX, PackageError } from './read.ts';
import type { AnkiPackage } from './types.ts';

/** What is in a package, in short. */
export type PackageSummary = {
	notes: number;
	/** Notes with a card that has been reviewed. */
	reviewed: number;
	decks: { name: string; notes: number }[];
	noteTypes: {
		id: string;
		name: string;
		notes: number;
		cloze: boolean;
		fields: { name: string; sample: string }[];
	}[];
};

/** Notes that are looked at for something to show in a field. */
const SAMPLES = 3;
/** More decks, or fields of all note types, than anybody could choose from. */
const CHOICES_MAX = 2000;

export function describePackage({ noteTypes, notes }: AnkiPackage): PackageSummary {
	const decks = new Map<string, number>();
	const byType = new Map<string, typeof notes>();
	for (const note of notes) {
		for (const deck of new Set(note.cards.map(({ deck }) => deck)))
			decks.set(deck, (decks.get(deck) ?? 0) + 1);
		const same = byType.get(note.noteType);
		if (same) same.push(note);
		else byType.set(note.noteType, [note]);
	}
	const fields = noteTypes.reduce((sum, { fields }) => sum + fields.length, 0);
	if (decks.size > CHOICES_MAX || fields > CHOICES_MAX) throw new PackageError('too-big');

	return {
		notes: notes.length,
		reviewed: notes.filter(({ cards }) => cards.some(({ reps }) => reps > 0)).length,
		decks: [...decks]
			.map(([name, notes]) => ({ name, notes }))
			.sort((a, b) => a.name.localeCompare(b.name)),
		noteTypes: noteTypes.map(({ id, name, cloze, fields }) => {
			const own = byType.get(id) ?? [];
			const samples = own.slice(0, SAMPLES).map(({ fields }) => fields);
			const sampleOf = (index: number) =>
				samples.map((fields) => (fields[index] ?? '').replace(/\s+/g, ' ')).find(Boolean) ?? '';
			return {
				...{ id, name, cloze, notes: own.length },
				fields: fields.map((name, index) => ({ name, sample: cut(sampleOf(index), NAME_MAX) }))
			};
		})
	};
}
