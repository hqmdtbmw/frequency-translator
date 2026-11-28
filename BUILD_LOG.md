# BUILD LOG, Frequency Translator v1.1.0

Built 2026-11-28, local only. Nothing was pushed to GitHub in this round, as instructed. v1.0.0 is live on hqmdtbmw/frequency-translator at commits d53764a and 2668ca6. The files below are ready to push.

## v1.1, what changed

- SNR display cap, the known v1.0 quirk, fixed at the display layer only. src/spectrum.js gained capSnrDb, displaySnrDb, and MAX_DISPLAY_SNR_DB set to 120. The raw snrDb calculation is unchanged, so the clean synthetic signal still measures 180 dB raw in the test, and every place SNR is shown now caps it at 120 dB: the live mic readout in src/app.js, the song analysis peak row, and the anomaly candidate cards. Each one labels the value a rough estimate and states the 120 dB cap.
- RF Unknown result is clearer. src/rf.js classify now says "No known decoder matched this signal" and then lists what was measured: frequency, bandwidth, SNR about X dB (rough estimate, capped at 120 dB), and duration, when each was given. It still returns status Unknown, confidence 0, and no message.
- GitHub Pages deploy added. .github/workflows/pages.yml deploys on push to main and on manual run, uploads the repo root as the Pages artifact, and deploys with deploy-pages. README.md gained a "Run on the web" section: the owner enables Pages once, in repo Settings, Pages, Build and deployment, Source, GitHub Actions, and after that every push to main redeploys automatically. No build step, no new dependency.
- Small polish only. Service worker cache bumped to frequency-translator-v1.1 in sw.js, so installed copies pick up the new files instead of serving the old cached copy. Footer in index.html now reads v1.1.0. Demo labels checked and unchanged: demo decodes still say DEMO, the demo tone pattern, demo spectrum, demo BLE nodes, and demo CSI samples are all still labelled demo.
- No new capabilities. The Essence Number formula is unchanged. No alien, aura, bad energy, or encrypted decryption features were added, and none are claimed.

## v1.1, what was tested

- `node --check` on all 9 JS files, src/*.js and tests/test-essence.js: all pass.
- `node tests/test-essence.js`: 18 of 18 tests pass, up from 17. The new test proves the SNR cap on a clean synthetic spectrum: raw SNR 180 dB, displayed SNR 120 dB, capSnrDb(191.7) is 120, capSnrDb(42.3) stays 42.3. A second updated test proves the Unknown result carries the new sentence and the measured frequency, bandwidth, and SNR.
- HTTP smoke test re-run: `python3 -m http.server` served index.html, styles.css, manifest.webmanifest, sw.js, src/app.js, src/spectrum.js, src/rf.js, src/knowledge/decoders.json, icon-192.png, and .github/workflows/pages.yml, all HTTP 200.
- pages.yml parses as YAML. The workflow itself is not tested live, because nothing was pushed and Pages is not enabled yet. The first push to main after the owner enables Pages will be the live test.
- No em dashes in any new or edited text. Checked with grep.
- Local folder is not a git checkout, so no git status or diff was available here. The parent agent handles the push.

## What still needs real hardware

- Unchanged from v1.0: RTL-SDR or HackRF for live RF, and an ESP32-S3 node for live CSI. No SDR or ESP32 hardware was tested in this build. The firmware folder is a stub plus a guide, not a finished build.
- Not built, on purpose: alien detection, aura detection, bad energy detection, encrypted content decryption, and through-wall identity. The research found no evidence for these, and the code says so in docs/RESEARCH.md and src/knowledge/limits.json.

---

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
