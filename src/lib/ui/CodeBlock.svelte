<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import CodePanel from './CodePanel.svelte';
	import CodeListing from './CodeListing.svelte';

	let { code, title, headerActions }: {
		code: string;
		title?: string;
		headerActions?: Snippet;
	} = $props();
</script>

<CodePanel {title} {headerActions} read={() => code}>
	<CodeListing {code} />
</CodePanel>
