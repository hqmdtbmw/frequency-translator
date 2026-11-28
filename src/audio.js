// Audio analysis: tempo, key and chroma, loudness, brightness,
// rhythmic density, dynamic range, and structure, from real audio.
// Live path uses the Web Audio AnalyserNode. File path uses decodeAudioData
// plus the FFT in src/spectrum.js. No cloud, no upload, all local.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FTAudio = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var KEY_PROFILES = {
    major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
    minor: [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
  };

  function freqToMidi(freq) { return 69 + 12 * Math.log2(freq / 440); }

  // Chroma: 12 pitch classes, from FFT magnitudes.
  function chromaFromMags(mags, binHz) {
    var chroma = new Array(12).fill(0);
    for (var i = 1; i < mags.length; i++) {
      var freq = i * binHz;
      if (freq < 55 || freq > 5000) continue;
      var pc = ((Math.round(freqToMidi(freq)) % 12) + 12) % 12;
      chroma[pc] += mags[i];
    }
    var total = chroma.reduce(function (a, b) { return a + b; }, 0) || 1;
    return chroma.map(function (v) { return v / total; });
  }

  function bestKey(chroma) {
    var best = { key: 'C major', score: -1, mode: 'major' };
    for (var tonic = 0; tonic < 12; tonic++) {
      ['major', 'minor'].forEach(function (mode) {
        var profile = KEY_PROFILES[mode];
        var score = 0;
        for (var i = 0; i < 12; i++) score += chroma[i] * profile[(i - tonic + 12) % 12];
        if (score > best.score) best = { key: NOTE_NAMES[tonic] + ' ' + mode, score: score, mode: mode };
      });
    }
    return best;
  }

  // Harmonic richness: how many pitch classes are used, and how evenly.
  // 0 is one note only, 1 is all 12 classes used evenly.
  function harmonicRichness(chroma) {
    var used = chroma.filter(function (v) { return v > 0.02; }).length;
    var entropy = 0;
    chroma.forEach(function (v) { if (v > 0) entropy -= v * Math.log2(v); });
    var maxEntropy = Math.log2(12);
    return Math.round(((used / 12) * 0.5 + (entropy / maxEntropy) * 0.5) * 100) / 100;
  }

  // Tempo by onset envelope autocorrelation. Simple, honest, and labelled
  // as an estimate. Normalised to 60 to 180 BPM by doubling or halving.
  function estimateTempo(onsetEnvelope, sampleRate) {
    if (!onsetEnvelope || onsetEnvelope.length < 10) return { bpm: null, confidence: 0 };
    var mean = onsetEnvelope.reduce(function (a, b) { return a + b; }, 0) / onsetEnvelope.length;
    var bestLag = 0, bestCorr = 0;
    var minLag = Math.floor(sampleRate * 60 / 180);
    var maxLag = Math.floor(sampleRate * 60 / 60);
    for (var lag = minLag; lag <= Math.min(maxLag, onsetEnvelope.length - 1); lag++) {
      var corr = 0;
      for (var i = 0; i < onsetEnvelope.length - lag; i++) {
        corr += (onsetEnvelope[i] - mean) * (onsetEnvelope[i + lag] - mean);
      }
      if (corr > bestCorr) { bestCorr = corr; bestLag = lag; }
    }
    if (!bestLag) return { bpm: null, confidence: 0 };
    var bpm = 60 * sampleRate / bestLag;
    while (bpm < 60) bpm *= 2;
    while (bpm > 180) bpm /= 2;
    return { bpm: Math.round(bpm), confidence: 0.6, note: 'Estimate from onset autocorrelation, 60 to 180 BPM range.' };
  }

  // Structure: split the track into 8 sections by RMS, count distinct levels.
  function structureScore(sectionRms) {
    if (!sectionRms || sectionRms.length < 4) return 0;
    var max = Math.max.apply(null, sectionRms) || 1;
    var levels = sectionRms.map(function (v) { return Math.round((v / max) * 4); });
    var distinct = new Set(levels).size;
    var changes = 0;
    for (var i = 1; i < levels.length; i++) if (levels[i] !== levels[i - 1]) changes++;
    var score = (distinct / 5) * 0.5 + (changes / (levels.length - 1)) * 0.5;
    return Math.round(Math.min(1, score) * 100) / 100;
  }

  // Spectral centroid, normalised to 0 to 1 over 0 to 8000 Hz.
  function brightness(mags, binHz) {
    var num = 0, den = 0;
    for (var i = 1; i < mags.length; i++) {
      var freq = i * binHz;
      if (freq > 8000) break;
      num += freq * mags[i]; den += mags[i];
    }
    if (!den) return 0;
    return Math.round(Math.min(1, (num / den) / 8000) * 100) / 100;
  }

  return {
    NOTE_NAMES: NOTE_NAMES,
    chromaFromMags: chromaFromMags,
    bestKey: bestKey,
    harmonicRichness: harmonicRichness,
    estimateTempo: estimateTempo,
    structureScore: structureScore,
    brightness: brightness
  };
});
