'use strict';

const assert = require('node:assert/strict');

// A 16-unit sweep in each direction, with the rod moving independently.
// Exercise both sides of a quantization boundary at several edge alignments.
const ramps = [[180, 320, 1], [560, 320, -1], [940, 160, 1], [1160, 160, -1]];
const low = phase => [7588, 7604, 6948, 6964][phase];
const base = phase => phase < 2 ? 39 : 19;

function halfPeriod(ms, phase) {
  if (ms < 100) return 5300;
  for (const [start, duration, direction] of ramps) {
    if (ms < start + duration) {
      const delta = Math.round(512 * Math.max(0, ms - start) / duration);
      return low(phase) + (direction > 0 ? delta : 512 - delta);
    }
  }
  if (ms < 1410) return low(phase);
  if (ms < 1490) return 11400;
  if (ms < 1570) return 5300;
  return low(phase);
}

function analyze(messages, cyclesPerMs, phase) {
  // Account for the final 8N1 byte at 31,250 baud.
  const events = messages.filter(m => m.status === 0xb1 && m.data[0] === 7)
    .map(m => [(m.endCycle + 5120) / cyclesPerMs, m.data[1]]);
  const at = t => events.findLast(([ms]) => ms < t)?.[1];
  assert.equal(at(1490), 127);
  assert.equal(at(1570), 0);
  assert(Math.abs(at(1650) - base(phase)) <= 1, 'CC7 did not reopen');
  assert.deepEqual(messages.slice(-2).map(m => [m.status, ...m.data]),
    [[0xb1, 123, 0], [0xb1, 120, 0]]);
  let forward = 0;
  let reverse = 0;
  for (const [start, duration, direction] of ramps) {
    let last = at(start + 5);
    assert(Number.isInteger(last));
    let best = last;
    for (const [ms, v] of events) {
      if (ms < start + 5 || ms >= start + duration + 5) continue;
      if ((v - last) * direction < 0) reverse++;
      if ((v - best) * direction > 0) {
        // Only new extremes count. Backtracking cannot fill a skipped level.
        if (v >= base(phase) + 2 && v <= base(phase) + 15) forward++;
        best = v;
      }
      last = v;
    }
  }
  return {forward, reverse};
}

function check(traces) {
  const forward = traces.reduce((n, t) => n + t.rampMetrics.forward, 0);
  const reverse = traces.reduce((n, t) => n + t.rampMetrics.reverse, 0);
  const targets = traces.length * ramps.length * 14;
  console.log(JSON.stringify({summary: 'RC CC7 ramps', forward, targets, reverse,
    peakCycles: Math.max(...traces.map(t => t.maxEdgeToReturn))}));
  assert(forward >= targets * 0.94, 'Too many intermediate levels skipped');
  assert(reverse <= 2, 'Repeated changes against the sweep direction');
}

module.exports = {halfPeriod, analyze, check};
