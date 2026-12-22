import { isIPv6 } from 'node:net';
import { error } from '@sveltejs/kit';

export async function readForm(request: Request) {
	try {
		return await request.formData();
	} catch (cause) {
		// SvelteKit reports an oversized body itself, with its own status.
		if (cause instanceof Error && 'status' in cause) throw cause;
		error(400, 'Bad Request');
	}
}

/**
 * Names the client for rate limiting. One IPv6 customer controls a whole /64 network, so every
 * address in it counts as the same client.
 */
export function clientKey(address: string) {
	const ipv4 = /^::ffff:([\d.]+)$/i.exec(address)?.[1];
	if (ipv4) return ipv4;
	if (!isIPv6(address)) return address;

	const [head = '', tail] = address.toLowerCase().split('::');
	const groups = head ? head.split(':') : [];
	if (tail !== undefined) {
		const end = tail ? tail.split(':') : [];
		while (groups.length + end.length < 8) groups.push('0');
		groups.push(...end);
	}
	return groups
		.slice(0, 4)
		.map((group) => parseInt(group, 16).toString(16))
		.join(':');
}
