import { mount, unmount } from 'svelte';
import CodeBlock from '$lib/ui/CodeBlock.svelte';

/**
 * Detect language from code content
 * Returns 'console' for code with Python REPL markers, 'python' otherwise
 */
export function detectLanguage(code: string): 'python' | 'console' {
	if (code.includes('>>>') || code.includes('...')) {
		return 'console';
	}
	return 'python';
}

// Only generated HTML needs imperative mounting. Svelte templates use CodeBlock directly.
export function mountCodeBlocks(container: HTMLElement) {
	const blocks: ReturnType<typeof mount>[] = [];
	for (const pre of container.querySelectorAll('pre:not(.math)')) {
		const code = (pre.querySelector('code') ?? pre).textContent?.trim();
		if (!code) continue;

		const target = document.createElement('div');
		pre.replaceWith(target);
		blocks.push(mount(CodeBlock, {
			target,
			props: { code, title: detectLanguage(code) }
		}));
	}
	return () => {
		for (const block of blocks) void unmount(block);
	};
}
