import assert from "node:assert/strict";
import { createEngineApi } from "../src/engine/api";
import { createWorld } from "../src/game/init";
import { saveSchema } from "../src/engine/schemas";

async function main() {
const world = createWorld({ kingdomName: "Uji", rulerName: "Penguasa", gender: "L", difficulty: "normal", culture: "aurelian", seed: 123 });
assert.equal(world.turn, 0);
assert.ok(world.kingdoms.length > 1);
const engine = createEngineApi();
await engine.load(world);
const result = await engine.act({ type: "endTurn", n: 1 });
assert.equal(result.result.ok, true);
assert.equal(result.state.turn, 1);
assert.equal(saveSchema.safeParse({ id: "12345678-1234-1234-1234-123456789abc", state: result.state }).success, true);
assert.equal((await engine.act({ type: "not-an-action" })).result.ok, false);
console.log("Smoke test: dunia, giliran, validasi simpanan dan aksi tidak valid OK.");

}
void main();
