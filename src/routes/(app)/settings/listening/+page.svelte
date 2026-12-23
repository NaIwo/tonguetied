<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import Save from '#lib/components/Save.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import Speak from '#lib/components/Speak.svelte';
	import { SPEEDS, speedName } from '#lib/speech.ts';
	import { player } from '#lib/voice.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** Something to try the speed on. */
	const SAMPLES: Record<string, string> = {
		en: 'Take the second street on the left and go straight on.',
		es: 'Toma la segunda calle a la izquierda y sigue todo recto.',
		de: 'Nimm die zweite Straße links und geh dann geradeaus.',
		fr: 'Prends la deuxième rue à gauche et continue tout droit.',
		it: 'Prendi la seconda strada a sinistra e vai sempre dritto.'
	};
	const lang = $derived(data.learning.code);
	const sample = $derived(SAMPLES[lang] ?? data.learning.greeting);
</script>

<svelte:head>
	<title>Listening – Tonguetied</title>
</svelte:head>

<Page title="Listening" back={{ href: '/settings', name: 'Settings' }} narrow>
	<Form>
		{#snippet children(pending)}
			{#if form?.problem}<p class="error" role="alert">{form.problem}</p>{/if}
			<Segments
				name="speed"
				label="Speed"
				options={SPEEDS.map((speed) => [String(speed), speedName(speed)])}
				value={String(data.speed)}
				onpick={(speed) => (player.speed = Number(speed))}
			/>
			<p class="panel sample">
				<span {lang} dir="auto">{sample}</span>
				<Speak text={sample} language={lang} />
			</p>
			<Save label="Save" {pending} saved={form?.saved} />
		{/snippet}
	</Form>
	<p class="muted">
		{#if data.voice.isUp}
			The voices are made by a machine on this server.
		{:else}
			The voices of this server are not running. Until they are, your browser reads aloud if it can.
		{/if}
	</p>
</Page>

<style>
	.sample {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
</style>
