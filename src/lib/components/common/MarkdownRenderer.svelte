<script lang="ts">
	/**
	 * MarkdownRenderer - Renders markdown content with same styling as DocstringRenderer
	 * Mirrors DocstringRenderer functionality: KaTeX math, CodeMirror code blocks, cross-refs
	 */
	import { mountCodeBlocks } from '$lib/utils/codeUtils';
	import { page } from '$app/state';
	import { base } from '$app/paths';
	import { marked } from 'marked';
	import { loadKatex } from '$lib/utils/katexLoader';
	import { processCrossRefs, crossrefIndexStore } from '$lib/utils/crossref';

	interface Props {
		/** Markdown source to render */
		markdown: string;
		/** Base path for resolving relative image URLs */
		basePath?: string;
	}

	let { markdown, basePath = '' }: Props = $props();

	/**
	 * Rewrite relative image URLs to use basePath
	 * Handles both Markdown (![alt](url)) and RST (.. image:: url) syntax
	 */
	function rewriteImageUrls(text: string, basePath: string): string {
		if (!basePath) return text;

		// Helper to check if URL is absolute
		const isAbsoluteUrl = (url: string) =>
			url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/') || url.startsWith('data:');

		// Match markdown images: ![alt](url)
		let result = text.replace(
			/!\[([^\]]*)\]\(([^)]+)\)/g,
			(match, alt, url) => {
				if (isAbsoluteUrl(url)) return match;
				return `![${alt}](${basePath}/${url})`;
			}
		);

		// Match RST image directives: .. image:: url
		// Convert to Markdown and apply basePath
		result = result.replace(
			/\.\.\s+image::\s*(\S+)/g,
			(match, url) => {
				const fullUrl = isAbsoluteUrl(url) ? url : `${basePath}/${url}`;
				return `![](${fullUrl})`;
			}
		);

		return result;
	}

	// Configure marked
	marked.setOptions({
		gfm: true,
		breaks: false
	});

	/**
	 * Protect math blocks from marked processing
	 * Replaces $$...$$ and $...$ with placeholders, returns map of placeholders
	 */
	function protectMath(text: string): { text: string; blocks: Map<string, { content: string; isDisplay: boolean }> } {
		const blocks = new Map<string, { content: string; isDisplay: boolean }>();
		let counter = 0;

		// Protect display math first ($$...$$) - can span multiple lines
		text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_, content) => {
			const id = `MATHDISPLAY${counter++}ENDMATH`;
			blocks.set(id, { content: content.trim(), isDisplay: true });
			return id;
		});

		// Protect inline math ($...$) - single line only
		text = text.replace(/\$([^\s$][^$]*[^\s$]|\S)\$/g, (_, content) => {
			const id = `MATHINLINE${counter++}ENDMATH`;
			blocks.set(id, { content: content.trim(), isDisplay: false });
			return id;
		});

		return { text, blocks };
	}

	/**
	 * Convert GitHub-style ```math fenced blocks to $$...$$ display math
	 */
	function convertMathCodeBlocks(text: string): string {
		return text.replace(/```math\s*\n([\s\S]*?)```/g, (_, content) => `$$${content.trim()}$$`);
	}

	// Convert markdown to HTML and extract math blocks
	let processedMarkdown = $derived.by(() => {
		// Subscribe to crossref store to trigger re-processing when index loads
		$crossrefIndexStore;
		if (!markdown?.trim()) return { html: '', mathBlocks: new Map<string, { content: string; isDisplay: boolean }>() };
		// Rewrite relative image URLs before processing
		const rewritten = rewriteImageUrls(markdown, basePath);
		// Convert ```math blocks to $$...$$ before math protection
		const mathConverted = convertMathCodeBlocks(rewritten);
		// Protect math blocks before marked processes them
		const { text: protected_, blocks } = protectMath(mathConverted);
		const rawHtml = marked.parse(protected_, { async: false }) as string;
		return { html: processCrossRefs(rawHtml, base, page.data.packageId), mathBlocks: blocks };
	});

	let html = $derived(processedMarkdown.html);
	let mathBlocks = $derived(processedMarkdown.mathBlocks);

	/**
	 * Convert LaTeX environments not well-supported by KaTeX
	 */
	function preprocessLatex(latex: string): string {
		// Convert eqnarray to aligned (KaTeX doesn't support eqnarray well)
		latex = latex.replace(/\\begin\{eqnarray\*?\}/g, '\\begin{aligned}');
		latex = latex.replace(/\\end\{eqnarray\*?\}/g, '\\end{aligned}');
		// Convert =& to &= for aligned environment
		latex = latex.replace(/=&/g, '&=');
		return latex;
	}

	/**
	 * Render math by replacing placeholders with KaTeX HTML
	 */
	async function renderMath(container: HTMLElement) {
		if (mathBlocks.size === 0) return;

		const k = await loadKatex();

		let innerHTML = container.innerHTML;

		for (const [id, { content, isDisplay }] of mathBlocks) {
			try {
				// Preprocess LaTeX for KaTeX compatibility
				const processedContent = preprocessLatex(content);

				const rendered = k.default.renderToString(processedContent, {
					displayMode: isDisplay,
					throwOnError: true,
					strict: false,
					trust: true
				});

				const wrapper = isDisplay
					? `<div class="katex-display">${rendered}</div>`
					: `<span class="katex-inline">${rendered}</span>`;

				// Replace placeholder (may be wrapped in <p> tags by marked)
				innerHTML = innerHTML.replace(new RegExp(`(<p>)?${id}(</p>)?`, 'g'), wrapper);
			} catch (e) {
				console.warn('KaTeX error for:', content, e);
				// Show error with the original content
				const escaped = content.replace(/</g, '&lt;').replace(/>/g, '&gt;');
				innerHTML = innerHTML.replace(new RegExp(`(<p>)?${id}(</p>)?`, 'g'), `<code class="katex-error">${escaped}</code>`);
			}
		}

		container.innerHTML = innerHTML;
	}

	function enhance(container: HTMLElement) {
		// Math rendering replaces the HTML, so editors must mount afterwards.
		let cleanup: (() => void) | undefined;
		renderMath(container).then(() => {
			if (container.isConnected) cleanup = mountCodeBlocks(container);
		});
		return { destroy: () => cleanup?.() };
	}
</script>

{#key processedMarkdown}
	<div class="markdown-content" use:enhance>
		{@html html}
	</div>
{/key}

<style>
	/* Base styling - matches DocstringRenderer exactly */
	.markdown-content {
		font-size: var(--font-base);
		line-height: 1.7;
		color: var(--text-muted);
	}

	.markdown-content :global(p) {
		margin-bottom: 0.75em;
	}

	.markdown-content :global(p:last-child) {
		margin-bottom: 0;
	}

	/* Code block styles are in app.css */

	/* Lists */
	.markdown-content :global(ul),
	.markdown-content :global(ol) {
		margin: var(--space-sm) 0;
		padding-left: var(--space-xl);
	}

	.markdown-content :global(li) {
		margin-bottom: var(--space-xs);
	}

	/* Header and crossref styles are in app.css for consistency */

	/* Tables - rounded outer border, inner cells use single-line separators
	   so border-radius isn't broken by collapsed cell borders. */
	.markdown-content :global(table) {
		width: 100%;
		border-collapse: separate;
		border-spacing: 0;
		margin: var(--space-md) 0;
		font-size: var(--font-base);
		border: 1px solid var(--border);
		border-radius: var(--radius-md);
		overflow: hidden;
	}

	.markdown-content :global(th),
	.markdown-content :global(td) {
		padding: var(--space-xs) var(--space-sm);
		border: 0;
		border-bottom: 1px solid var(--border);
		text-align: left;
	}

	.markdown-content :global(th + th),
	.markdown-content :global(td + td) {
		border-left: 1px solid var(--border);
	}

	.markdown-content :global(tr:last-child td) {
		border-bottom: 0;
	}

	.markdown-content :global(th) {
		background: var(--surface-raised);
		font-weight: 600;
		color: var(--text-muted);
	}

	/* Inline code - plain style, no pill */
	.markdown-content :global(code) {
		font-family: var(--font-mono);
		font-size: inherit;
	}

	/* Blockquote */
	.markdown-content :global(blockquote) {
		margin: var(--space-md) 0;
		padding-left: var(--space-md);
		border-left: 3px solid var(--accent);
		color: var(--text-muted);
	}

	/* Strong */
	.markdown-content :global(strong) {
		font-weight: 600;
	}

	/* Links */
	.markdown-content :global(a) {
		color: var(--accent);
		text-decoration: none;
	}

	.markdown-content :global(a:hover) {
		text-decoration: underline;
	}

	/* Horizontal rule */
	.markdown-content :global(hr) {
		margin: var(--space-lg) 0;
		border: none;
		border-top: 1px solid var(--border);
	}

	/* Images */
	.markdown-content :global(img) {
		max-width: 100%;
		height: auto;
		border-radius: var(--radius-sm);
	}

	/* KaTeX styling */
	.markdown-content :global(.katex-display) {
		margin: var(--space-md) 0;
		overflow-x: auto;
	}

	.markdown-content :global(.katex-error) {
		font-family: var(--font-mono);
		font-size: var(--font-base);
		color: var(--text-muted);
	}

	/* Cross-reference link styles are in app.css for consistency */
</style>
