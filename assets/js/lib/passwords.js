// Passwords and secrets from the browser's cryptographic random numbers.
// Characters are picked without bias (rejection sampling), and `random(n)`
// can be replaced in tests.

export const SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!#$%&()*+,-./:;<=>?@[]^_{|}~",
};
const AMBIGUOUS = "Il1O0o|";

const cryptoRandom = (n) => crypto.getRandomValues(new Uint32Array(n));

// A uniform whole number below `max`: values from the uneven top of the 32-bit range are redrawn
export function randomBelow(max, random = cryptoRandom) {
  const limit = 2 ** 32 - (2 ** 32 % max);
  for (;;) {
    const [x] = random(1);
    if (x < limit) return x % max;
  }
}

export function alphabet({ lower = true, upper = true, digits = true, symbols = true, avoidAmbiguous = false } = {}) {
  const chosen = Object.entries({ lower, upper, digits, symbols }).filter(([, on]) => on)
    .map(([k]) => (avoidAmbiguous ? [...SETS[k]].filter((c) => !AMBIGUOUS.includes(c)).join("") : SETS[k]));
  if (!chosen.length) throw new Error("Choose at least one kind of character");
  return chosen;
}

/** A password using every chosen kind of character at least once (when it's long enough). */
export function makePassword(length = 20, options = {}, random = cryptoRandom) {
  if (!Number.isInteger(length) || length < 4 || length > 256) throw new Error("Length must be from 4 to 256");
  const sets = alphabet(options);
  const chars = sets.join("");
  for (let attempt = 0; attempt < 1000; attempt++) {
    let pw = "";
    for (let i = 0; i < length; i++) pw += chars[randomBelow(chars.length, random)];
    if (length < sets.length || sets.every((s) => [...pw].some((c) => s.includes(c)))) return pw;
  }
  throw new Error("Couldn't make a password with these settings");
}

export const entropyBits = (length, size) => length * Math.log2(size);

export function strength(bits) {
  if (bits < 40) return ["Weak", "error"];
  if (bits < 60) return ["Fair", "warn"];
  if (bits < 80) return ["Strong", "ok"];
  return ["Very strong", "ok"];
}

// Rough time to try half of all possibilities at 10 billion guesses a second (an offline attack on a fast hash)
export function crackTime(bits) {
  const seconds = 2 ** (bits - 1) / 1e10;
  const units = [["years", 31_557_600], ["days", 86_400], ["hours", 3600], ["minutes", 60], ["seconds", 1]];
  if (seconds < 1) return "instantly";
  for (const [unit, size] of units) {
    if (seconds >= size) {
      const n = seconds / size;
      if (unit === "years" && n >= 1e6) return `about ${n.toExponential(1).replace("e+", " × 10^")} years`;
      return `about ${Math.round(n).toLocaleString("en")} ${unit}`;
    }
  }
  return "instantly";
}

/** A random secret of `bytes` bytes as hex, Base64 or Base64URL (for API keys and signing secrets). */
export function makeSecret(bytes = 32, format = "hex", random = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  if (!Number.isInteger(bytes) || bytes < 8 || bytes > 1024) throw new Error("Bytes must be from 8 to 1024");
  const b = random(bytes);
  if (format === "hex") return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  const base64 = btoa(String.fromCharCode(...b));
  return format === "base64url" ? base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : base64;
}
