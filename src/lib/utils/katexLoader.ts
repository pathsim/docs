/**
 * Shared KaTeX loader - lazy loads KaTeX library on first use
 */

let katex: typeof import('katex') | null = null;

export async function loadKatex(): Promise<typeof import('katex')> {
	if (katex) return katex;
	katex = await import('katex');
	return katex;
}
