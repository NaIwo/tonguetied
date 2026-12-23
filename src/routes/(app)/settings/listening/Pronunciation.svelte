<script lang="ts">
	import Connected from '#lib/components/Connected.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import Save from '#lib/components/Save.svelte';
	import Segments from '#lib/components/Segments.svelte';
	import { BUILT_IN } from '#lib/natural.ts';
	import {
		AZURE_REGIONS,
		PRONUNCIATION_LIMIT_MAX,
		PRONUNCIATION_PROBLEMS,
		type JudgeName
	} from '#lib/pronunciation.ts';
	import type { PageProps } from './$types';

	let { data, form }: Pick<PageProps, 'data' | 'form'> = $props();
	const { judge, azure, hasLocal, minutes, monthLimit, problem } = $derived(data.pronunciation);
	const hasAzure = $derived(Boolean(azure && !azure.isLost));

	const judges = $derived<[JudgeName, string][]>([
		['off', 'Off'],
		...(hasLocal ? [['local', BUILT_IN] as [JudgeName, string]] : []),
		...(hasAzure ? [['azure', 'Azure'] as [JudgeName, string]] : [])
	]);
	const id = $props.id();
</script>

{#snippet keyForm(label: string)}
	<div>
		<a class="link" href="https://portal.azure.com" target="_blank" rel="noreferrer">Azure portal</a>
		<ol>
			<li>
				Search for “Speech” and create one with the pricing tier Free F0, which has 5 hours a month.
			</li>
			<li>Copy a key and the region from “Keys and Endpoint”.</li>
		</ol>
	</div>
	<Form action="?/connectAzure" reset>
		{#snippet children(pending)}
			<div class="region">
				<label for="{id}-region">Region</label>
				<select id="{id}-region" name="region" required>
					{#each Object.entries(AZURE_REGIONS) as [region, name] (region)}
						<option value={region} selected={region === (form?.region ?? azure?.region ?? 'westeurope')}>
							{name}
						</option>
					{/each}
				</select>
			</div>
			<Field
				name="azureKey"
				type="password"
				label="Azure key"
				error={form?.azureError}
				autocomplete="off"
				autocapitalize="none"
				spellcheck="false"
			/>
			<Save {label} busy="Checking…" {pending} saved={form?.azureConnected} />
		{/snippet}
	</Form>
{/snippet}

<section class="panel" aria-labelledby="pronunciation-title">
	<h2 id="pronunciation-title" tabindex="-1" data-next={!hasAzure || undefined}>Pronunciation</h2>
	{#if judges.length > 1}
		{#if hasAzure && problem !== 'key'}<Connected>Connected to Azure</Connected>{/if}
		{#if problem && judge === 'azure'}<p class="error">{PRONUNCIATION_PROBLEMS[problem]}</p>{/if}
		<Form action="?/judge" saves saved={form?.judgeSaved}>
			{#snippet children()}
				{#if form?.judgeError}<p class="error" role="alert">{form.judgeError}</p>{/if}
				<Segments name="judge" label="Who listens" options={judges} value={judge} />
			{/snippet}
		</Form>
		{#if judge === 'azure'}
			<Form action="?/judge">
				{#snippet children(pending)}
					<input type="hidden" name="judge" value="azure" />
					<Field
						name="minutes"
						type="number"
						label="Limit in minutes a month"
						hint="{minutes} so far."
						error={form?.minutesError}
						value={monthLimit}
						min="1"
						max={PRONUNCIATION_LIMIT_MAX}
						inputmode="numeric"
					/>
					<Save label="Save" {pending} saved={form?.minutesSaved} />
				{/snippet}
			</Form>
		{/if}
	{/if}
	{#if hasAzure}
		<details open={Boolean(form?.azureError) || problem === 'key'}>
			<summary class="link">Use another key</summary>
			<div class="more">{@render keyForm('Replace')}</div>
		</details>
		<details>
			<summary class="link">Remove the key</summary>
			<div class="more">
				<Form action="?/removeAzure">
					{#snippet children()}<button class="button danger">Remove for good</button>{/snippet}
				</Form>
			</div>
		</details>
	{:else if azure}
		<p class="error">The key cannot be read any more. Enter it again.</p>
		{@render keyForm('Connect')}
	{:else}
		<details open={Boolean(form?.azureError)}>
			<summary class="link">Have Azure listen, with a key of your own</summary>
			<div class="more">{@render keyForm('Connect')}</div>
		</details>
	{/if}
	<p class="muted">With Azure, your recordings go to Microsoft, which says it does not keep them.</p>
</section>

<style>
	.more {
		display: grid;
		gap: 1.1rem;
		padding-block: 0.4rem 0.75rem;
	}

	ol {
		display: grid;
		gap: 0.4rem;
		margin: 0;
		padding: 0;
	}

	.region {
		display: grid;
		gap: 0.45rem;
	}

	.region label {
		font-weight: 650;
	}

	.button {
		justify-self: start;
	}
</style>
