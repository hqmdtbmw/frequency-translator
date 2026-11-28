// Phone companion sensors. Uses the Generic Sensor API and
// DeviceMotionEvent where the browser allows them, and says plainly
// when a sensor is not available. No sensor here measures energy,
// auras, RF spectrum, or aliens. Each reading carries its unit.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FTSensors = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TABLE = [
    { sensor: 'Accelerometer', measures: 'Acceleration including gravity, 3 axes, m/s2', use: 'Tilt, shake, steps, vibration', doesNot: 'Position, identity, energy' },
    { sensor: 'Gyroscope', measures: 'Rate of rotation, rad/s, 3 axes', use: 'Rotation, stabilisation. Drifts over time.', doesNot: 'Absolute heading alone' },
    { sensor: 'Magnetometer', measures: 'Geomagnetic field, microtesla, 3 axes', use: 'Compass after calibration. Nearby metal throws it off.', doesNot: 'Bad energy, auras, RF fields' },
    { sensor: 'Barometer', measures: 'Air pressure', use: 'Relative altitude and floor, weather trend', doesNot: 'Absolute altitude without calibration' },
    { sensor: 'Microphone', measures: 'Sound pressure changes, audio band only', use: 'FFT and spectrogram of audio, up to about 22 to 24 kHz', doesNot: 'Radio frequencies, ultrasound beyond its band, energies' },
    { sensor: 'No phone sensor', measures: 'Nothing', use: 'External temperature on most phones, weight, voltage, RF spectrum', doesNot: 'Alien, aura, or bad energy. There is no such sensor.' }
  ];

  function sensorAvailable(name) {
    if (typeof window === 'undefined') return false;
    if (name === 'Accelerometer') return 'Accelerometer' in window;
    if (name === 'Gyroscope') return 'Gyroscope' in window;
    if (name === 'Magnetometer') return 'Magnetometer' in window;
    if (name === 'Barometer') return 'Barometer' in window;
    if (name === 'DeviceMotion') return 'DeviceMotionEvent' in window;
    return false;
  }

  return { TABLE: TABLE, sensorAvailable: sensorAvailable };
});
