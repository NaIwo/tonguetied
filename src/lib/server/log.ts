import { DrizzleQueryError } from 'drizzle-orm/errors';

/** An error as text for the log, without anything a user has typed. */
export function describeError(error: unknown) {
	// Drizzle puts the query parameters, including password hashes, in its error message.
	const cause = error instanceof DrizzleQueryError ? error.cause : error;
	if (!(cause instanceof Error)) return 'Unknown error';
	// Postgres quotes what it was given, which must not look like a line of its own.
	const { message, stack } = cause;
	const line = message.replace(/[\0-\x1f\x7f-\x9f\u2028\u2029]+/g, ' ');
	return stack?.includes(message) ? stack.replace(message, () => line) : line;
}
