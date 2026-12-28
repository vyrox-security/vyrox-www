/* =============================================================
   A real, tiny SHA-256 hash chain for the "break the chain"
   section. It works the way the product's audit trail does: each
   entry records the hash of the one before it, so changing any
   entry breaks the link to the next one, and the evidence pack's
   signature covers the last hash, so even the final entry can't
   be changed quietly.

   No React in here on purpose: chain.test.mjs runs it under plain
   Node, and the section only renders what verify() returns.
   ============================================================= */

/** One audit entry as it was written. */
export interface Entry {
  time: string;
  type: string;
  payload: string;
}

/** An entry with its place in the chain: the previous entry's hash, and its own. */
export interface SealedEntry extends Entry {
  prev: string;
  hash: string;
}

/** What a check of the chain found. */
export interface Verification {
  /** Each entry's hash as its current content computes it. */
  hashes: string[];
  /**
   * The first entry whose recorded `prev` no longer matches the entry before
   * it, or `hashes.length` when only the last entry changed and it's the
   * pack signature that catches it. null when the whole chain verifies.
   */
  brokenAt: number | null;
}

/** The `prev` of the first entry: there is nothing before it. */
export const GENESIS = "0".repeat(64);

/**
 * SHA-256 of a UTF-8 string, as lowercase hex.
 * @throws when Web Crypto is missing, which browsers do on non-secure origins
 */
export async function sha256Hex(text: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error("Web Crypto is unavailable (needs https or localhost)");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

// The exact bytes that get hashed. The index and prev are inside, so moving
// an entry or re-pointing it at a different predecessor breaks it too.
const canonical = (index: number, e: Entry, prev: string) => `${index}|${e.time}|${e.type}|${e.payload}|${prev}`;

/**
 * Write the chain: hash each entry over its content and its predecessor's hash.
 * Sequential by nature, since entry i needs entry i - 1's hash.
 */
export async function seal(entries: readonly Entry[]): Promise<SealedEntry[]> {
  const sealed: SealedEntry[] = [];
  let prev = GENESIS;
  for (let i = 0; i < entries.length; i++) {
    const hash = await sha256Hex(canonical(i, entries[i], prev));
    sealed.push({ ...entries[i], prev, hash });
    prev = hash;
  }
  return sealed;
}

/**
 * Re-check a sealed chain whose payloads may have been edited since.
 *
 * Every entry is re-hashed with its current payload and the prev it recorded
 * when written. The chain breaks at the first entry whose recorded prev no
 * longer matches its predecessor's hash. The last entry has no successor to
 * catch it, so its hash is compared with the one the pack signature covers.
 *
 * @param sealed   the chain as it was written
 * @param payloads the payloads as they read now, one per entry
 */
export async function verify(sealed: readonly SealedEntry[], payloads: readonly string[]): Promise<Verification> {
  const hashes = await Promise.all(
    sealed.map((e, i) => sha256Hex(canonical(i, { ...e, payload: payloads[i] ?? e.payload }, e.prev))),
  );
  for (let i = 1; i < sealed.length; i++) {
    if (sealed[i].prev !== hashes[i - 1]) return { hashes, brokenAt: i };
  }
  const last = sealed.length - 1;
  if (last >= 0 && hashes[last] !== sealed[last].hash) return { hashes, brokenAt: sealed.length };
  return { hashes, brokenAt: null };
}
