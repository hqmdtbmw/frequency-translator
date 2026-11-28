# ESP32-S3 CSI node setup

Build and run the real CSI node. Own home, own network, opt-in consent from everyone in the room. This node senses motion in your own home only. Do not run it on a network you do not own, and do not use it to watch people who have not agreed.

## Hardware

- ESP32-S3 board, for example an ESP32-S3-DevKitC-1, about 7 to 9 dollars. Any ESP32-S3 board with USB works.
- One 2.4 GHz antenna. The ESP32-S3 has a single antenna, so there is no angle of arrival and no spatial map. Pose and imaging need an antenna array, which this board does not have.
- Your own 2.4 GHz WiFi network, in your own home. The node joins it as a station and measures packets from your own router.
- A computer on the same network to run the bridge and the app.

## Software

- ESP-IDF v5.4. This firmware was written against ESP-IDF v5.4 and the Espressif esp-csi example `examples/get-started/csi_recv_router/main/app_main.c`. It uses only the built-in ESP-IDF CSI API plus the `protocol_examples_common` helper, so no extra esp-csi component download is needed.
- Python 3, standard library only, for the bridge. No extra packages.
- A browser to run the app.

Install ESP-IDF v5.4 from the Espressif docs, then in a terminal:

```sh
. $HOME/esp/esp-idf/export.sh
```

## Configure

```sh
cd firmware/esp32-csi-node
idf.py set-target esp32s3
idf.py menuconfig
```

In menuconfig, set these three places:

1. Example Connection Configuration: your WiFi SSID and password. This is your own network only.
2. Frequency Translator CSI node:
   - Node id, default `ft-csi-01`.
   - UDP host, default `192.168.1.50`. Set this to the IP address of the computer that will run the bridge, on your home network.
   - UDP port, default `4210`. The bridge listens on this port.
   - Router ping rate, default `20` Hz. Each ping makes the router send a reply packet the node measures.
3. Component config, Wi-Fi, Wi-Fi CSI: on. `sdkconfig.defaults` already sets `CONFIG_ESP_WIFI_CSI_ENABLED=y`.

The defaults in `sdkconfig.defaults` use the placeholder SSID `YourHomeWiFi`. Change it before flashing. Do not commit real credentials to a shared repo.

## Build and flash

```sh
idf.py build
idf.py -p /dev/ttyUSB0 flash monitor
```

On macOS the port looks like `/dev/cu.usbmodem-1101`. On Windows use the COM port shown in Device Manager.

You should see, in the monitor:

```text
I (xxx) ft-csi-node: Frequency Translator CSI node, node id ft-csi-01
I (xxx) ft-csi-node: Got IP 192.168.1.42, gateway 192.168.1.1
I (xxx) ft-csi-node: CSI on, LLTF only, router BSSID AA:BB:CC:11:22:33
I (xxx) ft-csi-node: CSI UDP target 192.168.1.50:4210, node id ft-csi-01
I (xxx) ft-csi-node: CSI node running. Pinging router at 20 Hz.
```

Every 200 frames it logs how many CSI frames it sent and how many it dropped because the queue was full. A few drops are normal. Constant drops mean the UDP target is unreachable or the ping rate is too high.

## Point the node at the app

A web page cannot open a UDP socket, so the node cannot talk to the browser directly. The bridge is the missing link:

```text
node --UDP 4210--> bridge --HTTP 4211--> app in your browser
```

1. On the computer running the browser, start the bridge:

   ```sh
   python3 tools/csi_bridge.py
   ```

   It listens for UDP on port 4210 and serves the latest frame at `http://127.0.0.1:4211/latest`.
2. Serve the app from localhost, not from GitHub Pages. An HTTPS page cannot reliably fetch plain HTTP from a local bridge:

   ```sh
   cd frequency-translator
   python3 -m http.server 8000
   ```

   Then open `http://127.0.0.1:8000` in the browser.
3. In the app, open the WiFi / BLE panel, Live CSI node. Check the UDP target host and port match what the node is configured to send to, default port 4210, and the bridge URL, default `http://127.0.0.1:4211/latest`. Press Check for live CSI.

## What the app shows

When a live node is sending, the panel shows: node id, frame number, RSSI in dBm, channel, subcarrier count, mean amplitude, and how many seconds ago the last frame arrived. If you calibrated first with Calibrate empty room, it also shows a live motion score from the mean amplitude against that baseline, using the same `csiMotionScore` logic as the demo.

When no node is sending, the panel says so plainly: "No live CSI node connected yet", and shows the UDP endpoint it is waiting on. It never fakes a connection. The demo buttons still work with synthetic data, and they still say DEMO.

## What the frame contains

One JSON object per UDP datagram, one line, for example:

```json
{"v":1,"node":"ft-csi-01","seq":123,"ts":45678,"rssi":-42,"channel":6,"n":64,"amp":[12,15,14]}
```

- `v`: format version, 1.
- `node`: node id from menuconfig.
- `seq`: frame counter since boot.
- `ts`: milliseconds since node boot.
- `rssi`: received signal strength in dBm, from the packet that carried the CSI.
- `channel`: WiFi channel the packet arrived on.
- `n`: subcarrier count, 64 for LLTF at 20 MHz.
- `amp`: amplitude per subcarrier, square root of imaginary squared plus real squared, from the signed byte pairs in the CSI buffer, imaginary first, real second. On ESP32-S3, when `first_word_invalid` is true, the first two subcarriers are reported as 0, because the first four bytes are invalid due to a hardware limitation.

Only amplitude is sent, not phase. The app scores motion from amplitude change, and amplitude-only frames keep each datagram small.

## Calibration

60 seconds, empty room, no one moving, doors and windows as they will be during use. Press Calibrate empty room in the app, then wait. Moving a chair, opening a door, or a neighbour access point changing power can invalidate the calibration. Recalibrate after any layout change.

## Troubleshooting

- No frames in the app: check the bridge is running, the node UDP host is this computer's LAN IP, not 127.0.0.1, and the computer firewall allows UDP on port 4210.
- Node cannot join WiFi: check the SSID and password in menuconfig, and that the network is 2.4 GHz. The ESP32-S3 does not do 5 GHz.
- Frames arrive but the motion score never moves: check the gain note below, and recalibrate with the room truly empty.
- Gain: the upstream example can force fixed FFT and AGC gain after the first 100 samples, using `phy_fft_scale_force` and `phy_force_rx_gain`. This firmware does not force gain, to keep the build simple. Automatic gain changes can look like motion, because the amplitude scale shifts. If you see false motion when nothing moved, forcing gain is the first fix to try. It is noted here, not hidden.

## Status, stated plainly

This firmware has not been tested on real hardware yet. ESP-IDF was not installed on the machine it was written on, so it has not been compiled with `idf.py` there. It was checked by careful review against the upstream esp-csi example source, and the parsing logic has a host-side mirror test in `tests/test-csi-frame.js`. The first build on a machine with ESP-IDF v5.4 and the first flash to a real ESP32-S3 board is the live test. Do not trust any reading until that is done.
