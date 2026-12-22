<script lang="ts">
	import AuthCard from '#lib/components/AuthCard.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	const errors = $derived<{ username?: string; password?: string }>(form?.errors ?? {});
</script>

<AuthCard title="Create account">
	<Form>
		{#snippet children(pending)}
			<Field
				name="username"
				label="Username"
				value={form?.username ?? ''}
				hint="3–24 characters: letters, digits, dots, hyphens or underscores."
				error={errors.username}
				autocomplete="username"
				autocapitalize="none"
				spellcheck="false"
			/>
			<Field
				name="password"
				type="password"
				label="Password"
				hint="At least 8 characters. Write it down: without an email it cannot be recovered."
				error={errors.password}
				autocomplete="new-password"
			/>
			<button class="button">{pending ? 'Creating account…' : 'Create account'}</button>
		{/snippet}
	</Form>
	{#snippet footer()}
		Already have an account? <a href="/login">Log in</a>
	{/snippet}
</AuthCard>
