<script lang="ts">
	import AuthCard from '#lib/components/AuthCard.svelte';
	import Field from '#lib/components/Field.svelte';
	import Form from '#lib/components/Form.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<AuthCard title="Log in">
	<Form>
		{#snippet children(pending)}
			<Field
				name="username"
				label="Username"
				value={form?.username ?? ''}
				error={form?.usernameError}
				autocomplete="username"
				autocapitalize="none"
				spellcheck="false"
			/>
			<Field
				name="password"
				type="password"
				label="Password"
				error={form?.passwordError}
				autocomplete="current-password"
			/>
			<button class="button">{pending ? 'Logging in…' : 'Log in'}</button>
		{/snippet}
	</Form>
	{#snippet footer()}
		No account yet? <a href="/signup">Create one</a><br />
		Forgot your password? Without an email we cannot recover it.
	{/snippet}
</AuthCard>
