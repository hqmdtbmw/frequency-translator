#!/usr/bin/env python3
"""Frequency Translator CSI bridge, standard library only.

A web page cannot open a UDP socket, so the ESP32-S3 node cannot talk
to the browser directly. This bridge is the missing link:

  node --UDP 4210--> this script --HTTP 4211--> the app in your browser

It listens for the JSON frames the node sends, keeps the latest one,
and serves it at /latest as JSON. The app polls that URL from the
WiFi / BLE panel. Run it on the same computer as the browser, on your
own home network, and point the node at this computer in menuconfig
(CONFIG_FT_CSI_UDP_HOST).

Usage:
  python3 tools/csi_bridge.py
  python3 tools/csi_bridge.py --udp-port 4210 --http-port 4211

Then open the app from localhost and press Check for live CSI in the
WiFi / BLE panel. If the app is served from GitHub Pages over HTTPS,
serve the app from localhost instead: an HTTPS page cannot reliably
fetch plain HTTP from this bridge.

No data leaves your computer. The bridge binds the HTTP side to
127.0.0.1 only, so only this computer can read it.
"""

import argparse
import json
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

latest = {"frame": None, "received_at": 0.0, "count": 0}
lock = threading.Lock()


def udp_listener(port):
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.bind(("0.0.0.0", port))
    print("CSI bridge: listening for UDP on port %d" % port, flush=True)
    while True:
        try:
            data, addr = sock.recvfrom(65535)
        except OSError as exc:
            print("CSI bridge: UDP error: %s" % exc, flush=True)
            continue
        try:
            frame = json.loads(data.decode("utf-8"))
        except (UnicodeDecodeError, ValueError):
            continue
        if not isinstance(frame, dict) or frame.get("v") != 1:
            continue
        if not isinstance(frame.get("amp"), list):
            continue
        with lock:
            latest["frame"] = frame
            latest["received_at"] = time.time()
            latest["count"] += 1


class Handler(BaseHTTPRequestHandler):
    def _headers(self):
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Access-Control-Allow-Headers", "*")

    def do_OPTIONS(self):
        self.send_response(204)
        self._headers()
        self.end_headers()

    def do_GET(self):
        if self.path == "/latest":
            with lock:
                frame = latest["frame"]
                age = time.time() - latest["received_at"] if frame else None
                count = latest["count"]
            body = {"frame": frame, "age_sec": age, "count": count}
            payload = json.dumps(body).encode("utf-8")
            self.send_response(200)
            self._headers()
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        else:
            payload = json.dumps({
                "service": "frequency-translator-csi-bridge",
                "latest_url": "/latest",
            }).encode("utf-8")
            self.send_response(200)
            self._headers()
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

    def log_message(self, *args):
        pass


def main():
    parser = argparse.ArgumentParser(description="Frequency Translator CSI bridge")
    parser.add_argument("--udp-port", type=int, default=4210)
    parser.add_argument("--http-port", type=int, default=4211)
    args = parser.parse_args()
    thread = threading.Thread(target=udp_listener, args=(args.udp_port,), daemon=True)
    thread.start()
    server = ThreadingHTTPServer(("127.0.0.1", args.http_port), Handler)
    print("CSI bridge: HTTP on http://127.0.0.1:%d/latest" % args.http_port, flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("CSI bridge: stopping", flush=True)


if __name__ == "__main__":
    main()
