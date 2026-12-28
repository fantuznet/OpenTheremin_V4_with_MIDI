#!/usr/bin/env node
'use strict';

// Compile the firmware's actual decision function in isolation so the same
// exact levels can be tested on each side of a CC7 boundary, without jitter.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const avr = require('avr8js');

const sketch = path.resolve(__dirname, '../Software/Open_Theremin_V4');
const root = process.argv[2] || path.join(__dirname, '.build');
const dir = path.resolve(root, 'cc7-boundary');
fs.mkdirSync(dir, {recursive: true});

const source = fs.readFileSync(path.join(sketch, 'application.cpp'), 'utf8');
function section(start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  assert(first >= 0 && last > first, 'Cannot find firmware section starting at ' + start);
  return source.slice(first, last);
}
fs.writeFileSync(path.join(dir, 'cc7-under-test.h'),
  section('static uint8_t sent_volume_cc', 'static uint8_t midi_velocity') +
  section('static uint8_t volumeControllerValue(', 'void Application::midi_drain_continuous('));

const properties = execFileSync(process.env.ARDUINO_CLI || 'arduino-cli',
  ['compile', '--show-properties', '--fqbn', 'arduino:avr:uno', sketch], {encoding: 'utf8'});
const compiler = /^compiler\.path=(.+)$/m.exec(properties);
assert(compiler, 'Arduino CLI did not report the Uno compiler path');
function tool(name, args) {
  const file = name + (process.platform === 'win32' ? '.exe' : '');
  return execFileSync(path.join(compiler[1], file), args, {cwd: dir, encoding: 'utf8'});
}

for (const mode of [0, 1, 2]) {
  const elf = 'boundary-' + mode + '.elf';
  const bin = 'boundary-' + mode + '.bin';
  tool('avr-g++', ['-mmcu=atmega328p', '-std=gnu++11', '-Os', '-I.', '-DOT_ADAPTIVE_CC7=' + mode,
    path.join(__dirname, 'cc7-boundary.cpp'), '-o', elf]);
  tool('avr-objcopy', ['-O', 'binary', elf, bin]);
  const flash = new Uint16Array(16384);
  new Uint8Array(flash.buffer).set(fs.readFileSync(path.join(dir, bin)));
  const cpu = new avr.CPU(flash);
  const stop = 0x9598; // AVR BREAK instruction emitted by the test.
  while (cpu.cycles < 30000000 && cpu.progMem[cpu.pc] !== stop) {
    avr.avrInstruction(cpu);
    cpu.tick();
  }
  assert.equal(cpu.progMem[cpu.pc], stop, 'CC7 test timed out in mode ' + mode);

  const symbols = tool('avr-nm', [elf]);
  function result(name) {
    const match = new RegExp('^([0-9a-fA-F]+) [Bb] ' + name + '$', 'm').exec(symbols);
    assert(match, 'Missing AVR test symbol ' + name);
    return cpu.dataView.getUint16(parseInt(match[1], 16) & 0xffff, true);
  }
  const checks = result('checks');
  assert.equal(result('failureLine'), 0, 'CC7 mode ' + mode + ' failed at cc7-boundary.cpp line ' +
    result('failureLine'));
  assert(checks > 16000, 'Incomplete CC7 boundary sweep');
  console.log(JSON.stringify({test: 'cc7-boundary', mode, checks, cycles: cpu.cycles}));
}
