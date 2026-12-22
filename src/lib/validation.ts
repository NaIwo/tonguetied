export const USERNAME_MIN = 3;
export const USERNAME_MAX = 24;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
export const NAME_MAX = 40;
export const INTERESTS_MAX = 1000;
export const MESSAGE_MAX = 2000;

export const DEFAULT_TEACHER_MODEL = 'opus';
export const DEFAULT_HELPER_MODEL = 'sonnet';

/** No letter has that many. Putting a long row of marks in order takes minutes. */
export const MARKS = /(\p{M}{10})\p{M}+/gu;

export const normalizeUsername = (value: string) =>
	value.replace(MARKS, '$1').normalize('NFKC').trim();
export const usernameKey = (value: string) => normalizeUsername(value).toLowerCase();
export const normalizeName = (value: string) =>
	value.replace(MARKS, '$1').normalize('NFC').replace(/\s+/g, ' ').trim();

// Characters that render as nothing, so two names could look the same.
const INVISIBLE = /\p{Default_Ignorable_Code_Point}/u;

// Counts code points, so a simple emoji is one character and not two.
const length = (value: string) => [...value].length;

export function usernameError(username: string) {
	if (!username) return 'Enter a username.';
	if (length(username) < USERNAME_MIN) return `Use at least ${USERNAME_MIN} characters.`;
	if (length(username) > USERNAME_MAX) return `Use at most ${USERNAME_MAX} characters.`;
	if (!/^[\p{L}\p{M}\p{N}._-]+$/u.test(username) || INVISIBLE.test(username))
		return 'Use only letters, digits, dots, hyphens and underscores.';
	if (!/^[\p{L}\p{N}]/u.test(username)) return 'Start with a letter or a digit.';
}

export function passwordError(password: string, username: string) {
	if (!password) return 'Enter a password.';
	if (length(password) < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
	if (length(password) > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`;
	if (usernameKey(password) === usernameKey(username))
		return 'The password cannot be the same as the username.';
}

export function nameError(name: string) {
	if (!name) return 'Enter a name.';
	if (length(name) > NAME_MAX) return `Use at most ${NAME_MAX} characters.`;
	if (!/[^\s\p{M}\p{C}]/u.test(name.replace(new RegExp(INVISIBLE, 'gu'), '')))
		return 'Enter a name.';
	if (/[\p{Cc}\p{Cf}]/u.test(name.replace(/\u200d/g, ''))) return 'The name contains characters that cannot be used.';
}

/** Claude Code gets the name as a command-line argument, so it must not look like an option. */
export function modelError(model: string) {
	if (!model) return 'Enter a model.';
	if (!/^[a-z0-9][a-z0-9.:@/_[\]-]{0,99}$/i.test(model)) return 'This is not a model name.';
}

/** For longer text, such as a message. `what` completes "Enter …". */
export function textError(text: string, max: number, what: string) {
	if (!text.trim()) return `Enter ${what}.`;
	if (length(text) > max) return `Use at most ${max} characters.`;
}

/**
 * Reads a text field from a form. A missing field, an uploaded file and text with a NUL byte
 * (which Postgres cannot store) count as empty.
 */
export function field(data: FormData, name: string) {
	const value = data.get(name);
	return typeof value === 'string' && !value.includes('\0') ? value : '';
}
