/* SPDX-License-Identifier: AGPL-3.0-only */
import { highlightTree, tagHighlighter, tags as t } from '@lezer/highlight';
import { parser } from '@lezer/python';

export const pythonHighlighter = tagHighlighter([
	{ tag: t.keyword, class: 'syntax-keyword' },
	{ tag: [t.operator, t.escape, t.function(t.variableName), t.function(t.propertyName),
		t.definition(t.function(t.variableName))], class: 'syntax-function' },
	{ tag: [t.special(t.variableName), t.typeName, t.className, t.self], class: 'syntax-type' },
	{ tag: [t.atom, t.number, t.bool], class: 'syntax-number' },
	{ tag: [t.string, t.character, t.regexp, t.attributeValue], class: 'syntax-string' },
	{ tag: [t.comment, t.blockComment, t.docComment], class: 'syntax-comment' },
	{ tag: t.invalid, class: 'syntax-invalid' }
]);

/** Keep unstyled text and whitespace in the original source order. */
export function highlightPython(code: string) {
	const tokens: { text: string; classes?: string }[] = [];
	let end = 0;
	highlightTree(parser.parse(code), pythonHighlighter, (from, to, classes) => {
		if (from > end) tokens.push({ text: code.slice(end, from) });
		tokens.push({ text: code.slice(from, to), classes });
		end = to;
	});
	if (end < code.length) tokens.push({ text: code.slice(end) });
	return tokens;
}
