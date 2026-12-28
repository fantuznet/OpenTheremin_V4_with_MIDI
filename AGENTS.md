# OpenTheremin V4 MIDI firmware instructions for coding agents

Before editing, read [the engineering agreement](docs/development-practices.md),
[CONTRIBUTING.md](CONTRIBUTING.md) and the specific guide for the code being
changed. Check for local instructions in the affected directory.

- Read the [firmware matrix](docs/verification.md). Keep the interrupt bounded and
  UART waits in the foreground. Preserve EEPROM generations, note release and the
  shared 31,250 baud contract.
- Use AVR8js before hardware. Flashing, saving calibration or changing a real
  device requires authorization. Qualify USB, DIN, onboard audio and Bridge
  behavior individually.

## Working branch and verification

- Preserve user edits and data. Branch from the current `main` for new work. Reuse
  the requested PR and keep unrelated changes out.
- Once focused checks pass, checkpoint authorized repository work in a draft PR.
  Report branch, PR, head SHA and checks. Keep local-only or review-only work
  within the requested scope.
- Prove the failure case and recovery. Run focused tests and lint locally, follow
  CI for the current revision and distinguish blocked, skipped and verified
  results.
- Update documentation with behavior changes. Merge, publish, tag, bump versions,
  close issues or change repository settings only when authorized by the current
  request.
