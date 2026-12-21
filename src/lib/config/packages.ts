// Centralized package configuration for PathSim Docs
// All package-specific content is defined here for dynamic page generation

export const external = {
	home: 'https://pathsim.org',
	view: 'https://view.pathsim.org',
	github: 'https://github.com/pathsim',
	pypi: 'https://pypi.org/project',
	conda: 'https://anaconda.org/conda-forge',
	sponsor: 'https://github.com/sponsors/milanofthe',
	consulting: 'https://milanrother.com/#services'
};

export type PackageId = 'pathsim' | 'fastsim' | 'chem' | 'batt' | 'vehicle' | 'flight' | 'rf' | 'fmi' | 'fusion';

export interface Feature {
	title: string;
	description: string;
}

export interface InstallOption {
	name: string;
	command: string;
	minVersion?: string; // Minimum version that supports this install method (e.g., "0.14.0")
}

export interface QuickStart {
	description: string;
	code: string;
	title?: string;
}

export interface ApiModule {
	name: string;
	description: string;
}

// Note: Examples are now loaded dynamically from manifest.json
// See src/lib/notebook/manifest.ts

export interface PyodidePackage {
	pip: string;      // pip package name (e.g., 'pathsim-chem')
	import: string;   // Python import name (e.g., 'pathsim_chem')
	pre: boolean;     // Allow pre-release versions
}

export interface PackageConfig {
	id: PackageId;
	name: string;
	shortName: string;
	description: string;
	logo: string;

	// Links
	docs: string;
	api: string;
	// Note: example availability is derived from the per-version manifest
	// (versions[].hasExamples). Do not duplicate that flag here.
	pypi: string | null;  // null if not yet on PyPI
	conda: string | null;  // null if not on conda-forge
	github: string;

	// Content
	features: Feature[];
	installation: InstallOption[];  // empty if not installable yet
	quickstart: QuickStart | null;  // null if no quickstart

	// API page content
	apiModules: ApiModule[];

	// Pyodide: pip packages needed for this package's examples
	pyodidePackages: PyodidePackage[];
}

export const packages: Record<PackageId, PackageConfig> = {
	pathsim: {
		id: 'pathsim',
		name: 'PathSim',
		shortName: 'pathsim',
		description: 'Build and simulate continuous-time, discrete-time, and hybrid dynamical systems using block diagrams.',
		logo: 'pathsim_logo.png',
		docs: 'pathsim',
		api: 'pathsim/api',
		pypi: `${external.pypi}/pathsim`,
		conda: `${external.conda}/pathsim`,
		github: `${external.github}/pathsim`,
		features: [
			{ title: 'Block-based', description: 'Build systems by connecting reusable blocks' },
			{ title: '18+ Solvers', description: 'Explicit, implicit, and adaptive integrators' },
			{ title: 'Event Handling', description: 'Zero-crossing detection and scheduled events' },
			{ title: 'Hierarchical', description: 'Nest subsystems for modular designs' },
			{ title: 'Hot-swappable', description: 'Change blocks and solvers during simulation' },
			{ title: 'MIMO Support', description: 'Multiple input/output ports on all blocks' }
		],
		installation: [
			{ name: 'pip', command: 'pip install pathsim' },
			{ name: 'conda', command: 'conda install -c conda-forge pathsim', minVersion: '0.14.0' }
		],
		quickstart: {
			description: 'PathSim uses a block-diagram approach. Create blocks, connect them, and simulate.',
			code: `from pathsim import Simulation, Connection
from pathsim.blocks import Integrator, Amplifier, Scope

# Create blocks
integ = Integrator(1.0)   # Initial value x(0) = 1.0
amp = Amplifier(-0.5)     # Gain = -0.5
scope = Scope()           # Records the output

# Create connections
connections = [
    Connection(integ, amp, scope),  # integ -> amp, integ -> scope
    Connection(amp, integ)          # amp -> integ (feedback)
]

# Build and run simulation
sim = Simulation([integ, amp, scope], connections)
sim.run(10.0)

# Plot results
scope.plot()`,
			title: 'Example'
		},
		apiModules: [
			{ name: 'pathsim', description: 'Main module with Simulation and Connection classes' },
			{ name: 'pathsim.blocks', description: 'Block library (Integrator, Amplifier, Scope, etc.)' },
			{ name: 'pathsim.solvers', description: 'Numerical integrators' },
			{ name: 'pathsim.events', description: 'Event handling' }
		],
		pyodidePackages: [
			{ pip: 'pathsim', import: 'pathsim', pre: true }
		]
	},
	fastsim: {
		id: 'fastsim',
		name: 'FastSim',
		shortName: 'fastsim',
		description: 'Rust reimplementation of PathSim with an identical Python API, JIT compilation, and standalone C code generation.',
		logo: 'fastsim_logo.png',
		docs: 'fastsim',
		api: 'fastsim/api',
		pypi: null,
		conda: null,
		github: `${external.github}/fastsim`,
		features: [
			{ title: 'Rust Core', description: 'Native Rust engine with an identical PathSim Python API — swap the import' },
			{ title: '21 Solvers', description: 'Explicit, implicit, and adaptive integrators, mirroring pathsim.solvers' },
			{ title: 'JIT + Autodiff', description: 'Traces Python functions to Rust IR with symbolic Jacobians' },
			{ title: 'C Code Generation', description: 'Generate standalone C from a simulation for embedded deployment' },
			{ title: 'DAE Blocks', description: 'Mass-matrix, semi-explicit, and fully-implicit DAE blocks' },
			{ title: 'WebAssembly', description: 'Compiles to WASM and runs in the browser via Pyodide' }
		],
		installation: [],
		quickstart: {
			description: 'FastSim mirrors the PathSim API — the same block-diagram code runs on the Rust engine by swapping the import.',
			code: `from fastsim import Simulation, Connection
from fastsim.blocks import Integrator, Amplifier, Scope

# Create blocks
integ = Integrator(1.0)   # Initial value x(0) = 1.0
amp = Amplifier(-0.5)     # Gain = -0.5
scope = Scope()           # Records the output

# Create connections
connections = [
    Connection(integ, amp, scope),  # integ -> amp, integ -> scope
    Connection(amp, integ)          # amp -> integ (feedback)
]

# Build and run simulation
sim = Simulation([integ, amp, scope], connections)
sim.run(10.0)

# Plot results
scope.plot()`,
			title: 'Example'
		},
		apiModules: [
			{ name: 'fastsim', description: 'Main module with Simulation, Connection, Interface and Subsystem classes' },
			{ name: 'fastsim.blocks', description: 'Block library (Integrator, Amplifier, Scope, DAE blocks, etc.)' },
			{ name: 'fastsim.solvers', description: 'Numerical integrators' },
			{ name: 'fastsim.events', description: 'Event handling (zero-crossing, scheduled)' },
			{ name: 'fastsim.jit', description: 'JIT compilation and automatic differentiation' }
		],
		pyodidePackages: []
	},
	chem: {
		id: 'chem',
		name: 'PathSim-Chem',
		shortName: 'chem',
		description: 'Thermodynamic property correlations, activity coefficients, equations of state, and process unit operations.',
		logo: 'pathsim_chem_logo.png',
		docs: 'chem',
		api: 'chem/api',
		pypi: `${external.pypi}/pathsim-chem`,
		conda: null,
		github: `${external.github}/pathsim-chem`,
		features: [
			{ title: 'IK-CAPE Standard', description: '50+ blocks implementing DECHEMA thermodynamic equations' },
			{ title: 'Property Correlations', description: 'Antoine, Wagner, DIPPR, and 13 more temperature correlations' },
			{ title: 'Activity Coefficients', description: 'NRTL, Wilson, UNIQUAC, and Flory-Huggins models' },
			{ title: 'Equations of State', description: 'Peng-Robinson and Soave-Redlich-Kwong cubic EoS' },
			{ title: 'Fugacity & Enthalpy', description: 'Fugacity coefficients, excess enthalpy, departure functions' },
			{ title: 'Process Units', description: 'CSTR, PFR, heat exchanger, flash drum, and distillation tray blocks' }
		],
		installation: [
			{ name: 'pip', command: 'pip install pathsim-chem' }
		],
		quickstart: {
			description: 'PathSim-Chem blocks plug into PathSim simulations. Connect thermodynamic correlations to sources, scopes, and other blocks.',
			code: `from pathsim import Simulation, Connection
from pathsim.blocks import Source, Scope
from pathsim_chem.thermodynamics import Antoine

# Antoine vapor pressure for water (natural log, Pa, K)
antoine = Antoine(a0=23.2256, a1=3835.18, a2=-45.343)

# Sweep temperature from 300 K to 400 K
T_src = Source(func=lambda t: 300 + t)
scope = Scope()

sim = Simulation(
    [T_src, antoine, scope],
    [Connection(T_src, antoine), Connection(antoine, scope)]
)
sim.run(100)
scope.plot()`,
			title: 'Example'
		},
		apiModules: [
			{ name: 'pathsim_chem.thermodynamics.correlations', description: '16 pure component property correlations' },
			{ name: 'pathsim_chem.thermodynamics.averages', description: '10 mixing rules for calculation of averages' },
			{ name: 'pathsim_chem.thermodynamics.activity_coefficients', description: 'NRTL, Wilson, UNIQUAC, Flory-Huggins' },
			{ name: 'pathsim_chem.thermodynamics.equations_of_state', description: 'Peng-Robinson, Soave-Redlich-Kwong' },
			{ name: 'pathsim_chem.thermodynamics.corrections', description: 'Poynting correction, Henry\'s law' },
			{ name: 'pathsim_chem.thermodynamics.fugacity_coefficients', description: 'RKS, PR, and virial fugacity coefficients' },
			{ name: 'pathsim_chem.thermodynamics.enthalpy', description: 'Excess enthalpy and enthalpy departure' },
			{ name: 'pathsim_chem.thermodynamics.reactions', description: 'Equilibrium constants, rate constants, power-law rates' },
			{ name: 'pathsim_chem.process', description: 'Process unit operation blocks' },
			{ name: 'pathsim_chem.tritium', description: 'Residence time blocks' }
		],
		pyodidePackages: [
			{ pip: 'pathsim', import: 'pathsim', pre: true },
			{ pip: 'pathsim-chem', import: 'pathsim_chem', pre: true }
		]
	},
	batt: {
		id: 'batt',
		name: 'PathSim-Batt',
		shortName: 'batt',
		description: 'Battery cell blocks with PyBaMM integration for coupled electrothermal simulation.',
		logo: 'pathsim_batt_logo.png',
		docs: 'batt',
		api: 'batt/api',
		pypi: `${external.pypi}/pathsim-batt`,
		conda: null,
		github: `${external.github}/pathsim-batt`,
		features: [
			{ title: 'PyBaMM Backend', description: 'Wraps SPM and SPMe lithium-ion models behind the PathSim block interface' },
			{ title: 'Electrothermal Coupling', description: 'CellElectrothermal integrates electrical and thermal dynamics in one block' },
			{ title: 'External Thermal', description: 'CellElectrical + LumpedThermal for multi-cell packs and custom cooling models' },
			{ title: 'Parameter Sets', description: 'Use any PyBaMM ParameterValues — defaults to Chen2020' }
		],
		installation: [
			{ name: 'pip', command: 'pip install pathsim-batt' }
		],
		quickstart: null,
		apiModules: [
			{ name: 'pathsim_batt', description: 'Cell blocks (CellElectrothermal, CellElectrical, LumpedThermal)' }
		],
		pyodidePackages: []
	},
	vehicle: {
		id: 'vehicle',
		name: 'PathSim-Vehicle',
		shortName: 'vehicle',
		description: 'Tire models, suspension systems, and powertrain components for vehicle dynamics simulation.',
		logo: 'pathsim_vehicle_logo.png',
		docs: 'vehicle',
		api: 'vehicle/api',
		pypi: `${external.pypi}/pathsim-vehicle`,
		conda: null,
		github: `${external.github}/pathsim-vehicle`,
		features: [],
		installation: [
			{ name: 'pip', command: 'pip install pathsim-vehicle' }
		],
		quickstart: null,
		apiModules: [
			{ name: 'pathsim_vehicle.tires', description: 'Pacejka magic formula, linear tire models' },
			{ name: 'pathsim_vehicle.suspension', description: 'Spring-damper systems' },
			{ name: 'pathsim_vehicle.powertrain', description: 'Engine, transmission models' },
			{ name: 'pathsim_vehicle.body', description: 'Multi-body vehicle dynamics' }
		],
		pyodidePackages: [
			{ pip: 'pathsim', import: 'pathsim', pre: true },
			{ pip: 'pathsim-vehicle', import: 'pathsim_vehicle', pre: true }
		]
	},
	flight: {
		id: 'flight',
		name: 'PathSim-Flight',
		shortName: 'flight',
		description: 'Six degrees of freedom equations of motion, aerodynamics, and propulsion for flight simulation.',
		logo: 'pathsim_flight_logo.png',
		docs: 'flight',
		api: 'flight/api',
		pypi: `${external.pypi}/pathsim-flight`,
		conda: null,
		github: `${external.github}/pathsim-flight`,
		features: [],
		installation: [
			{ name: 'pip', command: 'pip install pathsim-flight' }
		],
		quickstart: null,
		apiModules: [],
		pyodidePackages: [
			{ pip: 'pathsim', import: 'pathsim', pre: true },
			{ pip: 'pathsim-flight', import: 'pathsim_flight', pre: true }
		]
	},
	rf: {
		id: 'rf',
		name: 'PathSim-RF',
		shortName: 'rf',
		description: 'S-parameter networks, transmission lines, amplifiers, and mixers for RF and microwave simulation.',
		logo: 'pathsim_rf_logo.png',
		docs: 'rf',
		api: 'rf/api',
		pypi: `${external.pypi}/pathsim-rf`,
		conda: null,
		github: `${external.github}/pathsim-rf`,
		features: [
			{ title: 'S-Parameter Networks', description: 'N-port networks from Touchstone data via vector fitting' },
			{ title: 'Transmission Lines', description: 'Lossy delay-based lines in scattering domain' },
			{ title: 'RF Amplifiers', description: 'Amplifiers with optional IP3 nonlinearity and P1dB' },
			{ title: 'Mixers', description: 'Ideal frequency converters via time-domain multiplication' }
		],
		installation: [
			{ name: 'pip', command: 'pip install pathsim-rf' }
		],
		quickstart: null,
		apiModules: [
			{ name: 'pathsim_rf', description: 'RF engineering blocks (RFNetwork, TransmissionLine, RFAmplifier, RFMixer)' }
		],
		pyodidePackages: [
			{ pip: 'pathsim', import: 'pathsim', pre: true },
			{ pip: 'pathsim-rf', import: 'pathsim_rf', pre: true }
		]
	},
	fmi: {
		id: 'fmi',
		name: 'PathSim-FMI',
		shortName: 'fmi',
		description: 'Wrap Co-Simulation and Model-Exchange FMUs (FMI 2.0 / 3.0) as PathSim blocks, driven by FMPy.',
		logo: 'pathsim_fmi_logo.png',
		docs: 'fmi',
		api: 'fmi/api',
		pypi: `${external.pypi}/pathsim-fmi`,
		conda: null,
		github: `${external.github}/pathsim-fmi`,
		features: [
			{ title: 'FMI 2.0 & 3.0', description: 'Version-agnostic wrapper around the FMI standard via FMPy' },
			{ title: 'Co-Simulation', description: 'Drive an FMU as a slave on a fixed communication grid' },
			{ title: 'Model Exchange', description: 'Integrate an FMU with PathSim\'s own adaptive solvers' },
			{ title: 'Low-level Access', description: 'FMUWrapper exposes the full FMI API for advanced use cases' }
		],
		installation: [
			{ name: 'pip', command: 'pip install pathsim-fmi' }
		],
		quickstart: {
			description: 'Drop an FMU into a PathSim simulation as a co-simulation slave or a model-exchange system.',
			code: `from pathsim import Simulation, Connection
from pathsim.blocks import Scope
from pathsim_fmi import ModelExchangeFMU

fmu = ModelExchangeFMU("VanDerPol.fmu")
sco = Scope(labels=["x0", "x1"], sampling_period=0.02)

sim = Simulation(
    blocks=[fmu, sco],
    connections=[
        Connection(fmu[0], sco[0]),
        Connection(fmu[1], sco[1]),
    ],
    dt=0.01,
)
sim.run(5.0)
sco.plot()`,
			title: 'Example'
		},
		apiModules: [
			{ name: 'pathsim_fmi', description: 'FMU blocks (CoSimulationFMU, ModelExchangeFMU) and low-level FMUWrapper' }
		],
		pyodidePackages: []
	},
	fusion: {
		id: 'fusion',
		name: 'PathSim-Fusion',
		shortName: 'fusion',
		description: 'Fusion fuel cycle and balance-of-plant blocks for tritium extraction, sampling and detection.',
		logo: 'pathsim_fusion_logo.png',
		docs: 'fusion',
		api: 'fusion/api',
		pypi: `${external.pypi}/pathsim-fusion`,
		conda: null,
		github: `${external.github}/pathsim-fusion`,
		features: [
			{ title: 'Tritium Extraction', description: 'Bubble column gas-liquid contactor for tritium extraction from LiPb' },
			{ title: 'Tritium Sampling', description: 'Four-vial bubbler with catalytic conversion and vial replacement' },
			{ title: 'Tritium Detection', description: 'Flow-through ionisation chamber with detection limit' },
			{ title: 'PathView', description: 'Preloaded in PathView, the graphical editor for PathSim' }
		],
		installation: [
			{ name: 'pip', command: 'pip install pathsim-fusion' }
		],
		quickstart: {
			description: 'PathSim-Fusion blocks plug into PathSim simulations like any other block.',
			code: `from pathsim import Simulation, Connection
from pathsim.blocks import Constant, Source, Scope
from pathsim_fusion import IonisationChamber

flux = Source(lambda t: 1e-3 * float(t > 1))  # tritium flux, step at t = 1
flow = Constant(0.5)  # carrier gas flow rate
ic = IonisationChamber(detection_efficiency=0.9)
sco = Scope(labels=["flux", "signal"])

sim = Simulation(
    blocks=[flux, flow, ic, sco],
    connections=[
        Connection(flux, ic["flux_in"], sco[0]),
        Connection(flow, ic["flow_rate"]),
        Connection(ic["signal"], sco[1]),
    ],
    dt=0.01,
)
sim.run(5)
sco.plot()`,
			title: 'Example'
		},
		apiModules: [
			{ name: 'pathsim_fusion.tritium', description: 'GLC, Bubbler4 and IonisationChamber blocks' }
		],
		pyodidePackages: [
			{ pip: 'pathsim', import: 'pathsim', pre: true },
			{ pip: 'pathsim-fusion', import: 'pathsim_fusion', pre: true }
		]
	}
};

// Ordered list for tabs/navigation
export const packageOrder: PackageId[] = ['pathsim', 'fastsim', 'chem', 'batt', 'vehicle', 'flight', 'rf', 'fmi', 'fusion'];

// Sidebar navigation (auto-generated from package config)
export interface SidebarItem {
	title: string;
	path: string;
	icon?: string;
}

/**
 * Get sidebar navigation items for a package.
 * When version is provided, API and Examples paths are versioned.
 */
export function getSidebarItems(packageId: PackageId, version?: string): SidebarItem[] {
	const pkg = packages[packageId];
	const items: SidebarItem[] = [
		{ title: 'Overview', path: pkg.docs, icon: 'home' }
	];

	// API and Examples paths are versioned when a tag is known, otherwise the
	// unversioned redirect routes resolve to the latest/stored version.
	// Sidebar.svelte filters Examples and Roadmap out based on the manifest.
	if (version) {
		items.push({ title: 'API Reference', path: `${packageId}/${version}/api`, icon: 'braces' });
		items.push({ title: 'Examples', path: `${packageId}/${version}/examples`, icon: 'play' });
	} else {
		items.push({ title: 'API Reference', path: pkg.api, icon: 'braces' });
		items.push({ title: 'Examples', path: `${packageId}/examples`, icon: 'play' });
	}

	// Add roadmap (unversioned, per-package)
	items.push({ title: 'Roadmap', path: `${packageId}/roadmap`, icon: 'roadmap' });

	return items;
}

// Navigation links
export const nav = {
	home: { href: external.home, label: 'Home', icon: 'home' },
	editor: { href: external.view, label: 'Editor', icon: 'play' },
	github: { href: external.github, label: 'GitHub', icon: 'github' },
	consulting: { href: external.consulting, label: 'Consulting', icon: 'activity' }
};
