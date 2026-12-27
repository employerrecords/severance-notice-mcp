import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const call = (id, name, args) => ({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } });
const input = [
  { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } } },
  { jsonrpc: "2.0", method: "notifications/initialized" },
  { jsonrpc: "2.0", id: 2, method: "tools/list" },
  call(3, "get_exit_rules", { country: "spain", years_of_service: 6 }),
  call(4, "compare_countries", { countries: ["UK", "Germany", "Mexico"], years_of_service: 5 }),
  call(5, "rank_countries", { years_of_service: 5, limit: 3 }),
  call(6, "get_exit_rules", { country: "Atlantis" }),
  { jsonrpc: "2.0", id: 7, method: "nope" },
  call(8, "get_exit_rules", { country: "Pakistan" }),
  call(9, "compare_countries", { countries: ["UK", "Spain"], years_of_service: "5" }),
].map((m) => JSON.stringify(m)).join("\n") + "\n";

const run = spawnSync(process.execPath, [fileURLToPath(new URL("./index.js", import.meta.url))], { input, encoding: "utf8" });
const out = Object.fromEntries(run.stdout.trim().split("\n").map((l) => JSON.parse(l)).map((m) => [m.id, m]));
const body = (id) => JSON.parse(out[id].result.content[0].text);

assert.equal(run.stderr, "");
assert.equal(Object.keys(out).length, 9);
assert.equal(out[1].result.protocolVersion, "2025-06-18");
assert.equal(out[2].result.tools.length, 3);
assert.deepEqual(body(3).for_years_of_service, { years_of_service: 6, benchmark_years: 5, notice_weeks: 2.1, severance_weeks: 14.3, total_weeks: 16.4 });
assert.deepEqual(body(4).countries.map((c) => c.country), ["Mexico", "United Kingdom", "Germany"]);
assert.equal(body(5).countries[0].country, "Zambia");
assert.equal(out[6].result.isError, true);
assert.equal(out[7].error.code, -32601);
assert.equal(body(8).verified, false);
assert.equal(out[9].result.isError, true);
console.log("All tests passed");
