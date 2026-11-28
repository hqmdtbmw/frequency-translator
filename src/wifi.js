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

  return {
    roomFromRssi: roomFromRssi,
    rssiToWords: rssiToWords,
    csiMotionScore: csiMotionScore,
    demoNetworks: demoNetworks,
    demoBleNodes: demoBleNodes
  };
});
