import assert from "node:assert/strict";
import test from "node:test";
import { nativePowerLabel, nativePowerSample } from "../src/power-reading.ts";
import { nativeCalibrationLabel, nativeHeadingSample } from "../src/heading-reading.ts";

test("unsupported battery sentinel is never a fabricated full charge", () => {
  const sample = nativePowerSample({ batteryLevel: -1, batteryState: 0, lowPowerMode: false }, 1000);
  assert.equal(sample.level, null);
  assert.equal(sample.charging, null);
});

test("a genuine empty battery is retained rather than treated as missing", () => {
  assert.equal(nativePowerSample({ batteryLevel: 0, batteryState: 1, lowPowerMode: true }, 2000).level, 0);
});

test("invalid battery levels and undocumented states remain unknown", () => {
  for (const batteryLevel of [NaN, Infinity, 1.01, -0.01]) {
    const sample = nativePowerSample({ batteryLevel, batteryState: 99, lowPowerMode: false }, 3000);
    assert.equal(sample.level, null);
    assert.equal(sample.charging, null);
  }
  assert.equal(nativePowerLabel(99), "Charging state unavailable");
});

test("charging-paused power is distinguished from active charging", () => {
  assert.equal(nativePowerLabel(4), "Connected; charging paused");
  assert.equal(nativePowerSample({ batteryLevel: 0.8, batteryState: 4, lowPowerMode: false }, 4000).charging, false);
});

test("true north is used only when supplied as a valid heading", () => {
  const mag = nativeHeadingSample({ magHeading: 315, trueHeading: -1, accuracy: 3 }, 10_000);
  assert.equal(mag.reference, "magnetic");
  assert.equal(mag.heading, 315);
  const trueNorth = nativeHeadingSample({ magHeading: 350, trueHeading: 0, accuracy: 3 }, 10_000);
  assert.equal(trueNorth.reference, "true");
  assert.equal(trueNorth.heading, 0);
});

test("bad heading values never become a north-pointing needle", () => {
  for (const magHeading of [NaN, Infinity, -1, 361]) {
    assert.equal(nativeHeadingSample({ magHeading, trueHeading: -1, accuracy: 3 }, 10_000).heading, null);
  }
});

test("calibration levels never invent angular precision", () => {
  for (const accuracy of [1, 2, 3]) assert.equal(nativeHeadingSample({ magHeading: 90, trueHeading: -1, accuracy }, 10_000).accuracy, null);
  assert.equal(nativeCalibrationLabel(1), "Low calibration");
});

test("uncalibrated and invalid calibration samples explicitly fail closed", () => {
  for (const accuracy of [0, -1, NaN, 7, 1.5]) {
    const sample = nativeHeadingSample({ magHeading: 90, trueHeading: -1, accuracy }, 10_000);
    assert.equal(sample.accuracy, -1);
    assert.match(sample.reason ?? "", /no usable compass calibration/);
  }
});
