// PDF.js, set up to run inside the page instead of in a separate worker, so the
// page's own security policy (including connect-src 'none') applies to
// everything it does, and the network counter sees it. Both files are static
// imports, so they load with the page rather than as requests afterwards.
// No font, character-map or WebAssembly URLs are given, so it never asks for any.
import * as pdfjs from "../vendor/pdf.min.mjs";
import * as engine from "../vendor/pdf.worker.min.mjs";

globalThis.pdfjsWorker = engine; // PDF.js uses this engine in the page instead of starting a worker

export async function openPdf(file) {
  try {
    return await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), useSystemFonts: true }).promise;
  } catch (e) {
    if (e?.name === "PasswordException") throw new Error(`${file.name} is password-protected. Remove the password first.`);
    throw new Error(`${file.name} couldn't be read as a PDF`);
  }
}
