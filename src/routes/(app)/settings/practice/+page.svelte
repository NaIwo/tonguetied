<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import { MODE_NAMES, ROUND_LENGTHS, type ExerciseKind } from '#lib/exercises/types.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const settings = $derived(data.settings);
</script>

<svelte:head>
	<title>Practice – Tonguetied</title>
</svelte:head>

<Page title="Practice" back={{ href: '/settings', name: 'Settings' }} narrow>
	<div class="panel">
		<Form saves saved={form?.saved}>
			{#snippet children()}
				<div id="length">
					<Segments
						name="length"
						label="Exercises at once"
						options={ROUND_LENGTHS.map((length) => [String(length), String(length)] as const)}
						value={String(settings.roundLength)}
					/>
				</div>
				<div id="mode">
					<Segments name="mode" label="Answer by" options={MODE_NAMES} value={settings.answerMode} />
				</div>
				<label class="check">
					<input type="checkbox" name="accents" checked={settings.strictAccents} />
					A missing accent is a mistake
				</label>
				{@render choose('kinds', 'Kinds of exercises', data.kinds)}
				{@render choose('after', 'After a recording, besides questions', data.listening)}
				{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
			{/snippet}
		</Form>
	</div>
</Page>

{#snippet choose(id: string, title: string, kinds: readonly { kind: ExerciseKind; name: string }[])}
	<fieldset {id}>
		<legend>{title}</legend>
		{#each kinds as { kind, name } (kind)}
			<label class="check">
				<input type="checkbox" name="kind" value={kind} checked={!settings.unwantedKinds.includes(kind)} />
				{name}
			</label>
		{/each}
	</fieldset>
{/snippet}
