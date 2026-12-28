// Build definitions

#ifndef _BUILD_H
#define _BUILD_H

// Keep the muted CC7/CC18 controller as the fork default. Set to 0 for
// the upstream instrument profile with sound and notes. Valid saved MIDI
// settings take priority in either build. Audio and framing remain build flags.
#ifndef OT_CONTROLLER_PROFILE
#define OT_CONTROLLER_PROFILE 1
#endif
#if OT_CONTROLLER_PROFILE != 0 && OT_CONTROLLER_PROFILE != 1
#error "OT_CONTROLLER_PROFILE must be 0 or 1."
#endif

// USB serial and physical MIDI DIN share one stream.
// USB-only builds may select 115200 or 57600 instead.
// Arduino CLI can override this with compiler.cpp.extra_flags=-DOT_MIDI_BAUD=31250.
#ifndef OT_MIDI_BAUD
#define OT_MIDI_BAUD 31250UL
#endif
#if OT_MIDI_BAUD != 115200UL && OT_MIDI_BAUD != 57600UL && OT_MIDI_BAUD != 31250UL
#error "OT_MIDI_BAUD must be 31250, 57600, or 115200."
#endif

// The foreground scheduler sends only complete MIDI messages. At the DIN rate,
// twelve bytes occupy 3.84 ms inside the 4.512 ms (141 sample-tick) window,
// leaving 672 us for foreground work while the 31.25 kHz sample ISR continues
// to preempt normally. Nine bytes is the minimum that can carry an atomic
// panic or legato transition.
#ifndef OT_MIDI_SCHEDULER_TICKS
#define OT_MIDI_SCHEDULER_TICKS 141UL
#endif
#ifndef OT_MIDI_WINDOW_BYTES
#define OT_MIDI_WINDOW_BYTES 12UL
#endif
#if OT_MIDI_WINDOW_BYTES < 9UL
#error "OT_MIDI_WINDOW_BYTES must fit the nine-byte lifecycle transaction."
#endif
#if OT_MIDI_WINDOW_BYTES > 255UL || OT_MIDI_SCHEDULER_TICKS > 65535UL
#error "MIDI scheduler constants exceed their AVR counter types."
#endif
#if (OT_MIDI_WINDOW_BYTES * 10UL * 1000000UL) > (OT_MIDI_SCHEDULER_TICKS * 32UL * OT_MIDI_BAUD)
#error "OT_MIDI_WINDOW_BYTES exceeds the configured scheduler wire-time window."
#endif

// Legacy fixed-three-byte serial bridges cannot frame the two-byte MIDI
// channel-pressure message. The Rust OpenTheremin Bridge and standard DIN MIDI
// handle variable message lengths correctly. Allow pressure by default for
// instruments. Set to 1 for bridges that require fixed three-byte messages.
#ifndef OT_MIDI_THREE_BYTE_ONLY
#define OT_MIDI_THREE_BYTE_ONLY OT_CONTROLLER_PROFILE
#endif
#if OT_MIDI_THREE_BYTE_ONLY != 0 && OT_MIDI_THREE_BYTE_ONLY != 1
#error "OT_MIDI_THREE_BYTE_ONLY must be 0 or 1."
#endif

// Controller-only builds hold the audio DAC at its silent midpoint and remove
// wavetable generation from the sample interrupt. Set to 0 for normal audio.
#ifndef OT_MUTE_AUDIO
#define OT_MUTE_AUDIO OT_CONTROLLER_PROFILE
#endif
#if OT_MUTE_AUDIO != 0 && OT_MUTE_AUDIO != 1
#error "OT_MUTE_AUDIO must be 0 or 1."
#endif

// RC options. Keep the v2.3.1 behavior unless a build explicitly opts in.
// Enable only on builds that include the audio ISR and wave tables.
#ifndef OT_EARLY_VOLUME_STAMP
#define OT_EARLY_VOLUME_STAMP 0
#endif
#if OT_EARLY_VOLUME_STAMP != 0 && OT_EARLY_VOLUME_STAMP != 1
#error "OT_EARLY_VOLUME_STAMP must be 0 or 1."
#endif
#if OT_EARLY_VOLUME_STAMP && OT_MUTE_AUDIO
#error "OT_EARLY_VOLUME_STAMP requires audio."
#endif

// MIDI-only CC7 directional hysteresis. 0 keeps the stable fixed margin.
// 1 relaxes it after two updates. 2 requires three and expires sooner.
#ifndef OT_ADAPTIVE_CC7
#define OT_ADAPTIVE_CC7 0
#endif
#if OT_ADAPTIVE_CC7 < 0 || OT_ADAPTIVE_CC7 > 2
#error "OT_ADAPTIVE_CC7 must be 0, 1 or 2."
#endif
#if OT_ADAPTIVE_CC7 && !OT_MUTE_AUDIO
#error "OT_ADAPTIVE_CC7 requires a muted build."
#endif

// Set to build with logarithmic 1V/oct pitch control voltage output
#define CV_LOG 1

// Set the trigger levels for the Gate signal (0 to 127 in preparation for later midi extensions)
#define GATE_ON  20 // That's the level which will drive the Gate high when volume increases from lower
#define GATE_OFF 16 // That's the level which will drive the Gate low when volume decreases from higher
// Making both values equal risk the gate signal to bounce, leave at least 4 (hysteresis) between both.
// Set both to 128 to disable the Gate Signal.

#endif // _BUILD_H
