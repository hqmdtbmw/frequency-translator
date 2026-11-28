# Frequency Translator

Listen to frequencies. Read them in plain language. Say what you know, and say what you do not know.

This is an offline first, open source tool that puts three real things together: a live audio spectrum, a song analyser, and an RF decoder registry. It runs in a browser on web and mobile, with no cloud and no upload. Open index.html and it works.

## What it does

- Live spectrum and waterfall from your microphone, with peak frequency, bandwidth, and SNR readouts in plain language.
- Song analysis from an audio file: tempo estimate, key and chroma, loudness, brightness, rhythmic density, dynamic range, and structure. Plus an Essence Number, a score we defined ourselves. See docs/ESSENCE.md. It shows every input that made the score, with intervals.
- RF decoder registry, allow-list only: FM, AM, ADS-B, AIS, LoRa, rtl_433, BLE advertising, and POCSAG. Anything not in the list is Unknown, with frequency, bandwidth, SNR, duration, and a Save IQ note. It never invents a message.
- Anomaly scanner: flags unusual narrowband peaks as CANDIDATE, with SNR, bandwidth, duration, and time, plus what would be needed to verify them. A candidate is never a confirmed alien or message.
- WiFi and BLE panel: SSID, BSSID, and RSSI list, room presence by RSSI, and an ESP32 CSI motion demo. A web page cannot scan WiFi, so the panel says that plainly and lets you enter networks by hand.
- Phone companion: microphone FFT, accelerometer, magnetometer, and barometer readouts with units, plus what each sensor does not measure.

## What it does not do

- It does not detect aliens, auras, or bad energies. There is no sensor for those things, and no confirmed alien signal exists to translate. The research in docs/RESEARCH.md says why, with sources.
- It does not turn any frequency into an exact message at 100 percent accuracy. Meaning needs modulation, framing, protocol, language, and, if encrypted, the key. Without those, bits are just bits.
- It does not break encryption, intercept private communications, or identify strangers through walls.
- It never shows 100 percent for an inferred result. Confidence is 0.95 to 1.0 only for CRC validated decodes, 0.7 to 0.95 for weak or heuristic, 0.4 to 0.7 for inferred, and below 0.4 is Unknown.

## How to run it

Option 1, simplest:

Open index.html in a browser.

Option 2, local server, best for PWA install and offline use:

```
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser. Install it from the browser menu to use it as an app.

Microphone access needs a secure context, so use localhost or HTTPS. File upload works anywhere.

## Run on the web

The repo ships a GitHub Pages workflow at .github/workflows/pages.yml. It uploads the repo root as the site artifact and deploys it, with no build step.

To turn it on, the owner enables Pages once, in the repo Settings, Pages, Build and deployment, Source, GitHub Actions. After that, every push to main redeploys the site automatically, and the Pages URL is shown on the workflow run and in Settings, Pages. Microphone access works on the HTTPS Pages URL. The service worker cache is versioned per release, so a new deploy replaces the old copy.

## Hardware for real RF

The web app alone can analyse audio. Real radio needs hardware:

- RTL-SDR Blog V3 or V4, about 500 kHz to 1.7 GHz, 2.4 MS/s stable, receive only. Good starter for FM, AM, ADS-B, AIS, and rtl_433.
- HackRF One, 1 MHz to 6 GHz, up to 20 MS/s, half duplex transmit. Transmit only where licensed.
- ESP32-S3, about 7 to 9 dollars, for the CSI motion node. See firmware/esp32-csi-node/README.md.

Antennas matter as much as the dongle. ADS-B at 1090 MHz needs a 1090 MHz antenna near a window or outdoors.

## How it is built

Plain HTML, CSS, and JavaScript. No build step, no framework, no cloud. The research is baked into the code, so it cannot be lost if a document is deleted:

- docs/RESEARCH.md, the full research report, read 2026-11-28.
- src/knowledge/decoders.json, the decoder allow-list.
- src/knowledge/confidence.json, the confidence bands.
- src/knowledge/hardware.json, the hardware table and hard limits.
- src/knowledge/limits.json, what is proven, experimental, and unsupported, plus legal limits.

Key files:

- src/essence.js, the Essence Number formula.
- src/spectrum.js, FFT, peak, bandwidth, and SNR.
- src/audio.js, tempo, key, chroma, brightness, and structure.
- src/rf.js, the decoder registry and classify function.
- src/anomaly.js, the candidate scanner.
- src/wifi.js, RSSI room logic and CSI motion logic.
- src/sensors.js, the phone sensor table.
- src/app.js, the glue that runs the page.

## Tests

```
node tests/test-essence.js
node --check src/app.js
node --check src/essence.js
node --check src/audio.js
node --check src/rf.js
node --check src/anomaly.js
node --check src/wifi.js
node --check src/sensors.js
node --check src/spectrum.js
```

See BUILD_LOG.md for what was tested and what is still demo versus real hardware.

## Licence

MIT. See LICENSE.
