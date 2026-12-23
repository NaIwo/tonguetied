// What is known about how somebody has said something, whoever listened.

/** The longest recording, in seconds. */
export const RECORDING_MAX = 30;
/** The longest text to say, in characters. */
export const SAID_MAX = 500;

export type HeardSound = {
	/** Its place in the word, from 0, as the judge counts them. Not the same for another judge. */
	at: number;
	/** In IPA, if the judge knows it for this language. */
	expected?: string;
	heard?: string;
	/** The two sounds that were mixed up, see server/ear/pairs.ts. */
	contrast?: string;
	/** Its letters in the word, if that is certain. */
	letters?: { start: number; end: number };
	/** What was heard, as the letters of a word that everybody knows. */
	near?: { letters: string; word: string };
	/** If not, it may only be shown as a doubt. */
	sure: boolean;
};

export type HeardWord = {
	word: string;
	/** Where it is in the text. */
	start: number;
	end: number;
	/** Where it is in the recording, in milliseconds. Both 0 if that is not known. */
	from: number;
	to: number;
	/** `fine` only means that nothing was noticed, so it is no reason for praise. */
	verdict: 'fine' | 'unsure' | 'off';
	/** They have left it out. */
	isMissing: boolean;
	/** Another word that it sounded like. */
	like?: string;
	/** How to say it, if that has been explained before. */
	tip?: string;
	/** Only those that were not fine. */
	sounds: HeardSound[];
};

export type Unheard =
	| 'quiet'
	| 'short'
	/** Something else than the text, or only noise. */
	| 'other'
	| 'busy'
	/** The month's minutes are used up. */
	| 'limit'
	| 'down'
	| 'key';

/** Why there is nothing to say about a recording, for those who made it. */
export const UNHEARD: Record<Unheard, string> = {
	quiet: 'Nothing was heard. Is it the right microphone?',
	short: 'That was too short.',
	other: 'That did not sound like this text.',
	busy: 'That was a lot at once. Try again in a moment.',
	limit: 'The minutes for this month are used up.',
	down: 'Nobody can listen right now. Try again later.',
	key: 'Your key does not work any more.'
};

export type Judgement = { kind: 'heard'; words: HeardWord[] } | { kind: 'unheard'; why: Unheard };

/** Who listens. */
export const JUDGES = ['off', 'local', 'azure'] as const;
export type JudgeName = (typeof JUDGES)[number];

/** Why Azure does not listen any more although there is a key. */
export const PRONUNCIATION_PROBLEMS = {
	key: 'Azure does not accept your key any more.',
	quota: 'Azure says that the free hours for this month are used up.'
};
export type PronunciationProblem = keyof typeof PRONUNCIATION_PROBLEMS;

/** What Azure may listen to, in minutes a month. Of the free tier it gives 300. */
export const PRONUNCIATION_LIMIT = 60;
export const PRONUNCIATION_LIMIT_MAX = 6000;
export const isPronunciationLimit = (value: number) =>
	Number.isInteger(value) && value >= 1 && value <= PRONUNCIATION_LIMIT_MAX;

/** Regions of Azure with speech. https://learn.microsoft.com/azure/ai-services/speech-service/regions */
export const AZURE_REGIONS = {
	northeurope: 'North Europe',
	westeurope: 'West Europe',
	francecentral: 'France Central',
	germanywestcentral: 'Germany West Central',
	italynorth: 'Italy North',
	norwayeast: 'Norway East',
	swedencentral: 'Sweden Central',
	switzerlandnorth: 'Switzerland North',
	switzerlandwest: 'Switzerland West',
	uksouth: 'UK South',
	ukwest: 'UK West',
	canadacentral: 'Canada Central',
	canadaeast: 'Canada East',
	centralus: 'Central US',
	eastus: 'East US',
	eastus2: 'East US 2',
	northcentralus: 'North Central US',
	southcentralus: 'South Central US',
	westcentralus: 'West Central US',
	westus: 'West US',
	westus2: 'West US 2',
	westus3: 'West US 3',
	brazilsouth: 'Brazil South',
	australiaeast: 'Australia East',
	centralindia: 'Central India',
	eastasia: 'East Asia',
	japaneast: 'Japan East',
	japanwest: 'Japan West',
	koreacentral: 'Korea Central',
	southeastasia: 'Southeast Asia',
	qatarcentral: 'Qatar Central',
	southafricanorth: 'South Africa North',
	uaenorth: 'UAE North'
} as const;
export type AzureRegion = keyof typeof AZURE_REGIONS;
export const isAzureRegion = (text: string): text is AzureRegion => Object.hasOwn(AZURE_REGIONS, text);
