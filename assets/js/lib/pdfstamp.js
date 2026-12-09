// Geometry for stamping PDFs (page numbers, watermarks) and for placing
// images on pages. Pure functions: the tools do the drawing with pdf-lib.

// Points (1/72 inch)
export const PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792], legal: [612, 1008], a5: [419.53, 595.28] };

/** "Page {n} of {total}" -> "Page 3 of 10". */
export function numberText(format, n, total) {
  return String(format || "{n}").replace(/\{n\}/g, String(n)).replace(/\{total\}/g, String(total));
}

/**
 * Where to draw text of `width` × `height` so it appears at `place` on the page
 * as the reader sees it (after the page's /Rotate). Returns { x, y, rotate }
 * in the page's own coordinates, for drawText(…, { x, y, rotate: degrees(rotate) }).
 * place: "bottom-center" | "bottom-right" | "bottom-left" | "top-center" | "top-right" | "top-left"
 */
export function placeText(page, width, height, place, margin = 28) {
  const { W, H, rotation } = page;
  const turned = rotation % 180 !== 0;
  const vw = turned ? H : W, vh = turned ? W : H; // the page as the reader sees it
  const [vertical, horizontal] = place.split("-");
  const vx = horizontal === "left" ? margin : horizontal === "right" ? vw - margin - width : (vw - width) / 2;
  const vy = vertical === "top" ? vh - margin - height : margin;
  return { ...toPage(vx, vy, page), rotate: rotation };
}

// A point as the reader sees it -> the page's own coordinates, for each /Rotate value
export function toPage(vx, vy, { W, H, x0 = 0, y0 = 0, rotation = 0 }) {
  const r = ((rotation % 360) + 360) % 360;
  const [x, y] = r === 90 ? [W - vy, vx] : r === 180 ? [W - vx, H - vy] : r === 270 ? [vy, H - vx] : [vx, vy];
  return { x: x0 + x, y: y0 + y };
}

/** A watermark across the middle of the page at `angle` degrees (as the reader sees it). */
export function placeWatermark(page, width, height, angle = 45) {
  const turned = page.rotation % 180 !== 0;
  const vw = turned ? page.H : page.W, vh = turned ? page.W : page.H;
  const a = (angle * Math.PI) / 180;
  // start the text so that its middle lands on the page's centre
  const vx = vw / 2 - (width / 2) * Math.cos(a) + (height / 3) * Math.sin(a);
  const vy = vh / 2 - (width / 2) * Math.sin(a) - (height / 3) * Math.cos(a);
  return { ...toPage(vx, vy, page), rotate: (angle + page.rotation) % 360 };
}

/**
 * A page for an image: its own size ("fit"), or a paper size with the image
 * scaled down to fit inside the margins (never enlarged), centred.
 * orientation: "auto" (follows the image) | "portrait" | "landscape"
 */
export function layoutImage(iw, ih, size = "fit", orientation = "auto", margin = 0) {
  if (size === "fit") return { pageW: iw + 2 * margin, pageH: ih + 2 * margin, x: margin, y: margin, w: iw, h: ih };
  let [pw, ph] = PAGE_SIZES[size];
  const landscape = orientation === "landscape" || (orientation === "auto" && iw > ih);
  if (landscape) [pw, ph] = [ph, pw];
  const scale = Math.min(1, (pw - 2 * margin) / iw, (ph - 2 * margin) / ih);
  const w = iw * scale, h = ih * scale;
  return { pageW: pw, pageH: ph, x: (pw - w) / 2, y: (ph - h) / 2, w, h };
}

/** The EXIF orientation (1-8) of a JPEG, or 1 when there is none. Phone photos are often stored sideways with 6 or 8. */
export function jpegOrientation(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b[0] !== 0xff || b[1] !== 0xd8) return 1;
  let i = 2;
  while (i + 4 < b.length) {
    if (b[i] !== 0xff) return 1;
    const marker = b[i + 1], length = (b[i + 2] << 8) | b[i + 3];
    if (marker === 0xe1 && String.fromCharCode(...b.slice(i + 4, i + 8)) === "Exif") {
      const t = i + 10; // TIFF header
      const little = b[t] === 0x49;
      const u16 = (o) => (little ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
      const u32 = (o) => (little ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) + b[o + 3] * 2 ** 24 : b[o] * 2 ** 24 + ((b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]));
      const ifd = t + u32(t + 4);
      const count = u16(ifd);
      for (let e = 0; e < count; e++) {
        const entry = ifd + 2 + e * 12;
        if (u16(entry) === 0x0112) { const v = u16(entry + 8); return v >= 1 && v <= 8 ? v : 1; }
      }
      return 1;
    }
    if (marker === 0xda) return 1; // image data starts: no EXIF before it
    i += 2 + length;
  }
  return 1;
}
