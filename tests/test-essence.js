// Tests for the Essence Number, the RF registry, and the anomaly scanner.
// Run with: node tests/test-essence.js
// No test framework, no network, plain Node asserts.
'use strict';
const assert = require('assert');
const essence = require('../src/essence.js');
const rf = require('../src/rf.js');
const anomaly = require('../src/anomaly.js');
const wifi = require('../src/wifi.js');
const spectrum = require('../src/spectrum.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log('ok - ' + name);
}

// Essence Number, worked example from docs/ESSENCE.md
check('essence worked example is 65.5', function () {
  const r = essence.essenceNumber({
    tempoStability: 0.8, harmonicRichness: 0.6, dynamicRange: 0.5,
    valence: 0.62, arousal: 0.71, structure: 0.7
  });
  assert.strictEqual(r.score, 65.5);
  assert.strictEqual(r.low, 61.9);
  assert.strictEqual(r.high, 69.0);
  assert.strictEqual(r.interval, 3.5);
});

check('essence weights sum to 1', function () {
  const sum = Object.values(essence.WEIGHTS).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
});

check('essence all zeros is 0, all ones is 100', function () {
  assert.strictEqual(essence.essenceNumber({}).score, 0);
  const full = essence.essenceNumber({
    tempoStability: 1, harmonicRichness: 1, dynamicRange: 1,
    valence: 1, arousal: 1, structure: 1
  });
  assert.strictEqual(full.score, 100);
});

check('essence clamps out of range inputs', function () {
  const r = essence.essenceNumber({
    tempoStability: 2, harmonicRichness: -1, dynamicRange: 0.5,
    valence: 0.5, arousal: 0.5, structure: 0.5
  });
  assert.strictEqual(r.inputs.tempoStability, 1);
  assert.strictEqual(r.inputs.harmonicRichness, 0);
});

check('essence is deterministic', function () {
  const input = { tempoStability: 0.3, harmonicRichness: 0.9, dynamicRange: 0.4, valence: 0.2, arousal: 0.8, structure: 0.6 };
  assert.deepStrictEqual(essence.essenceNumber(input), essence.essenceNumber(input));
});

check('valence and arousal estimate stays in 0 to 1', function () {
  const m = essence.estimateValenceArousal({ brightness: 1, loudness: 1, tempoNorm: 1 });
  assert.ok(m.valence >= 0 && m.valence <= 1);
  assert.ok(m.arousal >= 0 && m.arousal <= 1);
  assert.strictEqual(m.valenceInterval, 0.18);
  assert.strictEqual(m.arousalInterval, 0.15);
});

// RF registry
check('1090 MHz matches ADS-B', function () {
  assert.strictEqual(rf.matchDecoder(1090).id, 'adsb');
});

check('162 MHz matches AIS', function () {
  assert.strictEqual(rf.matchDecoder(162).id, 'ais');
});

check('433.92 MHz matches LoRa or rtl_433, never invents a message', function () {
  const d = rf.matchDecoder(433.92);
  assert.ok(d);
  const c = rf.classify(433.92, {});
  assert.strictEqual(c.message, null);
});

check('unknown frequency says no known decoder matched this signal, with what was measured', function () {
  const c = rf.classify(1420, { snrDb: 20, bandwidthHz: 2000000, durationSec: 2 });
  assert.strictEqual(c.status, 'Unknown');
  assert.strictEqual(c.confidence, 0);
  assert.strictEqual(c.message, null);
  assert.ok(c.plain.includes('No known decoder matched this signal'));
  assert.ok(c.plain.includes('1420 MHz'));
  assert.ok(c.plain.includes('2000000 Hz'));
  assert.ok(c.plain.includes('20 dB'));
});

// Displayed SNR cap: the raw calculation is unchanged, display is capped.
check('displayed SNR is capped at 120 dB on a clean synthetic signal', function () {
  const mags = new Float64Array(512).fill(1e-9);
  mags[120] = 1;
  const raw = spectrum.snrDb(mags, 120);
  assert.ok(raw > 120, 'raw SNR should still show the clean-spectrum quirk, got ' + raw);
  assert.strictEqual(spectrum.displaySnrDb(mags, 120), 120);
  assert.strictEqual(spectrum.capSnrDb(191.7), 120);
  assert.strictEqual(spectrum.capSnrDb(42.3), 42.3);
  assert.strictEqual(spectrum.MAX_DISPLAY_SNR_DB, 120);
});

check('CRC validated decode is in the 0.95 to 1.0 band, never 1.00', function () {
  const c = rf.classify(1090, { crcValid: true });
  assert.ok(c.confidence >= 0.95 && c.confidence < 1.0);
});

check('demo decode is labelled demo', function () {
  const d = rf.demoDecode('adsb');
  assert.ok(d.confidenceLabel.includes('DEMO'));
});

// Anomaly scanner
check('anomaly scanner finds a narrow peak and labels it CANDIDATE', function () {
  const mags = new Float64Array(512).fill(10);
  mags[120] = 200;
  const found = anomaly.scan(mags, 10, 0, { thresholdDb: 12 });
  assert.strictEqual(found.length, 1);
  assert.strictEqual(found[0].label, 'CANDIDATE');
  assert.strictEqual(found[0].frequencyHz, 1200);
  assert.ok(found[0].snrDb > 12);
  assert.ok(found[0].verify.length >= 3);
});

check('anomaly scanner finds nothing on a flat spectrum', function () {
  const mags = new Float64Array(512).fill(10);
  assert.strictEqual(anomaly.scan(mags, 10, 0, { thresholdDb: 12 }).length, 0);
});

// WiFi CSI logic
check('CSI motion score is low for a still room sample', function () {
  const baseline = Array.from({ length: 20 }, () => 50 + Math.random() * 2);
  const r = wifi.csiMotionScore(baseline, 51);
  assert.strictEqual(r.calibrated, true);
  assert.ok(r.score < 0.5);
});

check('CSI motion score is high for a far sample', function () {
  const baseline = Array.from({ length: 20 }, () => 50);
  const r = wifi.csiMotionScore(baseline, 90);
  assert.strictEqual(r.state, 'Motion detected');
});

check('RSSI room logic picks the loudest node', function () {
  const room = wifi.roomFromRssi([
    { room: 'Kitchen', rssi: -84, node: 'kitchen' },
    { room: 'Living room', rssi: -55, node: 'living' }
  ]);
  assert.strictEqual(room.room, 'Living room');
});

console.log('\n' + passed + ' tests passed.');
