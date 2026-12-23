<script lang="ts">
	import Choices from '#lib/components/Choices.svelte';
	import Face from '#lib/components/Face.svelte';
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import { isTeacherStyle, TEACHER_STYLE_NAMES, TEACHER_STYLES } from '#lib/teacher-styles.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const styles = TEACHER_STYLES.map((style) => ({ value: style, ...TEACHER_STYLE_NAMES[style] }));
</script>

<svelte:head>
	<title>Teacher – Tonguetied</title>
</svelte:head>

<Page title="Teacher" back={{ href: '/settings', name: 'Settings' }} narrow>
	<Form keepLatest>
		{#snippet children(_pending, choice)}
			{#if form?.problem}<p class="error" role="alert">{form.problem}</p>{/if}
			<Choices name="style" options={styles} chosen={choice ?? data.style}>
				{#snippet picture(value)}
					{#if isTeacherStyle(value)}<Face character={value} />{/if}
				{/snippet}
			</Choices>
		{/snippet}
	</Form>
</Page>
