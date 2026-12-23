<script lang="ts">
	import Choices from '#lib/components/Choices.svelte';
	import Face from '#lib/components/Face.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import { ALOUD, ALOUD_NAMES, IN_WRITING, IN_WRITING_NAMES } from '#lib/corrections.ts';
	import { isTeacherStyle, TEACHER_STYLE_NAMES, TEACHER_STYLES } from '#lib/teacher-styles.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const styles = TEACHER_STYLES.map((style) => ({ value: style, ...TEACHER_STYLE_NAMES[style] }));

	/** Without JavaScript there is a button. */
	const save = ({ target }: Event) => {
		if (target instanceof HTMLInputElement) target.form?.requestSubmit();
	};
</script>

<svelte:head>
	<title>Teacher – Tonguetied</title>
</svelte:head>

<Page title="Teacher" back={{ href: '/settings', name: 'Settings' }} narrow>
	<Form action="?/style" keepLatest>
		{#snippet children(_pending, choice)}
			{#if form?.problem}<p class="error" role="alert">{form.problem}</p>{/if}
			<Choices name="style" options={styles} chosen={choice ?? data.style}>
				{#snippet picture(value)}
					{#if isTeacherStyle(value)}<Face character={value} />{/if}
				{/snippet}
			</Choices>
		{/snippet}
	</Form>

	<section class="panel" aria-labelledby="corrections-title">
		<h2 id="corrections-title">Corrections</h2>
		<Form action="?/corrections" keepLatest>
			{#snippet children()}
				{#if form?.correctionsProblem}<p class="error" role="alert">{form.correctionsProblem}</p>{/if}
				<div class="choices" onchange={save}>
					<Segments
						name="writing"
						label="In writing"
						hideLabel={!data.voice.canTalk}
						options={IN_WRITING.map((one) => [one, IN_WRITING_NAMES[one]])}
						value={data.corrections.correctsInWriting}
					/>
					{#if data.voice.canTalk}
						<Segments
							name="aloud"
							label="Aloud"
							options={ALOUD.map((one) => [one, ALOUD_NAMES[one]])}
							value={data.corrections.correctsAloud}
						/>
						{#if data.canJudge}
							<Segments
								name="pronunciation"
								label="Pronunciation"
								options={[
									['on', 'On'],
									['off', 'Off']
								]}
								value={data.corrections.correctsPronunciation ? 'on' : 'off'}
							/>
						{/if}
					{/if}
				</div>
				<noscript><button class="button">Save</button></noscript>
				<p class="saved" role="status">{form?.saved ? 'Saved' : ''}</p>
			{/snippet}
		</Form>
	</section>
</Page>

<style>
	.choices {
		display: grid;
		gap: 1.25rem;
	}

	.saved {
		color: var(--success);
		font-weight: 600;
	}

	.saved:empty {
		display: none;
	}
</style>
