/** The signed-in user. The hook in hooks.server.ts makes sure there is one in the (app) group. */
export function requireUser(locals: App.Locals) {
	if (!locals.user) throw new Error('This route is outside of the (app) group');
	return locals.user;
}
