# 05 Open-source projects — notes, read 2026-11-28 (index)

- GNU Radio: free & open-source signal-processing toolkit/runtime, DSP blocks, GNU Radio Companion flowgraphs, GPL-3.0; GR4 super-repo https://github.com/gnuradio/gnuradio4 (via https://www.gnuradio.org/news/2026-08-16-gr4-easy-to-build/); org https://github.com/gnuradio/
- SDRangel: Qt/OpenGL SDR Rx/Tx + signal analyzer, Airspy/HackRF/Lime/Pluto/RTL-SDR/SDRplay, GPL-3.0, REST API + headless sdrangelsrv. https://github.com/f4exb/sdrangel
- SDR++: cross-platform C++ GUI receiver, multi-VFO, SoapySDR + dedicated modules, GPL-3.0, nightly builds, Android pre-release. https://github.com/AlexandreRouma/SDRPlusPlus/discussions/703 (repo in text: https://github.com/AlexandreRouma/SDRPlusPlus)
- SigDigger: Qt digital signal analyzer, Suscan+sigutils, SoapySDR, FSK/PSK/ASK demod, unknown-signal extraction, LGPL-3.0. https://github.com/BatchDrake/SigDigger ; https://batchdrake.github.io/SigDigger/
- inspectrum: offline IQ analyser, spectrogram zoom/pan, amplitude/frequency/phase/IQ plots, cursors for symbol rate/bit extraction, >100 GB files, SigMF/cf32/cu8 etc, GPL-3.0. https://github.com/miek/inspectrum
- rtl-sdr: Osmocom driver/library turning RTL2832 DVB dongles into SDR, rtl_fm/rtl_tcp. https://github.com/osmocom/rtl-sdr (verbatim in search text); blog fork https://github.com/rtlsdrblog/rtl-sdr-blog/tree/bca510bc126b66053eb1d0396e7b3b4f7dfb11c0
- URH (Universal Radio Hacker): archived/read-only by owner, still pip-installable, IQ->demod->protocol fields. Source: https://hacking.fubsypoly.com/hackrf-one/vol-7/
- Audacity: multi-track audio editor/recorder, spectrogram + FFT Plot Spectrum, GPL. https://manual.audacityteam.org/man/spectrogram_view.html ; repo github.com/audacity/audacity per https://wi.kifa.st/en/Audacity_(audio_editor)
- librosa: https://github.com/librosa/librosa — Python MIR, ISC licence (per PyPI metadata in search).
- Essentia: https://github.com/MTG/essentia/ — C++ MIR, AGPL-3.0, Python bindings, essentia-tensorflow high-level models.
- Whisper.cpp: https://github.com/ggml-org/whisper.cpp.git — C/C++ Whisper ASR, MIT, offline CPU.
- ESP32 CSI Tool: https://github.com/StevenMHernandez/esp32-csi-tool (verbatim in search text); Espressif esp-csi Apache-2.0; csiread parser for Intel/Atheros/Nexmon/ESP32: https://pypi.org/project/csiread/
- RuView / WiFiDensePose: https://github.com/ruvnet/RuView — ESP32-S3 CSI nodes + Rust server, MIT per secondary coverage, presence/breathing/HR/pose claims — see notes/01 for inflated-claims caution; use as pipeline reference, not as accuracy source.
- Gqrx / CubicSDR / DragonOS: Gqrx = GNU Radio + Qt receiver; DragonOS = Linux distro pre-bundling SDR tools. Source: https://alternativeTo.net/software/sdr-/ and https://sourceforge.net/projects/dragonos-focal/files/
