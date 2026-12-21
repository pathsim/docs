import pathsim as ps
import pathsim.blocks as blocks

# Exponential decay from x(0) = 1
x = blocks.Integrator(1.0)
gain = blocks.Amplifier(-0.5)
out = blocks.Scope()

links = [
    ps.Connection(x, gain, out),
    ps.Connection(gain, x),
]

model = ps.Simulation(
    [x, gain, out], links,
    log=False,
)
model.run(10.0)
out.plot()
