<script lang="ts">
	import Icon from '$lib/ui/Icon.svelte';

	interface Props {
		value: string;
		isSearching?: boolean;
		placeholder?: string;
	}

	let { value = $bindable(''), isSearching = false, placeholder = 'Search docs...' }: Props = $props();
	let input: HTMLInputElement;

	function focusSearch(event: KeyboardEvent) {
		if ((event.ctrlKey || event.metaKey) && event.key === 'f' && input.getClientRects().length) {
			event.preventDefault();
			input.focus();
		}
	}

	function clearSearch(event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		if (value) {
			event.preventDefault();
			value = '';
		} else {
			input.blur();
		}
	}
</script>

<svelte:window onkeydown={focusSearch} />

<div class="search-input-wrapper">
	<span class="search-icon"><Icon name="search" size={14} /></span>
	<input
		type="text"
		{placeholder}
		bind:value
		bind:this={input}
		aria-label={placeholder}
		class="search-input"
		onkeydown={clearSearch}
	/>
	{#if isSearching}
		<span class="search-spinner"></span>
	{:else if value}
		<button class="clear-btn" aria-label="Clear search" onclick={() => (value = '')}>
			<Icon name="x" size={12} />
		</button>
	{/if}
</div>

<style>
	.search-input-wrapper {
		display: flex;
		align-items: center;
		gap: var(--space-sm);
		flex: 1;
		min-width: 0;
	}

	.search-icon {
		color: var(--text-muted);
		flex-shrink: 0;
	}

	.search-input {
		flex: 1;
		min-width: 0;
		background: transparent;
		border: none;
		border-radius: 0;
		font-size: var(--font-base);
		color: var(--text);
		outline: none;
		box-shadow: none;
		padding: 0;
	}

	.search-input::placeholder {
		color: var(--text-muted);
	}

	.clear-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		background: none;
		border: none;
		color: var(--text-muted);
		padding: 2px;
		cursor: pointer;
	}

	.clear-btn:hover {
		color: var(--text);
	}
</style>
