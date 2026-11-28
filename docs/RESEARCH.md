# Frequency Translator — Open-Source Tool Design Research

**Date read:** 2026-11-28. **Method:** web-index search plus text-fetch verification of three primary pages (IEEE 802.11bf overview on arXiv, MaxIntel Wi-Fi-sensing review, Rubin et al. PubMed abstract — marked `verified live` below). All other claims are `index` — i.e. taken from search-result text / secondary summaries, not re-fetched in full. No hardware was tested. Licence / legal notes are not legal advice.

## Summary — the one-paragraph verdict

A "frequency translator" can honestly be built as **three separate, proven tools bolted together, plus one experimental module, with an explicit Unknown bucket** — it cannot be built as a universal decoder that turns *any* frequency into an exact plain-language message with 100% accuracy. That last promise is physically and cryptographically impossible: a radio wave carries no meaning until you know its modulation, framing, protocol, language and (if encrypted) key, and a Wi-Fi / audio signal carries no "alien", "aura" or "bad energy" content at all.

| Verdict | What it covers |
|---|---|
| **PROVEN** | Live spectrum / waterfall (FFT) from an SDR or microphone; FM/AM, ADS-B, AIS, LoRa, ISM-sensor and BLE-advertising decoding *when the protocol is known and unencrypted*; Wi-Fi/BLE presence by SSID/RSSI/advertisements; audio FFT/STFT, spectrogram, tempo, key/chroma, onsets; offline speech-to-text of *spoken* audio with Whisper.cpp. |
| **EXPERIMENTAL** | Wi-Fi CSI presence / motion / coarse activity through walls; breathing/heart-rate from CSI; pose / identity from CSI or beamforming feedback; music "mood" as valence/arousal. All work in controlled, calibrated, trained settings and degrade sharply in unseen rooms, with multiple people, or without per-person/per-room training. |
| **UNSUPPORTED** | Detecting aliens, auras, "bad energies", EMF harm / hypersensitivity, Schumann-resonance healing / brain-tuning, exact plain-language messages from arbitrary/unknown/encrypted frequencies, and 100% accuracy for any of the above. No peer-reviewed evidence supports them; controlled tests actively fail. |

**Design rule that follows:** every output must carry a confidence score *and* a source label (`known protocol / inferred / unknown`), and "Unknown — [frequency, bandwidth, modulation guess, SNR]" must be a first-class, non-failure result. Do not invent a message to fill silence.

---

## Findings

### 1. What WiFi can actually sense (CSI sensing)

**Mechanism — PROVEN.** Wi-Fi Channel State Information (CSI) is the per-subcarrier amplitude and phase a receiver estimates for each transmission. A person moving changes multipath reflections, so CSI changes; an algorithm infers that *something moved* and roughly *how*. RSSI is the older, coarser alternative: a single signal-strength number that fluctuates with multipath and automatic gain control, so it is easy but unreliable for sensing. — `index`, https://arxiv.org/html/2310.17661v1 (`verified live`)

**Standard — PROVEN (standard, not products).** IEEE 802.11bf-2025, "Enhancements for Wireless LAN Sensing", was approved 28 May 2025 and published 26 September 2025. It covers license-exempt bands 1–7.125 GHz and above 45 GHz and standardises how devices advertise sensing capability, set up measurements and exchange results. It defines **no** motion detector, presence detector or activity classifier — those are left to implementers. A published standard is not the same as shipping products. — `index`, https://maxintel.org/wifi-sensing-through-walls-2026.html (`verified live`); https://safeguard.sh/resources/blog/wi-fi-sensing-explained-ieee-802-11bf-channel-state-information-motion-detection-and-privacy

**What is real, in descending confidence:**

| Capability | Status | Evidence / conditions |
|---|---|---|
| Motion / presence yes-no, in a room | **PROVEN / deployed** | Comcast Xfinity WiFi Motion and Plume Motion are opt-in commercial features: gateway + up to five stationary devices form sensing areas; no camera, image or audio. Vendor claims only. — https://maxintel.org/wifi-sensing-through-walls-2026.html |
| Motion / presence through a wall, room-level | **EXPERIMENTAL, demonstrated** | "Et Tu Alexa?" (UChicago/UCSB, NDSS 2020): one commodity smartphone outside, existing Wi-Fi devices inside as anchors, 11 offices/homes. Motion detected 86.8% with 1 anchor/room, up to 99.988% with 4; false positives <3% with 1 anchor. Presence + room, **not identity**. — https://maxintel.org/wifi-sensing-through-walls-2026.html |
| Coarse activity / gestures / falls | **EXPERIMENTAL** | Literature reports ~99% presence and ~92% on-device activity recognition (~232 ms) on ESP32-S3 in cited studies, but only after per-environment training/calibration. Treat headline percentages as lab numbers, not deployment guarantees. — https://github.com/trevorflahardy/baro-rs/issues/11 |
| Breathing / heart rate | **EXPERIMENTAL, finicky** | RuView's own method: breathing 0.1–0.5 Hz band-pass on phase (6–30 breaths/min), heart rate 0.8–2.0 Hz (40–120 bpm). Subtle motion is lost in other movement/interference; not medical-grade. — https://www.devpik.com/open-source/ruview ; https://livvux.dev/blog/wifi-seeing-through-walls-ruview-csi |
| Body pose through a wall | **LAB ONLY** | MIT RF-Pose (CVPR 2018) used a **custom FMCW radio with vertical/horizontal antenna arrays, 1,000× lower power than Wi-Fi — not a Wi-Fi router** — up to 40 ft, trained with a synchronised camera in 50 environments. Pose AP 62.4 visible / 58.1 through walls. — https://openaccess.thecvf.com/content_cvpr_2018/CameraReady/2406.pdf?ref=hackernoon.com ; https://maxintel.org/wifi-sensing-through-walls-2026.html |
| Body shape (DensePose) from off-the-shelf Wi-Fi | **LAB ONLY, not peer-reviewed** | CMU "DensePose From WiFi" (arXiv Dec 2022): 3 Tx / 3 Rx antennas, 8 people, lab office + classroom, **no wall tested**; detection AP 43.5 in trained layouts, falling to 27.3 in an unseen layout. — https://maxintel.org/wifi-sensing-through-walls-2026.html |
| Identifying *who* it is | **LAB ONLY, enrolled-only** | KIT BFId (ACM CCS 2025): 99.5% ±0.38 identification of 161 people from **unencrypted beamforming feedback** — but each person was enrolled/trained first, walked a set path, with tight clothing rules. No study shows a stranger identifying an unknown person through walls with an ordinary router. — https://maxintel.org/wifi-sensing-through-walls-2026.html |

**Hard limits — PROVEN physics, not bugs to fix in software:**
- **Range resolution = c / 2B.** At 20 MHz Wi-Fi bandwidth ≈ 7.5 m; 40 MHz ≈ 3.75 m; 160 MHz ≈ 0.94 m; only 60 GHz mmWave reaches ≈ 8.5 cm. Wi-Fi cannot image a room like radar. — https://github.com/trevorflahardy/baro-rs/issues/11 ; https://github.com/mulhamfetna/wifi-radar-slam/blob/HEAD/literature/00-literature-foundation.md
- **Single antenna = no angle-of-arrival / spatial map.** ESP32-S3 has one 2.4 GHz antenna; pose/imaging needs an antenna array. — https://github.com/trevorflahardy/baro-rs/issues/11
- **Static reflections dominate** the human reflection by 3–5 orders of magnitude; lab systems cancel this with hardware nulling a cheap node lacks. — https://github.com/trevorflahardy/baro-rs/issues/11
- **Multi-person fails or degrades sharply; layout changes invalidate models** (move a chair, open a door, neighbour's AP changes power → recalibrate; ~60 s calibration window after boot is typical). — https://github.com/trevorflahardy/baro-rs/issues/11
- **CSI is not available on most consumer chips.** Manufacturers keep it private; only a few old 802.11n devices expose it freely. — https://arxiv.org/html/2310.17661v1 (`verified live`)

**Hardware needed:**

| Tool / chip | Subcarriers | Notes |
|---|---|---|
| Intel 5300 NIC — Linux 802.11n CSI Tool | 30 @ 20 MHz, 3×3 MIMO | First/widely used since 2011; now scarce, needs old Linux kernels + Mini-PCIe adapter + 3 antennas. — https://www.mdpi.com/1424-8220/21/21/7225 ; https://pypi.org/project/csiread/ |
| Atheros AR9580/AR9590/AR9344/QCA9558 — Atheros CSI Tool | 56 @ 20 MHz, 114 @ 40 MHz | ath9k driver; building from source now largely impossible, prebuilt router images (e.g. TP-Link TL-WDR4300) exist. — https://www.mdpi.com/1424-8220/21/21/7225 |
| Raspberry Pi 3B+/4 (BCM43455C0) / Nexus 5 / some routers — Nexmon CSI | Up to 256 @ 80 MHz (one review table lists up to 4096 depending on chip) | Firmware patch puts chip in monitor mode; needs Nexmon-patched firmware. — https://www.mdpi.com/1424-8220/21/21/7225 ; https://www.springerprofessional.de/review-of-few-shot-learning-application-in-csi-human-sensing/27311570 |
| ESP32 / ESP32-S2/S3/C3/C5/C6/C61 — ESP32 CSI Tool / Espressif esp-csi / `esp_wifi_sensing` | 64 typical, up to 192 I/Q entries, ~20 Hz | Cheapest practical path (~$7–9 for ESP32-S3). Espressif's `esp_wifi_sensing` component (v0.1.0, ESP-IDF ≥5.4, needs `esp-radar` ≥0.3.3) is a motion-feature FSM, not a finished detector; its published package ships prebuilt libraries. `esp-csi-rs` (Rust) supports ESP32/C3/C5/C6/S3. — https://components.espressif.com/components/espressif/esp_wifi_sensing/versions/0.1.0/readme?language=en ; https://lib.rs/crates/esp-csi-rs ; https://hysenlabs.com/projects/espressif-esp-csi |
| Parser | — | `csiread` (Python/Cython) parses Intel, Atheros, Nexmon and ESP32 CSI files. — https://pypi.org/project/csiread/ |
| Reference project | — | RuView / WiFiDensePose (`ruvnet/RuView`): ESP32-S3 nodes + Rust sensing server, presence/breathing/HR/fall claims. **Caution — do not copy its headline numbers:** its FAQ claims 100% presence, while its own re-benchmark reports 82.3% held-out temporal-triplet accuracy; its 82.69% pose figure is an MM-Fi benchmark, while its own primer says the live on-device pose model scores PCK@20 = 3.0%. Use it as a pipeline reference, not an accuracy source. — https://github.com/ruvnet/RuView/blob/094e1400719ded1283c67d23b9c737f6738a3244/README.md ; https://ruview.apposters.com/faq ; https://huggingface.co/ruvnet/wifi-densepose-pretrained |

**Design implication:** ship CSI sensing as an *optional, calibrated, own-home-only* module (own AP + own ESP32 nodes, 60 s empty-room calibration, motion/presence with a stated false-positive rate), never as "see anyone through any wall".

### 2. What software-defined radio can actually do

**What an SDR is — PROVEN.** A generic RF front-end (antenna → amplifier → mixer → fast ADC) captures raw I/Q samples; *software* then does tuning, filtering, demodulation and decoding. Change the software, change the radio. — https://www.mitsociety.com/2026/11/07/software-defined-radios-one-device-every-frequency/

**Hardware limits — PROVEN:**

| Device | Frequency | Sample rate / bandwidth | TX? | ADC |
|---|---|---|---|---|
| RTL-SDR Blog V3/V4 (RTL2832U + R820T2/R860) | ~500 kHz–1.7 GHz (direct sampling for HF) | 2.4 MS/s stable, 3.2 MS/s max (~2 MHz visible at once) | No — receive-only | 8-bit, ~50 dB dynamic range; strong nearby signals desensitise it |
| HackRF One | 1 MHz–6 GHz | Up to 20 MS/s (8–10 MS/s sustained on USB 2.0) | Yes, half-duplex, ~+15 dBm below 1 GHz falling toward 0 dBm higher | 8-bit I/Q |
| USRP / LimeSDR class (for scale) | 70 MHz–6 GHz (AD9361 class) | Up to 61.44 MS/s, 2×2 MIMO | Yes | Much better dynamic range, much higher cost |

Sources: https://www.sdrstore.eu/hackrf-one-vs-rtl-sdr-which-sdr-should-you-buy/ ; https://pamfinds.pages.dev/compare/rtl-sdr-vs-hackrf/ ; https://cyberdecks.fubsypoly.com/clockwork-uconsole/vol-9/ ; https://www.mitsociety.com/2026/11/07/software-defined-radios-one-device-every-frequency/

**Three hard consequences:**
1. **You only see a slice.** An RTL-SDR sees ~2 MHz at a time; a HackRF ~20 MHz. A full 80 MHz Wi-Fi channel, or the whole 2.4 GHz band, cannot be captured at once on cheap hardware.
2. **Nyquist bites.** Sampling a 2.4 GHz Wi-Fi/Bluetooth carrier directly would need ~4.8 GS/s — only expensive ADCs do that. Cheap SDRs *tune* to 2.4 GHz and down-convert a narrow slice; they are not universal Wi-Fi sniffers. — https://www.net.in.tum.de/fileadmin/TUM/NET/NET-2023-11-1/NET-2023-11-1_19.pdf
3. **Antenna matters as much as the dongle.** Wrong antenna / indoor placement is the commonest reason a known protocol "doesn't decode"; ADS-B at 1090 MHz needs a 1090 MHz antenna near a window/outdoors. — https://glama.ai/mcp/servers/N-Erickson/AetherLink-SDR-MCP

**What it CAN decode — PROVEN, when the protocol is known, unencrypted, and in range:**

| Signal | Frequency / decoder | Notes |
|---|---|---|
| FM / AM broadcast, DAB, shortwave, airband AM, amateur | RTL-SDR + Gqrx/SDR++/SDRangel | The starter use-case. |
| ADS-B aircraft | 1090 MHz, `dump1090` / equivalent | Callsign, altitude, speed, position — public broadcast by design. — https://waveshark.io/decodes/ |
| AIS ships | 162 MHz, dual-channel GMSK | Vessel position/identity. — https://waveshark.io/decodes/ |
| LoRa / LoRaWAN / Meshtastic | 433/868/915 MHz, CSS PHY decoder | LoRaWAN MAC parsing; Meshtastic text only under public keys — encrypted mesh stays encrypted. — https://waveshark.io/decodes/ |
| ISM sensors / remotes | 433/868/915 MHz, `rtl_433` (~200+ device types) | Weather stations, thermometers, door contacts, etc. — https://www.i-c.biz/docs/?page=FAQ |
| Bluetooth LE advertising | 2.4 GHz advertising channels (2 MHz each) | Needs HackRF/Lime-class hardware; advertising packets only, not connected encrypted data. — https://waveshark.io/decodes/ |
| POCSAG pagers, ACARS, weather satellites (NOAA APT / Meteor LRPT), SSTV, FT8 | Various | Public / unencrypted by design; see SDRangel / SatDump plugin lists. |

**What it CANNOT decode — PROVEN:**
- **Unknown signals have no plain-language message.** Centre frequency alone tells you almost nothing; you also need analogue vs digital modulation, bandwidth, symbol rate/encoding, framing, and the protocol. An OOK-only receiver cannot read an FSK/PSK signal, and vice versa. Reverse-engineering is manual work with inspectrum (measure symbol period by cursor) → URH (demodulate, find bit boundaries, define fields) → GNU Radio (custom flowgraph). Even then you get *bits*, not meaning, until the protocol is understood. — https://forum.arduino.cc/t/rf-433mhz-receiver-and-decoding/669301 ; https://deepwiki.com/cn0xroot/RFSec-ToolKit/6-rf-signal-analysis-and-reverse-engineering ; https://hacking.fubsypoly.com/hackrf-one/vol-7/
- **Encrypted signals have no plaintext without the key.** Once voice/data is digitised and scrambled with AES (or older DES) under a secret key, a perfect demodulation still yields scrambled payload — silence/noise, not audio. Modern ciphers are designed so recovery without the key is computationally infeasible; that is the point. The control channel may still decode (talkgroup, radio ID visible) while the voice stays silent — that is encryption, not a reception fault, and no honest tool attempts to break it. — https://gophertrunk.org/learn/rf-sdr/encryption/
- **Capture ≠ decode ≠ plaintext.** These are three separate steps; each can fail independently. A strong-looking signal may be undecodable because of wrong channel, wrong sample rate, wrong modulation, or encryption. — http://umatechnology.org/can-a-software-defined-radio-in-a-wireless-chip-intercept-nearby-communications/
- **Wi-Fi / Bluetooth data payloads** are normally WPA/encrypted and authenticated; an SDR can record the *frames/energy* but not recover plaintext without session keys or a protocol vulnerability. Same source.

**Design implication:** the decoder registry must be an explicit allow-list (protocol → frequency → modulation → decoder → fields it yields). Anything not on the list is labelled `Unknown signal — <freq, bandwidth, peak, SNR, best-guess modulation>` with a spectrogram and an option to save IQ for offline analysis in inspectrum/SigDigger. Never hallucinate a message.

### 3. Phone sensors that can help offline

**What Android actually exposes — PROVEN (platform docs).** Three categories: *motion* (accelerometer, gravity, gyroscope, rotation vector), *environmental* (barometer, photometer, thermometer), *position* (orientation, magnetometer). Few devices have every sensor; most handsets have accelerometer + magnetometer, fewer have barometer/thermometer. — https://developer.android.com/develop/sensors-and-location/sensors/sensors_overview?u=http%3A%2F%2Fdeveloper.android.com%2F%2Fwww.android.com%2Fenterprise%2F

| Sensor | Measures (units) | Honest offline use | Does NOT measure |
|---|---|---|---|
| Accelerometer | Acceleration incl. gravity, 3 axes, m/s² | Tilt, shake, steps, vibration, phone-motion (coarse) | Position, identity, "energy" |
| Gyroscope | Rate of rotation, rad/s, 3 axes | Rotation, stabilisation; drifts over time | Absolute heading alone |
| Magnetometer | Geomagnetic field, µT, 3 axes | Compass (after calibration; nearby metal throws it off), crude metal detection | "Bad energy", auras, RF fields |
| Barometer | Air pressure | Relative altitude / floor, weather trend (model-dependent) | — |
| Microphone | Sound-pressure changes | SPL (dB, uncalibrated ±2–3 dB in one Pixel 7 test vs a certified meter — anecdotal, not lab), FFT/spectrogram of *audio* (≤ ~22–24 kHz Nyquist at 44.1/48 kHz sampling) | Radio frequencies, ultrasound beyond its band, infrasound reliably, "energies" |
| Camera / light / proximity | Light, image, nearness | Lux, colour, AR distance (struggles on reflective/featureless surfaces) | RF, auras (see §5) |
| GPS | Position via satellites | Location, speed | Indoor presence, identity |
| **No sensor for** | — | — | External temperature on most phones (apps showing it use weather services), weight/force, voltage/current/resistance, RF spectrum, alien/aura/"bad energy" |

Sources: https://www.fizziq.org/en/post/doing-physics-with-a-smartphone/ ; https://adrocksit.com/your-android-phone-can-replace-35-measuring-tools-and-i-tested-every-single-one/ ; https://rottenwifi.com/list-of-smartphone-sensors-explained-what-each-one-does/

**Wi-Fi / BLE scanning — PROVEN, with privacy limits:**
- A phone (or ESP32) can list nearby SSIDs/BSSIDs + RSSI and BLE advertisements + RSSI without connecting. Comparing RSSI across several ESP32 BLE nodes gives *room-level* presence ("loudest node = closest room", ~$5–8/node) — but only for people carrying a paired/Bluetooth-enabled phone; a guest with no device is invisible. — https://homeautocentral.com/bluetooth-room-presence-esp32/
- **MAC randomisation (iOS 8+, Android 6+) means a MAC is not a stable person-ID** for unassociated devices; probe-request fingerprinting can partially defeat it (one study: ~50% of devices trackable ≥20 min), which is a privacy risk to disclose, not a feature to exploit silently. — https://cloud.libelium.com/app/docs/meshlium/smartphone ; https://www.researchgate.net/publication/303601601_Why_MAC_Address_Randomization_is_not_Enough_An_Analysis_of_Wi-Fi_Network_Discovery_Mechanisms
- Scanning needs location / nearby-devices permission on modern Android; passive probe-request listening without consent raises wiretap/GDPR issues (see §7).

**Design implication:** phone module = microphone FFT + accelerometer/magnetometer/barometer readouts + Wi-Fi/BLE *scan list* (SSID, RSSI, vendor from OUI where available, hashed/rotating IDs only). Label each reading with its physical unit and its calibration status. No "energy" meter.

### 4. Audio / music analysis that is real

**Signal level — PROVEN.** FFT/STFT turns time-domain audio into frequency-vs-time; a spectrogram shows how energy in each band changes over time, and can reveal onsets/clicks/beats. There is a fundamental trade-off: larger FFT size = finer frequency resolution but coarser time resolution (Audacity's Plot Spectrum: 1024 samples → 512 bins up to half the sampling rate; Hann window recommended). — https://manual.audacityteam.org/man/spectrogram_view.html ; https://docs.huihoo.com/audacity/2.0.3/man/plot_spectrum.html

**What MIR actually outputs — PROVEN (measured quantities, not meanings):**

| Feature | Tool | What it is |
|---|---|---|
| Spectrogram / mel-spectrogram, MFCCs (timbre fingerprint), spectral centroid / rolloff / flatness / bandwidth / contrast, zero-crossing rate, RMS loudness | librosa (`librosa.feature.*`), Essentia | Per-frame numbers describing the *shape* of sound. — https://github.com/librosa/librosa ; https://canlab.github.io/narrative_feature_annotations/docs/scoping_review/03_audio.html |
| Tempo / beat times, onset strength / onset times, beat strength | librosa `beat_track`, `onset_detect`; Essentia `RhythmExtractor2013` (preferred in several pipelines for accuracy) | BPM, usually normalised to 60–180 by doubling/halving to avoid half/double-time errors. — https://deepwiki.com/tardis-pro/music.tardis.digital/4.3-feature-extraction |
| Chroma (12 pitch classes), tonnetz, key (major/minor profile match) | librosa `chroma_stft/cqt/cens`, Essentia HPCP | Which pitch classes are present, averaged over time; key is a *best-fit profile*, not a fact. |
| Pitch / F0 contour | librosa `pyin`, Essentia `PitchYin`, CREPE | Fundamental frequency over time, with voiced/unvoiced flags. |
| Lyrics / speech → text | Whisper.cpp (offline) | Transcribes *spoken/sung words that are intelligible*; see limits below. |

**Lyrics transcription — PROVEN, bounded.** whisper.cpp is a plain C/C++ port of OpenAI's Whisper ASR (MIT licence), CPU-capable, fully offline after a one-time model download, on macOS/iOS/Android/Linux/Windows/WebAssembly/Raspberry Pi. Models: tiny 75 MiB / ~273 MB RAM, base 142 MiB / ~388 MB, small 466 MiB / ~852 MB, medium 1.5 GiB / ~2.1 GB, large 2.9 GiB / ~3.9 GB. Input is 16-bit WAV (convert with ffmpeg to 16 kHz mono). It transcribes *speech*; sung lyrics in noise/music, overlapping voices and low-quality recordings degrade accuracy, and it outputs words, not intent. — https://github.com/ggml-org/whisper.cpp.git ; https://mariochavez.io/desarrollo/2023/12/10/sound-to-script-openia-whisper/ ; https://huggingface.co/datasets/echodict/whisper.cpp

**"Essence / message of a song" — NO SUCH MIR QUANTITY. What it can honestly mean:**
1. **Measured description:** tempo, key, loudness, brightness (spectral centroid), rhythmic density, dynamic range, structure (verse/chorus segmentation) — all numbers with units.
2. **Lyrics (if any, via Whisper) + metadata** (artist, genre, year, language) — the *textual* message, where one exists.
3. **Perceived emotion as a probability distribution, not a label:** valence (negative–positive) and arousal (calm–exciting) on continuous scales, with a confidence interval. That is the standard dimensional model in MIR.

**Mood / emotion classification limits — PROVEN to be limited:**
- A naive heuristic fails instructively: loud + bright raises *both* "happy" and "aggressive" scores, because the function was assigning emotion names to amplitude/frequency/tempo combinations with no evidence for either; three decimal places made it look more precise than the interpretation behind it. — https://cratemusic.app/blog/teaching-crate-to-listen
- Meta-analysis ceiling for the field's best models: arousal *r* ≈ 0.81, valence *r* ≈ 0.67 (pooled, between-song). **Within-song** tracking — how emotion *moves* inside one song — is far weaker: mean within-song *r* ≈ 0.20–0.37 even in a 2026 state-of-the-art system. — https://arxiv.org/html/2611.08966v1 ; https://tuomaseerola.github.io/metaMER/manuscript/manuscript.html
- Categorical mood classification: MIREX Audio Mood Classification rose from 52.65% (2007, 9 systems) to 69.83% (2017) — well above chance, far from 100%. Popular music is harder than film/classical; emotion depends on listener, situation, personality, mood and culture, and annotators disagree with each other. — https://tuomaseerola.github.io/metaMER/manuscript/manuscript.html ; https://webspace.eecs.qmul.ac.uk/s.e.dixon/pub/2015/SongDixon-SMC2015-EmotionPrediction.pdf
- Essentia's high-level mood/genre/danceability models are pre-trained TensorFlow models; swapping them changes labels (one project: 65 of 208 coarse mood labels changed on retuning, 68.75% agreement) without that proving improvement. — https://github.com/simplicityguy/phaze/blob/HEAD/docs/essentia-analysis.md

**Design implication:** report mood as e.g. `valence 0.62 ±0.18, arousal 0.71 ±0.15 (model X, trained on dataset Y; human agreement on this task is ~70%)`, show the underlying features that drove it, and never present a single word ("this song means sadness") as a fact. "Essence" = features + lyrics + valence/arousal + structure, labelled as interpretation.

### 5. Aliens, bad energies, auras, Schumann resonance, EMF "bad energy" — evidence

All of these are **UNSUPPORTED as detection targets**. The table separates the real physics (which the tool *can* display) from the wellness/paranormal claim (which it must not assert).

| Claim | Real physics? | Human-effect / detection claim? | Verdict |
|---|---|---|---|
| Schumann resonance exists, ~7.83 Hz | **Yes — PROVEN.** Predicted 1952 (W. O. Schumann), measured 1960 (Balser & Wagner); fundamental ~7.83 Hz, modes ~14.3, 20.8, 27.3, 33.8 Hz; driven by ~50 lightning flashes/s worldwide; magnetic field ~1 pT, electric field ~0.1–1 mV/m. | Heals, tunes brainwaves, "rising to 40 Hz", raises mood | **UNSUPPORTED.** No credible evidence; field is picotesla — orders of magnitude below everyday exposures and biological thresholds. Direct evidence is one small double-blind sleep trial (n=40) plus tiny correlational studies — promising, not conclusive. The 7.83 Hz ≈ alpha/theta EEG overlap is a numerical coincidence, not a demonstrated effect. — https://helventic.com/schumann-resonance/ ; https://helventic.com/schumann-resonance-health-effects/ ; https://www.nasacolab.org/does-the-schumann-resonance-affect-humans-the-honest-physiology-c041e1ce054ebb208701 ; https://theoriesofanything.com/research/schumann-resonance-and-human-physiology-evidence-assessment |
| EMF causes "bad energy" / hypersensitivity (EHS / IEI-EMF) | EMF itself is real and measurable (field strength in V/m, µT). | People can detect EMF / it causes their symptoms | **UNSUPPORTED / refuted in blind tests.** Updated systematic review: 46 blind/double-blind provocation studies, 1,175 volunteers — "No robust evidence could be found to support this theory"; studies supported the **nocebo effect** instead. WHO-commissioned 2024 review (Bosch-Capblanch et al.): sufferers cannot identify exposure better than chance under blinded conditions. EHS is not a recognised medical diagnosis. — https://pubmed.ncbi.nlm.nih.gov/19681059/ (`verified live`) ; https://www.arpansa.gov.au/electromagnetic-hypersensitivity-really-associated-emf-exposure-0 ; https://www.nea.gov.sg/our-services/radiation-safety/radiofrequency-radiation/statement-by-academy-of-medicine-singapore |
| Human aura / energy field, aura photography | Humans do emit measurable thermal, electromagnetic and electrostatic fields (heat, etc.). | A coloured aura exists, reveals health/personality, can be photographed | **UNSUPPORTED / pseudoscience.** Controlled tests repeatedly fail (cannot see auras in darkness; cannot identify people by aura when identifying features are obscured). Kirlian "aura" photos are **corona discharge**: high-voltage ionisation of air, driven by moisture/pressure/shape — coins, keys and nails produce the same "aura". — https://www.iflscience.com/no-theres-no-evidence-auras-exist-or-that-they-say-anything-about-you-69567 ; https://en.wikipedia.org/wiki/Aura_(paranormal) ; https://www.wtamu.edu/~cbaird/sq/2016/02/10/do-kirlian-photographs-show-the-soul-of-an-organism/ |
| Alien signals | Radio astronomy is real; narrowband signals are a legitimate SETI search target. | A consumer SDR/phone can detect alien messages / translate them | **UNSUPPORTED — no confirmed signal exists to translate.** SETI Institute FAQ: "scientists have found no clear indications of life, past or present, beyond the Earth… our SETI searches have not yet detected any unambiguous narrow-band signals"; "No SETI search has yet received a confirmed, extraterrestrial signal." The Wow! signal (15 Aug 1977, 72 s, ~1420 MHz, ~30× background) was never repeated and is not a detection; later candidates (e.g. BLC1 toward Proxima Centauri) traced to human interference. Pentagon AARO (Mar 2024): no evidence any UAP sighting was extraterrestrial technology. — https://www.seti.org/about/faq/ ; https://lkn-law.com/outer-space/alien-life/ ; https://keeptrack.space/top-10/10-eeriest-signals-ever-received-from-space |

**Why no sensor can give 100% accuracy or exact plain-language messages from arbitrary frequencies — the compounding argument:**
1. **Physics:** noise, multipath, interference, antenna, distance and calibration drift all inject uncertainty; CSI models fail in unseen rooms; SDRs see only a slice of spectrum at limited dynamic range.
2. **Information theory:** meaning requires a shared code (modulation → bits → protocol → language → key). Without it, bits are just bits. With encryption, the code is deliberately unrecoverable without the key.
3. **Semantics:** even for music, "meaning" is listener-, culture- and context-dependent; annotators disagree, so no ground truth exists to be 100% right against.
4. **Falsifiability:** aura / bad-energy / alien-message claims have repeatedly failed controlled, blinded, repeatable tests — the standard SETI itself applies (a signal is credible only when found more than once, independently).

**What the tool CAN honestly show here:** a Schumann-resonance *spectrogram* (if you build a VLF/ELF receiver — a phone mic/SDR cannot hear 7.83 Hz; it needs a large loop/coil + very low sample rate), an EMF *field-strength meter* in V/m or µT with the regulatory limit alongside it, and a label: "Field strength X — no established health effect at this level (see sources)". That is measurement + context, not diagnosis.

### 6. Real open-source projects to learn from or reuse

| Project | Repo / site | Licence | What it does — reuse for this tool |
|---|---|---|---|
| **GNU Radio** | https://github.com/gnuradio/ ; https://www.gnuradio.org/news/2026-08-16-gr4-easy-to-build/ | GPL-3.0 | Signal-processing toolkit + GNU Radio Companion flowgraphs. The construction set for any custom demodulator/decoder; GR4 is now a super-repo (`gnuradio4`). Reuse: DSP blocks, flowgraph patterns. |
| **SDRangel** | https://github.com/f4exb/sdrangel | GPL-3.0 | Qt/OpenGL SDR Rx/Tx + signal analyser for Airspy, HackRF, LimeSDR, PlutoSDR, RTL-SDR, SDRplay; channel Rx/Tx plugins, REST API, headless `sdrangelsrv`. Reuse: plugin architecture, device abstraction. |
| **SDR++ (SDRPlusPlus)** | https://github.com/AlexandreRouma/SDRPlusPlus (repo named in https://github.com/AlexandreRouma/SDRPlusPlus/discussions/703) | GPL-3.0 | Bloat-free cross-platform C++ GUI receiver, multi-VFO, SIMD DSP, SoapySDR + dedicated modules, nightly builds, Android pre-release. Reuse: spectrum/waterfall UI reference. |
| **Gqrx** | via https://alternativeTo.net/software/sdr-/ | GPL-3.0 | GNU Radio + Qt receiver for Funcube/RTL-SDR/HackRF/USRP. Reuse: simple receiver UI. |
| **SigDigger** | https://github.com/BatchDrake/SigDigger ; https://batchdrake.github.io/SigDigger/ | LGPL-3.0 | Qt digital signal analyser (Suscan + sigutils), SoapySDR, adjustable FSK/PSK/ASK demod, bursty-signal analysis, analogue voice/video — *designed to extract information from unknown signals*. Reuse: unknown-signal workflow. |
| **inspectrum** | https://github.com/miek/inspectrum | GPL-3.0 | Offline IQ analyser: spectrogram zoom/pan, amplitude/frequency/phase/IQ plots, cursors measuring period/symbol rate and extracting symbols, >100 GB files, SigMF/cf32/cu8. Reuse: offline IQ inspection. |
| **Universal Radio Hacker (URH)** | via https://hacking.fubsypoly.com/hackrf-one/vol-7/ | GPL-3.0 | IQ → demod → protocol-field definition. **Archived/read-only by owner** — still pip-installable, but do not build a new dependency on it. |
| **rtl-sdr** | https://github.com/osmocom/rtl-sdr ; blog fork https://github.com/rtlsdrblog/rtl-sdr-blog/tree/bca510bc126b66053eb1d0396e7b3b4f7dfb11c0 | GPL | Driver/library turning RTL2832 DVB dongles into SDRs (`rtl_fm`, `rtl_tcp`). Reuse: hardware layer. |
| **rtl_433 / dump1090 / AIS-catcher** | via https://waveshark.io/decodes/ ; https://www.i-c.biz/docs/?page=FAQ | Various OSS | Ready decoders for ISM sensors, ADS-B, AIS. Reuse: do not re-implement these. |
| **Audacity** | https://manual.audacityteam.org/man/spectrogram_view.html ; repo `audacity/audacity` per https://wi.kifa.st/en/Audacity_(audio_editor) | GPL | Multi-track audio editor/recorder; spectrogram + FFT Plot Spectrum. Reuse: audio FFT/spectrogram UX, spectral editing concepts. |
| **librosa** | https://github.com/librosa/librosa | ISC | Python MIR: beat/tempo, chroma, MFCC, mel-spectrogram, onset, pyin F0. Reuse: audio feature extraction (offline/batch). |
| **Essentia** | https://github.com/MTG/essentia/ | AGPL-3.0 | C++ MIR library + Python bindings, 200+ algorithms, RhythmExtractor2013, pre-trained TensorFlow high-level models (mood/genre/danceability). **AGPL matters:** network use triggers source-sharing duties — check licence before embedding in a hosted service. Reuse: fast DSP + high-level models. |
| **Whisper.cpp** | https://github.com/ggml-org/whisper.cpp.git | MIT | Offline C/C++ Whisper ASR, CPU, tiny→large models. Reuse: lyrics/speech transcription module. |
| **ESP32 CSI Tool / Espressif esp-csi / esp_wifi_sensing** | https://github.com/StevenMHernandez/esp32-csi-tool ; https://components.espressif.com/components/espressif/esp_wifi_sensing/versions/0.1.0/readme?language=en | Apache-2.0 (esp-csi) | CSI capture firmware + sensing FSM component. Reuse: ESP32 node firmware starting point. |
| **RuView / WiFiDensePose** | https://github.com/ruvnet/RuView | MIT (per secondary coverage) | ESP32-S3 CSI nodes + Rust sensing server + Python bindings. Reuse: pipeline architecture only — see accuracy caution in §1. |
| **csiread** | https://pypi.org/project/csiread/ | — | Fast CSI parser for Intel/Atheros/Nexmon/ESP32. Reuse: offline CSI analysis. |
| **DragonOS** | https://sourceforge.net/projects/dragonos-focal/files/ | — | Linux distro pre-bundling GNU Radio, SDRangel, SigDigger, inspectrum, SDR++ etc. Reuse: test/dev environment, not a runtime dependency. |

**Reuse strategy:** do not write a new SDR framework, a new ADS-B decoder, a new FFT library, or a new ASR model. Compose: SoapySDR/rtl-sdr → SDR++/SDRangel-style UI → registry of existing decoders → librosa/Essentia → Whisper.cpp → ESP32 CSI nodes. The novel work is the *registry + confidence + plain-language explanation layer* on top, which no listed project provides as a whole.

### 7. Realistic offline-first architecture

**Scope decision:** desktop/Linux first (where SDR + GNU Radio + Python MIR run), phone as a *sensor companion* (mic FFT + BLE/Wi-Fi scan + accelerometer), ESP32 nodes as optional CSI sensors. No cloud required for any core function; models are downloaded once, then inference is local.

```
┌─────────────────────────────────────────────────────────────────┐
│  INPUTS (all local, receive-only by default)                     │
│  RTL-SDR / HackRF (USB)  │  ESP32-S3 CSI nodes (UDP)            │
│  Phone mic / accel / mag / BLE+Wi-Fi scan (companion app)       │
│  Audio file / mic-in (WAV)                                      │
└──────────────┬──────────────────────────────────────────────────┘
               ▼
┌─────────────────────────────────────────────────────────────────┐
│  CAPTURE LAYER — SoapySDR / rtl-sdr · ESP-IDF CSI · Android     │
│  Sensor APIs · ffmpeg (audio → 16 kHz mono WAV)                 │
│  Rules: one SDR user at a time; record IQ to .sigmf/.cfile      │
│  only on user action; no TX unless licensed + explicitly armed  │
└──────────────┬──────────────────────────────────────────────────┘
               ▼
┌─────────────────────────────────────────────────────────────────┐
│  SIGNAL LAYER — FFT/STFT → spectrum + waterfall (live)          │
│  Peak / bandwidth / SNR estimation · modulation guesser         │
│  (energy, bandwidth, constellation hints — labelled "guess")    │
└──────────────┬──────────────────────────────────────────────────┘
               ▼
┌─────────────────────────────────────────────────────────────────┐
│  DECODER REGISTRY (allow-list — the heart of honesty)           │
│  FM · AM · ADS-B (dump1090) · AIS · LoRa/LoRaWAN · rtl_433      │
│  BLE-advertising · POCSAG · DAB · weather-sat (SatDump)         │
│  Each entry: freq, modulation, decoder, fields yielded,         │
│  confidence model, legal class (public broadcast / own-device)  │
│  NO MATCH → "Unknown" (see below) — never invent a message      │
└──────┬──────────────────────┬──────────────────────┬────────────┘
       ▼                      ▼                      ▼
  ┌───────────┐        ┌──────────────┐      ┌──────────────────┐
  │ RF PANEL  │        │ WI-FI / BLE  │      │ AUDIO PANEL      │
  │ spectrum, │        │ PANEL        │      │ mic/file FFT,    │
  │ waterfall,│        │ SSID/BSSID/  │      │ spectrogram,     │
  │ decoded   │        │ BLE adv. +   │      │ tempo/key/chroma │
  │ packets   │        │ RSSI, room   │      │ /onsets, lyrics  │
  │ with labels│       │ presence,    │      │ (Whisper.cpp),   │
  │           │        │ CSI motion   │      │ valence/arousal  │
  │           │        │ (opt-in,     │      │ with intervals   │
  │           │        │ calibrated)  │      │                  │
  └───────────┘        └──────────────┘      └──────────────────┘
               ▼
┌─────────────────────────────────────────────────────────────────┐
│  EXPLANATION LAYER — plain language + confidence + provenance   │
│  "1090 MHz, ADS-B, aircraft G-ABCD at 35,000 ft, 12 km away —   │
│   confidence 0.98 (CRC-validated, public broadcast)"            │
│  "433.92 MHz, OOK, temperature sensor, 21.3 °C — conf. 0.91"    │
│  "2.412 GHz, 18 MHz wide, SNR 14 dB — no known decoder matched  │
│   → Unknown. Saved IQ for inspectrum/SigDigger."                │
│  Every line shows: frequency, what was measured, what was       │
│  inferred, model/dataset, and what would change the answer.     │
└─────────────────────────────────────────────────────────────────┘
  Local store only: SQLite, hashed/rotating device IDs, TTL +
  user-delete. No telemetry. No cloud. Model files pinned by hash.
```

**Module-by-module build order (MVP → v1):**
1. **MVP (proven only):** spectrum/waterfall + FM/AM + ADS-B + AIS + rtl_433 + audio FFT/spectrogram + tempo/key/chroma + Whisper lyrics. This alone is a useful, honest tool.
2. **v1:** + LoRa/BLE-advertising + Wi-Fi/BLE scan presence + phone companion + decoder registry + Unknown handling + confidence display.
3. **v2 (experimental, flagged):** + ESP32 CSI motion/presence (own home, calibrated) + music valence/arousal with intervals. Ship behind an "Experimental" toggle with its limits on screen.
4. **Never:** alien/aura/bad-energy detectors, encrypted-content decryption, or a "translate any frequency" mode.

**Confidence scoring — concrete rules:**
- **0.95–1.0:** CRC/checksum-validated known-protocol decode (ADS-B, AIS, LoRaWAN with valid MIC).
- **0.7–0.95:** known protocol, weak SNR / partial packet / heuristic match (e.g. rtl_433 device fingerprint).
- **0.4–0.7:** inferred (modulation guess, music mood, CSI activity class) — show the interval and the training data.
- **<0.4 / no match:** `Unknown`. Show frequency, bandwidth, SNR, duration, spectrogram thumbnail, and "Save IQ" — not a message.
- Never display a confidence of 1.00 / 100% for any inferred (non-checksummed) result.

**Privacy and legal limits — design them in, not as a footnote:**
- **Receive-only by default.** Transmit (HackRF/LimeSDR) only where licensed, only on an explicitly armed, licensed band, and never for jamming, replay of access credentials, or impersonation. Transmitting is a separate legal regime (FCC Part 15/97 and national equivalents) from listening. — https://www.bigiron.cc/guides/sdr-legality-basics-what-you-can-receive-per-band ; https://cyberdecks.fubsypoly.com/clockwork-uconsole/vol-9/
- **Do not intercept encrypted/private communications.** Decode only public broadcasts (ADS-B, AIS, FM/AM, weather satellites, unencrypted ISM telemetry, amateur) and signals on networks/devices you own or have explicit consent to monitor. Do not attempt decryption, do not retain payloads you were not authorised to receive, and do not publish/divulge intercepted content. US ECPA Wiretap Act (18 U.S.C. §2511, up to 5 years/violation) and CFAA (§1030, unauthorised access) are the headline US risks; 11 US states require all-party consent for recording; rules differ in UK/CA/EU — get jurisdiction-specific advice before shipping. — https://www.lawzeee.com/view?path=artifacts/modules/02c-ecpa-wiretapping-stored-comms.md ; https://legalclarity.org/when-does-war-driving-become-a-criminal-offense/
- **Passive beacon detection ≠ interception, but it is still personal data.** SSIDs, BSSIDs, BLE addresses and probe requests can identify people; MAC randomisation limits this, fingerprinting partially defeats it. Therefore: hash/rotate identifiers, keep only aggregate presence (count, room) by default, short TTL, local-only storage, no sharing, and an explicit opt-in + signage/consent flow for CSI sensing of other people in a shared space. Sensing *other people's* homes/rooms without consent is both a privacy violation and, in several jurisdictions, unlawful surveillance — the design must make the "own home / own devices / consent" boundary visible in the UI.
- **Wi-Fi CSI ethics:** beamforming feedback is broadcast unencrypted (KIT BFId finding) — the tool must not silently exploit that to identify non-consenting people; restrict CSI/presence to the user's own network and nodes.
- **No medical claims:** breathing/heart-rate from CSI or phone sensors is not a medical device; label it "experimental estimate, not for diagnosis".
- **Licences:** respect GPL-3.0 (GNU Radio, SDRangel, SDR++, inspectrum), LGPL-3.0 (SigDigger), AGPL-3.0 (Essentia — network use triggers source duties), MIT (Whisper.cpp), Apache-2.0 (Espressif esp-csi). Pin versions, keep attribution, and check AGPL/GPL compatibility before combining in one binary/service.

---

## Could not verify / Open questions

1. **Which 802.11bf products ship, if any?** The standard is published (Sep 2025) but no primary source listing implementing devices was found in the sources reviewed; MaxIntel explicitly left this blank. Do not claim 802.11bf support in any hardware shortlist without checking vendor datasheets.
2. **RuView headline accuracies** (100% presence, ±1 BPM breathing, ±2 BPM heart rate) are vendor/FAQ claims contradicted in part by the project's own re-benchmarks (see §1). No independent replication was found in this research.
3. **Exact phone-microphone SPL accuracy** (±2–3 dB) is a single-device anecdotal test, not a lab calibration; per-phone calibration is required before any dB claim.
4. **Legal position varies by jurisdiction** (notably UK/Germany/Canada on pager/trunked traffic, and EU GDPR on Wi-Fi/BLE presence data). The legal summary above is a map, not advice; a lawyer should review the shipping feature list.
5. **No hardware was tested** in this research; all SDR/CSI numbers are from documentation, papers and secondary reviews. A build-vs-buy decision for HackRF vs RTL-SDR vs USRP should be validated with a loan unit on the target bands/antennas.
6. **SETI / Wow! natural-origin re-analysis** (2024–25 Arecibo Wow! project, hydrogen-cloud brightening hypothesis) is still unconfirmed with a second detection; it does not change the "no confirmed ET signal" verdict.

## Sources

All URLs copied verbatim from search results / opened pages. Read 2026-11-28. `verified live` = opened via browser_open and read in full text; otherwise `index`.

**Wi-Fi / CSI**
- https://maxintel.org/wifi-sensing-through-walls-2026.html — `verified live`
- https://arxiv.org/html/2310.17661v1 — `verified live` (Du et al., An Overview on IEEE 802.11bf: WLAN Sensing)
- https://safeguard.sh/resources/blog/wi-fi-sensing-explained-ieee-802-11bf-channel-state-information-motion-detection-and-privacy — `index`
- https://github.com/trevorflahardy/baro-rs/issues/11 — `index`
- https://livvux.dev/blog/wifi-seeing-through-walls-ruview-csi — `index`
- https://www.devpik.com/open-source/ruview — `index`
- https://ruview.apposters.com/faq — `index`
- https://github.com/mulhamfetna/wifi-radar-slam/blob/HEAD/literature/00-literature-foundation.md — `index`
- https://openaccess.thecvf.com/content_cvpr_2018/CameraReady/2406.pdf?ref=hackernoon.com — `index` (Zhao et al., RF-Pose, CVPR 2018)
- https://www.mdpi.com/1424-8220/21/21/7225 — `index`
- https://pypi.org/project/csiread/ — `index`
- https://www.springerprofessional.de/review-of-few-shot-learning-application-in-csi-human-sensing/27311570 — `index`
- https://components.espressif.com/components/espressif/esp_wifi_sensing/versions/0.1.0/readme?language=en — `index`
- https://lib.rs/crates/esp-csi-rs — `index`
- https://hysenlabs.com/projects/espressif-esp-csi — `index`
- https://github.com/rokibulroni/wifidensepose/blob/HEAD/firmware/esp32-csi-node/README.md — `index`
- https://github.com/ruvnet/RuView/blob/094e1400719ded1283c67d23b9c737f6738a3244/README.md — `index`
- https://huggingface.co/ruvnet/wifi-densepose-pretrained — `index`
- https://eprints.leedsbeckett.ac.uk/id/eprint/12731/1/ArtificialIntelligenceenhancedCsibasedWifiSensingForNoncontactVitalSignMonitoringASystematicReviewPV-LU.pdf — `index` (AI-enhanced CSI vital-sign systematic review, PeerJ Comput. Sci. 2026)

**SDR**
- https://www.mitsociety.com/2026/11/07/software-defined-radios-one-device-every-frequency/ — `index`
- https://www.sdrstore.eu/hackrf-one-vs-rtl-sdr-which-sdr-should-you-buy/ — `index`
- https://pamfinds.pages.dev/compare/rtl-sdr-vs-hackrf/ — `index`
- https://www.net.in.tum.de/fileadmin/TUM/NET/NET-2023-11-1/NET-2023-11-1_19.pdf — `index`
- https://cyberdecks.fubsypoly.com/clockwork-uconsole/vol-9/ — `index`
- https://waveshark.io/decodes/ — `index`
- https://www.i-c.biz/docs/?page=FAQ — `index`
- https://forum.arduino.cc/t/rf-433mhz-receiver-and-decoding/669301 — `index`
- https://deepwiki.com/cn0xroot/RFSec-ToolKit/6-rf-signal-analysis-and-reverse-engineering — `index`
- https://gophertrunk.org/learn/rf-sdr/encryption/ — `index`
- http://umatechnology.org/can-a-software-defined-radio-in-a-wireless-chip-intercept-nearby-communications/ — `index`
- https://glama.ai/mcp/servers/N-Erickson/AetherLink-SDR-MCP — `index`

**Phone sensors**
- https://developer.android.com/develop/sensors-and-location/sensors/sensors_overview?u=http%3A%2F%2Fdeveloper.android.com%2F%2Fwww.android.com%2Fenterprise%2F — `index`
- https://www.fizziq.org/en/post/doing-physics-with-a-smartphone/ — `index`
- https://adrocksit.com/your-android-phone-can-replace-35-measuring-tools-and-i-tested-every-single-one/ — `index`
- https://rottenwifi.com/list-of-smartphone-sensors-explained-what-each-one-does/ — `index`
- https://cloud.libelium.com/app/docs/meshlium/smartphone — `index`
- https://homeautocentral.com/bluetooth-room-presence-esp32/ — `index`
- https://www.researchgate.net/publication/303601601_Why_MAC_Address_Randomization_is_not_Enough_An_Analysis_of_Wi-Fi_Network_Discovery_Mechanisms — `index`

**Audio / MIR / Whisper**
- https://manual.audacityteam.org/man/spectrogram_view.html — `index`
- https://docs.huihoo.com/audacity/2.0.3/man/plot_spectrum.html — `index`
- https://github.com/librosa/librosa — `index`
- https://github.com/MTG/essentia/ — `index`
- https://github.com/ggml-org/whisper.cpp.git — `index` (verbatim clone URL in search text)
- https://mariochavez.io/desarrollo/2023/12/10/sound-to-script-openia-whisper/ — `index`
- https://huggingface.co/datasets/echodict/whisper.cpp — `index`
- https://canlab.github.io/narrative_feature_annotations/docs/scoping_review/03_audio.html — `index`
- https://deepwiki.com/tardis-pro/music.tardis.digital/4.3-feature-extraction — `index`
- https://cratemusic.app/blog/teaching-crate-to-listen — `index`
- https://arxiv.org/html/2611.08966v1 — `index` (continuous MER, variance decomposition)
- https://tuomaseerola.github.io/metaMER/manuscript/manuscript.html — `index` (meta-analysis of MER)
- https://webspace.eecs.qmul.ac.uk/s.e.dixon/pub/2015/SongDixon-SMC2015-EmotionPrediction.pdf — `index`
- https://github.com/simplicityguy/phaze/blob/HEAD/docs/essentia-analysis.md — `index`

**Pseudoscience / SETI**
- https://helventic.com/schumann-resonance/ — `index`
- https://helventic.com/schumann-resonance-health-effects/ — `index`
- https://www.nasacolab.org/does-the-schumann-resonance-affect-humans-the-honest-physiology-c041e1ce054ebb208701 — `index`
- https://theoriesofanything.com/research/schumann-resonance-and-human-physiology-evidence-assessment — `index`
- https://pubmed.ncbi.nlm.nih.gov/19681059/ — `verified live` (Rubin et al., Bioelectromagnetics 2010, 46 studies / 1,175 volunteers)
- https://www.arpansa.gov.au/electromagnetic-hypersensitivity-really-associated-emf-exposure-0 — `index`
- https://www.nea.gov.sg/our-services/radiation-safety/radiofrequency-radiation/statement-by-academy-of-medicine-singapore — `index`
- https://www.iflscience.com/no-theres-no-evidence-auras-exist-or-that-they-say-anything-about-you-69567 — `index`
- https://en.wikipedia.org/wiki/Aura_(paranormal) — `index`
- https://www.wtamu.edu/~cbaird/sq/2016/02/10/do-kirlian-photographs-show-the-soul-of-an-organism/ — `index`
- https://www.seti.org/about/faq/ — `index`
- https://lkn-law.com/outer-space/alien-life/ — `index`
- https://keeptrack.space/top-10/10-eeriest-signals-ever-received-from-space — `index`

**Legal**
- https://www.bigiron.cc/guides/sdr-legality-basics-what-you-can-receive-per-band — `index`
- https://legalclarity.org/when-does-war-driving-become-a-criminal-offense/ — `index`
- https://www.lawzeee.com/view?path=artifacts/modules/02c-ecpa-wiretapping-stored-comms.md — `index`

**Projects**
- https://github.com/gnuradio/ — `index`
- https://www.gnuradio.org/news/2026-08-16-gr4-easy-to-build/ — `index`
- https://github.com/f4exb/sdrangel — `index`
- https://github.com/AlexandreRouma/SDRPlusPlus/discussions/703 — `index`
- https://github.com/BatchDrake/SigDigger — `index`
- https://batchdrake.github.io/SigDigger/ — `index`
- https://github.com/miek/inspectrum — `index`
- https://github.com/osmocom/rtl-sdr — `index` (verbatim clone URL in search text)
- https://github.com/rtlsdrblog/rtl-sdr-blog/tree/bca510bc126b66053eb1d0396e7b3b4f7dfb11c0 — `index`
- https://hacking.fubsypoly.com/hackrf-one/vol-7/ — `index`
- https://alternativeTo.net/software/sdr-/ — `index`
- https://sourceforge.net/projects/dragonos-focal/files/ — `index`
- https://github.com/StevenMHernandez/esp32-csi-tool — `index` (verbatim clone URL in search text)
- https://wi.kifa.st/en/Audacity_(audio_editor) — `index`

**Working notes:** `notes/01-wifi-csi.md`, `notes/02-sdr.md`, `notes/03-phone-audio.md`, `notes/04-pseudoscience-legal.md`, `notes/05-projects.md` in this research directory.
