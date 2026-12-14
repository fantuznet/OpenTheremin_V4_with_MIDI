# Volume control response on the V4

This study follows [the seven-image benchmark](https://github.com/fantuznet/OpenTheremin_V4_with_MIDI/issues/16). It compares the two [v2.3.0 controller images](https://github.com/fantuznet/OpenTheremin_V4_with_MIDI/releases/tag/v2.3.0) and the [instrument proposed to MrDham](https://github.com/MrDham/OpenTheremin_V4_with_MIDI/pull/28) at `6d126eb` with the corresponding builds on this branch. No physical instrument was connected to the simulator.

## Why the loop can move while the hand is still

The pitch oscillator uses a hardware timestamp. Interrupt INT0 reads the volume timestamp in software, so a busy sample interrupt can delay it. Near a MIDI boundary, 64 Timer1 counts (4 μs) span a complete CC7 unit. The quarter-step filter reduces these variations but the final integer can still cross a boundary in either direction.

The candidate checks a margin of 14 mapped counts around a boundary, where a CC7 unit is 32 counts. Only a change inside that margin needs three matching observations. A stable small movement can therefore cost two extra scheduler visits, nominally about 9 ms with no contention. A brief movement near the boundary may be suppressed. Large changes, full scale, zero, leaving silence, note attacks and mapping refreshes bypass the check. The last transmitted CC7 is kept separate from the raw value used for note triggering and velocity.

## Why the instrument was slower with both hands moving

Against [MrDham V2.1](https://github.com/MrDham/OpenTheremin_V4_with_MIDI/tree/9cc63d8a384ec2f64ae6f88d1d5c9dd100004ba9), the baseline instrument went from 6.26 to 8.75 ms with simultaneous steps but from 7.42 to 7.06 ms with pitch held steady. The coefficient and debounce time were unchanged. Two effects were visible in the simultaneous runs.

1. The foreground waits for the UART. While occupied, new loop periods can replace an unread one, slowing progress of the volume filter. Watching the ready flag from 150 to 517 ms over 16 phases showed 1,815 replacements in 5,414 publications on the proposed instrument, compared with 315 in 5,414 on V2.1. These are sensor updates, not MIDI bytes or audio samples.
2. Pressure or pitch bend preceded CC7 on 112 of 128 crossings. Three preceding bytes take 0.96 ms on the wire, five take 1.60 ms.

The candidate checks once for a waiting volume capture after the MIDI visit when the loop is mapped to CC7. It sends CC7 first when rod CC is disabled and all eight possible continuous bytes fit. Constrained visits keep round-robin scheduling. The interrupt code, calibration, EEPROM format, UART rate and 12-byte budget per 141 sample ticks remain unchanged.

## Results in the emulator

Each row covers 128 paired steps, 16 phases and a separate 120 steady holds. Times are milliseconds. An update is a CC7 message inside the settled measurement interval. A hold counts as noisy if its value changed at least once. The baseline instrument and both candidates with audio still show some variation.

| Image | CC7 median / p95 | Noisy holds | Updates | Peak sample edge to return |
| --- | ---: | ---: | ---: | ---: |
| MIDI only v2.3.0 | 7.39 / 9.57 | 52 | 187 | 13.50 μs |
| MIDI only candidate | 7.18 / 9.37 | 2 | 2 | 13.38 μs |
| Audio + MIDI v2.3.0 | 7.50 / 9.32 | 115 | 783 | 26.63 μs |
| Audio + MIDI candidate | 7.49 / 9.39 | 70 | 206 | 26.31 μs |
| PR #28 instrument | 8.75 / 10.87 | 111 | 922 | 27.06 μs |
| Instrument candidate | 7.11 / 9.46 | 69 | 239 | 27.38 μs |

With steady pitch the candidate instrument reached the median CC7 midpoint in 6.75 ms. During simultaneous motion, measured against each control’s own midpoint between its preceding value and its value after 44 ms, instrument pressure changed from 9.25 to 9.14 ms and bend from 9.19 to 9.62 ms. CC18 on the muted controller changed from 7.41 to 8.01 ms, and from 7.90 to 8.24 ms with audio. These are trade-offs to check with a player. No candidate exceeded the 32 μs sample period in these runs (364,999 edges each).

On a separate single-phase digital audio render both candidate audio profiles measured 440.12 Hz for A4. All eight timbre RMS levels stayed within 0.43% of their corresponding baselines. With volume edges removed before Mute, sustained DAC silence followed in 0.60 ms or less. The muted build stayed silent throughout. This does not establish analog sound quality, physical oscillator stability or end-to-end latency.

## Repeating the checks

From the repository root run `npm --prefix tests ci` followed by `npm --prefix tests test`. The [verification matrix](verification.md) builds the muted controller, audio controller and opt-in instrument alongside the other UART profiles. For a focused check on already compiled images use

```sh
node tests/check-midi.cjs tests/.build/default/Open_Theremin_V4.ino.hex 31250 --volume-response
node tests/check-midi.cjs tests/.build/audio/Open_Theremin_V4.ino.hex 31250 --volume-response --audio-enabled
node tests/check-midi.cjs tests/.build/instrument/Open_Theremin_V4.ino.hex 31250 --volume-response --instrument
```

The CI regression uses four alignments, 32 paired steps and 40 settled holds per build, then tests small steps, quiet note activation, both endpoints and Mute. It uses a shorter combined sequence, so its exact counts differ from the separate full-length trials above. The [baseline issue](https://github.com/fantuznet/OpenTheremin_V4_with_MIDI/issues/16) describes the longer measurement. Half-periods for the ten fixed levels were 6,720, 7,100, 7,500, 7,880, 8,280, 8,700, 9,100, 9,480, 9,880 and 10,280 CPU cycles. For these holds the pitch half-period was 9,582 cycles.

AVR8js timestamps UART writes. Our estimate adds one 320 μs character for the final byte. Its transmit-buffer model differs from the physical ATmega328P. [OpenTheremin Bridge](https://github.com/fantuz/OpenTheremin-Bridge), USB and the host are outside the timing measurement. See [hardware testing](https://github.com/fantuznet/OpenTheremin_V4_with_MIDI/issues/19) and [the MCU TX trace](https://github.com/fantuznet/OpenTheremin_V4_with_MIDI/issues/12).
