// Decoder registry: allow-list only. Anything not in the list is Unknown.
// Works in the browser (fetch the JSON) and in Node (require the JSON).
// Confidence bands come from src/knowledge/confidence.json.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FTRF = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DECODERS = [
    { id: 'fm', name: 'FM broadcast', modulation: 'FM', freqs: [88, 108], decoder: 'RTL-SDR + Gqrx / SDR++ / SDRangel', fields: ['station audio', 'RDS text where broadcast'], legal: 'public broadcast' },
    { id: 'am', name: 'AM broadcast, shortwave, airband', modulation: 'AM', freqs: [0.5, 30, 118, 137], decoder: 'RTL-SDR + Gqrx / SDR++ / SDRangel', fields: ['station audio', 'voice'], legal: 'public broadcast' },
    { id: 'adsb', name: 'ADS-B aircraft', modulation: 'PPM', freqs: [1090], decoder: 'dump1090 or equivalent', fields: ['callsign', 'altitude', 'speed', 'position'], legal: 'public broadcast by design' },
    { id: 'ais', name: 'AIS ships', modulation: 'GMSK', freqs: [161.975, 162.025], decoder: 'AIS-catcher or equivalent', fields: ['vessel identity', 'position', 'speed', 'course'], legal: 'public broadcast by design' },
    { id: 'lora', name: 'LoRa / LoRaWAN / Meshtastic', modulation: 'CSS chirp spread spectrum', freqs: [433, 868, 915], decoder: 'LoRa CSS PHY decoder', fields: ['device id', 'payload where unencrypted'], legal: 'public or own device only, encrypted mesh stays encrypted' },
    { id: 'rtl433', name: 'ISM sensors and remotes (rtl_433)', modulation: 'OOK / FSK', freqs: [433.92, 868, 915], decoder: 'rtl_433, 200 plus device types', fields: ['temperature', 'humidity', 'door contact', 'weather station data'], legal: 'unencrypted ISM telemetry' },
    { id: 'ble', name: 'Bluetooth LE advertising', modulation: 'GFSK, 2 MHz advertising channels', freqs: [2402, 2426, 2480], decoder: 'HackRF or Lime class SDR, advertising packets only', fields: ['advertiser address, hashed', 'advertised name and services where public'], legal: 'advertising packets only, not connected encrypted data' },
    { id: 'pocsag', name: 'POCSAG pagers', modulation: 'FSK', freqs: [138, 153, 439], decoder: 'POCSAG decoder in SDRangel or equivalent', fields: ['pager address', 'message where unencrypted and lawful to receive'], legal: 'public or unencrypted only, check local law' }
  ];

  function matchDecoder(freqMHz, toleranceMHz) {
    var tol = toleranceMHz || 2;
    for (var i = 0; i < DECODERS.length; i++) {
      var d = DECODERS[i];
      for (var j = 0; j < d.freqs.length; j++) {
        if (Math.abs(freqMHz - d.freqs[j]) <= tol) return d;
      }
    }
    return null;
  }

  function classify(freqMHz, opts) {
    var o = opts || {};
    var decoder = matchDecoder(freqMHz, o.toleranceMHz);
    if (!decoder) {
      var measured = 'Measured: frequency ' + freqMHz + ' MHz';
      if (o.bandwidthHz) measured += ', bandwidth ' + o.bandwidthHz + ' Hz';
      if (o.snrDb != null) measured += ', SNR about ' + Math.min(o.snrDb, 120) + ' dB (rough estimate, capped at 120 dB)';
      if (o.durationSec != null) measured += ', duration ' + o.durationSec + ' s';
      measured += '.';
      return {
        status: 'Unknown',
        confidence: 0,
        confidenceLabel: 'Unknown, below 0.4',
        decoder: null,
        message: null,
        plain: 'No known decoder matched this signal. ' + measured + ' This is Unknown, not a message. Save the IQ recording and look at it in inspectrum or SigDigger.',
        frequencyMHz: freqMHz,
        bandwidthHz: o.bandwidthHz || null,
        snrDb: o.snrDb != null ? o.snrDb : null,
        durationSec: o.durationSec != null ? o.durationSec : null
      };
    }
    var confidence, label;
    if (o.crcValid) { confidence = 0.97; label = 'CRC validated, 0.95 to 1.0 band'; }
    else if (o.weakSignal || o.partialPacket) { confidence = 0.82; label = 'Known protocol, weak or heuristic, 0.7 to 0.95 band'; }
    else { confidence = 0.9; label = 'Known protocol, 0.7 to 0.95 band'; }
    return {
      status: 'Known protocol',
      confidence: confidence,
      confidenceLabel: label,
      decoder: decoder,
      message: null,
      plain: decoder.name + ' is a known protocol at this frequency. Decoder: ' + decoder.decoder + '. It can give: ' + decoder.fields.join(', ') + '. Legal class: ' + decoder.legal + '.',
      frequencyMHz: freqMHz,
      bandwidthHz: o.bandwidthHz || null,
      snrDb: o.snrDb != null ? o.snrDb : null,
      durationSec: o.durationSec != null ? o.durationSec : null
    };
  }

  // Demo decodes: clearly labelled DEMO, with sample values, never live data.
  // Used so the panel can be tried with no SDR hardware attached.
  function demoDecode(id) {
    var samples = {
      adsb: { protocol: 'ADS-B aircraft', frequencyMHz: 1090, confidence: 0.98, confidenceLabel: 'CRC validated, DEMO data', text: 'Aircraft DEMO123 at 35,000 ft, 12 km away. Demo only, not a live aircraft.' },
      ais: { protocol: 'AIS ships', frequencyMHz: 162.025, confidence: 0.98, confidenceLabel: 'CRC validated, DEMO data', text: 'Vessel DEMO SHIP, position 6.3 N, 3.4 E, speed 12 knots. Demo only, not a live vessel.' },
      rtl433: { protocol: 'ISM sensor (rtl_433)', frequencyMHz: 433.92, confidence: 0.91, confidenceLabel: 'Heuristic device fingerprint, DEMO data', text: 'Temperature sensor, 21.3 C, humidity 58 percent. Demo only, not a live sensor.' },
      fm: { protocol: 'FM broadcast', frequencyMHz: 98.5, confidence: 0.9, confidenceLabel: 'Known protocol, DEMO data', text: 'FM station audio at 98.5 MHz. Demo only, needs an RTL-SDR and antenna for live audio.' },
      lora: { protocol: 'LoRa', frequencyMHz: 868, confidence: 0.9, confidenceLabel: 'Known protocol, DEMO data', text: 'LoRa device DEMO-01, unencrypted payload, signal -82 dBm. Demo only.' }
    };
    return samples[id] || null;
  }

  return { DECODERS: DECODERS, matchDecoder: matchDecoder, classify: classify, demoDecode: demoDecode };
});
