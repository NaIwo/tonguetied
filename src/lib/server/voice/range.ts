/** Answers with a whole file, or with the part of it that was asked for. iPhones play nothing else. */
export function partOf(file: Buffer, request: Request, tag: string, headers: Record<string, string>) {
	const etag = `"${tag}"`;
	const all = { ...headers, ETag: etag, 'Accept-Ranges': 'bytes' };
	if (request.headers.get('if-none-match')?.includes(etag))
		return new Response(null, { status: 304, headers: all });

	const answer = (body: Buffer, status: number, more: Record<string, string> = {}) =>
		new Response(body as Uint8Array<ArrayBuffer>, {
			status,
			headers: { ...all, ...more, 'Content-Length': String(body.length) }
		});
	const [, from = '', to = ''] = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '') ?? [];
	const isSame = (request.headers.get('if-range') ?? etag) === etag;
	if ((!from && !to) || !isSame) return answer(file, 200);

	// Without a beginning it is the last so many bytes.
	const start = from ? Number(from) : Math.max(0, file.length - Number(to));
	const end = from && to ? Math.min(Number(to), file.length - 1) : file.length - 1;
	if (start > end)
		return new Response(null, {
			status: 416,
			headers: { ...all, 'Content-Range': `bytes */${file.length}` }
		});
	return answer(file.subarray(start, end + 1), 206, {
		'Content-Range': `bytes ${start}-${end}/${file.length}`
	});
}
