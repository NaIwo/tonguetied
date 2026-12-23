/** What there has to be before a lesson can start, in the order it is asked for. */
export const CHOICES = ['native', 'language', 'level'] as const;
export type Choice = (typeof CHOICES)[number];
export const CHOICE_NAMES: Record<Choice, string> = {
	native: 'I speak',
	language: 'I am learning',
	level: 'My level'
};
export const isChoice = (value: string): value is Choice => CHOICES.some((one) => one === value);
