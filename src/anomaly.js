// Anomaly scanner: find unusual narrowband peaks in a spectrum.
// A peak is a CANDIDATE, never a confirmed alien, message, or signal.
// Verification needs: the same peak seen again, at the same frequency,
// on a second receiver or antenna, with a known protocol or a verified source.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FTAnomaly = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function median(arr) {
    var s = Array.from(arr).sort(function (a, b) { return a - b; });
    var mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function scan(mags, binHz, startHz, opts) {
    var o = opts || {};
    var thresholdDb = o.thresholdDb != null ? o.thresholdDb : 12;
    var med = median(mags) || 1e-12;
    var results = [];
    var i = 1;
    while (i < mags.length - 1) {
      var snr = 20 * Math.log10((mags[i] || 1e-12) / med);
      if (snr >= thresholdDb && mags[i] >= mags[i - 1] && mags[i] >= mags[i + 1]) {
        var half = mags[i] / 2;
        var lo = i, hi = i;
        while (lo > 0 && mags[lo - 1] > half) lo--;
        while (hi < mags.length - 1 && mags[hi + 1] > half) hi++;
        results.push({
          label: 'CANDIDATE',
          status: 'Candidate, not confirmed',
          frequencyHz: Math.round((startHz || 0) + i * binHz),
          peakIndex: i,
          snrDb: Math.round(snr * 10) / 10,
          bandwidthHz: Math.round((hi - lo + 1) * binHz),
          time: new Date().toISOString(),
          durationSec: o.durationSec != null ? o.durationSec : null,
          verify: [
            'See the same peak again at the same frequency, on a second run.',
            'Check it on a second receiver or antenna, to rule out a local fault.',
            'Match it against the decoder allow-list. If nothing matches, it stays Unknown.',
            'A candidate becomes interesting only when it repeats independently. One sighting is not a detection.'
          ]
        });
        i = hi + 1;
      } else {
        i++;
      }
    }
    return results;
  }

  return { scan: scan, median: median };
});
