<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import Page from '#lib/components/Page.svelte';
	import Speak from '#lib/components/Speak.svelte';
	import { ROLE_NAMES } from '#lib/natural.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const title = $derived(`Add ${/^[AEIOU]/.test(data.learning.name) ? 'an' : 'a'} ${data.learning.name} voice`);
	const problem = $derived(form?.error ?? data.problem);
</script>

<svelte:head>
	<title>{title} – Tonguetied</title>
</svelte:head>

<Page {title} back={{ href: '/settings/listening', name: 'Voices and speed' }} narrow>
	<p>{ROLE_NAMES[data.role]}. The voices people use most in the ElevenLabs library.</p>
	{#if problem}<p class="error" role="alert">{problem}</p>{/if}
	{#if data.voices.length}
		<ul class="rows">
			{#each data.voices as { id, name, about } (id)}
				<li>
					<Speak
						text={name}
						language={data.learning.code}
						model={{ text: '', language: data.learning.code, address: `/voice/library/${id}` }}
					/>
					<p>
						<strong dir="auto">{name}</strong>
						{#if about}<small class="muted" dir="auto">{about}</small>{/if}
					</p>
					<Form>
						{#snippet children(pending)}
							<input type="hidden" name="voice" value={id} />
							<button class="link" aria-label="Add {name}">{pending ? 'Adding…' : 'Add'}</button>
						{/snippet}
					</Form>
				</li>
			{/each}
		</ul>
	{:else if !problem}
		<p>There are no more {data.learning.name} voices like this in the library.</p>
	{/if}
</Page>

<style>
	li {
		display: grid;
		grid-template-columns: 2.75rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.75rem;
		min-height: 3.75rem;
		padding: 0.5rem clamp(1.1rem, 4vw, 1.5rem) 0.5rem 0.75rem;
	}

	/* Without JavaScript there is nothing to listen with. */
	li > p {
		grid-column: 2;
		overflow-wrap: anywhere;
	}

	li > p > small {
		display: block;
	}
</style>
