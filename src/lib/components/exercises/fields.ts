// The fields of an answer, whatever the exercise: all of them are called `answer` or `answer0`,
// `answer1` and so on, see `readAnswer`.

/** The first part of an answer that is still empty, by the name of its field. Null when none is. */
export function firstEmpty(names: Iterable<string>, given: Iterable<[string, FormDataEntryValue]>) {
	const filled = new Set([...given].flatMap(([name, value]) => (String(value).trim() ? [name] : [])));
	return [...names].find((name) => /^answer\d*$/.test(name) && !filled.has(name)) ?? null;
}

const namesIn = (form: HTMLFormElement) =>
	[...form.elements].map((element) => element.getAttribute('name') ?? '');
export const missingIn = (form: HTMLFormElement) => firstEmpty(namesIn(form), new FormData(form));

/** Goes to where a part of the answer is given. */
export function goTo(form: HTMLFormElement, name: string) {
	const field = form.querySelector<HTMLElement>(`[name="${name}"]:not([type="hidden"])`);
	// Tiles are not fields; the one that is empty says so itself.
	(field ?? form.querySelector<HTMLElement>(`[data-part="${name}"], [data-key]:enabled`))?.focus();
}

export const isWritten = (target: unknown): target is HTMLInputElement | HTMLTextAreaElement =>
	target instanceof HTMLTextAreaElement ||
	(target instanceof HTMLInputElement && target.type === 'text');

/** The next field to write in that is empty, after this one. */
export function nextEmpty(field: HTMLInputElement | HTMLTextAreaElement) {
	const fields = [...(field.form?.elements ?? [])].filter(isWritten);
	return fields.slice(fields.indexOf(field) + 1).find(({ value }) => !value.trim());
}

/** On a phone this would open the keyboard over the question. */
export function focusOnComputer(field: HTMLElement) {
	if (matchMedia('(pointer: fine)').matches) field.focus({ preventScroll: true });
}
