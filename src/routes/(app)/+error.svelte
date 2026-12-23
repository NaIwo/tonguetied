<script lang="ts">
	import { page } from '$app/state';
	import Page from '#lib/components/Page.svelte';

	const message = $derived(page.status === 404 ? 'Page not found' : 'Something broke');
</script>

<svelte:head>
	<title>{message} – Tonguetied</title>
</svelte:head>

<Page title={message}>
	<div><a class="button" href="/today">Today</a></div>
</Page>
