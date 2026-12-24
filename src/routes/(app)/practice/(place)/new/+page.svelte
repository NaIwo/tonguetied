<script lang="ts">
	import { countExercises } from '#lib/begun.ts';
	import Form from '#lib/components/Form.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import Sheet from '#lib/components/Sheet.svelte';
	import Topic from '#lib/components/Topic.svelte';
	import { ABOUT_MAX, minutesFor, MODE_NAMES, ROUND_LENGTHS } from '#lib/exercises/types.ts';
	import { describeTime } from '#lib/making.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const TITLES = { mistakes: 'Your mistakes', words: 'Your words', topic: 'A topic or a rule' };
	const title = $derived(data.kind?.name ?? (data.of ? TITLES[data.of] : ''));
	/** With what is asked for, as an error leads back to this page. */
	const action = $derived(`/practice/new?${data.kind ? `kind=${data.kind.kind}` : `about=${data.of}`}&/start`);

	let length = $derived(data.length);
	const takes = $derived(data.takes?.[ROUND_LENGTHS.findIndex((one) => one === length)]);
	const rest = $derived(data.topic ? `about ${data.topic.title}` : 'a bit of everything');
</script>

<Sheet {title} back="/practice">
	<Form {action}>
		{#snippet children(pending)}
			{#if data.kind}<input type="hidden" name="kind" value={data.kind.kind} />{/if}
			{#if data.of}<input type="hidden" name="of" value={data.of} />{/if}

			{#if data.of === 'mistakes'}
				<div class="lately">
					<h3>Lately you got these wrong</h3>
					<ul lang={data.learning}>
						{#each data.wrong as { wrong, right } (wrong + right)}
							<li dir="auto"><s><span class="visually-hidden">Wrong:</span> {wrong}</s> <b><span class="visually-hidden">Right:</span> {right}</b></li>
						{/each}
					</ul>
					{#if data.most < length}<p class="muted">The rest is {rest}.</p>{/if}
				</div>
			{:else if data.of === 'topic'}
				<Topic
					label="Name a topic or a rule"
					value={form?.about}
					error={form?.aboutError}
					max={ABOUT_MAX}
					ideas={data.ideas}
				/>
			{:else if data.kind && data.kind.kind !== 'aloud' && data.topic}
				<p>{data.kind.about}. It is about your topic, {data.topic.title}.</p>
			{:else if data.kind}
				<p>{data.kind.about}.</p>
			{/if}

			<Segments
				name="length"
				label="How many exercises?"
				options={ROUND_LENGTHS.map((one) => [String(one), String(one), `${minutesFor(one)} min`] as const)}
				value={String(length)}
				onpick={(value) => (length = Number(value))}
				wide
			/>
			{#if data.canType}
				<Segments name="mode" label="How do you want to answer?" options={MODE_NAMES} value={data.mode} wide />
			{/if}

			<div class="foot">
				{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
				<button class="button wide">
					{pending ? 'Starting…' : `${takes ? 'Make' : 'Start'} ${countExercises(length)}`}
				</button>
				{#if takes}<p class="muted">Takes {describeTime(takes)}.</p>{/if}
			</div>
		{/snippet}
	</Form>
</Sheet>

<style>
	.lately,
	.lately ul {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}

	.lately ul {
		gap: 0.35rem;
		overflow-wrap: anywhere;
	}

	h3 {
		font: 650 1rem / 1.4 var(--body);
	}

	s {
		color: var(--muted);
	}
</style>
