// Small radix-2 FFT, peak finding, bandwidth, and SNR estimation.
// Plain JavaScript, no dependencies, works in the browser and in Node.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FTSpectrum = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function fft(real, imag) {
    var n = real.length;
    if (n === 1) return;
    var half = n / 2;
    var evenR = new Float64Array(half), evenI = new Float64Array(half);
    var oddR = new Float64Array(half), oddI = new Float64Array(half);
    for (var i = 0; i < half; i++) {
      evenR[i] = real[2 * i]; evenI[i] = imag[2 * i];
      oddR[i] = real[2 * i + 1]; oddI[i] = imag[2 * i + 1];
    }
    fft(evenR, evenI); fft(oddR, oddI);
    for (var k = 0; k < half; k++) {
      var angle = -2 * Math.PI * k / n;
      var wr = Math.cos(angle), wi = Math.sin(angle);
      var tr = wr * oddR[k] - wi * oddI[k];
      var ti = wr * oddI[k] + wi * oddR[k];
      real[k] = evenR[k] + tr; imag[k] = evenI[k] + ti;
      real[k + half] = evenR[k] - tr; imag[k + half] = evenI[k] - ti;
    }
  }

  function magnitudeSpectrum(samples, sampleRate) {
    var n = 1;
    while (n < samples.length) n *= 2;
    var real = new Float64Array(n), imag = new Float64Array(n);
    for (var i = 0; i < samples.length; i++) {
      // Hann window, recommended for FFT plots.
      var w = 0.5 * (1 - Math.cos(2 * Math.PI * i / (samples.length - 1)));
      real[i] = samples[i] * w;
    }
    fft(real, imag);
    var half = n / 2;
    var mags = new Float64Array(half);
    for (var j = 0; j < half; j++) mags[j] = Math.sqrt(real[j] * real[j] + imag[j] * imag[j]);
    return { mags: mags, binHz: sampleRate / n, size: n };
  }

  function median(arr) {
    var s = Array.from(arr).sort(function (a, b) { return a - b; });
    var mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function findPeak(mags) {
    var best = 0, idx = 0;
    for (var i = 1; i < mags.length; i++) {
      if (mags[i] > best) { best = mags[i]; idx = i; }
    }
    return { index: idx, magnitude: best };
  }

  // Bandwidth: width around the peak where magnitude stays above half peak.
  function bandwidthHz(mags, peakIndex, binHz) {
    var half = mags[peakIndex] / 2;
    var lo = peakIndex, hi = peakIndex;
    while (lo > 0 && mags[lo - 1] > half) lo--;
    while (hi < mags.length - 1 && mags[hi + 1] > half) hi++;
    return Math.max(binHz, (hi - lo + 1) * binHz);
  }

  // SNR in dB: peak magnitude against the median magnitude of the spectrum.
  function snrDb(mags, peakIndex) {
    var med = median(mags) || 1e-12;
    var peak = mags[peakIndex] || 1e-12;
    return 20 * Math.log10(peak / med);
  }

  function rms(samples) {
    if (!samples.length) return 0;
    var sum = 0;
    for (var i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
    return Math.sqrt(sum / samples.length);
  }

  function dbfs(value) {
    if (value <= 0) return -Infinity;
    return 20 * Math.log10(value);
  }

  return {
    fft: fft,
    magnitudeSpectrum: magnitudeSpectrum,
    median: median,
    findPeak: findPeak,
    bandwidthHz: bandwidthHz,
    snrDb: snrDb,
    rms: rms,
    dbfs: dbfs
  };
});
