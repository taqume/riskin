import test from "node:test";
import assert from "node:assert/strict";
import { reference } from "./reference.ts";
test("MON/USD rejects bad, future and expired references", () => {
  const read = (usd: number, at: number) =>
    reference({ monad: { usd, last_updated_at: at } }, 500000);
  assert.deepEqual(read(0.02, 490), { usd: 0.02, at: 490 });
  for (const bad of [
    read(0, 490),
    read(Infinity, 490),
    read(1, 501),
    read(1, 199),
    reference(null),
  ])
    assert.equal(bad, null);
});
