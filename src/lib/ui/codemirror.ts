/* SPDX-License-Identifier: AGPL-3.0-only */
/**
 * Shared CodeMirror utilities for consistent editor setup
 */

import { SYNTAX_COLORS } from './colors';

// Cached CodeMirror modules
let cachedModules: CodeMirrorModules | null = null;

export interface CodeMirrorModules {
	EditorView: typeof import('@codemirror/view').EditorView;
	EditorState: typeof import('@codemirror/state').EditorState;
	Compartment: typeof import('@codemirror/state').Compartment;
	keymap: typeof import('@codemirror/view').keymap;
	basicSetup: typeof import('codemirror').basicSetup;
	python: typeof import('@codemirror/lang-python').python;
	oneDark: typeof import('@codemirror/theme-one-dark').oneDark;
	HighlightStyle: typeof import('@codemirror/language').HighlightStyle;
	syntaxHighlighting: typeof import('@codemirror/language').syntaxHighlighting;
	indentUnit: typeof import('@codemirror/language').indentUnit;
	tags: typeof import('@lezer/highlight').tags;
}

/**
 * Dynamically load CodeMirror modules (cached after first load)
 */
export async function loadCodeMirrorModules(): Promise<CodeMirrorModules> {
	if (cachedModules) return cachedModules;

	const [viewModule, stateModule, cmModule, pythonModule, themeModule, langModule, highlightModule] =
		await Promise.all([
			import('@codemirror/view'),
			import('@codemirror/state'),
			import('codemirror'),
			import('@codemirror/lang-python'),
			import('@codemirror/theme-one-dark'),
			import('@codemirror/language'),
			import('@lezer/highlight')
		]);

	cachedModules = {
		EditorView: viewModule.EditorView,
		EditorState: stateModule.EditorState,
		Compartment: stateModule.Compartment,
		keymap: viewModule.keymap,
		basicSetup: cmModule.basicSetup,
		python: pythonModule.python,
		oneDark: themeModule.oneDark,
		HighlightStyle: langModule.HighlightStyle,
		syntaxHighlighting: langModule.syntaxHighlighting,
		indentUnit: langModule.indentUnit,
		tags: highlightModule.tags
	};

	return cachedModules;
}

/**
 * Create syntax highlighting style for the given theme
 */
export function createHighlightStyle(modules: CodeMirrorModules, isDark: boolean) {
	const { HighlightStyle, tags } = modules;
	const varColor = isDark ? SYNTAX_COLORS.variable.dark : SYNTAX_COLORS.variable.light;
	const punctColor = isDark ? SYNTAX_COLORS.punctuation.dark : SYNTAX_COLORS.punctuation.light;
	const commentColor = isDark ? SYNTAX_COLORS.comment.dark : SYNTAX_COLORS.comment.light;

	return HighlightStyle.define([
		{ tag: tags.keyword, color: SYNTAX_COLORS.keyword },
		{ tag: tags.operator, color: SYNTAX_COLORS.operator },
		{ tag: tags.special(tags.variableName), color: SYNTAX_COLORS.special },
		{ tag: tags.typeName, color: SYNTAX_COLORS.special },
		{ tag: tags.atom, color: SYNTAX_COLORS.number },
		{ tag: tags.number, color: SYNTAX_COLORS.number },
		{ tag: tags.bool, color: SYNTAX_COLORS.number },
		{ tag: tags.string, color: SYNTAX_COLORS.string },
		{ tag: tags.character, color: SYNTAX_COLORS.string },
		{ tag: tags.regexp, color: SYNTAX_COLORS.string },
		{ tag: tags.escape, color: SYNTAX_COLORS.operator },
		{ tag: tags.variableName, color: varColor },
		{ tag: tags.definition(tags.variableName), color: varColor },
		{ tag: tags.propertyName, color: varColor },
		{ tag: tags.function(tags.variableName), color: SYNTAX_COLORS.function },
		{ tag: tags.function(tags.propertyName), color: SYNTAX_COLORS.function },
		{ tag: tags.definition(tags.function(tags.variableName)), color: SYNTAX_COLORS.function },
		{ tag: tags.labelName, color: varColor },
		{ tag: tags.comment, color: commentColor, fontStyle: 'italic' },
		{ tag: tags.blockComment, color: commentColor, fontStyle: 'italic' },
		{ tag: tags.docComment, color: commentColor, fontStyle: 'italic' },
		{ tag: tags.invalid, color: '#ffffff', backgroundColor: SYNTAX_COLORS.invalid },
		{ tag: tags.punctuation, color: punctColor },
		{ tag: tags.bracket, color: punctColor },
		{ tag: tags.className, color: SYNTAX_COLORS.special },
		{ tag: tags.attributeName, color: varColor },
		{ tag: tags.attributeValue, color: SYNTAX_COLORS.string },
		{ tag: tags.self, color: SYNTAX_COLORS.special }
	]);
}

export interface EditorOptions {
	/** Whether the editor is read-only */
	readOnly?: boolean;
	/** Custom keybindings */
	keymaps?: { key: string; run: (view: import('@codemirror/view').EditorView) => boolean }[];
	/** Callback when document changes */
	onDocChange?: (doc: string) => void;
	/** Line numbers */
	lineNumbers?: boolean;
	/** Theme compartment for dynamic theme switching */
	themeCompartment?: import('@codemirror/state').Compartment;
}

/**
 * Create theme-specific extensions (syntax highlighting + dark chrome)
 * Use this with a Compartment for efficient theme switching
 */
export function createThemeExtensions(
	modules: CodeMirrorModules,
	isDark: boolean
): import('@codemirror/state').Extension[] {
	const { oneDark, syntaxHighlighting } = modules;

	const extensions: import('@codemirror/state').Extension[] = [
		syntaxHighlighting(createHighlightStyle(modules, isDark))
	];

	if (isDark) {
		extensions.push(oneDark);
	}

	return extensions;
}

/**
 * Create CodeMirror extensions for a Python editor
 */
export function createEditorExtensions(
	modules: CodeMirrorModules,
	isDark: boolean,
	options: EditorOptions = {}
): import('@codemirror/state').Extension[] {
	const {
		EditorView,
		EditorState,
		keymap,
		basicSetup,
		python,
		indentUnit
	} = modules;

	const extensions: import('@codemirror/state').Extension[] = [];

	// Custom keymaps must come BEFORE basicSetup to take precedence
	if (options.keymaps && options.keymaps.length > 0) {
		extensions.push(keymap.of(options.keymaps));
	}

	extensions.push(
		basicSetup,
		python(),
		indentUnit.of('    ') // 4-space indentation for Python
	);

	// Read-only mode
	if (options.readOnly) {
		extensions.push(EditorState.readOnly.of(true));
	}

	// Document change listener
	if (options.onDocChange) {
		const callback = options.onDocChange;
		extensions.push(
			EditorView.updateListener.of((update) => {
				if (update.docChanged) {
					callback(update.state.doc.toString());
				}
			})
		);
	}

	// Theme extensions - use compartment if provided for dynamic switching
	if (options.themeCompartment) {
		extensions.push(options.themeCompartment.of(createThemeExtensions(modules, isDark)));
	} else {
		extensions.push(...createThemeExtensions(modules, isDark));
	}

	return extensions;
}
