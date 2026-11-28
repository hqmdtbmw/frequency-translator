// Frequency Translator app. Plain JavaScript, no build step, no cloud.
// Live spectrum from the microphone uses the Web Audio API.
// File analysis decodes audio locally and runs the FFT in src/spectrum.js.
// RF, anomaly, WiFi, and sensor panels use the modules in src/.
// Everything stays on the device. Nothing is uploaded.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var state = {
    audioCtx: null, analyser: null, stream: null, source: null,
    running: false, raf: 0, waterfall: [], fileFeatures: null,
    csiBaseline: [], csiCalibrating: false, csiSamples: 0,
    motionLog: [], candidates: [], scanList: []
  };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function show(id) { $(id).hidden = false; }

  // Tabs
  document.querySelectorAll('[data-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.remove('active'); });
      document.querySelectorAll('.panel').forEach(function (p) { p.hidden = true; });
      btn.classList.add('active');
      show('panel-' + btn.getAttribute('data-tab'));
    });
  });

  // ---------- Spectrum and waterfall ----------
  var specCanvas = $('specCanvas'), waterCanvas = $('waterCanvas');
  var specCtx = specCanvas.getContext('2d'), waterCtx = waterCanvas.getContext('2d');

  function drawSpectrum(freqData, sampleRate) {
    var w = specCanvas.width, h = specCanvas.height;
    specCtx.fillStyle = '#0b1020'; specCtx.fillRect(0, 0, w, h);
    specCtx.strokeStyle = '#38bdf8'; specCtx.lineWidth = 2; specCtx.beginPath();
    var n = freqData.length;
    for (var i = 0; i < n; i++) {
      var x = (i / n) * w;
      var y = h - (freqData[i] / 255) * h;
      if (i === 0) specCtx.moveTo(x, y); else specCtx.lineTo(x, y);
    }
    specCtx.stroke();
    specCtx.fillStyle = '#94a3b8'; specCtx.font = '12px system-ui';
    specCtx.fillText('0 Hz', 4, h - 6);
    specCtx.fillText(Math.round(sampleRate / 4000) + ' kHz', w / 2 - 20, h - 6);
    specCtx.fillText(Math.round(sampleRate / 2000) + ' kHz', w - 52, h - 6);
  }

  function pushWaterfall(freqData) {
    var w = waterCanvas.width, h = waterCanvas.height;
    var img = waterCtx.getImageData(0, 0, w, h);
    waterCtx.putImageData(img, 0, 1);
    var row = waterCtx.createImageData(w, 1);
    for (var x = 0; x < w; x++) {
      var v = freqData[Math.floor(x / w * freqData.length)] || 0;
      var p = x * 4;
      row.data[p] = v; row.data[p + 1] = Math.round(v * 0.6); row.data[p + 2] = Math.round(255 - v); row.data[p + 3] = 255;
    }
    waterCtx.putImageData(row, 0, 0);
  }

  function readouts(freqData, sampleRate) {
    var peak = 0, peakIdx = 0;
    for (var i = 1; i < freqData.length; i++) {
      if (freqData[i] > peak) { peak = freqData[i]; peakIdx = i; }
    }
    var peakHz = Math.round(peakIdx * sampleRate / 2 / freqData.length);
    var sum = 0, count = 0;
    for (var j = 0; j < freqData.length; j++) { sum += freqData[j]; count++; }
    var med = (sum / count) || 1;
    var snr = peak > 0 ? Math.round(FTSpectrum.capSnrDb(20 * Math.log10(peak / med)) * 10) / 10 : 0;
    $('readPeak').textContent = 'Peak: ' + peakHz + ' Hz, level ' + peak + ' / 255';
    $('readSnr').textContent = 'SNR against average: about ' + snr + ' dB, capped at 120 dB. This is a rough estimate, not a lab measurement.';
    $('readPlain').textContent = 'In plain language: the loudest sound right now is around ' + peakHz + ' Hz. ' +
      (peakHz < 200 ? 'That is a low rumble.' : peakHz < 1000 ? 'That is in the voice range.' : peakHz < 4000 ? 'That is a bright, clear sound.' : 'That is a high, sharp sound.');
    return { peakHz: peakHz, peak: peak, snrDb: snr };
  }

  function loop() {
    if (!state.running || !state.analyser) return;
    var freqData = new Uint8Array(state.analyser.frequencyBinCount);
    state.analyser.getByteFrequencyData(freqData);
    drawSpectrum(freqData, state.audioCtx.sampleRate);
    pushWaterfall(freqData);
    var r = readouts(freqData, state.audioCtx.sampleRate);
    state.lastPeak = r;
    state.raf = requestAnimationFrame(loop);
  }

  async function startMic() {
    try {
      var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.audioCtx = state.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      await state.audioCtx.resume();
      state.stream = stream;
      state.source = state.audioCtx.createMediaStreamSource(stream);
      state.analyser = state.audioCtx.createAnalyser();
      state.analyser.fftSize = 2048;
      state.source.connect(state.analyser);
      state.running = true;
      $('micStatus').textContent = 'Microphone live. Sample rate ' + state.audioCtx.sampleRate + ' Hz. Nothing leaves your device.';
      $('btnMic').textContent = 'Stop microphone';
      loop();
    } catch (e) {
      $('micStatus').textContent = 'Microphone blocked or not available: ' + e.message + '. You can still upload an audio file.';
    }
  }

  function stopMic() {
    state.running = false;
    cancelAnimationFrame(state.raf);
    if (state.stream) state.stream.getTracks().forEach(function (t) { t.stop(); });
    if (state.source) state.source.disconnect();
    $('micStatus').textContent = 'Microphone stopped.';
    $('btnMic').textContent = 'Start microphone';
  }

  $('btnMic').addEventListener('click', function () {
    if (state.running) stopMic(); else startMic();
  });

  // ---------- Audio file and song analysis ----------
  $('fileInput').addEventListener('change', async function (e) {
    var file = e.target.files[0];
    if (!file) return;
    $('songStatus').textContent = 'Decoding ' + file.name + ' locally...';
    try {
      state.audioCtx = state.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      await state.audioCtx.resume();
      var buf = await file.arrayBuffer();
      var audioBuf = await state.audioCtx.decodeAudioData(buf);
      analyseBuffer(audioBuf, file.name);
    } catch (err) {
      $('songStatus').textContent = 'Could not decode that file: ' + err.message + '. Try a WAV, MP3, or OGG file.';
    }
  });

  function analyseBuffer(audioBuf, name) {
    var data = audioBuf.getChannelData(0);
    var sr = audioBuf.sampleRate;
    var N = 4096;
    var start = Math.floor(data.length * 0.25);
    var chunk = data.slice(start, start + N);
    var spec = FTSpectrum.magnitudeSpectrum(chunk, sr);
    var peak = FTSpectrum.findPeak(spec.mags);
    var peakHz = Math.round(peak.index * spec.binHz);
    var bw = Math.round(FTSpectrum.bandwidthHz(spec.mags, peak.index, spec.binHz));
    var snr = Math.round(FTSpectrum.displaySnrDb(spec.mags, peak.index) * 10) / 10;
    var chroma = FTAudio.chromaFromMags(spec.mags, spec.binHz);
    var key = FTAudio.bestKey(chroma);
    var richness = FTAudio.harmonicRichness(chroma);
    var bright = FTAudio.brightness(spec.mags, spec.binHz);
    // Loudness and dynamic range from 8 sections.
    var sections = 8, secLen = Math.floor(data.length / sections), sectionRms = [];
    for (var s = 0; s < sections; s++) {
      var seg = data.slice(s * secLen, (s + 1) * secLen);
      sectionRms.push(FTSpectrum.rms(seg));
    }
    var overallRms = FTSpectrum.rms(data);
    var maxRms = Math.max.apply(null, sectionRms) || 1;
    var minRms = Math.min.apply(null, sectionRms) || 0;
    var dynDb = 20 * Math.log10((maxRms + 1e-9) / (minRms + 1e-9));
    var dynNorm = Math.max(0, Math.min(1, dynDb / 60));
    var structure = FTAudio.structureScore(sectionRms);
    // Tempo: onset envelope from RMS in short windows, then autocorrelation.
    var hop = 1024, env = [];
    for (var i = 0; i + hop < data.length; i += hop) {
      env.push(FTSpectrum.rms(data.slice(i, i + hop)));
    }
    var tempo = FTAudio.estimateTempo(env, sr / hop);
    // Rhythmic density: count RMS jumps.
    var onsets = 0;
    for (var k = 1; k < env.length; k++) if (env[k] > env[k - 1] * 1.6) onsets++;
    var durationSec = data.length / sr;
    var density = Math.round((onsets / Math.max(1, durationSec)) * 10) / 10;
    // Tempo stability: compare tempo in first and second half, rough.
    var half = Math.floor(env.length / 2);
    var t1 = FTAudio.estimateTempo(env.slice(0, half), sr / hop);
    var t2 = FTAudio.estimateTempo(env.slice(half), sr / hop);
    var tempoStability = 0.7;
    if (t1.bpm && t2.bpm) {
      var diff = Math.abs(t1.bpm - t2.bpm) / Math.max(t1.bpm, t2.bpm);
      tempoStability = Math.round(Math.max(0, 1 - diff * 2) * 100) / 100;
    }
    var loudNorm = Math.max(0, Math.min(1, overallRms * 4));
    var tempoNorm = tempo.bpm ? Math.max(0, Math.min(1, (tempo.bpm - 60) / 120)) : 0.5;
    var mood = FTEssence.estimateValenceArousal({ brightness: bright, loudness: loudNorm, tempoNorm: tempoNorm });
    var essence = FTEssence.essenceNumber({
      tempoStability: tempoStability, harmonicRichness: richness,
      dynamicRange: dynNorm, valence: mood.valence, arousal: mood.arousal, structure: structure
    });
    state.fileFeatures = { name: name, peakHz: peakHz, bw: bw, snr: snr, key: key.key, richness: richness, bright: bright, tempo: tempo, density: density, dynDb: Math.round(dynDb * 10) / 10, dynNorm: dynNorm, structure: structure, mood: mood, essence: essence, durationSec: Math.round(durationSec) };
    renderSong(state.fileFeatures);
  }

  function renderSong(f) {
    $('songStatus').textContent = 'Analysed ' + f.name + ' locally. Duration ' + f.durationSec + ' s.';
    var rows = [
      ['Tempo', (f.tempo.bpm ? f.tempo.bpm + ' BPM' : 'Not found') + ' (estimate, ' + (f.tempo.note || 'no clear beat found') + ')'],
      ['Key', f.key + ' (best fit profile, not a fact)'],
      ['Peak frequency', f.peakHz + ' Hz, bandwidth about ' + f.bw + ' Hz, SNR about ' + f.snr + ' dB (rough estimate, capped at 120 dB)'],
      ['Loudness and dynamics', 'Dynamic range about ' + f.dynDb + ' dB, normalised ' + f.dynNorm],
      ['Brightness', 'Spectral centroid normalised ' + f.bright],
      ['Harmonic richness', f.richness + ' (0 to 1, pitch classes used)'],
      ['Rhythmic density', f.density + ' onsets per second'],
      ['Structure', f.structure + ' (0 to 1, distinct sections and changes)'],
      ['Valence', f.mood.valence + ' plus or minus ' + f.mood.valenceInterval + ' (estimate)'],
      ['Arousal', f.mood.arousal + ' plus or minus ' + f.mood.arousalInterval + ' (estimate)']
    ];
    var box = $('songResults');
    box.innerHTML = '';
    rows.forEach(function (r) {
      var d = el('div', 'row');
      d.appendChild(el('strong', null, r[0] + ': '));
      d.appendChild(document.createTextNode(r[1]));
      box.appendChild(d);
    });
    var e = f.essence;
    $('essenceScore').textContent = 'Essence Number: ' + e.score + ' (range ' + e.low + ' to ' + e.high + ')';
    $('essenceDetail').textContent = 'Our own defined score, 0 to 100. Formula: ' + e.formula +
      '. Inputs: tempo stability ' + e.inputs.tempoStability + ', harmonic richness ' + e.inputs.harmonicRichness +
      ', dynamic range ' + e.inputs.dynamicRange + ', valence ' + e.inputs.valence + ', arousal ' + e.inputs.arousal +
      ', structure ' + e.inputs.structure + '. ' + e.note + ' ' + f.mood.warning;
    show('essenceBox');
  }

  // Demo song button: synthesises a short tone pattern so the analysis
  // can be tried with no file. Labelled as a demo.
  $('btnDemoSong').addEventListener('click', function () {
    state.audioCtx = state.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    var sr = state.audioCtx.sampleRate;
    var len = sr * 4;
    var buf = state.audioCtx.createBuffer(1, len, sr);
    var d = buf.getChannelData(0);
    var notes = [220, 277, 330, 440, 330, 277];
    for (var i = 0; i < len; i++) {
      var t = i / sr;
      var beat = Math.floor(t * 2) % notes.length;
      var amp = (Math.floor(t * 2) % 2 === 0) ? 0.5 : 0.25;
      d[i] = amp * Math.sin(2 * Math.PI * notes[beat] * t) + 0.12 * Math.sin(2 * Math.PI * notes[beat] * 2 * t);
    }
    analyseBuffer(buf, 'Demo tone pattern (synthesised, not a real song)');
  });

  // ---------- RF panel ----------
  function renderDecoders() {
    var box = $('decoderList');
    box.innerHTML = '';
    FTRF.DECODERS.forEach(function (d) {
      var card = el('div', 'card');
      card.appendChild(el('h3', null, d.name));
      card.appendChild(el('p', null, 'Frequencies: ' + d.freqs.join(', ') + ' MHz. Modulation: ' + d.modulation + '.'));
      card.appendChild(el('p', null, 'Decoder: ' + d.decoder + '. Gives: ' + d.fields.join(', ') + '.'));
      card.appendChild(el('p', 'muted', 'Legal class: ' + d.legal + '.'));
      box.appendChild(card);
    });
  }
  renderDecoders();

  $('btnRfCheck').addEventListener('click', function () {
    var freq = parseFloat($('rfFreq').value);
    if (isNaN(freq) || freq <= 0) { $('rfResult').textContent = 'Enter a frequency in MHz first, for example 1090.'; return; }
    var bw = parseFloat($('rfBw').value) || null;
    var snr = parseFloat($('rfSnr').value);
    var res = FTRF.classify(freq, { bandwidthHz: bw, snrDb: isNaN(snr) ? null : snr, crcValid: $('rfCrc').checked });
    var out = res.status + '. Confidence ' + res.confidence + ' (' + res.confidenceLabel + '). ' + res.plain;
    if (res.decoder) out += ' Fields it can give: ' + res.decoder.fields.join(', ') + '.';
    $('rfResult').textContent = out;
  });

  $('btnRfDemo').addEventListener('click', function () {
    var id = $('rfDemoSelect').value;
    var d = FTRF.demoDecode(id);
    if (!d) return;
    $('rfResult').textContent = 'DEMO, not live data. ' + d.protocol + ' at ' + d.frequencyMHz + ' MHz. Confidence ' + d.confidence + ' (' + d.confidenceLabel + '). ' + d.text;
  });

  // ---------- Anomaly scanner ----------
  $('btnScan').addEventListener('click', function () {
    var mags = null, binHz = 10, startHz = 0;
    if (state.analyser && state.running) {
      var freqData = new Uint8Array(state.analyser.frequencyBinCount);
      state.analyser.getByteFrequencyData(freqData);
      mags = freqData; binHz = (state.audioCtx.sampleRate / 2) / freqData.length; startHz = 0;
    } else {
      // Demo spectrum: a few narrow peaks on a noise floor, so the
      // scanner can be tried with no microphone.
      mags = new Float64Array(512);
      for (var i = 0; i < 512; i++) mags[i] = 8 + Math.random() * 6;
      mags[120] = 180; mags[300] = 150; mags[301] = 90;
      binHz = 10; startHz = 0;
      $('scanNote').textContent = 'Demo spectrum, no microphone. Start the microphone for a live scan of audio frequencies.';
    }
    var found = FTAnomaly.scan(mags, binHz, startHz, { thresholdDb: 12, durationSec: 2 });
    state.candidates = found;
    var box = $('scanResults');
    box.innerHTML = '';
    if (!found.length) {
      box.appendChild(el('p', null, 'No narrowband peaks above 12 dB found in this scan. That means nothing unusual stood out, not that nothing exists.'));
      return;
    }
    found.forEach(function (c) {
      var card = el('div', 'card');
      card.appendChild(el('h3', null, c.label + ' at ' + c.frequencyHz + ' Hz'));
      var shownSnr = FTSpectrum.capSnrDb(c.snrDb);
      card.appendChild(el('p', null, 'SNR about ' + shownSnr + ' dB (rough estimate, capped at 120 dB). Bandwidth about ' + c.bandwidthHz + ' Hz. Time ' + c.time + '.'));
      card.appendChild(el('p', null, 'To verify:'));
      var ul = el('ul');
      c.verify.forEach(function (v) { ul.appendChild(el('li', null, v)); });
      card.appendChild(ul);
      box.appendChild(card);
    });
  });

  $('btnSaveIq').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify({ tool: 'Frequency Translator', candidates: state.candidates, lastPeak: state.lastPeak || null, note: 'Candidate list only. No message is claimed for any candidate.' }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'frequency-translator-candidates.json';
    a.click();
    $('scanNote').textContent = 'Candidate list saved as JSON. For real RF work, save raw IQ in SigMF format and open it in inspectrum or SigDigger.';
  });

  // ---------- WiFi and BLE ----------
  function renderWifi() {
    var box = $('wifiList');
    box.innerHTML = '';
    FTWiFi.demoNetworks().forEach(function (n) {
      var card = el('div', 'card');
      card.appendChild(el('h3', null, n.ssid));
      card.appendChild(el('p', null, 'BSSID ' + n.bssid + ', RSSI ' + n.rssi + ' dBm, ' + n.band + '. ' + FTWiFi.rssiToWords(n.rssi) + '.'));
      card.appendChild(el('p', 'muted', n.note));
      box.appendChild(card);
    });
    var ble = FTWiFi.demoBleNodes();
    var room = FTWiFi.roomFromRssi(ble);
    $('bleResult').textContent = 'Demo BLE nodes. Closest room by RSSI: ' + room.room + ' (' + room.rssi + ' dBm). ' + room.note + ' Only people carrying a Bluetooth device are seen. A guest with no device is invisible.';
  }
  renderWifi();

  $('btnAddNetwork').addEventListener('click', function () {
    var ssid = $('netSsid').value.trim();
    var rssi = parseInt($('netRssi').value, 10);
    if (!ssid || isNaN(rssi)) { $('wifiNote').textContent = 'Enter an SSID and an RSSI in dBm, for example -65.'; return; }
    state.scanList.push({ ssid: ssid, rssi: rssi });
    $('wifiNote').textContent = ssid + ' added at ' + rssi + ' dBm. ' + FTWiFi.rssiToWords(rssi) + '. This is your own note, not a browser scan. A web page cannot scan WiFi networks.';
    $('netSsid').value = ''; $('netRssi').value = '';
  });

  $('btnBle').addEventListener('click', async function () {
    if (!navigator.bluetooth) {
      $('bleResult').textContent = 'Web Bluetooth is not available in this browser. On Android Chrome it can ask to scan nearby BLE devices, with your permission. Nothing is scanned without you choosing a device.';
      return;
    }
    try {
      var device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true });
      $('bleResult').textContent = 'You chose a BLE device: ' + (device.name || 'unnamed device') + '. Its address is not shown here on purpose. This is an advertisement scan, not a connection, and not an identity.';
    } catch (e) {
      $('bleResult').textContent = 'BLE scan cancelled or blocked: ' + e.message;
    }
  });

  // CSI demo: 10 second calibration, then live motion score from a
  // synthetic amplitude stream. Real use is 60 seconds, empty room.
  $('btnCsiCal').addEventListener('click', function () {
    state.csiBaseline = [];
    state.csiCalibrating = true;
    state.csiSamples = 0;
    $('csiStatus').textContent = 'Calibrating. Demo is 10 seconds, real use is 60 seconds, empty room, no one moving. Keep the room still.';
    var ticks = 0;
    var timer = setInterval(function () {
      ticks++;
      state.csiBaseline.push(50 + Math.random() * 4);
      $('csiStatus').textContent = 'Calibrating... ' + ticks + ' / 10 seconds. Empty room, please keep still.';
      if (ticks >= 10) {
        clearInterval(timer);
        state.csiCalibrating = false;
        $('csiStatus').textContent = 'Calibrated on ' + state.csiBaseline.length + ' samples. Now move in front of the demo, or press Simulate motion. This is a demo with synthetic data, not real CSI.';
      }
    }, 1000);
  });

  $('btnCsiMotion').addEventListener('click', function () {
    if (!state.csiBaseline.length) { $('csiStatus').textContent = 'Calibrate first. Press Calibrate empty room.'; return; }
    var sample = 50 + Math.random() * 30;
    var res = FTWiFi.csiMotionScore(state.csiBaseline, sample);
    $('csiStatus').textContent = 'Demo sample ' + Math.round(sample) + '. Motion score ' + res.score + ', z ' + res.z + '. State: ' + res.state + '. Demo only, synthetic data.';
  });

  $('btnCsiStill').addEventListener('click', function () {
    if (!state.csiBaseline.length) { $('csiStatus').textContent = 'Calibrate first. Press Calibrate empty room.'; return; }
    var sample = 50 + Math.random() * 3;
    var res = FTWiFi.csiMotionScore(state.csiBaseline, sample);
    $('csiStatus').textContent = 'Demo sample ' + Math.round(sample) + '. Motion score ' + res.score + ', z ' + res.z + '. State: ' + res.state + '. Demo only, synthetic data.';
  });

  // Live CSI: read the latest frame from the local bridge. The bridge
  // owns the UDP socket, the page only fetches local HTTP. If no node
  // is sending, the status says so. Nothing is faked.
  $('btnCsiLive').addEventListener('click', async function () {
    var host = $('csiUdpHost').value.trim();
    var port = parseInt($('csiUdpPort').value, 10);
    var url = $('csiBridgeUrl').value.trim();
    if (!host || isNaN(port) || port < 1 || port > 65535 || !url) {
      $('csiLiveResult').textContent = 'Enter a UDP target host, a port from 1 to 65535, and a bridge URL first.';
      return;
    }
    $('csiLiveStatus').textContent = 'Waiting for a live CSI node. The node sends UDP frames to ' + host + ':' + port + '. If no node is sending there, this stays not connected.';
    $('csiLiveResult').textContent = 'Checking the bridge at ' + url + '...';
    try {
      var resp = await fetch(url);
      if (!resp.ok) throw new Error('bridge answered HTTP ' + resp.status);
      var data = await resp.json();
      if (!data.frame) {
        $('csiLiveResult').textContent = 'Bridge is running, but no CSI frame has arrived yet. Check the node is powered, joined to your WiFi, and pointed at this computer on UDP port ' + port + '.';
        return;
      }
      var parsed = FTWiFi.parseCsiFrame(data.frame);
      if (!parsed.ok) {
        $('csiLiveResult').textContent = 'Bridge sent a frame this app cannot use: ' + parsed.error;
        return;
      }
      var out = FTWiFi.csiLiveSummary(parsed, data.age_sec);
      if (state.csiBaseline.length) {
        var mean = FTWiFi.csiFrameMeanAmp(parsed.frame);
        var score = FTWiFi.csiMotionScore(state.csiBaseline, mean);
        out += ' Live motion score ' + score.score + ', z ' + score.z + '. State: ' + score.state + '.';
      } else {
        out += ' Calibrate first for a live motion score.';
      }
      $('csiLiveStatus').textContent = 'Live CSI node connected.';
      $('csiLiveResult').textContent = out;
    } catch (e) {
      $('csiLiveResult').textContent = 'No bridge answering at ' + url + ': ' + e.message + '. Start firmware/esp32-csi-node/tools/csi_bridge.py on this computer and serve the app from localhost. See SETUP.md.';
    }
  });

  // ---------- Phone sensors ----------
  function renderSensors() {
    var box = $('sensorTable');
    box.innerHTML = '';
    FTSensors.TABLE.forEach(function (s) {
      var d = el('div', 'row');
      d.appendChild(el('strong', null, s.sensor + ': '));
      d.appendChild(document.createTextNode(s.measures + '. Use: ' + s.use + '. Does not measure: ' + s.doesNot + '.'));
      box.appendChild(d);
    });
    var avail = ['Accelerometer', 'Gyroscope', 'Magnetometer', 'Barometer', 'DeviceMotion'].map(function (n) {
      return n + ': ' + (FTSensors.sensorAvailable(n) ? 'available' : 'not available in this browser');
    });
    $('sensorAvail').textContent = avail.join('. ') + '.';
  }
  renderSensors();

  $('btnSensors').addEventListener('click', function () {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      DeviceMotionEvent.requestPermission().then(function (r) {
        $('sensorLive').textContent = r === 'granted' ? 'Motion permission granted. Move the phone to see live values.' : 'Motion permission denied.';
        if (r === 'granted') listenMotion();
      }).catch(function (e) { $('sensorLive').textContent = 'Motion permission error: ' + e.message; });
    } else {
      listenMotion();
    }
  });

  function listenMotion() {
    window.addEventListener('devicemotion', function (e) {
      var a = e.accelerationIncludingGravity;
      if (!a) return;
      $('sensorLive').textContent = 'Acceleration including gravity, m/s2. x ' + (a.x ? a.x.toFixed(2) : 'n/a') + ', y ' + (a.y ? a.y.toFixed(2) : 'n/a') + ', z ' + (a.z ? a.z.toFixed(2) : 'n/a') + '. Rotation rate, rad/s: ' + (e.rotationRate ? e.rotationRate.alpha.toFixed(2) : 'n/a') + '.';
    }, { once: false });
    $('sensorLive').textContent = 'Listening for motion. Move the phone. If nothing changes, this browser does not deliver motion events.';
  }

  // Service worker, offline use.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache is optional */ });
    });
  }
})();
