# BUILD LOG, Frequency Translator v1.2.0

Built 2026-11-28, local only. Nothing was pushed to GitHub in this round, as instructed. v1.1.0 is live on hqmdtbmw/frequency-translator at commits 5710c49 and f7e511f. The files below are ready to push.

## v1.2, what changed

- ESP32-S3 CSI firmware finished, in firmware/esp32-csi-node/. main.c is now a complete build, not a stub, written against the real Espressif esp-csi example examples/get-started/csi_recv_router/main/app_main.c, commit 0fc6f85, and the ESP-IDF v5.4 ESP32-S3 Wi-Fi guide section on Channel State Information. It joins your own WiFi network as a station, enables LLTF-only CSI capture on packets from your own router, parses each frame in the callback into subcarrier count, RSSI, channel, and amplitude per subcarrier, hands frames to a sender task through a FreeRTOS queue so the Wi-Fi task never blocks, pings the router at 20 Hz so it keeps sending packets to measure, and streams one compact JSON frame per CSI packet over UDP to the host and port set in menuconfig. New build files: CMakeLists.txt, main/CMakeLists.txt, Kconfig.projbuild with node id, UDP host, UDP port, and ping rate, and sdkconfig.defaults for ESP32-S3 with CSI enabled.
- CSI bridge added, firmware/esp32-csi-node/tools/csi_bridge.py, standard library only. A web page cannot open a UDP socket, so the node cannot talk to the browser directly. The bridge listens for node UDP frames on port 4210 and serves the latest frame over local HTTP at http://127.0.0.1:4211/latest, with the headers a local fetch needs. It binds HTTP to 127.0.0.1 only, and nothing leaves your computer.
- SETUP.md added, firmware/esp32-csi-node/SETUP.md: exact hardware, ESP32-S3-DevKitC-1, ESP-IDF v5.4, build and flash commands, how to point the node at the app, what the app shows when live CSI arrives versus the demo, the frame format, calibration, troubleshooting, and the plain statement that this has not been tested on real hardware yet. README.md in the firmware folder now says the build is complete and points to SETUP.md. The consent rule is unchanged: own home, own network, opt-in consent from everyone in the room.
- Live CSI in the web app, one honest improvement. The WiFi / BLE panel gained a Live CSI node section: a status line that says no live node is connected yet and names the UDP endpoint it is waiting on, fields for the node UDP target host and port, default port 4210, and the bridge URL, default http://127.0.0.1:4211/latest, plus a Check for live CSI button. When a frame arrives it shows node id, frame number, RSSI, channel, subcarrier count, mean amplitude, and frame age, and a live motion score if you calibrated first. When nothing arrives it says so. src/wifi.js gained rawCsiAmplitudes, a mirror of the firmware parse, plus parseCsiFrame, csiFrameMeanAmp, and csiLiveSummary. A bad frame is an error, never a guessed reading.
- Small polish only. Service worker cache bumped to frequency-translator-v1.2 in sw.js. Footer in index.html now reads v1.2.0.
- No new capabilities. The Essence Number formula is unchanged. No alien, aura, bad energy, or encrypted decryption features were added, and none are claimed.

## v1.2, what was tested

- `node --check` on all 9 JS files, src/*.js and tests/test-essence.js and tests/test-csi-frame.js: all pass.
- `node tests/test-essence.js`: 18 of 18 tests pass, unchanged.
- `node tests/test-csi-frame.js`: 13 of 13 checks pass. The raw CSI test feeds a sample buffer modelled on the upstream example output and checks amplitudes: subcarrier 0 is 82, subcarrier 1 is 4, subcarrier 5 is 5, subcarrier 6 is 20, and first_word_invalid zeroes the first two. The frame tests prove parseCsiFrame accepts a good frame and rejects a bad version, a mismatched amplitude list, an out of range amplitude, and a missing node id. The bridge test starts the real bridge script on test-only ports and proves its HTTP side serves /latest with an empty frame. The UDP to HTTP round trip is skipped on this machine, because the sandbox blocks UDP sends with EPERM even to loopback, verified in both Node and Python. It needs a machine where UDP is allowed.
- `python3 -m py_compile` on tools/csi_bridge.py: passes.
- HTTP smoke test re-run: `python3 -m http.server` served index.html, styles.css, manifest.webmanifest, sw.js, src/app.js, src/wifi.js, and the new test file, all HTTP 200.
- No em dashes in any new or edited text. Checked with grep.
- Local folder is not a git checkout, so no git status or diff was available here. The parent agent handles the push.

## What still needs real hardware

- ESP-IDF is not installed on this machine, so main.c has not been compiled with `idf.py` here, and no ESP32-S3 board was available. The first build with ESP-IDF v5.4 and the first flash to a real board is the live test. Do not trust any reading until that is done.
- Unchanged from v1.1: RTL-SDR or HackRF for live RF. No SDR hardware was tested in this build.
- Not built, on purpose: alien detection, aura detection, bad energy detection, encrypted content decryption, and through-wall identity. The research found no evidence for these, and the code says so in docs/RESEARCH.md and src/knowledge/limits.json.

---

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
