/* SPDX-License-Identifier: AGPL-3.0-only */
import { basicSetup } from 'codemirror';
import { python } from '@codemirror/lang-python';
import { indentUnit, syntaxHighlighting } from '@codemirror/language';
import { Compartment } from '@codemirror/state';
import { oneDarkTheme } from '@codemirror/theme-one-dark';
import { EditorView, keymap, type KeyBinding } from '@codemirror/view';
import { pythonHighlighter } from './python';

interface EditorOptions {
	onchange: (code: string) => void;
	onrun?: () => void;
	onrunadvance?: () => void;
}

export function createEditor(parent: HTMLElement, doc: string, options: EditorOptions) {
	const { onrun, onrunadvance, onchange } = options;
	const theme = new Compartment();
	const keys: KeyBinding[] = [
		{ key: 'Escape', run: view => { view.contentDOM.blur(); return true; } }
	];
	if (onrunadvance) {
		keys.push({ key: 'Ctrl-Enter', run: () => { onrunadvance(); return true; } });
	}
	if (onrun) {
		keys.push({ key: 'Ctrl-Shift-Enter', run: () => { onrun(); return true; } });
	}

	const view = new EditorView({
		parent,
		doc,
		extensions: [
			// Run shortcuts take precedence over the default editor commands.
			keymap.of(keys),
			basicSetup,
			python(),
			indentUnit.of('    '),
			syntaxHighlighting(pythonHighlighter),
			theme.of([]),
			EditorView.updateListener.of(update => {
				if (update.docChanged) onchange(update.state.doc.toString());
			})
		]
	});

	return {
		focus: () => view.focus(),
		destroy: () => view.destroy(),
		setCode(code: string) {
			view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } });
		},
		setDark(dark: boolean) {
			view.dispatch({ effects: theme.reconfigure(dark ? oneDarkTheme : []) });
		}
	};
}
