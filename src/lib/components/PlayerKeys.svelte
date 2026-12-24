<script lang="ts">
	// What a player does without its buttons: the keys on the page, headphones and a locked phone.
	import type { Tape } from '#lib/tape.svelte.ts';

	type Props = {
		tape: Tape;
		/** What is played, for the screen of a locked phone. */
		title: string;
		/** It waits until its button is pressed. */
		isResting?: boolean;
	};
	let { tape, title, isResting = false }: Props = $props();

	/** On the page itself, the keys do what they do in every player. */
	function onkeydown(event: KeyboardEvent) {
		const { key, target } = event;
		if (isResting || event.defaultPrevented) return;
		if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
		if (target instanceof Element && target.closest('input, textarea, button, a, summary, select, [role=button]'))
			return;
		const action = { ' ': 'toggle', ArrowLeft: 'back', ArrowRight: 'forward' } as const;
		if (!(key in action)) return;
		event.preventDefault();
		if (!event.repeat) tape[action[key as keyof typeof action]]();
	}

	/** Headphones, the keyboard's own keys and a locked phone. */
	const KEYS = {
		play: () => tape.isOn || tape.toggle(),
		pause: () => tape.pause(),
		previoustrack: () => tape.back(),
		nexttrack: () => tape.forward()
	};
	$effect(() => {
		if (isResting || tape.state === 'idle' || !('mediaSession' in navigator)) return;
		const session = navigator.mediaSession;
		session.metadata = new MediaMetadata({ title, artist: 'Tonguetied' });
		for (const [key, handle] of Object.entries(KEYS)) session.setActionHandler(key as keyof typeof KEYS, handle);
		return () => {
			session.metadata = null;
			session.playbackState = 'none';
			for (const key of Object.keys(KEYS)) session.setActionHandler(key as keyof typeof KEYS, null);
		};
	});
	$effect(() => {
		if ('mediaSession' in navigator && tape.state !== 'idle')
			navigator.mediaSession.playbackState = tape.isOn ? 'playing' : 'paused';
	});
</script>

<svelte:window {onkeydown} />
