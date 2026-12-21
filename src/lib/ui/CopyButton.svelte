<!-- SPDX-License-Identifier: MIT -->
<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import { tooltip } from './Tooltip.svelte';

	let { read, label = 'Copy code', children }: {
		read: () => string;
		label?: string;
		children?: Snippet<[boolean]>;
	} = $props();
	let feedback = $state('');
	let attempt = 0;
	let reset: ReturnType<typeof setTimeout>;
	const feedbackDuration = 2000;

	async function copy() {
		const current = ++attempt;
		clearTimeout(reset);
		feedback = '';
		let message: string;
		try {
			await navigator.clipboard.writeText(read());
			message = 'Copied!';
		} catch {
			message = 'Copy failed';
		}
		if (current !== attempt) return;
		feedback = message;
		reset = setTimeout(() => feedback = '', feedbackDuration);
	}

	onDestroy(() => {
		attempt++;
		clearTimeout(reset);
	});
</script>

<button type="button" class={children ? 'install-card tile elevated' : 'icon-btn'} class:copied={feedback === 'Copied!'}
	aria-label={label} use:tooltip={feedback || 'Copy'} onclick={copy}>
	{#if children}
		{@render children(feedback === 'Copied!')}
	{:else}
		<Icon name={feedback === 'Copied!' ? 'check' : 'copy'} />
	{/if}
	<span aria-live="polite">{feedback}</span>
</button>

<style>
	span {
		position: absolute;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
