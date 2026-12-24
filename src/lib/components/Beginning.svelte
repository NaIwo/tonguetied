<script lang="ts">
	// How every place of the app begins: what they are in the middle of, their unit, and anything else
	// they would like. One form, so that what is chosen in it counts for all of its buttons.
	import type { Snippet } from 'svelte';
	import { news } from '#lib/news.svelte.ts';
	import Field from './Field.svelte';
	import Form from './Form.svelte';
	import Ideas from './Ideas.svelte';
	import Next from './Next.svelte';

	type Props = {
		/** What they can go on with. */
		open?: { href: string; title: string; lang?: string; detail: string } | null;
		unit: { id: string; title: string; isOpen?: boolean } | null;
		/** What there is without a unit and without a topic. */
		otherwise?: string | undefined;
		/** What was sent and refused. */
		sent?: { about?: string; aboutError?: string; error?: string } | null;
		placeholder?: string;
		max: number;
		ideas?: string[] | null;
		/** The language of the ideas. */
		lang?: string;
		isThinking?: boolean;
		/** They can ask for other ideas, with `?/ideas`. */
		renews?: boolean | 'failed';
		/** What else can be chosen. */
		children?: Snippet;
		/** Another way to begin with the same. */
		beside?: Snippet;
		/** More buttons of the same form. */
		below?: Snippet;
	};
	let {
		open: begun = null,
		unit,
		otherwise,
		sent,
		placeholder = 'A topic',
		max,
		ideas,
		lang = 'en',
		isThinking = false,
		renews = false,
		children: choices,
		beside,
		below
	}: Props = $props();

	/** What is new says so by itself, above. */
	const open = $derived(news.of().some(({ href }) => href === begun?.href) ? null : begun);
	const next = $derived(unit?.title ?? otherwise);
	/** Two of the same name would only make them wonder. */
	const fresh = $derived(next === open?.title ? undefined : next);

	/** There has to be a topic, unless something else was chosen. */
	function begin(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
		const { form } = event.currentTarget;
		const field = form?.elements.namedItem('about');
		if (!form || !(field instanceof HTMLInputElement) || field.value.trim()) return;
		const isChanged = [...form.elements].some(
			(one) => one instanceof HTMLInputElement && one.checked !== one.defaultChecked
		);
		if (next && isChanged) return;
		event.preventDefault();
		field.focus();
	}
</script>

<Form action="?/start">
	{#snippet children(pending, choice)}
		<!-- What Enter presses in the field, or it would be the first button there is. -->
		<button class="visually-hidden" tabindex="-1" aria-hidden="true"></button>
		<div class="beginning">
			<div class="first">
				{#if open}
					{const { href, title, lang, detail } = $derived(open)}
					<Next {title} {lang} text={detail}><a class="button wide" {href}>Go on</a></Next>
				{/if}
				{#if fresh}
					{const id = $derived(unit?.id ?? '')}
					<Next title={fresh} small={Boolean(open)}>
						<button class={['button', open ? 'quiet' : 'wide']} name="unit" value={id}>
							{unit?.isOpen ? 'Go on' : pending && choice === id ? 'Starting…' : 'Start'}
						</button>
					</Next>
				{/if}
				{#if sent?.error}<p class="error" role="alert">{sent.error}</p>{/if}
			</div>

			<section class="panel" aria-label="Something else">
				<Field
					name="about"
					label="What about?"
					{placeholder}
					value={sent?.about}
					error={sent?.aboutError}
					autocomplete="off"
					maxlength={max}
					required={false}
				/>
				{@render choices?.()}
				<div class="buttons">
					<button class={['button', { quiet: next || open }]} onclick={begin}>
						{pending && choice === null ? 'Starting…' : 'Start'}
					</button>
					{@render beside?.()}
				</div>
				{#if ideas?.length}
					<Ideas {ideas} name="idea" {lang} />
				{/if}
				{#if isThinking}
					<p class="muted" role="status">Thinking of ideas…</p>
				{:else if renews && ideas?.length}
					<button class="link" formaction="?/ideas">Other ideas</button>
					{#if renews === 'failed'}<p class="error" role="alert">There are no others now.</p>{/if}
				{/if}
			</section>

			{@render below?.()}
		</div>
	{/snippet}
</Form>

<style>
	.beginning,
	.first {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.1rem;
	}

	.first:empty {
		display: none;
	}

	.panel > .link {
		justify-self: start;
	}

	@media (min-width: 64rem) {
		.beginning {
			grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
			align-items: start;
		}
	}
</style>
