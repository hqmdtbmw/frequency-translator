# Essence Number

The Essence Number is a score we defined. It is not a discovered universal constant, and it is not a measurement from nature. There is no single essence number in music information retrieval. We made one up, on purpose, with the formula in plain sight, so the number means exactly what the formula says and nothing more.

## The formula

All six inputs are 0 to 1. Weights sum to 1.00.

```
Essence = 100 * (
    0.15 * tempoStability
  + 0.20 * harmonicRichness
  + 0.15 * dynamicRange
  + 0.15 * valence
  + 0.15 * arousal
  + 0.20 * structure
)
```

## What each input means

- tempoStability: how steady the beat is. 1 is perfectly steady. Measured by comparing the tempo estimate in the first half and second half of the track.
- harmonicRichness: how many of the 12 pitch classes are present, and how evenly they are used. 0 is one note only. 1 is all 12 classes used evenly. Measured from chroma.
- dynamicRange: loudest minus quietest, normalised to 60 dB. Wider is higher. Measured from section RMS.
- valence: estimated pleasantness, 0 negative to 1 positive. Estimate only, with an interval of plus or minus 0.18.
- arousal: estimated energy, 0 calm to 1 exciting. Estimate only, with an interval of plus or minus 0.15.
- structure: how clearly the song has distinct sections that repeat. 1 is clear verse and chorus shape. 0 is one flat block. Measured from section RMS levels.

## The interval

Valence and arousal are estimates, not measurements. The research puts their uncertainty near plus or minus 0.18 for valence and plus or minus 0.15 for arousal. We propagate that into the Essence interval by root sum of squares:

```
interval = sqrt((0.15 * 0.18)^2 + (0.15 * 0.15)^2) = 0.035, or 3.5 points
```

So a score of 62 is shown as 62, range 58.5 to 65.5. The other four inputs are measured from the audio, so their interval contribution is treated as zero here. That is stated, not hidden.

## What it is not

- It is not the meaning of the song. Lyrics, where they exist, are the textual message. This score is a shape summary.
- It is not an emotion label. Loud plus bright can mean happy or aggressive. We return valence and arousal as two numbers with intervals, and we never turn them into a single emotion word as fact.
- It is not comparable across genres without care. A quiet piano piece and a loud dance track will score differently by design, because dynamic range and arousal are part of the formula.

## Worked example

Inputs: tempoStability 0.8, harmonicRichness 0.6, dynamicRange 0.5, valence 0.62, arousal 0.71, structure 0.7.

```
Essence = 100 * (0.15*0.8 + 0.20*0.6 + 0.15*0.5 + 0.15*0.62 + 0.15*0.71 + 0.20*0.7)
        = 100 * (0.12 + 0.12 + 0.075 + 0.093 + 0.1065 + 0.14)
        = 100 * 0.6545
        = 65.5, range 61.9 to 69.0
```

The code that does this is src/essence.js, function essenceNumber. The test that checks it is tests/test-essence.js.
