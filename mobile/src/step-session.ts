/** Sensor-reported foreground segments. Never an inferred stride count or a daily total. */
export interface StepSession {
  total: number | null;
  segmentBase: number;
  segmentLast: number | null;
  measuredAt: number | null;
}

export function emptyStepSession(): StepSession {
  return { total: null, segmentBase: 0, segmentLast: null, measuredAt: null };
}

/** A new watch reports its own cumulative segment count; retain only completed observed steps. */
export function beginStepSegment(session: StepSession): StepSession {
  return { ...session, segmentBase: session.total ?? 0, segmentLast: null };
}

export function appendStepSample(session: StepSession, steps: unknown, measuredAt: number): { session: StepSession; problem: "invalid" | "counter-reset" | null } {
  if (typeof steps !== "number" || !Number.isSafeInteger(steps) || steps < 0 || !Number.isFinite(measuredAt) || (session.measuredAt != null && measuredAt < session.measuredAt) || !Number.isSafeInteger(session.segmentBase + steps)) {
    return { session, problem: "invalid" };
  }
  if (session.segmentLast != null && steps < session.segmentLast) return { session, problem: "counter-reset" };
  return { session: { ...session, total: session.segmentBase + steps, segmentLast: steps, measuredAt }, problem: null };
}
