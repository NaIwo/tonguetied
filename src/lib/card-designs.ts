export const CARD_DESIGNS = [
	'tongue',
	'midnight',
	'moss',
	'orbit',
	'ink',
	'paper',
	'blueprint',
	'poster'
] as const;
export type CardDesign = (typeof CARD_DESIGNS)[number];

export const CARD_DESIGN_NAMES: Record<CardDesign, string> = {
	tongue: 'Tongue',
	midnight: 'Midnight',
	moss: 'Moss',
	orbit: 'Orbit',
	ink: 'Ink',
	paper: 'Paper',
	blueprint: 'Blueprint',
	poster: 'Poster'
};

export const isCardDesign = (value: string): value is CardDesign =>
	(CARD_DESIGNS as readonly string[]).includes(value);
