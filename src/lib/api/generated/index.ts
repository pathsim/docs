// API types for versioned documentation
// Frozen API snapshots store strings. The docs index stores references to module files.
export interface SourceReference {
	path: string;
	index: number;
}

export interface APIParameter {
	name: string;
	type: string | null;
	default: string | null;
	description: string;
}

export interface APIAttribute {
	name: string;
	description: string;
	type: string | null;
	value: string | null;
}

export interface APIMethod<Source = SourceReference> {
	name: string;
	description: string;
	docstring_html: string;
	source: Source | null;
	signature: string | null;
	parameters: APIParameter[];
	returns: string | null;
	method_type: 'method' | 'classmethod' | 'staticmethod' | 'property';
}

export interface APIClass<Source = SourceReference> {
	name: string;
	description: string;
	docstring_html: string;
	source: Source | null;
	bases: string[];
	methods: APIMethod<Source>[];
	attributes: APIAttribute[];
	parameters: APIParameter[];
}

export interface APIFunction<Source = SourceReference> {
	name: string;
	description: string;
	docstring_html: string;
	source: Source | null;
	signature: string | null;
	parameters: APIParameter[];
	returns: string | null;
}

export interface APIModule<Source = SourceReference> {
	name: string;
	description: string;
	docstring_html: string;
	classes: APIClass<Source>[];
	functions: APIFunction<Source>[];
}

export interface APIPackage<Source = SourceReference> {
	package: string;
	display_name: string;
	modules: Record<string, APIModule<Source>>;
}
