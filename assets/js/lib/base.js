// Whole numbers in any base from 2 to 36, of any size (BigInt), and their
// two's-complement form for fixed bit widths.

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";
const PREFIX = { 2: "0b", 8: "0o", 16: "0x" };

/** Reads a whole number written in `base`. Accepts 0x/0b/0o prefixes, a minus sign, and _ or spaces between digits. */
export function parseNumber(text, base) {
  let t = String(text).trim().toLowerCase().replace(/[\s_]/g, "");
  if (!t) throw new Error("Enter a number");
  let negative = false;
  if (t.startsWith("-")) { negative = true; t = t.slice(1); }
  if (PREFIX[base] && t.startsWith(PREFIX[base])) t = t.slice(2);
  if (!t) throw new Error("Enter a number");
  let value = 0n;
  const b = BigInt(base);
  for (const ch of t) {
    const d = DIGITS.indexOf(ch);
    if (d === -1 || d >= base) {
      throw new Error(`"${ch}" isn't a digit in base ${base}${base <= 10 ? ` (use 0-${base - 1})` : ` (use 0-9 and a-${DIGITS[base - 1]})`}`);
    }
    value = value * b + BigInt(d);
  }
  return negative ? -value : value;
}

export function toBase(value, base) {
  if (base < 2 || base > 36) throw new Error("The base must be from 2 to 36");
  return value.toString(base);
}

// "11010110" -> "1101 0110"; groups from the right
export function group(text, size) {
  const negative = text.startsWith("-");
  const digits = negative ? text.slice(1) : text;
  const parts = [];
  for (let end = digits.length; end > 0; end -= size) parts.unshift(digits.slice(Math.max(0, end - size), end));
  return (negative ? "-" : "") + parts.join(" ");
}

/** The bit pattern of `value` in `bits` bits (two's complement for negatives), or null if it doesn't fit. */
export function twosComplement(value, bits) {
  const size = 1n << BigInt(bits);
  const min = -(size >> 1n), max = size - 1n; // accepts signed and unsigned ranges
  if (value < min || value > max) return null;
  return value < 0n ? size + value : value;
}

/** The same bit pattern read as a signed number. */
export function asSigned(pattern, bits) {
  const size = 1n << BigInt(bits);
  return pattern >= size >> 1n ? pattern - size : pattern;
}

export const bitLength = (value) => (value === 0n ? 1 : (value < 0n ? -value : value).toString(2).length);
