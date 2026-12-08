// Outlook stores most HTML emails as HTML wrapped inside RTF ("encapsulated
// HTML", Microsoft spec MS-OXRTFEX). This unwraps it again.

// Windows code page number -> label the browser's TextDecoder understands
export function codepageLabel(codepage) {
  const cp = Number(codepage);
  if ([932, 50220, 50221, 50222, 51932].includes(cp)) return "shift_jis";
  if ([936, 54936, 52936, 20936].includes(cp)) return "gbk";
  if ([949, 51949].includes(cp)) return "euc-kr";
  if (cp === 950) return "big5";
  if (cp === 874) return "windows-874";
  if (cp >= 1250 && cp <= 1258) return `windows-${cp}`;
  if (cp >= 28592 && cp <= 28605) return `iso-8859-${cp - 28590}`;
  if (cp === 866 || cp === 20866) return "ibm866";
  return "windows-1252"; // 1252, 20127 (US-ASCII), 28591 and anything unknown
}

// RTF font character sets (\fcharsetN) -> Windows code page. Escaped bytes (\'hh)
// are in the code page of the current font, falling back to the document's \ansicpg.
const CHARSET_CODEPAGE = { 128: 932, 129: 949, 130: 1361, 134: 936, 136: 950, 161: 1253, 162: 1254,
  163: 1258, 177: 1255, 178: 1256, 186: 1257, 204: 1251, 222: 874, 238: 1250 };

// RTF destinations whose content is never text
const SKIP = new Set(["fonttbl", "colortbl", "stylesheet", "info", "pict", "header", "footer", "listtable",
  "listoverridetable", "rsidtbl", "generator", "xmlnstbl", "themedata", "colorschememapping", "latentstyles"]);

/**
 * Returns the original HTML from Outlook's RTF, or null when the RTF isn't
 * wrapped HTML (\fromhtml1). `rtf` is the decompressed RTF as bytes.
 */
export function rtfToHtml(rtfBytes) {
  const rtf = new TextDecoder("latin1").decode(rtfBytes); // one char per byte; RTF itself is 7-bit
  if (!/\\fromhtml1/.test(rtf.slice(0, 1024))) return null;
  const docCodepage = Number((/\\ansicpg(\d+)/.exec(rtf) || [])[1] ?? 1252);
  // font number -> code page, from the font table: {\f5\fnil\fcharset134 SimSun;}
  const fontCodepage = {};
  for (const m of rtf.matchAll(/\{\\f(\d+)[^{};]*?\\fcharset(\d+)/g)) {
    if (CHARSET_CODEPAGE[m[2]]) fontCodepage[m[1]] = CHARSET_CODEPAGE[m[2]];
  }
  const decoders = {};
  const decoderFor = (codepage) => (decoders[codepage] ??= new TextDecoder(codepageLabel(codepage)));

  let out = "";
  let bytes = []; // \'hh bytes waiting to be decoded together (multi-byte code pages)
  let bytesCodepage = docCodepage;
  const flush = () => {
    if (bytes.length) { out += decoderFor(bytesCodepage).decode(Uint8Array.from(bytes)); bytes = []; }
  };
  // group state: skip = inside a non-text destination; htmlTag = inside {\*\htmltag};
  // htmlrtf = RTF-only text; font = current \fN
  let state = { skip: false, htmlTag: false, htmlrtf: false, uc: 1, font: null };
  const currentCodepage = () => fontCodepage[state.font] ?? docCodepage;
  const stack = [];
  let skipChars = 0; // fallback characters to drop after a \uN
  const visible = () => !state.skip && (state.htmlTag || !state.htmlrtf);
  const emit = (text) => {
    if (skipChars > 0) { skipChars -= 1; return; }
    if (visible()) { flush(); out += text; }
  };

  for (let i = 0; i < rtf.length; i++) {
    const c = rtf[i];
    if (c === "{") {
      stack.push(state);
      state = { ...state };
      // a destination group: {\*\name ...} or {\name ...}
      const m = /^\{(\\\*)?\\([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i, i + 40));
      if (m) {
        const word = m[2];
        if (m[1] && word === "htmltag") {
          state.htmlTag = true;
          state.htmlrtf = false;
          i += m[0].length - 1;
        } else if ((m[1] && word !== "htmltag") || SKIP.has(word)) {
          state.skip = true;
        }
      }
    } else if (c === "}") {
      state = stack.pop() ?? state;
    } else if (c === "\\") {
      const next = rtf[i + 1];
      if (next === "'") {
        if (skipChars > 0) skipChars -= 1;
        else if (visible()) {
          if (bytes.length && bytesCodepage !== currentCodepage()) flush();
          bytesCodepage = currentCodepage();
          bytes.push(parseInt(rtf.substr(i + 2, 2), 16));
        }
        i += 3;
      } else if (/[a-zA-Z]/.test(next)) {
        const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i, i + 40));
        const [whole, word, arg] = m;
        i += whole.length - 1;
        if (word === "htmlrtf") state.htmlrtf = arg !== "0";
        else if (word === "f" && arg !== undefined) state.font = arg;
        else if (word === "uc") state.uc = Number(arg ?? 1);
        else if (word === "u") {
          const code = Number(arg) < 0 ? Number(arg) + 65536 : Number(arg);
          emit(String.fromCharCode(code));
          skipChars = state.uc;
        } else if (word === "par" || word === "line") emit("\n");
        else if (word === "tab") emit("\t");
        else if (["lquote", "rquote"].includes(word)) emit(word === "lquote" ? "‘" : "’");
        else if (["ldblquote", "rdblquote"].includes(word)) emit(word === "ldblquote" ? "“" : "”");
        else if (word === "emdash" || word === "endash") emit(word === "emdash" ? "—" : "–");
        // every other control word only formats the RTF view: ignore it
      } else {
        // control symbols: \\ \{ \} are literal characters; \~ is a non-breaking space
        if (next === "\\" || next === "{" || next === "}") emit(next);
        else if (next === "~") emit(" ");
        i += 1;
      }
    } else if (c !== "\r" && c !== "\n") {
      emit(c);
    }
  }
  flush();
  return out;
}
