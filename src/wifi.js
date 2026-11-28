// WiFi and BLE panel, and the ESP32 CSI motion module.
// A web page cannot scan WiFi networks. Browsers do not expose that API.
// So this panel is honest about three things:
// 1. It explains what a real scan needs, and lets you enter networks by hand.
// 2. It tries Web Bluetooth for nearby BLE advertisements where the browser
//    allows it, and says plainly when the browser blocks it.
// 3. It runs a CSI demo: synthetic CSI amplitude data, with a 60 second
//    empty-room calibration in real use, shortened to 10 seconds here for
//    the demo, so you can see the motion logic without hardware.
// Real CSI needs an ESP32-S3 node. See firmware/esp32-csi-node/README.md.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FTWiFi = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Room presence from RSSI: the loudest node is the closest room.
  // This only sees people carrying a Bluetooth or WiFi device. A guest
  // with no device is invisible. MAC addresses are randomised on modern
  // phones, so a MAC is not a stable person ID.
  function roomFromRssi(readings) {
    if (!readings || !readings.length) return null;
    var best = readings[0];
    readings.forEach(function (r) { if (r.rssi > best.rssi) best = r; });
    return { room: best.room, rssi: best.rssi, node: best.node, note: 'Loudest node is the closest room. Room level only, not a precise location.' };
  }

  function rssiToWords(rssi) {
    if (rssi >= -50) return 'Very close, strong signal';
    if (rssi >= -65) return 'Near, good signal';
    if (rssi >= -75) return 'In the next room, fair signal';
    if (rssi >= -85) return 'Far, weak signal';
    return 'Barely in range, very weak signal';
  }

  // CSI motion logic, pure function, testable without hardware.
  // baseline: array of amplitude samples from an empty room.
  // sample: one new amplitude value. Returns motion score 0 to 1.
  function csiMotionScore(baseline, sample) {
    if (!baseline || baseline.length < 10) return { score: 0, state: 'Calibrating, need more empty-room samples', calibrated: false };
    var mean = baseline.reduce(function (a, b) { return a + b; }, 0) / baseline.length;
    var variance = baseline.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / baseline.length;
    var sd = Math.sqrt(variance) || 1;
    var z = Math.abs(sample - mean) / sd;
    var score = Math.min(1, z / 6);
    var state = z > 4 ? 'Motion detected' : z > 2.5 ? 'Possible motion, weak' : 'No motion';
    return { score: Math.round(score * 100) / 100, z: Math.round(z * 100) / 100, state: state, calibrated: true };
  }

  function demoNetworks() {
    return [
      { ssid: 'HomeWiFi-5G', bssid: 'AA:BB:CC:11:22:33', rssi: -48, band: '5 GHz', note: 'Demo entry. A web page cannot scan WiFi, so enter your own networks by hand.' },
      { ssid: 'HomeWiFi-2G', bssid: 'AA:BB:CC:11:22:34', rssi: -62, band: '2.4 GHz', note: 'Demo entry.' },
      { ssid: 'NeighbourNet', bssid: 'DD:EE:FF:44:55:66', rssi: -81, band: '2.4 GHz', note: 'Demo entry. Seeing a neighbour network is normal. It tells you nothing about the people behind it.' }
    ];
  }

  function demoBleNodes() {
    return [
      { node: 'Living room node', room: 'Living room', rssi: -55 },
      { node: 'Bedroom node', room: 'Bedroom', rssi: -72 },
      { node: 'Kitchen node', room: 'Kitchen', rssi: -84 }
    ];
  }

  // Live CSI frames from the ESP32-S3 node. The node sends one JSON
  // frame per CSI packet over UDP to the bridge, and the bridge serves
  // the latest frame over local HTTP. A web page cannot open a UDP
  // socket, so the bridge owns the UDP side. Nothing here is faked:
  // parseCsiFrame rejects anything that is not a real frame.
  var CSI_UDP_DEFAULT_PORT = 4210;
  var CSI_BRIDGE_DEFAULT_URL = 'http://127.0.0.1:4211/latest';

  // Mirror of the firmware parse in firmware/esp32-csi-node/main.c,
  // function ft_parse_csi. buf is an array of signed bytes, imaginary
  // part first, real part second, per subcarrier. Returns amplitudes.
  // When firstWordInvalid is true, the first two subcarriers are
  // reported as 0, because the first four bytes are invalid on
  // ESP32-S3 due to a hardware limitation.
  function rawCsiAmplitudes(buf, firstWordInvalid) {
    if (!buf || buf.length < 2) return [];
    var n = Math.min(Math.floor(buf.length / 2), 64);
    var amp = [];
    for (var i = 0; i < n; i++) {
      var im = buf[2 * i], re = buf[2 * i + 1];
      amp.push(Math.round(Math.sqrt(im * im + re * re)));
    }
    if (firstWordInvalid && n >= 2) { amp[0] = 0; amp[1] = 0; }
    return amp;
  }

  // Validate one live CSI frame from the bridge. Returns { ok: true,
  // frame } or { ok: false, error }. A bad frame is an error, never
  // a guessed reading.
  function parseCsiFrame(frame) {
    if (!frame || typeof frame !== 'object') return { ok: false, error: 'No frame received.' };
    if (frame.v !== 1) return { ok: false, error: 'Unknown CSI frame version: ' + frame.v + '. Expected version 1.' };
    if (typeof frame.node !== 'string' || !frame.node) return { ok: false, error: 'Frame has no node id.' };
    if (typeof frame.seq !== 'number' || typeof frame.ts !== 'number') return { ok: false, error: 'Frame has no sequence number or timestamp.' };
    if (typeof frame.rssi !== 'number' || typeof frame.channel !== 'number') return { ok: false, error: 'Frame has no RSSI or channel.' };
    if (typeof frame.n !== 'number' || frame.n < 1 || frame.n > 64) return { ok: false, error: 'Frame subcarrier count is out of range: ' + frame.n + '. Expected 1 to 64.' };
    if (!frame.amp || frame.amp.length !== frame.n) return { ok: false, error: 'Frame amplitude list length does not match its subcarrier count.' };
    for (var i = 0; i < frame.amp.length; i++) {
      if (typeof frame.amp[i] !== 'number' || frame.amp[i] < 0 || frame.amp[i] > 65535) {
        return { ok: false, error: 'Frame amplitude at subcarrier ' + i + ' is out of range.' };
      }
    }
    return { ok: true, frame: frame };
  }

  function csiFrameMeanAmp(frame) {
    if (!frame || !frame.amp || !frame.amp.length) return 0;
    var sum = frame.amp.reduce(function (a, b) { return a + b; }, 0);
    return Math.round((sum / frame.amp.length) * 100) / 100;
  }

  function csiLiveSummary(parsed, ageSec) {
    var f = parsed.frame;
    var out = 'Live CSI from node ' + f.node + ', frame ' + f.seq + '. RSSI ' + f.rssi +
      ' dBm, channel ' + f.channel + ', ' + f.n + ' subcarriers, mean amplitude ' +
      csiFrameMeanAmp(f) + '.';
    if (typeof ageSec === 'number') out += ' Last frame ' + Math.round(ageSec * 10) / 10 + ' seconds ago.';
    return out;
  }

  return {
    roomFromRssi: roomFromRssi,
    rssiToWords: rssiToWords,
    csiMotionScore: csiMotionScore,
    demoNetworks: demoNetworks,
    demoBleNodes: demoBleNodes,
    CSI_UDP_DEFAULT_PORT: CSI_UDP_DEFAULT_PORT,
    CSI_BRIDGE_DEFAULT_URL: CSI_BRIDGE_DEFAULT_URL,
    rawCsiAmplitudes: rawCsiAmplitudes,
    parseCsiFrame: parseCsiFrame,
    csiFrameMeanAmp: csiFrameMeanAmp,
    csiLiveSummary: csiLiveSummary
  };
});
