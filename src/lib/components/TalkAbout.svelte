<script lang="ts">
	// Begins a talk about something they have just finished. Only for those who can talk.
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import type { Topic } from '#lib/server/teacher/topics.ts';
	import { talk } from '#lib/talk.svelte.ts';
	import Form from './Form.svelte';
	import Icon from './Icon.svelte';

	/** `children` is for everybody else. */
	let { kind, id, children }: Topic & { children?: Snippet } = $props();
</script>

{#if page.data.voice?.canTalk}
	<Form action="/lessons?/start&aloud">
		{#snippet children(pending)}
			<input type="hidden" name="topic" value="{kind}:{id}" />
			<button class="button quiet" onclick={() => talk.begin()}>
				<Icon name="microphone" />{pending ? 'Starting…' : 'Talk about it'}
			</button>
		{/snippet}
	</Form>
{:else}
	{@render children?.()}
{/if}
