// UUIDs (v4 random, v7 time-ordered) and ULIDs, made from the browser's
// cryptographic random numbers, and a reader that explains an existing ID.
// `random(n)` returns n random bytes; tests pass a fixed one.

const cryptoRandom = (n) => crypto.getRandomValues(new Uint8Array(n));
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const dashed = (h) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

export function uuidv4(random = cryptoRandom) {
  const b = random(16);
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // RFC 9562 variant
  return dashed(hex(b));
}

// Version 7: 48-bit Unix time in milliseconds, then random bits, so IDs sort by creation time
export function uuidv7(now = Date.now(), random = cryptoRandom) {
  const b = random(16);
  let t = now;
  for (let i = 5; i >= 0; i--) { b[i] = t % 256; t = Math.floor(t / 256); }
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  return dashed(hex(b));
}

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

// ULID: 10 characters of time (ms) and 16 of randomness, in Crockford Base32
export function ulid(now = Date.now(), random = cryptoRandom) {
  let time = "", t = now;
  for (let i = 0; i < 10; i++) { time = CROCKFORD[t % 32] + time; t = Math.floor(t / 32); }
  const b = random(10);
  let bits = 0n;
  for (const byte of b) bits = (bits << 8n) | BigInt(byte);
  let rand = "";
  for (let i = 0; i < 16; i++) { rand = CROCKFORD[Number(bits & 31n)] + rand; bits >>= 5n; }
  return time + rand;
}

const VARIANTS = [[0x8, "RFC 9562 (standard)"], [0xc, "Microsoft (old GUIDs)"], [0xe, "reserved"], [0x0, "NCS (very old)"]];
const VERSIONS = {
  1: "version 1 (time and MAC address)", 2: "version 2 (DCE security)", 3: "version 3 (MD5 of a name)",
  4: "version 4 (random)", 5: "version 5 (SHA-1 of a name)", 6: "version 6 (time, reordered v1)",
  7: "version 7 (Unix time and random)", 8: "version 8 (custom)",
};
// 100-nanosecond intervals between 1582-10-15 (the UUID epoch) and 1970-01-01
const GREGORIAN_OFFSET = 122_192_928_000_000_000n;

/** Explains a UUID or ULID: { kind, version?, variant?, time?: Date, normalized }. Throws if it's neither. */
export function inspectId(input) {
  const text = String(input).trim().replace(/^urn:uuid:/i, "").replace(/^\{(.*)\}$/, "$1");
  if (/^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(text)) {
    const h = text.replace(/-/g, "").toLowerCase();
    const normalized = dashed(h);
    if (/^0+$/.test(h)) return { kind: "UUID", normalized, version: "the nil UUID (all zeros)" };
    if (/^f+$/.test(h)) return { kind: "UUID", normalized, version: "the max UUID (all ones)" };
    const v = parseInt(h[12], 16);
    const n = parseInt(h[16], 16);
    const variant = VARIANTS.find(([bits]) => (bits === 0x8 ? (n & 0xc) === 0x8 : bits === 0xc ? (n & 0xe) === 0xc : bits === 0xe ? (n & 0xe) === 0xe : n < 8))[1];
    const result = { kind: "UUID", normalized, version: VERSIONS[v] || `version ${v} (unknown)`, variant };
    if (!variant.startsWith("RFC")) return result;
    if (v === 7) result.time = new Date(parseInt(h.slice(0, 12), 16));
    if (v === 1 || v === 6) {
      const ticks = v === 1
        ? (BigInt(`0x${h.slice(13, 16)}`) << 48n) | (BigInt(`0x${h.slice(8, 12)}`) << 32n) | BigInt(`0x${h.slice(0, 8)}`)
        : (BigInt(`0x${h.slice(0, 8)}`) << 28n) | (BigInt(`0x${h.slice(8, 12)}`) << 12n) | BigInt(`0x${h.slice(13, 16)}`);
      result.time = new Date(Number((ticks - GREGORIAN_OFFSET) / 10_000n));
    }
    return result;
  }
  const u = text.toUpperCase();
  if (/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(u)) {
    let ms = 0;
    for (const ch of u.slice(0, 10)) ms = ms * 32 + CROCKFORD.indexOf(ch);
    return { kind: "ULID", normalized: u, time: new Date(ms) };
  }
  throw new Error("That isn't a UUID (8-4-4-4-12 hex digits) or a ULID (26 characters)");
}
