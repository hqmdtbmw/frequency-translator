# BUILD LOG, Frequency Translator v1.0.0

Built 2026-11-28, local only. No GitHub repo was created, as instructed.

## What was tested, and what passed

- `node --check` on all 8 JS files, src/*.js and tests/test-essence.js: all pass.
- `node tests/test-essence.js`: 17 of 17 tests pass. Covers the Essence Number worked example, weights summing to 1, 0 and 100 edges, clamping, determinism, valence and arousal bounds, RF registry matches, Unknown handling, CRC confidence band, demo labelling, anomaly CANDIDATE detection and flat spectrum, CSI motion low and high, and RSSI room logic.
- One test caught a real error during the build: the worked example low bound in docs/ESSENCE.md said 62.0. The code said 61.9. The code was right, the doc was wrong. Fixed the doc and the test to 61.9.
- All 5 knowledge and manifest JSON files parse: decoders, confidence, hardware, limits, manifest.
- Audio pipeline end to end in Node, synthetic signal: 440 Hz tone found at 441 Hz, key A major, tempo estimate 117 BPM for a 120 BPM synthetic beat, structure 0.73. The tempo estimate is rough by design, it is labelled an estimate with confidence 0.6.
- ID wiring check: all 41 element IDs used in src/app.js exist in index.html, all 7 modules are used and their files exist, no script file is missing.
- HTTP smoke test: `python3 -m http.server` served index.html, styles.css, manifest, sw.js, src/app.js, src/essence.js, src/knowledge/decoders.json, and icon-192.png, all HTTP 200.
- No em dashes in any authored file. Checked with grep. docs/RESEARCH.md is a copy of the research report and keeps its own text.

## What works for real, in the browser, with no hardware

- Live microphone spectrum and waterfall, peak, SNR, and plain language readouts, using Web Audio FFT.
- Audio file upload and local analysis: tempo, key and chroma, loudness, brightness, rhythmic density, dynamic range, structure, valence and arousal estimates with intervals, and the Essence Number with every input shown.
- Demo tone pattern button, synthesised in the browser, so song analysis can be tried with no file.
- RF frequency checker against the allow-list, demo decodes labelled DEMO, and Unknown handling.
- Anomaly scanner on live mic audio, or on a demo spectrum when the mic is off. Saves the candidate list as JSON.
- WiFi and BLE panel with demo networks, manual network entry, Web Bluetooth attempt where the browser allows it, and the CSI motion demo with calibration.
- Phone sensor table with units and what each sensor does not measure, plus live motion where the browser delivers it.
- Service worker and manifest for offline use and installable PWA. Icons are simple solid PNGs generated locally.

## What is demo versus real hardware

- Demo: RF decodes, the anomaly demo spectrum, the WiFi network list, the BLE nodes, and the CSI motion stream. Each one says DEMO on screen.
- Real, no hardware needed: microphone FFT and waterfall, audio file analysis, Essence Number, RF registry lookup, anomaly scan of mic audio, and phone motion sensors where the browser supports them.
- Real hardware needed, not tested: RTL-SDR or HackRF for live RF, and an ESP32-S3 node for live CSI. No SDR or ESP32 hardware was tested in this build. The firmware folder is a stub plus a guide, not a finished build. Finish it against the Espressif esp-csi examples for your exact ESP-IDF version.
- Not built, on purpose: alien detection, aura detection, bad energy detection, encrypted content decryption, and through-wall identity. The research found no evidence for these, and the code says so in docs/RESEARCH.md and src/knowledge/limits.json.

## Known quirks

- SNR on a clean synthetic signal reads very high, 191.7 dB in the Node test, because the median of a clean spectrum is near zero. In real use, with a real noise floor, the number is sane. It is a rough estimate, and the UI says so.
- Tempo estimation is rough, plus or minus a few BPM on clean synthetic beats, worse on real music with rubato or half and double time ambiguity. It is labelled an estimate.
- The service worker cache is versioned as frequency-translator-v1. After changing files, bump the cache name in sw.js or users will keep the old copy.
- Microphone access needs localhost or HTTPS. File upload works anywhere.
