# Contributing to OpenTheremin V4 MIDI firmware

Start with the [engineering agreement](docs/development-practices.md) for AVR
timing, saved settings and the serial MIDI contract. Coding agents also read
[AGENTS.md](AGENTS.md).

Read the [firmware matrix](docs/verification.md). Keep the interrupt bounded and
UART waits in the foreground. Preserve EEPROM generations, note release and the
shared 31,250 baud contract.

Use AVR8js before hardware. Flashing, saving calibration or changing a real device
requires authorization. Qualify USB, DIN, onboard audio and Bridge behavior
individually.

Use a branch targeting `main`. Run the focused [project
checks](docs/development-practices.md#checks-for-this-project) and fill in the
[pull request template](.github/pull_request_template.md). Give the exact
revision, relevant tests, results and unverified cases. Keep sensitive material
private.
