// Unit conversion. Each unit is its size in the category's base unit
// (metre, kilogram, litre, square metre, metre per second, second, byte,
// pascal, joule). Temperature has offsets, so it's converted separately.

export const CATEGORIES = {
  length: { label: "Length", units: [
    ["mm", "millimetre", 0.001], ["cm", "centimetre", 0.01], ["m", "metre", 1], ["km", "kilometre", 1000],
    ["in", "inch", 0.0254], ["ft", "foot", 0.3048], ["yd", "yard", 0.9144], ["mi", "mile", 1609.344],
    ["nmi", "nautical mile", 1852], ["µm", "micrometre", 1e-6],
  ] },
  mass: { label: "Weight", units: [
    ["mg", "milligram", 1e-6], ["g", "gram", 0.001], ["kg", "kilogram", 1], ["t", "tonne", 1000],
    ["oz", "ounce", 0.028349523125], ["lb", "pound", 0.45359237], ["st", "stone", 6.35029318],
  ] },
  temperature: { label: "Temperature", units: [["°C", "Celsius"], ["°F", "Fahrenheit"], ["K", "kelvin"]] },
  volume: { label: "Volume", units: [
    ["ml", "millilitre", 0.001], ["l", "litre", 1], ["m³", "cubic metre", 1000],
    ["tsp", "teaspoon (US)", 0.00492892159375], ["tbsp", "tablespoon (US)", 0.01478676478125],
    ["fl oz", "fluid ounce (US)", 0.0295735295625], ["cup", "cup (US)", 0.2365882365],
    ["pt", "pint (US)", 0.473176473], ["qt", "quart (US)", 0.946352946],
    ["gal", "gallon (US)", 3.785411784], ["gal (UK)", "gallon (UK)", 4.54609],
  ] },
  area: { label: "Area", units: [
    ["cm²", "square centimetre", 1e-4], ["m²", "square metre", 1], ["ha", "hectare", 1e4], ["km²", "square kilometre", 1e6],
    ["in²", "square inch", 0.00064516], ["ft²", "square foot", 0.09290304], ["yd²", "square yard (gaj)", 0.83612736],
    ["acre", "acre", 4046.8564224], ["mi²", "square mile", 2589988.110336],
  ] },
  speed: { label: "Speed", units: [
    ["m/s", "metres per second", 1], ["km/h", "kilometres per hour", 1 / 3.6], ["mph", "miles per hour", 0.44704],
    ["kn", "knot", 1852 / 3600], ["ft/s", "feet per second", 0.3048],
  ] },
  time: { label: "Time", units: [
    ["ms", "millisecond", 0.001], ["s", "second", 1], ["min", "minute", 60], ["h", "hour", 3600],
    ["d", "day", 86400], ["wk", "week", 604800], ["mo", "month (average)", 2629746], ["yr", "year (average)", 31556952],
  ] },
  data: { label: "Data size", units: [
    ["bit", "bit", 0.125], ["B", "byte", 1],
    ["kB", "kilobyte (1000)", 1e3], ["MB", "megabyte", 1e6], ["GB", "gigabyte", 1e9], ["TB", "terabyte", 1e12], ["PB", "petabyte", 1e15],
    ["KiB", "kibibyte (1024)", 1024], ["MiB", "mebibyte", 1024 ** 2], ["GiB", "gibibyte", 1024 ** 3], ["TiB", "tebibyte", 1024 ** 4], ["PiB", "pebibyte", 1024 ** 5],
    ["Mbit", "megabit", 125000], ["Gbit", "gigabit", 1.25e8],
  ] },
  pressure: { label: "Pressure", units: [
    ["Pa", "pascal", 1], ["kPa", "kilopascal", 1000], ["bar", "bar", 1e5], ["atm", "atmosphere", 101325],
    ["psi", "pound per square inch", 6894.757293168], ["mmHg", "millimetre of mercury", 133.322387415],
  ] },
  energy: { label: "Energy", units: [
    ["J", "joule", 1], ["kJ", "kilojoule", 1000], ["cal", "calorie", 4.184], ["kcal", "kilocalorie (food Calorie)", 4184],
    ["Wh", "watt-hour", 3600], ["kWh", "kilowatt-hour", 3.6e6], ["BTU", "British thermal unit", 1055.05585262],
  ] },
};

const toKelvin = { "°C": (v) => v + 273.15, "°F": (v) => (v - 32) * (5 / 9) + 273.15, K: (v) => v };
const fromKelvin = { "°C": (k) => k - 273.15, "°F": (k) => (k - 273.15) * (9 / 5) + 32, K: (k) => k };

export function convert(value, from, to, category) {
  if (category === "temperature") {
    const k = toKelvin[from](value);
    if (k < 0) throw new Error("That's below absolute zero");
    return fromKelvin[to](k);
  }
  const units = CATEGORIES[category].units;
  const size = (sym) => units.find((u) => u[0] === sym)[2];
  return (value * size(from)) / size(to);
}

// Up to 10 significant digits, no floating-point noise; exponents only for very large or small values
export function formatNumber(n) {
  if (!Number.isFinite(n)) return "–";
  if (n === 0) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-6) return n.toExponential(6).replace(/\.?0+e/, "e");
  return Number(n.toPrecision(10)).toLocaleString("en", { maximumFractionDigits: 10 });
}
