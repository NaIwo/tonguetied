import { DrizzleQueryError } from 'drizzle-orm/errors';

/** An error as text for the log, without anything a user has typed. */
export function describeError(error: unknown) {
	// Drizzle puts the query parameters, including password hashes, in its error message.
	const cause = error instanceof DrizzleQueryError ? error.cause : error;
	return cause instanceof Error ? (cause.stack ?? cause.message) : 'Unknown error';
}
