# OpenTheremin V4 v2.4.0-rc.1

Use [v2.3.1](https://github.com/fantuznet/OpenTheremin_V4_with_MIDI/releases/tag/v2.3.1) for the current stable firmware. This release candidate tests two changes to the volume loop. Both downloads target the ATmega328P Uno at 16 MHz and use 31,250 baud. The menu, save gesture and EEPROM layout are unchanged. Valid saved mappings still take priority over CC7 and CC18 on channel 2.

| Build | Arduino CLI C++ flags | Intended test |
| --- | --- | --- |
| MIDI only | `-DOT_ADAPTIVE_CC7=1` | Follow a continuous fader movement while keeping small reversals under control |
| Audio + MIDI | `-DOT_MUTE_AUDIO=0 -DOT_EARLY_VOLUME_STAMP=1` | Reduce CC7 chatter when the onboard synthesizer is running |

## One sketch

Use the [shared configuration](../Software/Open_Theremin_V4/build.h) or pass the flags via `compiler.cpp.extra_flags`. The unchanged defaults reproduce the stable MIDI-only image. Setting only `OT_MUTE_AUDIO=0` reproduces stable Audio + MIDI. The RC settings are opt-in when compiling from source. Do not combine the adaptive filter with the early timestamp. Changing the audio profile requires a new build and flash. No runtime menu or EEPROM change is needed.

```sh
arduino-cli compile --fqbn arduino:avr:uno --clean --build-path build/rc-muted --build-property "compiler.cpp.extra_flags=-DOT_ADAPTIVE_CC7=1" Software/Open_Theremin_V4
arduino-cli compile --fqbn arduino:avr:uno --clean --build-path build/rc-audio --build-property "compiler.cpp.extra_flags=-DOT_MUTE_AUDIO=0 -DOT_EARLY_VOLUME_STAMP=1" Software/Open_Theremin_V4
```

**MIDI only.** After two successful CC7 moves in one direction, continuing movement needs a margin of 3 mapped counts. The usual margin is 14. The direction expires after six visits without progress. Only successfully sent steps count toward a run. The endpoints, attack, refresh and velocity paths retain their existing behavior. The optional `OT_ADAPTIVE_CC7=2` requires three moves and expires after three visits. It is covered by CI and is absent from the two RC downloads.

**Audio + MIDI.** The volume edge normally waits for INT0 to read Timer1. A busy sound interrupt can shift that read enough to cross a CC7 boundary. The RC samples the pending flag four times within the non-nested audio interrupt. INT0 uses the first timestamp if available, otherwise reads Timer1 directly. INT0 still resets the debounce counter. The lookup uses the same ten phase bits. Earlier timing also affects the volume estimate used for CV, gate, attacks and sound.

## Simulation evidence

These local results compare v2.3.1 with RC1. We replayed 36 sequences per build at 12 combinations of starting value, offset and interrupt phase. Each sequence moved pitch while the loop rose and fell over 14 and 16 units. Inputs included clean oscillator periods, seeded ±24-cycle noise and short disturbances. A level counted once when it set a new extreme in the intended direction. Delay measures the first midpoint crossing through the last UART byte. It excludes USB, the desktop bridge and the target application.

| Check | MIDI only | Audio + MIDI |
| --- | ---: | ---: |
| Forward levels out of 1,872 | 1,713 → 1,830 | 1,394 → 1,737 |
| Median threshold delay in ms | 13.36 → 9.69 | 10.27 → 12.91 |
| 95th percentile delay in ms | 20.18 → 14.17 | 20.81 → 18.65 |
| CC7 updates after 60 ms of settling | 109 → 90 | 431 → 110 |
| Correct one-unit moves out of 216 | 181 → 175 | 140 → 179 |

All four images met 2,098,125 sample deadlines each in this comparison. A separate instrument-profile test found slightly greater DAC latch variation with early capture. The tests cannot establish analog audio quality or physical DIN behavior. The fast filter can miss small gestures near boundaries. The audio build can take longer to follow a gradual change or reverse direction.

Run `npm --prefix tests ci` and `npm --prefix tests test` with Arduino CLI and arduino:avr 1.8.8 installed. CI includes a shorter four-phase ramp test, quiet holds, single steps, both endpoints, mute, calibration timeout, saved profiles, note lifecycle and audio playback. The RC artifacts are separate from the default images.

## Hardware checks before promotion

1. Save a copy of your existing firmware and EEPROM if available. Use a normal sketch upload. Avoid a chip erase or bootloader upload. Leave Function untouched during upload.
2. Select the numbered serial port at 31,250 in [OpenTheremin Bridge](https://github.com/fantuz/OpenTheremin-Bridge/releases/tag/v0.5.1). Listen on the built-in MIDI port or loopMIDI. Select only one route.
3. Compare stationary CC7, small gestures, slow fades, fast sweeps, reversals, both endpoints and CC18. Verify USB reconnection. Keep mappings identical between comparisons.
4. For the audio build, start at low speaker volume. Check pitch, quiet attacks, timbre, gate, CV and mute. Check calibration separately when ready to update the stored calibration.
5. Roll back using the corresponding [v2.3.1 HEX](https://github.com/fantuznet/OpenTheremin_V4_with_MIDI/releases/tag/v2.3.1). A firmware rollback alone cannot undo any settings or calibration saved during testing.

Track results in [issue #17](https://github.com/fantuznet/OpenTheremin_V4_with_MIDI/issues/17). Physical DIN remains outside this test.
