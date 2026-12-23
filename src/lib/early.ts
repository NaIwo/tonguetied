// A page can be seen and used before its script has come, for seconds on a slow phone. When the script
// takes over it puts back what somebody has picked by then, and nobody hears of it. So the root layout
// takes it back itself just before that, and does it once more right after, as if they had done it now.

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
/** `undo` makes it what the server has sent. `redo` says whether that is something to tell the page. */
type Done = { element: Control; undo: () => void; redo: () => boolean };

function doneTo(element: Control): Done | null {
	if (element instanceof HTMLSelectElement) {
		const options = [...element.options];
		const { selectedIndex } = element;
		const first = Math.max(0, options.findLastIndex((one) => one.defaultSelected));
		const pick = (index: number) => () => ((element.selectedIndex = index), true);
		return selectedIndex === first ? null : { element, undo: pick(first), redo: pick(selectedIndex) };
	}
	const { type, value, defaultValue } = element;
	// Fields for files look after themselves, see FilePicker.svelte.
	if (type === 'hidden' || type === 'file') return null;
	if (element instanceof HTMLInputElement && (type === 'radio' || type === 'checkbox')) {
		const { checked, defaultChecked } = element;
		const set = (to: boolean) => () => {
			element.checked = to;
			// One of several is only told of when it is picked.
			return to || type === 'checkbox';
		};
		return checked === defaultChecked ? null : { element, undo: set(defaultChecked), redo: set(checked) };
	}
	if (value === defaultValue) return null;
	// Null where there is no cursor, such as in a field for numbers.
	const { selectionStart, selectionEnd } = element;
	const redo = () => {
		element.value = value;
		if (selectionStart !== null) element.setSelectionRange(selectionStart, selectionEnd);
		return true;
	};
	return { element, undo: () => (element.value = defaultValue), redo };
}

/** Takes back what was picked, written or opened so far. Returns what does it again. */
export function takeBackEarly() {
	const all = [...document.querySelectorAll<Control>('input, textarea, select')].flatMap((one) => doneTo(one) ?? []);
	for (const { undo } of all) undo();
	const opened = [...document.querySelectorAll('details')].filter(({ open }) => open);
	return () => {
		for (const one of opened) one.open = true;
		for (const { element, redo } of all)
			if (element.isConnected && redo())
				for (const name of ['input', 'change']) element.dispatchEvent(new Event(name, { bubbles: true }));
	};
}
