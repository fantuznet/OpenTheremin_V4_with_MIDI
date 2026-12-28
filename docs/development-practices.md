# OpenTheremin V4 MIDI firmware engineering practices

This agreement applies to contributors, maintainers and coding agents. Use it for
planning and review. Record any exception, its reason, the risk and how to verify
the alternative in the PR.

## Project profile

This fork turns an OpenTheremin V4 into a MIDI controller. Keep the muted
CC7/CC18 controller as the default. The second download restores onboard
audio. Treat the upstream instrument profile as a comparison build. Valid
saved MIDI settings take priority over fresh mappings. Start with the
[build flags](../Software/Open_Theremin_V4/build.h) and
[verification matrix](verification.md).

- USB serial and DIN listen to the same UART. Keep both release images at
  31,250 baud and match the Bridge baud. Higher rates are USB diagnostics
  only. The three-byte profile suppresses Channel Pressure. Exercise the
  variable-length profile when changing framing.
- On the 16 MHz Uno target, keep the sample interrupt within 512 cycles
  (32 µs). Keep MIDI formatting and UART waits in the foreground. At the
  default rate the 12-byte budget occupies 3.84 ms per 141-tick scheduling
  opportunity. Measure slip as well as throughput.
- Preserve whole bend and note transitions, paired rod controls and urgent
  Note Off and panic delivery. Coalesce pending continuous values without
  splitting a transaction. Stress simultaneous hand movement and release.
- Keep calibration and controller settings in separate EEPROM records.
  Validate ranges and CRC, preserve the previous valid generation, commit
  magic last and verify readback. Test corrupt slots and interrupted migration.
  On a missing clock, verify bounded calibration failure, timer restoration
  and recovery of DAC settings.

## Checks for this project

For firmware changes, use Node.js 20.19, Arduino CLI 1.5.1 on the path
and the AVR core pinned by [firmware CI](../.github/workflows/firmware-verification.yml).
Run from the repository root.

```sh
arduino-cli core update-index
arduino-cli core install arduino:avr@1.8.8
npm --prefix tests ci
npm --prefix tests run test:syntax
npm --prefix tests test
```

The final command builds the Uno profiles defined in the
[verification runner](../tests/run-verification.cjs) and the calibration sketch,
then exercises the compiled code with AVR8js. Use the [verification matrix](verification.md)
for the cases covered by each profile. Record flash and static RAM, worst
interrupt time, burst size and [CC7 response](volume-response.md) for
affected profiles. Coordinate intentional UART changes with the
[Bridge fixtures](https://github.com/fantuz/OpenTheremin-Bridge/tree/main/tests/fixtures).

For controller page changes run `node --check site/controller.js`. Follow
[site CI](../.github/workflows/controller-site.yml) for the Node 24,
Playwright and Chromium setup, then run `node scripts/test-site.cjs`.
Keep USB monitoring read-only, user-initiated and easy to disconnect.
Opening the port can reset the board. Close Bridge first.

## Evidence and delivery

Follow the [release checklist](release-checklist.md) and
[physical worksheet](hardware-smoke-test.md) for controller candidates.
Get authorization before flashing, saving settings or changing calibration.
Back up EEPROM first. Verify power-cycle retention and test panic, zero
and recovery through the paired Bridge. Record board revision, firmware
flags, HEX digest, driver and Bridge version. A simulated stream, USB
capture, DIN receiver, MCU TX trace and audible check answer different
questions. Report each separately.

Match the two sketch-only HEX files and `SHA256SUMS` against the exact
release source and manifest. Exclude calibration test images, EEPROM dumps
and bootloader images from normal downloads. Only `site/` belongs on Pages.

## From a request to a review

1. Check the existing issue, open PRs, local changes and current `main`.
   Name the affected boundary, expected result and recovery plan. Protect
   unfinished edits. Reproduce a defect with the smallest shareable fixture
   and keep a regression that fails on the previous behavior.
2. Use one focused branch and PR per requested change in this repository.
   Keep an integrated request in reviewable commits. Reuse an existing PR
   when asked. Preserve history and never push directly to `main`.
3. Run the focused tests, relevant lint and `git diff --check`. When remote
   work is authorized, commit and push the first coherent tested change
   and open a draft PR. Save the branch, URL and exact head SHA. If blocked,
   retain a local patch or bundle and explain what prevented the push.
4. Keep related issues current within the agreed scope. Record what is fixed,
   outstanding criteria and a follow-up owner or issue. Close only after
   merge and verified acceptance, with authorization. Keep a partial fix open
   or link the explicitly agreed narrower follow-up.

## Safe changes and useful measurements

- Arrange private reporting with the maintainer. Keep unresolved exploit details,
  reproductions, credentials, private inputs and identifying logs out of
  public reports. Use synthetic or approved fixtures, record provenance
   and review license terms before redistribution. Add a boundary regression
   for security fixes and keep sensitive reproductions private.
- Bound individual inputs and total queued or concurrent work. Reserve
  capacity before allocating. Test the limit and one over, a timeout,
  cancellation and failure. Confirm resources return to baseline, including
  workers, file handles, temporary files and reservations.
- Compare a retained release or commit on the same fixture, toolchain and
  hardware. Record workload, duration, warm-up, median and tail or range,
  failures and correctness alongside speed. Use small local probes and
  reproducible CI runs for broad comparisons. Retain sanitized raw results.
- Keep user-facing defaults, examples, errors, recovery and support claims
  aligned with the behavior. For interface changes check keyboard access,
  narrow layouts and unavailable or stale state.

## Review and release gates

- Use GitHub Actions for the broader matrix. Check that each required job
  covers the current head or its current proposed merge with the target.
  After a branch update, recheck the revision, results and review threads.
  Require passing results before merge. Explain missing, skipped or blocked
  checks. Diagnose failures before retrying only affected jobs. Keep the
  original failure and the retest. Batch related changes before expensive
  platform builds, especially on scarce macOS runners.
- For guidance-only edits, check links, examples, entry points and the PR
  template. The [guidance check](../.github/workflows/practice-links.yml)
  checks those files for structure and local references. Reviewers verify
  the substance. An editorial change grants no new product qualification.
- Review the complete diff against the current base. Resolve unexpected
  deletions, dependency changes and conflicts. Preserve both histories
  when supported. After an authorized merge compare the landed tree and
  intended changes against the reviewed revision and any intervening work.
- Merge, version, tag and publish only within the request and after the
  applicable gates pass. Check automatic release triggers first. Use
  least-privilege jobs and immutable action revisions. Tie verified artifacts
  to the tag commit, check published hashes and install or upgrade on the
  claimed targets. Preserve existing published bytes and report gaps.

## Evidence to leave behind

Record the tested SHA, environment, command or fixture, expected result,
actual result and remaining limits. Distinguish review, automated tests,
replay, packaged execution and real operation. A sustained-load claim
needs a duration, workload and failure criteria. Mark unrun checks
**NOT RUN** with a reason. Link the issue, CI result or sanitized record.

### Example acceptance test

Run a rapid volume change with a note release. Report the longest interrupt,
queued bytes, latency to Note Off and any dropped transaction per image.
