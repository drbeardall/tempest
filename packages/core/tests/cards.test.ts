import assert from "node:assert/strict";
import { test } from "node:test";
import { FIELD_CARDS, evidence, fieldCard } from "../src/index.ts";

test("every field card cites sources that exist and were checked", () => {
  for (const c of FIELD_CARDS) {
    assert.ok(c.sourceIds.length > 0, `${c.id} has no source`);
    for (const id of c.sourceIds) {
      const e = evidence(id);
      assert.ok(e, `${c.id} cites unknown source ${id}`);
      assert.ok(e.checked, `${c.id} cites ${id}, which has not been checked against its source`);
    }
    assert.ok(c.sections.length > 0);
  }
});

test("a card that is an emergency starts with calling 911", () => {
  for (const c of FIELD_CARDS.filter((x) => x.call911)) {
    const act = c.sections.find((s) => s.heading === "What to do");
    assert.ok(act, `${c.id} has no action section`);
    assert.match(act.items[0] as string, /911/, `${c.id} must lead with 911`);
  }
});

test("field cards give no medication, insulin or supplement doses", () => {
  const banned = /\b(insulin|units? of|mg\b|milligram|tablet of|aspirin|ibuprofen|salt tablets?|electrolyte tablets?)\b/i;
  for (const c of FIELD_CARDS) {
    const all = [c.summary, ...c.notes, ...c.sections.flatMap((s) => s.items)].join(" ");
    // The CDC 15-15 wording ("glucose tablets", "mg/dL") is the one allowed exception, on the low-glucose card only.
    const text = c.id === "low-glucose" ? all.replace(/glucose tablets|mg\/dL/g, "") : all;
    assert.doesNotMatch(text, banned, `${c.id} contains dosing language`);
  }
});

test("no card promises safety", () => {
  for (const c of FIELD_CARDS) {
    const all = [c.title, c.summary, ...c.notes, ...c.sections.flatMap((s) => s.items)].join(" ");
    assert.doesNotMatch(all, /\b(you are safe|it is safe to|safe to (swim|drink|cross|go))\b/i, c.id);
  }
});

test("cards are found by id and ids are unique", () => {
  assert.equal(new Set(FIELD_CARDS.map((c) => c.id)).size, FIELD_CARDS.length);
  assert.equal(fieldCard("lost")?.title, "Lost or unsure");
  assert.equal(fieldCard("nope"), undefined);
});
