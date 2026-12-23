<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import Save from '#lib/components/Save.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import { MODE_NAMES, PRACTICE_KINDS, ROUND_LENGTHS } from '#lib/exercises/types.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const settings = $derived(data.settings);
</script>

<svelte:head>
	<title>Practice – Tonguetied</title>
</svelte:head>

<Page title="Practice" back={{ href: '/settings', name: 'Settings' }} narrow>
	<div class="panel">
		<Form>
			{#snippet children(pending)}
				<Segments name="mode" label="Answers" options={MODE_NAMES} value={settings.answerMode} />
				<Segments
					name="length"
					label="Exercises in a round"
					options={ROUND_LENGTHS.map((length) => [String(length), String(length)] as const)}
					value={String(settings.roundLength)}
				/>
				<label class="check">
					<input type="checkbox" name="accents" checked={settings.strictAccents} />
					A missing accent is a mistake
				</label>
				<fieldset>
					<legend>Kinds</legend>
					{#each PRACTICE_KINDS as { kind, name } (kind)}
						<label class="check">
							<input
								type="checkbox"
								name="kind"
								value={kind}
								checked={!settings.unwantedKinds.includes(kind)}
							/>
							{name}
						</label>
					{/each}
				</fieldset>
				{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
				<Save label="Save" {pending} saved={form?.saved} />
			{/snippet}
		</Form>
	</div>
</Page>
