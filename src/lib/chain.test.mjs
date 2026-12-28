// Self-check for the hash chain behind "break the chain". Runs under plain
// Node (it strips the types from chain.ts itself): npm test.

import assert from "node:assert/strict";
import { test } from "node:test";
import { GENESIS, seal, sha256Hex, verify } from "./chain.ts";

const ENTRIES = [
  { time: "10:41:07", type: "alert.received", payload: "encoded PowerShell on fin-ws-014" },
  { time: "10:41:08", type: "triage.verdict", payload: "critical, 0.94" },
  { time: "10:41:32", type: "decision.approved", payload: "isolate fin-ws-014, approved by you" },
];
const payloads = (sealed) => sealed.map((e) => e.payload);

test("sha256Hex matches the published test vector", async () => {
  assert.equal(await sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("a sealed chain links each entry to the one before", async () => {
  const sealed = await seal(ENTRIES);
  assert.equal(sealed[0].prev, GENESIS);
  assert.equal(sealed[1].prev, sealed[0].hash);
  assert.equal(sealed[2].prev, sealed[1].hash);
  assert.deepEqual((await verify(sealed, payloads(sealed))).brokenAt, null);
});

test("editing an entry breaks the link to the next one", async () => {
  const sealed = await seal(ENTRIES);
  const edited = payloads(sealed);
  edited[0] = "nothing to see here";
  assert.equal((await verify(sealed, edited)).brokenAt, 1);
  edited[0] = sealed[0].payload;
  edited[1] = "benign, 0.94";
  assert.equal((await verify(sealed, edited)).brokenAt, 2);
});

test("editing the last entry is caught by the signed head", async () => {
  const sealed = await seal(ENTRIES);
  const edited = payloads(sealed);
  edited[2] = "isolate fin-ws-014, approved by admin";
  assert.equal((await verify(sealed, edited)).brokenAt, 3);
});

test("putting the original text back restores the chain", async () => {
  const sealed = await seal(ENTRIES);
  const edited = payloads(sealed);
  edited[1] = "tampered";
  edited[1] = sealed[1].payload;
  assert.equal((await verify(sealed, edited)).brokenAt, null);
});
