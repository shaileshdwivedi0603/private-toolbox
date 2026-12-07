// IPv4 subnet maths. Addresses are handled as unsigned 32-bit numbers (>>> 0).

export function ipToInt(ip) {
  const parts = String(ip).trim().split(".");
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) {
    throw new Error(`"${ip}" is not a valid IPv4 address`);
  }
  return parts.reduce((acc, p) => ((acc << 8) | Number(p)) >>> 0, 0);
}

export function intToIp(n) {
  return [24, 16, 8, 0].map((shift) => (n >>> shift) & 255).join(".");
}

export function prefixToMask(prefix) {
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
}

function maskToPrefix(maskText) {
  const mask = ipToInt(maskText);
  const prefix = 32 - Math.log2(((~mask) >>> 0) + 1);
  if (!Number.isInteger(prefix)) throw new Error(`"${maskText}" is not a valid subnet mask`);
  return prefix;
}

const SPECIAL = [
  ["10.0.0.0/8", "Private (RFC 1918)"],
  ["172.16.0.0/12", "Private (RFC 1918)"],
  ["192.168.0.0/16", "Private (RFC 1918)"],
  ["100.64.0.0/10", "Carrier-grade NAT (RFC 6598)"],
  ["127.0.0.0/8", "Loopback"],
  ["169.254.0.0/16", "Link-local"],
  ["224.0.0.0/4", "Multicast"],
  ["0.0.0.0/8", "\"This\" network"],
  ["240.0.0.0/4", "Reserved"],
];

export function contains(cidr, ip) {
  const { network, prefix } = parseCidr(cidr);
  const mask = prefixToMask(prefix);
  return ((ipToInt(ip) & mask) >>> 0) === network;
}

function addressType(ipInt) {
  for (const [block, label] of SPECIAL) {
    const [base, bits] = block.split("/");
    const mask = prefixToMask(Number(bits));
    if (((ipInt & mask) >>> 0) === ipToInt(base)) return label;
  }
  return "Public";
}

// Accepts "10.1.2.3/24", "10.1.2.3 255.255.255.0" or a bare address (treated as /32)
export function parseCidr(input) {
  const text = String(input).trim();
  let ipText, prefix;
  if (text.includes("/")) {
    const [a, b] = text.split("/");
    ipText = a;
    if (!/^\d{1,2}$/.test(b.trim()) || Number(b) > 32) throw new Error(`"/${b}" is not a valid prefix (0-32)`);
    prefix = Number(b);
  } else if (/\s/.test(text)) {
    const [a, b] = text.split(/\s+/);
    ipText = a;
    prefix = maskToPrefix(b);
  } else {
    ipText = text;
    prefix = 32;
  }
  const ip = ipToInt(ipText);
  const mask = prefixToMask(prefix);
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);
  // /31 links use both addresses (RFC 3021); /32 is a single host
  const usable = prefix >= 31 ? total : total - 2;
  const firstHost = prefix >= 31 ? network : network + 1;
  const lastHost = prefix >= 31 ? broadcast : broadcast - 1;
  return {
    input: ipText.trim(), prefix, ip, network, broadcast, mask,
    wildcard: (~mask) >>> 0, total, usable, firstHost, lastHost,
    hostBitsSet: ip !== network,
    type: addressType(network),
  };
}

export const toBinary = (n) => [24, 16, 8, 0].map((s) => ((n >>> s) & 255).toString(2).padStart(8, "0")).join(".");
