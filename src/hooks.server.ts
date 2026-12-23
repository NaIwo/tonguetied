import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { stopClaude } from '#lib/server/claude.ts';
import { keepClean } from '#lib/server/clean-up.ts';
import { closeDb, migrate } from '#lib/server/db.ts';
import { describeError } from '#lib/server/log.ts';
import {
	clearSessionCookie,
	readSessionCookie,
	setSessionCookie,
	validateSession
} from '#lib/server/session.ts';
import { uploadMax } from '#lib/server/uploads.ts';
import { keepUsage } from '#lib/server/usage.ts';
import { isLocalUp } from '#lib/server/voice/local.ts';

export const init: ServerInit = async () => {
	await migrate();
	keepUsage();
	keepClean();
	// The answer is there when the first page needs it.
	isLocalUp();
	// Open database connections would otherwise keep the process alive until it is killed.
	process.on('sveltekit:shutdown', closeDb);
	// Replies in progress keep pages connected, and the server waits for those before it stops.
	process.on('SIGTERM', stopClaude);
	process.on('SIGINT', stopClaude);
};

export const handleError: HandleServerError = ({ error, event, kind }) => {
	if (kind !== 'unknown') return;
	console.error(`${event.request.method} ${event.route.id}: ${describeError(error)}`);
};

const KB = 1024;
/** Taking a plain form apart gets slower and slower with its length, a form with files does not. */
const BODY_MAX = { files: 512 * KB, plain: 128 * KB, stranger: 32 * KB };

function limitBody(event: RequestEvent) {
	const { request, locals } = event;
	if (!request.body) return;
	const hasFiles = /^multipart\/form-data\b/i.test(request.headers.get('content-type') ?? '');
	const length = request.headers.get('content-length');
	if (length === null) error(411, 'Length Required');
	const max = !locals.user
		? BODY_MAX.stranger
		: hasFiles
			? (uploadMax(event) ?? BODY_MAX.files)
			: BODY_MAX.plain;
	if (Number(length) > max) error(413, 'That is too much at once.');
}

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

	// Every page, action and endpoint in this group is for signed-in users only.
	if (event.route.id?.startsWith('/(app)') && !event.locals.user) redirect(303, '/login');
	limitBody(event);

	const response = await resolve(event);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'same-origin');
	response.headers.set('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
	// Pages depend on who is signed in, so nothing may keep a copy. Only sounds are always the same.
	if (response.headers.get('Content-Type') !== 'audio/mpeg')
		response.headers.set('Cache-Control', 'no-store');
	return response;
};
