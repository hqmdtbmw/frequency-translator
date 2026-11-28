// Essence Number: a score WE defined, not a discovered universal constant.
// It is a weighted composite of six measured or estimated inputs, each 0 to 1.
// There is no single essence number in music information retrieval. We made
// one up, on purpose, with the formula in plain sight, so the number means
// exactly what the formula says and nothing more.
//
// Formula, weights sum to 1.00:
//   Essence = 100 * (
//     0.15 * tempoStability
//   + 0.20 * harmonicRichness
//   + 0.15 * dynamicRange
//   + 0.15 * valence
//   + 0.15 * arousal
//   + 0.20 * structure
//   )
//
// tempoStability: how steady the beat is, 1 is perfectly steady.
// harmonicRichness: how many of the 12 pitch classes are present, and how
//   evenly they are used. More pitch classes used, higher score.
// dynamicRange: loudest minus quietest, normalised to 60 dB. Wider, higher.
// valence: estimated pleasantness, 0 negative to 1 positive, with interval.
// arousal: estimated energy, 0 calm to 1 exciting, with interval.
// structure: how clearly the song has distinct sections that repeat,
//   1 is clear verse and chorus shape, 0 is one flat block.
//
// Intervals: valence and arousal are estimates, not measurements. The
// research we read puts their uncertainty near plus or minus 0.18 for
// valence and plus or minus 0.15 for arousal. We propagate that into the
// Essence interval so the score never looks more precise than it is.
// The other four inputs are measured from the audio, so their interval
// contribution is treated as zero here. That is stated, not hidden.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FTEssence = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var WEIGHTS = {
    tempoStability: 0.15,
    harmonicRichness: 0.20,
    dynamicRange: 0.15,
    valence: 0.15,
    arousal: 0.15,
    structure: 0.20
  };
  var VALENCE_UNCERTAINTY = 0.18;
  var AROUSAL_UNCERTAINTY = 0.15;

  function clamp01(x) {
    if (typeof x !== 'number' || isNaN(x)) return 0;
    if (x < 0) return 0;
    if (x > 1) return 1;
    return x;
  }

  function round1(x) { return Math.round(x * 10) / 10; }

  function essenceNumber(inputs) {
    var i = inputs || {};
    var clean = {};
    Object.keys(WEIGHTS).forEach(function (k) { clean[k] = clamp01(i[k]); });
    var score = 0;
    Object.keys(WEIGHTS).forEach(function (k) { score += WEIGHTS[k] * clean[k]; });
    // Interval from the two estimated inputs only, root sum of squares.
    var interval = Math.sqrt(
      Math.pow(WEIGHTS.valence * VALENCE_UNCERTAINTY, 2) +
      Math.pow(WEIGHTS.arousal * AROUSAL_UNCERTAINTY, 2)
    );
    return {
      score: round1(score * 100),
      interval: round1(interval * 100),
      low: round1(Math.max(0, score - interval) * 100),
      high: round1(Math.min(1, score + interval) * 100),
      inputs: clean,
      weights: Object.assign({}, WEIGHTS),
      formula: '100 * (0.15*tempoStability + 0.20*harmonicRichness + 0.15*dynamicRange + 0.15*valence + 0.15*arousal + 0.20*structure)',
      note: 'Defined composite score, 0 to 100. Not a discovered constant. Mood inputs are estimates with intervals.'
    };
  }

  // Valence and arousal estimate from measured audio features.
  // This is a heuristic, labelled as one. Loud plus bright raises both
  // happy and aggressive in naive systems, so we never turn this into a
  // single emotion word. We return two numbers with intervals, and that is all.
  // brightness: spectral centroid normalised 0 to 1. loudness: RMS 0 to 1.
  // tempoNorm: BPM mapped 60 to 180 onto 0 to 1.
  function estimateValenceArousal(features) {
    var f = features || {};
    var brightness = clamp01(f.brightness);
    var loudness = clamp01(f.loudness);
    var tempoNorm = clamp01(f.tempoNorm);
    var valence = clamp01(0.35 + 0.25 * brightness + 0.15 * loudness + 0.10 * tempoNorm);
    var arousal = clamp01(0.15 + 0.35 * loudness + 0.25 * tempoNorm + 0.10 * brightness);
    return {
      valence: round1(valence * 100) / 100,
      valenceInterval: VALENCE_UNCERTAINTY,
      arousal: round1(arousal * 100) / 100,
      arousalInterval: AROUSAL_UNCERTAINTY,
      method: 'Heuristic from brightness, loudness, and tempo. Estimate only.',
      warning: 'Loud plus bright can mean happy or aggressive. Do not read a single emotion word from this.'
    };
  }

  return {
    WEIGHTS: WEIGHTS,
    VALENCE_UNCERTAINTY: VALENCE_UNCERTAINTY,
    AROUSAL_UNCERTAINTY: AROUSAL_UNCERTAINTY,
    essenceNumber: essenceNumber,
    estimateValenceArousal: estimateValenceArousal,
    clamp01: clamp01
  };
});
