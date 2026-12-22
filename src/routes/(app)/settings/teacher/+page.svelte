<script lang="ts">
	import Choices from '#lib/components/Choices.svelte';
	import Face from '#lib/components/Face.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Save from '#lib/components/Save.svelte';
	import { isTeacherStyle, TEACHER_STYLE_NAMES, TEACHER_STYLES } from '#lib/teacher-styles.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const settings = $derived(data.settings);
	const styles = TEACHER_STYLES.map((style) => ({ value: style, ...TEACHER_STYLE_NAMES[style] }));
</script>

<svelte:head>
	<title>Teacher settings – Tonguetied</title>
</svelte:head>

<section class="wide" aria-labelledby="style-title">
	<h2 id="style-title">Character</h2>
	<Form action="?/style" keepLatest>
		{#snippet children(_pending, choice)}
			{#if form?.styleError}<p class="error" role="alert">{form.styleError}</p>{/if}
			<Choices name="style" options={styles} chosen={choice ?? settings.teacherStyle}>
				{#snippet picture(value)}
					{#if isTeacherStyle(value)}<Face character={value} />{/if}
				{/snippet}
			</Choices>
		{/snippet}
	</Form>
</section>

<section aria-labelledby="models-title">
	<h2 id="models-title">Claude models</h2>
	<Form action="?/models">
		{#snippet children(pending)}
			<Field
				name="teacher"
				label="Lessons"
				value={form?.teacher ?? settings.teacherModel}
				error={form?.teacherError}
				autocomplete="off"
				autocapitalize="none"
				spellcheck="false"
			/>
			<Field
				name="helper"
				label="Greetings and reviews"
				hint="opus, sonnet, haiku, fable or a full model name."
				value={form?.helper ?? settings.helperModel}
				error={form?.helperError}
				autocomplete="off"
				autocapitalize="none"
				spellcheck="false"
			/>
			<Save label="Save models" {pending} saved={form?.modelsSaved} />
		{/snippet}
	</Form>
</section>

<style>
	.error {
		margin: 0;
		color: var(--error);
		font-weight: 600;
	}
</style>
