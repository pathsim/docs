import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runnerImport } from 'vite';

const { module: { resolveApiTarget, targetId, targetPath } } =
	await runnerImport('./src/lib/api/navigation.ts', { configFile: false });

const simulation = { name: 'Simulation', methods: [{ name: '__init__' }, { name: 'run' }] };
const api = {
	modules: {
		'lib.core': {
			name: 'lib.core',
			classes: [{ name: 'Other', methods: [{ name: 'run' }] }, simulation],
			functions: []
		},
		'lib.extra': {
			name: 'lib.extra',
			classes: [simulation],
			functions: [{ name: 'run' }]
		}
	}
};

function resolve(hash) {
	return resolveApiTarget(hash, api, 'pathsim', 'v1');
}

test('A qualified result selects one module and class even when names repeat', () => {
	const scope = { packageId: 'pathsim', tag: 'v1', moduleName: 'lib.extra' };
	for (const symbol of [
		{ type: 'module', name: 'lib.extra' },
		{ type: 'class', name: 'Simulation' },
		{ type: 'method', name: 'run', parentClass: 'Simulation' },
		{ type: 'function', name: 'run' }
	]) {
		const target = { ...scope, ...symbol };
		const path = targetPath({ ...target, path: 'pathsim/v1/api#' + symbol.name });
		assert.equal(path, 'pathsim/v1/api#' + targetId(target));
		assert.deepEqual(resolve(path.slice(path.indexOf('#'))), target);
	}
});

test('Saved fragments resolve against the active release without an index', () => {
	assert.equal(targetId(resolve('#lib-core')), 'lib.core');
	assert.equal(targetId(resolve('#Simulation')), 'lib.core.Simulation');
	assert.equal(targetId(resolve('#Simulation%2Erun')), 'lib.core.Simulation.run');
	assert.equal(targetId(resolve('#Simulation.__init__')), 'lib.core.Simulation');
	assert.equal(targetId(resolve('#run')), 'lib.extra.run');
	for (const hash of ['', '#__init__', '#Missing.run', '#%broken', '#lib.extra.Missing']) {
		assert.equal(resolve(hash), null);
	}
	const other = { modules: { 'lib.extra': api.modules['lib.extra'] } };
	assert.equal(resolveApiTarget('#lib.core.Simulation.run', other, 'fastsim', 'v2'), null);
	assert.deepEqual(resolveApiTarget('#Simulation.run', other, 'fastsim', 'v2'), {
		packageId: 'fastsim', tag: 'v2', moduleName: 'lib.extra',
		type: 'method', parentClass: 'Simulation', name: 'run'
	});
});
