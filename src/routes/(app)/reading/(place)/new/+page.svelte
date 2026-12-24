<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import Sheet from '#lib/components/Sheet.svelte';
	import TextSize from '#lib/components/TextSize.svelte';
	import Topic from '#lib/components/Topic.svelte';
	import { describeTime } from '#lib/making.ts';
	import { ABOUT_MAX, LENGTHS } from '#lib/reading.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const { idea, unit } = $derived(data);
	/** With what is asked for, as an error leads back to this page. */
	const about = $derived(idea ? `idea=${encodeURIComponent(idea.title)}&` : unit ? `unit=${unit.id}&` : '');
	let length = $derived<string>(data.usual.length);
	const takes = $derived(data.takes[Object.keys(LENGTHS).indexOf(length)]);
</script>

<Sheet
	title={idea?.title ?? unit?.title ?? 'Name a topic'}
	titleLang={idea && !idea.isOurs ? data.explainedIn : undefined}
	kicker={idea?.section ?? (unit ? 'Your topic' : undefined)}
	back="/reading"
>
	<Form action="/reading/new?{about}/start">
		{#snippet children(pending)}
			<input type="hidden" name="remember" value="yes" />
			{#if idea}
				<input type="hidden" name="idea" value={idea.title} />
				<input type="hidden" name="kind" value={idea.kind} />
				<input type="hidden" name="drawing" value={idea.drawing} />
			{:else if unit}
				<input type="hidden" name="unit" value={unit.id} />
				<p>{unit.goal}</p>
			{:else}
				<input type="hidden" name="of" value="topic" />
				<Topic
					label="What do you want to read about?"
					value={form?.about ?? data.about}
					error={form?.aboutError}
					max={ABOUT_MAX}
					ideas={data.examples}
				/>
			{/if}

			<TextSize level={data.level} grown={data.grown} usual={data.usual} onpick={(value) => (length = value)} />

			<div class="foot">
				{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
				<button class="button wide">{pending ? 'Starting…' : 'Write it for me'}</button>
				{#if takes}<p class="muted">Takes {describeTime(takes)}.</p>{/if}
			</div>
		{/snippet}
	</Form>
</Sheet>
