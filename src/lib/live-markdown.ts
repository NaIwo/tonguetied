/** Markdown that is still being written, without the marks that make no sense yet. */
export function settled(text: string) {
	let shown = withoutTableStart(text.trimEnd().replace(/\n\|$/, '')).trimEnd();
	const inBold = () => shown.split('**').length % 2 === 0;
	// Bold that has only just begun, or half of a mark.
	if (inBold() && shown.endsWith('**')) shown = shown.slice(0, -2);
	else if (/(^|[^*])\*$/.test(shown)) shown = shown.slice(0, -1);
	return inBold() ? `${shown.trimEnd()}**` : shown;
}

/** A table is only bars and dashes until its first row, so it waits for that. */
function withoutTableStart(text: string) {
	const lines = text.split('\n');
	const start = lines.findLastIndex((line) => !line.startsWith('|')) + 1;
	return lines.length - start < 3 ? lines.slice(0, start).join('\n') : text;
}
