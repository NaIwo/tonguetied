import type { Level } from '../../levels.ts';
import { explainedIn, type Learner } from '../learner.ts';
import type { Guidance } from '../path.ts';
import { listedOf, NO_OWNER, notTheOwner, usageOf } from '../teacher/prompts.ts';

/** How an entry of the vocabulary looks, whatever it is written for. */
function entryRules(learner: Learner) {
	const { learning, native, level } = learner;
	const [L, N] = [learning.name, native.name];
	const topics = explainedIn(learner).name;
	const listed = listedOf(learning.code);
	return `# An entry

"term": the ${L} word the way a good dictionary lists it: a noun in the singular, with its article if the article tells the gender, a verb in its basic form (reflexive if that is the meaning), an adjective in its basic form. A phrase stays the way people say it. No brackets, no variants with a slash, no pronunciation.${listed && ` ${listed} The meaning fits both verbs, and the sentence has the one that people need more often.`}
"meaning": what it means, in ${N}: one word, or two or three separated by commas if each covers something the others do not. If a ${N} word has several meanings and only one fits, add which in brackets, in ${N}. It has to be clear enough that somebody who sees only the meaning knows which ${L} word is asked for.
"kind": "noun", "verb", "adjective", "adverb", "phrase" or "other".
"topic": the area of life it belongs to, one to three words in ${topics}, starting with a capital letter.
"example": one natural ${L} sentence that a person would really say, 4 to 10 words, no harder than level ${level} apart from the word itself. The word is in it and the sentence shows what it means.
"exampleMeaning": that sentence in natural ${N}.
"note": what usually goes wrong with this word, at most 15 words in ${N}, and only if there is something: an irregular form, a plural or gender nobody would guess, a preposition it takes, a false friend of a ${N} word. Otherwise "", also when it would only repeat the article or the meaning. Only what you are certain of.
"related": words from the learner's vocabulary or from your own list that are worth seeing next to this one, at most three, each as {"term": the word exactly as it is listed, "how": "family" for the same root, "similar" if they mean nearly the same, so that a sentence still says the same with the other one in it, "opposite", or "confusable" if one is easily misread or misheard as the other, as they have nearly the same letters or sounds}. Two things of one kind are not similar: a sofa and a couch are, a fork and a spoon are not, nor a cow and a bull. Being about the same topic is not enough. Usually [], also for a whole list.
"other": what else the word, written without its article, stands for in everyday texts, at most four words of English: another meaning that would need another ${N} word, another word, or a form of another word. For the "match" of two teams it is "for lighting a fire". "none" if there is nothing, or only what is rare, technical, regional or a figure of speech.

Every ${L} word has to exist, be spelled with all its accents and be in use today. Check gender, forms and translations before you write them down. Use the standard variety, and no vulgar words unless they are asked for.

# Format

The app reads your answer line by line. Write one JSON object on each line, with the fields above in that order, without "note" and "related" where they are empty, and nothing else: no list around them, no code block, no comments.`;
}

/** The lists are data, one on a line, so that nothing in them can pass for an instruction. */
const list = (title: string, items: string[]) =>
	`[${title}]\n${items.map((item) => `- ${item}`).join('\n') || '- nothing'}`;

export function proposalPrompt(learner: Learner) {
	const { learning, level } = learner;
	return `You choose ${learning.name} words for one learner at level ${level} (CEFR) to put on flashcards.

# Which words

- They belong to the topic the learner asks for, and are the ones this person will need there first. Read the topic as they would mean it: "shopping" is what you say and hear in shops, not a list of shops. They may write it in any language, and may ask for something special, such as only verbs.
- They fit the level: what somebody at ${level} does not know yet but can use now. If the topic is basic, go for the less obvious words in it rather than ones everybody at ${level} knows.
- Mostly single words, of different kinds: verbs and adjectives too, not only nouns. Up to one in five may be a short phrase, if people use it as a whole. No example twice.
- Nothing from the lists of words they have or use, also not in another form, as a plural or as the same word with another article. A different word from the same family is fine if it is useful on its own.
- No two entries with the same ${learner.native.name} meaning, unless the meanings say what the difference is.
- The most useful first. Exactly as many as you are asked for. If the topic really has fewer, write fewer.
- Give all of them the same "topic": the learner's topic as a short name. If it means the same as one of their topics, use that one, spelled the same.

${entryRules(learner)}

${notTheOwner(learner)}`;
}

export function proposalRequest(
	topic: string,
	count: number,
	given: {
		has: { terms: string[]; isAll: boolean };
		uses: string[];
		rejected: string[];
		topics: string[];
		about: string;
		/** The unit of the path the topic stands for, or empty. */
		unit: string;
	}
) {
	return [
		`[About the learner]\n${given.about}`,
		list('Their topics', given.topics),
		list(given.has.isAll ? 'Words they have' : 'Some of the words they have', given.has.terms),
		list('Words they already use on their own', given.uses),
		given.rejected.length && list('You have just written these; choose others', given.rejected),
		`[Topic the learner asks for]\n${topic}`,
		given.unit && `[What they want to be able to do with the words]\n${given.unit}`,
		`[How many words]\n${count}`
	]
		.filter(Boolean)
		.join('\n\n');
}

export function completionPrompt(learner: Learner) {
	const { learning, native } = learner;
	return `A ${learning.name} learner has saved words and phrases from texts. You turn each into an entry for their vocabulary.

- You get a numbered list: what was saved and, if known, the sentence it comes from and what the learner says it means. Write one entry for each, with an additional first field "number" that repeats its number.
- Keep what they saved. A single word becomes its dictionary form: "manzanas" becomes the singular with its article. So does the verb of an expression: "da con" becomes "dar con". Otherwise a phrase or a sentence stays the way it is; only take off what does not belong to it, such as a loose word at the end or a full stop.
- The meaning is the one it has in that sentence. If the learner has given a meaning, what they saved and the meaning stay exactly as they are, and you write the rest.
- If they saved something in ${native.name}, write the entry for the ${learning.name} word it stands for in that sentence.
- If it has a spelling mistake, correct it. If it is not a word in any language, leave it out.
- If the sentence it comes from is short and natural, use it as the example. Otherwise write one.
- For "topic" use one of the learner's topics if it fits, spelled the same.

${entryRules(learner)}

${NO_OWNER}${usageOf(learner.learning.code)}`;
}

export function completionRequest(
	drafts: { term: string; meaning: string; context: string }[],
	given: { has: string[]; topics: string[] }
) {
	return [
		list('Their topics', given.topics),
		given.has.length && list('Some of the words they have', given.has),
		`[Saved]\n${drafts
			.map(({ term, meaning, context }, index) =>
				[
					`${index + 1}. ${JSON.stringify(term)}`,
					context && `from ${JSON.stringify(context)}`,
					meaning && `they say it means ${JSON.stringify(meaning)}`
				]
					.filter(Boolean)
					.join(', ')
			)
			.join('\n')}`
	]
		.filter(Boolean)
		.join('\n\n');
}

/** Which topics, by how much the path decides. */
const topics = (guidance: Guidance, level: Level) =>
	({
		none: `- two about their interests, each about another side of them, or about everyday life if none are known,
- two from situations in which somebody at level ${level} is still short of words,
- one that would help with something they get wrong or are working on,
- one for something that happens to everybody sooner or later and that no course prepares for, such as a cancelled flight, a pay rise or a break-up.`,
		some: `- first two for the unit they are on: words one needs to do what it is for,
- one for what comes after it, or for what is worth coming back to,
- one about one of their interests, or about everyday life if none are known,
- one that would help with something they get wrong or are working on,
- one for something that happens to everybody sooner or later and that no course prepares for, such as a cancelled flight, a pay rise or a break-up.`,
		all: `- first three for the unit they are on: words one needs to do what it is for, the most basic ones first,
- then two for the units after it, in their order,
- one about one of their interests, with the words one needs there first, or for another unit after it if none are known.`
	})[guidance];

export function topicsPrompt(learner: Learner, guidance: Guidance) {
	const { learning, level } = learner;
	return `You suggest topics from which a ${learning.name} learner at level ${level} (CEFR) can learn new words. You get what is known about them and the topics they have already learned from.

Write six topics, one to five words each, in ${explainedIn(learner).name}, starting with a capital letter and worded the way people say it:
${topics(guidance, level)}
Each is a place, a job to do, a moment one gets into or, from B2 on, something people argue about, and never a chapter of a textbook for an easier level: "At the vegetable stall", not "Food". Twenty words cover it well, and it has twenty of its own, so nothing about grammar and no single phrase. No two that share half of their words, and none that repeats a topic they already have.

${notTheOwner(learner)}`;
}
