// Tests for the live CSI frame format and the UDP bridge.
// Run with: node tests/test-csi-frame.js
// No test framework, plain Node asserts. The bridge test starts the
// real bridge script on test-only ports and talks to it over UDP and
// HTTP, then stops it. No ESP32 hardware is needed or used.
'use strict';
const assert = require('assert');
const { spawn } = require('child_process');
const dgram = require('dgram');
const http = require('http');
const path = require('path');
const wifi = require('../src/wifi.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log('ok - ' + name);
}

// Sample raw CSI buffer, modelled on the upstream esp-csi
// csi_recv_router example output: signed bytes, imaginary first,
// real second, per subcarrier. First bytes: 67,48,4,0,0,0,0,0,0,0,
// 5,0,20,1,20,1,19,0,17,1,16,2,15,2,14,1,12,0,12,-1,12,-3.
const sampleBuf = [67, 48, 4, 0, 0, 0, 0, 0, 0, 0, 5, 0, 20, 1, 20, 1,
  19, 0, 17, 1, 16, 2, 15, 2, 14, 1, 12, 0, 12, -1, 12, -3];

check('raw CSI amplitudes match the firmware parse', function () {
  const amp = wifi.rawCsiAmplitudes(sampleBuf, false);
  assert.strictEqual(amp.length, 16);
  // Subcarrier 0: imag 67, real 48, sqrt(67^2 + 48^2) = 82.42, rounds to 82.
  assert.strictEqual(amp[0], 82);
  // Subcarrier 1: imag 4, real 0, amplitude 4.
  assert.strictEqual(amp[1], 4);
  // Subcarrier 5: imag 5, real 0, amplitude 5.
  assert.strictEqual(amp[5], 5);
  // Subcarrier 6: imag 20, real 1, sqrt(401) = 20.02, rounds to 20.
  assert.strictEqual(amp[6], 20);
});

check('first word invalid zeroes the first two subcarriers', function () {
  const amp = wifi.rawCsiAmplitudes(sampleBuf, true);
  assert.strictEqual(amp[0], 0);
  assert.strictEqual(amp[1], 0);
  assert.strictEqual(amp[5], 5);
});

check('raw CSI with fewer than 2 bytes is empty', function () {
  assert.deepStrictEqual(wifi.rawCsiAmplitudes([7], false), []);
  assert.deepStrictEqual(wifi.rawCsiAmplitudes([], false), []);
});

function goodFrame() {
  return {
    v: 1, node: 'ft-csi-01', seq: 123, ts: 45678, rssi: -42,
    channel: 6, n: 4, amp: [82, 4, 0, 5]
  };
}

check('parseCsiFrame accepts a good frame', function () {
  const r = wifi.parseCsiFrame(goodFrame());
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.frame.node, 'ft-csi-01');
});

check('parseCsiFrame rejects a bad version', function () {
  const f = goodFrame(); f.v = 2;
  const r = wifi.parseCsiFrame(f);
  assert.strictEqual(r.ok, false);
  assert.ok(r.error.indexOf('version') !== -1);
});

check('parseCsiFrame rejects an amplitude list that does not match n', function () {
  const f = goodFrame(); f.n = 5;
  assert.strictEqual(wifi.parseCsiFrame(f).ok, false);
});

check('parseCsiFrame rejects an out of range amplitude', function () {
  const f = goodFrame(); f.amp = [82, 4, 0, -1];
  assert.strictEqual(wifi.parseCsiFrame(f).ok, false);
});

check('parseCsiFrame rejects a frame with no node id', function () {
  const f = goodFrame(); delete f.node;
  assert.strictEqual(wifi.parseCsiFrame(f).ok, false);
});

check('parseCsiFrame rejects a missing frame', function () {
  assert.strictEqual(wifi.parseCsiFrame(null).ok, false);
  assert.strictEqual(wifi.parseCsiFrame('nope').ok, false);
});

check('csiFrameMeanAmp averages the amplitudes', function () {
  assert.strictEqual(wifi.csiFrameMeanAmp(goodFrame()), 22.75);
  assert.strictEqual(wifi.csiFrameMeanAmp(null), 0);
});

check('csiLiveSummary names the node, RSSI, channel, and subcarriers', function () {
  const s = wifi.csiLiveSummary({ ok: true, frame: goodFrame() }, 1.5);
  assert.ok(s.indexOf('ft-csi-01') !== -1);
  assert.ok(s.indexOf('-42') !== -1);
  assert.ok(s.indexOf('channel 6') !== -1);
  assert.ok(s.indexOf('4 subcarriers') !== -1);
  assert.ok(s.indexOf('1.5 seconds ago') !== -1);
});

check('CSI UDP default port is 4210', function () {
  assert.strictEqual(wifi.CSI_UDP_DEFAULT_PORT, 4210);
  assert.strictEqual(wifi.CSI_BRIDGE_DEFAULT_URL, 'http://127.0.0.1:4211/latest');
});

// Bridge round trip: start the real bridge on test-only ports, send
// one UDP frame, read it back over HTTP, then stop the bridge.
// If this machine blocks UDP sends, which this sandbox does with
// EPERM even to loopback, the UDP leg is skipped honestly and the
// HTTP side is still verified. The full round trip then needs a
// machine where UDP is allowed.
function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(body)); }
        catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

function waitForBridge(url, tries) {
  return httpGetJson(url).catch(() => {
    if (tries <= 0) throw new Error('bridge did not start');
    return new Promise((r) => setTimeout(r, 200)).then(() => waitForBridge(url, tries - 1));
  });
}

async function bridgeTest() {
  const bridgePath = path.join(__dirname, '..', 'firmware', 'esp32-csi-node', 'tools', 'csi_bridge.py');
  const udpPort = 14210, httpPort = 14211;
  const bridge = spawn('python3', [bridgePath, '--udp-port', String(udpPort), '--http-port', String(httpPort)], { stdio: 'ignore' });
  try {
    await waitForBridge('http://127.0.0.1:' + httpPort + '/latest', 25);
    const before = await httpGetJson('http://127.0.0.1:' + httpPort + '/latest');
    assert.strictEqual(before.frame, null);
    assert.strictEqual(before.count, 0);
    passed++;
    console.log('ok - bridge HTTP side up, /latest returns an empty frame');
    const frame = goodFrame();
    const client = dgram.createSocket('udp4');
    let sendErr = null;
    await new Promise((resolve) => {
      client.send(Buffer.from(JSON.stringify(frame)), udpPort, '127.0.0.1', (e) => {
        client.close();
        sendErr = e || null;
        resolve();
      });
    });
    if (sendErr && (sendErr.code === 'EPERM' || sendErr.code === 'EACCES')) {
      console.log('skip - UDP send blocked on this machine (' + sendErr.code + '), so the UDP to HTTP round trip was not run here. It needs a machine where UDP is allowed.');
      return;
    }
    if (sendErr) throw sendErr;
    let after = null;
    for (let i = 0; i < 25 && !after; i++) {
      await new Promise((r) => setTimeout(r, 200));
      const got = await httpGetJson('http://127.0.0.1:' + httpPort + '/latest');
      if (got.frame) after = got;
    }
    assert.ok(after, 'bridge never served the frame');
    assert.strictEqual(after.count, 1);
    assert.strictEqual(after.frame.node, 'ft-csi-01');
    assert.strictEqual(after.frame.seq, 123);
    assert.deepStrictEqual(after.frame.amp, [82, 4, 0, 5]);
    passed++;
    console.log('ok - bridge round trip: UDP frame in, HTTP latest out');
  } finally {
    bridge.kill('SIGTERM');
  }
}

bridgeTest().then(() => {
  console.log('\n' + passed + ' tests passed.');
}).catch((e) => {
  console.error('FAIL: ' + (e && e.message ? e.message : e));
  process.exit(1);
});
