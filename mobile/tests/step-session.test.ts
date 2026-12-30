import assert from "node:assert/strict";
import test from "node:test";
import { appendStepSample, beginStepSegment, emptyStepSession } from "../src/step-session.ts";

test("a session has no count before the sensor supplies a real reading", () => {
  const session = beginStepSegment(emptyStepSession());
  assert.equal(session.total, null);
  assert.equal(appendStepSample(session, 0, 100).session.total, 0);
});

test("cumulative sensor updates are not added twice", () => {
  let session = beginStepSegment(emptyStepSession());
  session = appendStepSample(session, 12, 100).session;
  session = appendStepSample(session, 17, 200).session;
  session = appendStepSample(session, 17, 300).session;
  assert.equal(session.total, 17);
});

test("a resumed subscription adds its new segment once", () => {
  let session = appendStepSample(beginStepSegment(emptyStepSession()), 17, 100).session;
  session = beginStepSegment(session);
  session = appendStepSample(session, 3, 200).session;
  session = appendStepSample(session, 8, 300).session;
  assert.equal(session.total, 25);
});

test("invalid, stale and backward sensor reports cannot create steps", () => {
  const session = appendStepSample(beginStepSegment(emptyStepSession()), 17, 100).session;
  for (const value of [null, undefined, "20", -1, 2.5, NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
    assert.equal(appendStepSample({ ...session, segmentBase: 10 }, value, 200).problem, "invalid");
  }
  assert.equal(appendStepSample(session, 20, 90).problem, "invalid");
  const reset = appendStepSample(session, 2, 200);
  assert.equal(reset.problem, "counter-reset");
  assert.equal(reset.session.total, 17);
});

test("reset clears the old measurement rather than asserting zero activity", () => {
  assert.deepEqual(emptyStepSession(), { total: null, segmentBase: 0, segmentLast: null, measuredAt: null });
});
