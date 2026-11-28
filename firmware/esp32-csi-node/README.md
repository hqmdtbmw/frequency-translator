# ESP32 CSI node

A complete firmware build for the CSI motion node, plus a setup guide. It has not been tested on real hardware yet, and it says so in SETUP.md. It shows the real thing, and what you need to finish testing it.

## What it is

An ESP32-S3 that captures WiFi Channel State Information, CSI, and sends amplitude and phase per subcarrier to the Frequency Translator app over UDP or serial. CSI is the per-subcarrier amplitude and phase a receiver estimates for each transmission. A person moving changes multipath reflections, so CSI changes. That is all it measures. Motion, not identity.

## Hardware

- ESP32-S3 board, about 7 to 9 dollars.
- One 2.4 GHz antenna. The ESP32-S3 has a single antenna, so there is no angle of arrival and no spatial map. Pose and imaging need an antenna array, which this board does not have.
- Your own WiFi network, in your own home.

## Software you need

- ESP-IDF 5.4 or later.
- Espressif esp-csi component, or esp_wifi_sensing v0.1.0, which needs esp-radar 0.3.3 or later.
- The esp_wifi_sensing component is a motion-feature state machine, not a finished detector. Its published package ships prebuilt libraries.
- Parser on the app side: csiread, a Python and Cython parser for Intel, Atheros, Nexmon, and ESP32 CSI files.

Start from the Espressif esp-csi examples and the ESP32 CSI Tool by Steven Hernandez, not from scratch. See docs/RESEARCH.md section 1 for links.

## How it works, step by step

1. The node joins your own WiFi network as a station, or runs as an access point that your phone joins. Own network only.
2. It enables CSI capture on received WiFi packets, 64 subcarriers typical, up to 192 I/Q entries, about 20 Hz.
3. It sends each CSI frame to the app, with a timestamp and a node id.
4. The app calibrates on an empty room for 60 seconds, then watches for changes from that baseline. See src/wifi.js, function csiMotionScore, for the same logic in JavaScript.
5. Motion score is a z-score against the baseline, capped at 1. Above 4 standard deviations is motion. Between 2.5 and 4 is possible motion, weak. Below 2.5 is no motion.

## Calibration

60 seconds, empty room, no one moving, doors and windows as they will be during use. Moving a chair, opening a door, or a neighbour access point changing power can invalidate the calibration. Recalibrate after any layout change.

## Limits, stated on purpose

- Presence and motion, room level only. Not identity, not pose, not who it is.
- No through-wall identity. No study shows a stranger being identified through walls with an ordinary router.
- Multi-person degrades sharply. Static reflections dominate the human reflection by 3 to 5 orders of magnitude.
- Range resolution at 20 MHz is about 7.5 m. At 160 MHz it is about 0.94 m. WiFi cannot image a room like radar.
- Breathing and heart rate from CSI is experimental and finicky, not medical grade. Do not use it for diagnosis.

## Consent

Own home, own network, opt-in consent from everyone in the room. Sensing other people's homes or rooms without consent is a privacy violation and, in several places, unlawful surveillance. The app must show the own home, own devices, consent boundary in the UI. Beamforming feedback is broadcast unencrypted, which is a finding from research, not a permission slip to identify non-consenting people.

## main.c

main.c in this folder is a complete build, written against the Espressif esp-csi example `examples/get-started/csi_recv_router/main/app_main.c` and the ESP-IDF v5.4 ESP32-S3 Wi-Fi guide. It joins your own WiFi network, enables LLTF-only CSI capture on packets from your own router, parses each frame into per-subcarrier amplitudes, and streams compact JSON frames over UDP to the host and port set in menuconfig. It has not been compiled with `idf.py` here, because ESP-IDF is not installed on this machine, and it has not run on real hardware yet. Build it with ESP-IDF v5.4 and flash it to a real ESP32-S3 board before trusting any reading. See SETUP.md for the exact steps.

## Bridge

A web page cannot open a UDP socket, so the node cannot talk to the browser directly. `tools/csi_bridge.py` is a standard-library-only bridge: it listens for the node UDP frames on port 4210 and serves the latest frame over local HTTP at `http://127.0.0.1:4211/latest`, where the app can read it. Run it on the same computer as the browser. Nothing leaves your computer.
