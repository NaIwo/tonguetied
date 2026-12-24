<script lang="ts">
	import Form from '#lib/components/Form.svelte';
	import GoesAndStays from '#lib/components/GoesAndStays.svelte';
	import Page from '#lib/components/Page.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const title = 'Start the path again';
</script>

<svelte:head>
	<title>{title} – Tonguetied</title>
</svelte:head>

<Page {title} back={{ href: '/settings/start-over', name: 'Start over' }} narrow>
	<section class="panel" aria-label={title}>
		<p>You go back to the first topic of {data.level}, “{data.first}”.</p>
		<GoesAndStays goes={data.path} stays={[...data.things, data.level === 'A1' ? 'Your level and your mistakes' : 'Your mistakes']} />
		<Form>
			{#snippet children(pending, choice)}
				<input type="hidden" name="language" value={data.language} />
				<div class="buttons">
					<button class="button" name="level" value={data.level}>
						{pending && choice === data.level ? 'Starting…' : `Start ${data.level} again`}
					</button>
					{#if data.level !== 'A1'}
						<button class="button quiet" name="level" value="A1">
							{pending && choice === 'A1' ? 'Starting…' : 'Go back to A1'}
						</button>
					{/if}
				</div>
			{/snippet}
		</Form>
	</section>
</Page>
