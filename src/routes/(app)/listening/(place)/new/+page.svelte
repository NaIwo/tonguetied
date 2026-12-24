<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import Sheet from '#lib/components/Sheet.svelte';
	import Topic from '#lib/components/Topic.svelte';
	import { ABOUT_MAX } from '#lib/exercises/types.ts';
	import { CLIP_LENGTHS, FORMS } from '#lib/listening.ts';
	import { describeTime } from '#lib/making.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** With what is asked for, as an error leads back to this page. */
	const action = $derived(`/listening/new?${data.form ? `form=${data.form}` : 'about=topic'}&/start`);
	let length = $derived<number>(data.length);
	const NAMES = ['Short', 'Medium', 'Long'];
	const lengths = $derived(
		CLIP_LENGTHS.map((one, index) =>
			data.words
				? ([String(one), NAMES[index] ?? '', `${data.words[index]} words`] as const)
				: ([String(one), `${one} min`] as const)
		)
	);
	const takes = $derived(data.takes[CLIP_LENGTHS.findIndex((one) => one === length)] ?? 0);
</script>

<Sheet title={data.form ? FORMS[data.form].name : 'You name it'} back="/listening">
	<Form {action}>
		{#snippet children(pending)}
			{#if data.form}
				<input type="hidden" name="form" value={data.form} />
				{#if data.topic}<p>It is about your topic, {data.topic.title}.</p>{/if}
			{:else}
				<input type="hidden" name="of" value="topic" />
				<Topic
					label="What should it be about?"
					value={form?.about}
					error={form?.aboutError}
					max={ABOUT_MAX}
					ideas={data.ideas}
				/>
			{/if}
			<Segments
				name="length"
				label="How long?"
				options={lengths}
				value={String(length)}
				onpick={(value) => (length = Number(value))}
				wide
			/>
			<div class="foot">
				{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
				<button class="button wide">{pending ? 'Starting…' : 'Make it'}</button>
				<p class="muted">Takes {describeTime(takes)}. You can listen before it is finished.</p>
			</div>
		{/snippet}
	</Form>
</Sheet>
