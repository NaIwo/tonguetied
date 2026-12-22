import { DrizzleQueryError } from 'drizzle-orm/errors';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { closeDb, migrate } from '#lib/server/db.ts';
import {
	clearSessionCookie,
	readSessionCookie,
	setSessionCookie,
	validateSession
} from '#lib/server/session.ts';

export const init: ServerInit = async () => {
	await migrate();
	// Open database connections would otherwise keep the process alive until it is killed.
	process.on('sveltekit:shutdown', closeDb);
};

export const handleError: HandleServerError = ({ error, event, kind }) => {
	if (kind !== 'unknown') return;
	// Drizzle puts the query parameters, including password hashes, in its error message.
	const cause = error instanceof DrizzleQueryError ? error.cause : error;
	const details = cause instanceof Error ? (cause.stack ?? cause.message) : 'Unknown error';
	console.error(`${event.request.method} ${event.route.id}: ${details}`);
};

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	event.locals.sessionId = null;

	const token = readSessionCookie(event.cookies);
	if (token) {
		const session = await validateSession(token);
		if (session) {
			event.locals.user = session.user;
			event.locals.sessionId = session.sessionId;
			if (session.renewedUntil)
				setSessionCookie(event.cookies, event.url, token, session.renewedUntil);
		} else {
			clearSessionCookie(event.cookies, event.url);
		}
	}

	const response = await resolve(event);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'same-origin');
	response.headers.set('Permissions-Policy', 'camera=(), geolocation=(), microphone=()');
	// Pages depend on who is signed in, so nothing may keep a copy.
	response.headers.set('Cache-Control', 'no-store');
	return response;
};
