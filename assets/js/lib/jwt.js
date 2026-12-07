// Decodes a JSON Web Token. Decoding only: the signature is NOT verified,
// because that needs the issuer's secret or public key.
import { decodeBase64 } from "./encode.js";

function decodePart(part, name) {
  let text;
  try {
    text = decodeBase64(part);
  } catch (e) {
    throw new Error(`The ${name} isn't valid Base64URL`);
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`The ${name} decodes, but isn't valid JSON`);
  }
}

const TIME_CLAIMS = ["exp", "nbf", "iat"];

export function decodeJwt(token, now = new Date()) {
  const text = String(token).trim().replace(/^Bearer\s+/i, "");
  if (!text) throw new Error("Paste a token to decode it");
  const parts = text.split(".");
  if (parts.length === 5) throw new Error("This looks like an encrypted token (JWE). Only signed tokens (JWS) can be decoded without the key");
  if (parts.length !== 3) throw new Error(`A JWT has 3 parts separated by dots; this has ${parts.length}`);
  const header = decodePart(parts[0], "header");
  const payload = decodePart(parts[1], "payload");

  const times = {};
  for (const claim of TIME_CLAIMS) {
    if (typeof payload[claim] === "number") times[claim] = new Date(payload[claim] * 1000);
  }
  const nowMs = now.getTime();
  return {
    header, payload, times,
    signature: parts[2],
    unsigned: header.alg === "none" || parts[2] === "",
    expired: times.exp ? times.exp.getTime() <= nowMs : null,
    notYetValid: times.nbf ? times.nbf.getTime() > nowMs : null,
  };
}
