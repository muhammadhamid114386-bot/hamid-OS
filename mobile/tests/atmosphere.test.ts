import test from "node:test";
import assert from "node:assert/strict";
import { mistDensity } from "../src/lib/atmosphere";
test("ambient mist follows real weather and stays absent when the observation is missing", () => {
  assert.equal(mistDensity(undefined), 0);
  assert.equal(mistDensity("unknown"), 0);
  assert.equal(mistDensity("clear"), 0);
  assert.ok(mistDensity("fog") > mistDensity("cloudy"));
  assert.ok(mistDensity("cloudy") > mistDensity("partly-cloudy"));
  assert.ok(mistDensity("rain") > 0 && mistDensity("storm") <= 0.3);
});
