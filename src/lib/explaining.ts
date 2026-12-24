// The parts of an explanation, called the same wherever something is explained: by Claude, see `explainRules`,
// and on the cards of the app.
export type Labels = {
	/** What it says here, to whom, and when. */
	means: string;
	/** The one behind it. */
	rule: string;
	examples: string;
	/** What somebody who speaks their language gets wrong. */
	trap: string;
};

const ENGLISH: Labels = { means: 'What it means', rule: 'The rule', examples: 'Examples', trap: 'Watch out' };
const LABELS: Record<string, Labels> = {
	en: ENGLISH,
	pl: { means: 'Co to znaczy', rule: 'Zasada', examples: 'Przykłady', trap: 'Uwaga' },
	es: { means: 'Qué significa', rule: 'La regla', examples: 'Ejemplos', trap: 'Cuidado' },
	de: { means: 'Was es bedeutet', rule: 'Die Regel', examples: 'Beispiele', trap: 'Vorsicht' },
	fr: { means: 'Ce que ça veut dire', rule: 'La règle', examples: 'Exemples', trap: 'Attention' },
	it: { means: 'Che cosa significa', rule: 'La regola', examples: 'Esempi', trap: 'Attenzione' },
	pt: { means: 'O que significa', rule: 'A regra', examples: 'Exemplos', trap: 'Cuidado' },
	uk: { means: 'Що це означає', rule: 'Правило', examples: 'Приклади', trap: 'Увага' },
	ru: { means: 'Что это значит', rule: 'Правило', examples: 'Примеры', trap: 'Внимание' }
};

/** In English where nobody has translated them. */
export const labelsIn = (language: string) => LABELS[language] ?? ENGLISH;
export const hasLabels = (language: string) => language in LABELS;
