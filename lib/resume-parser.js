// Resume text extraction for PDF, DOCX and plain-text files.
// Dependency-free: uses the browser's built-in DecompressionStream for zlib data.

export async function parseResumeFile(file) {
  const name = (file.name || '').toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text;
  if (name.endsWith('.pdf') || startsWith(bytes, '%PDF')) {
    text = await extractPdfText(bytes);
  } else if (name.endsWith('.docx') || startsWith(bytes, 'PK')) {
    text = await extractDocxText(bytes);
  } else if (name.endsWith('.doc')) {
    throw new Error('Old .doc files are not supported. Save the resume as PDF or DOCX, or paste the text.');
  } else {
    text = new TextDecoder('utf-8').decode(bytes);
  }
  return cleanText(text);
}

export function cleanText(text) {
  return text
    .replace(/\u0000/g, '')
    .replace(/[  -​]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ---------------------------------------------------------------------------
// Shared helpers

function startsWith(bytes, sig) {
  for (let i = 0; i < sig.length; i++) if (bytes[i] !== sig.charCodeAt(i)) return false;
  return true;
}

function bytesToBinaryString(bytes) {
  let out = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    out += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return out;
}

function binaryStringToBytes(str) {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
  return out;
}

// Inflates data and keeps whatever was decoded even if the stream has trailing junk
// (common in PDFs), instead of throwing it all away.
async function inflate(bytes, format) {
  const ds = new DecompressionStream(format);
  const writer = ds.writable.getWriter();
  writer.write(bytes).catch(() => {});
  writer.close().catch(() => {});
  const reader = ds.readable.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
  } catch {
    // Partial output is still useful.
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

// ---------------------------------------------------------------------------
// DOCX

export async function extractDocxText(bytes) {
  const entries = readZipDirectory(bytes);
  const doc = entries.find((e) => e.name === 'word/document.xml');
  if (!doc) throw new Error('This DOCX file has no document body.');
  const xml = new TextDecoder('utf-8').decode(await readZipEntry(bytes, doc));
  return docxXmlToText(xml);
}

function docxXmlToText(xml) {
  return decodeXmlEntities(
    xml
      .replace(/<w:instrText[\s\S]*?<\/w:instrText>/g, '')
      .replace(/<w:tab\/>/g, '\t')
      .replace(/<w:(br|cr)\b[^>]*\/>/g, '\n')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, '')
  );
}

function decodeXmlEntities(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&');
}

function readZipDirectory(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Not a valid DOCX (zip) file.');
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) break;
    const method = view.getUint16(p + 10, true);
    const compSize = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const localOffset = view.getUint32(p + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
    entries.push({ name, method, compSize, localOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function readZipEntry(bytes, entry) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lp = entry.localOffset;
  const start = lp + 30 + view.getUint16(lp + 26, true) + view.getUint16(lp + 28, true);
  const data = bytes.subarray(start, start + entry.compSize);
  if (entry.method === 0) return data;
  if (entry.method === 8) return inflate(data, 'deflate-raw');
  throw new Error('Unsupported compression in DOCX file.');
}

// ---------------------------------------------------------------------------
// PDF

export async function extractPdfText(bytes) {
  const src = bytesToBinaryString(bytes);
  const objects = await readPdfObjects(src);

  // Font resource name -> ToUnicode CMap
  const cmapCache = new Map();
  const cmapForFontObj = (num) => {
    if (cmapCache.has(num)) return cmapCache.get(num);
    let cmap = null;
    const font = objects.get(num);
    const m = font && /\/ToUnicode\s+(\d+)\s+\d+\s+R/.exec(font.dict);
    if (m) {
      const cm = objects.get(Number(m[1]));
      if (cm?.stream) cmap = parseCMap(bytesToBinaryString(cm.stream));
    }
    cmapCache.set(num, cmap);
    return cmap;
  };

  const fontNames = new Map();
  const addFontPairs = (body) => {
    const re = /\/([^\s/<>\[\]()]+)\s+(\d+)\s+\d+\s+R/g;
    let m;
    while ((m = re.exec(body))) fontNames.set(m[1], Number(m[2]));
  };
  for (const obj of objects.values()) {
    const reInline = /\/Font\s*<<([\s\S]*?)>>/g;
    let m;
    while ((m = reInline.exec(obj.dict))) addFontPairs(m[1]);
    const reRef = /\/Font\s+(\d+)\s+\d+\s+R/g;
    while ((m = reRef.exec(obj.dict))) {
      const fd = objects.get(Number(m[1]));
      if (fd) addFontPairs(fd.dict);
    }
  }

  const contentStreams = orderedContentStreams(objects);
  const parts = [];
  for (const stream of contentStreams) {
    parts.push(contentStreamToText(bytesToBinaryString(stream), (name) => {
      const num = fontNames.get(name);
      return num == null ? null : cmapForFontObj(num);
    }));
  }
  const text = parts.join('\n');
  if (text.replace(/\s/g, '').length < 40) {
    throw new Error('Could not read text from this PDF (it may be a scanned image). Paste your resume text instead.');
  }
  return text;
}

async function readPdfObjects(src) {
  const objects = new Map();
  const re = /(\d+)\s+(\d+)\s+obj\b/g;
  let m;
  const objStreams = [];
  while ((m = re.exec(src))) {
    const num = Number(m[1]);
    const bodyStart = re.lastIndex;
    const streamIdx = src.indexOf('stream', bodyStart);
    const endobjIdx = src.indexOf('endobj', bodyStart);
    let dict;
    let stream = null;
    if (streamIdx !== -1 && (endobjIdx === -1 || streamIdx < endobjIdx) && src[streamIdx - 1] !== 'd') {
      dict = src.slice(bodyStart, streamIdx);
      let dataStart = streamIdx + 6;
      if (src[dataStart] === '\r') dataStart++;
      if (src[dataStart] === '\n') dataStart++;
      const lenMatch = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict);
      let dataEnd;
      if (lenMatch && src.slice(dataStart + Number(lenMatch[1]), dataStart + Number(lenMatch[1]) + 12).includes('endstream')) {
        dataEnd = dataStart + Number(lenMatch[1]);
      } else {
        dataEnd = src.indexOf('endstream', dataStart);
        if (dataEnd === -1) continue;
        while (dataEnd > dataStart && (src[dataEnd - 1] === '\n' || src[dataEnd - 1] === '\r')) dataEnd--;
      }
      const raw = binaryStringToBytes(src.slice(dataStart, dataEnd));
      stream = await decodeStream(dict, raw);
      re.lastIndex = dataEnd;
    } else {
      dict = src.slice(bodyStart, endobjIdx === -1 ? undefined : endobjIdx);
    }
    objects.set(num, { dict, stream });
    if (stream && /\/Type\s*\/ObjStm/.test(dict)) objStreams.push({ dict, stream });
  }

  // Objects packed inside compressed object streams (PDF 1.5+)
  for (const os of objStreams) {
    const n = Number(/\/N\s+(\d+)/.exec(os.dict)?.[1] || 0);
    const first = Number(/\/First\s+(\d+)/.exec(os.dict)?.[1] || 0);
    const body = bytesToBinaryString(os.stream);
    const header = body.slice(0, first).trim().split(/\s+/).map(Number);
    for (let i = 0; i < n; i++) {
      const num = header[i * 2];
      const start = first + header[i * 2 + 1];
      const end = i + 1 < n ? first + header[(i + 1) * 2 + 1] : body.length;
      if (!objects.has(num)) objects.set(num, { dict: body.slice(start, end), stream: null });
    }
  }
  return objects;
}

async function decodeStream(dict, raw) {
  const filters = [];
  const fm = /\/Filter\s*(\[[^\]]*\]|\/\w+)/.exec(dict);
  if (fm) {
    const re = /\/(\w+)/g;
    let m;
    while ((m = re.exec(fm[1]))) filters.push(m[1]);
  }
  let data = raw;
  for (const f of filters) {
    if (f === 'FlateDecode' || f === 'Fl') data = await inflate(data, 'deflate');
    else return null; // Images and other encodings carry no text we need.
  }
  return data;
}

function orderedContentStreams(objects) {
  const refList = (s) => {
    const out = [];
    const re = /(\d+)\s+\d+\s+R/g;
    let m;
    while ((m = re.exec(s))) out.push(Number(m[1]));
    return out;
  };
  const streamsOfContents = (dict) => {
    const m = /\/Contents\s*(\[[^\]]*\]|\d+\s+\d+\s+R)/.exec(dict);
    if (!m) return [];
    let refs = refList(m[1]);
    // /Contents may point to an array object
    if (refs.length === 1 && !objects.get(refs[0])?.stream) refs = refList(objects.get(refs[0])?.dict || '');
    return refs.map((r) => objects.get(r)?.stream).filter(Boolean);
  };

  // Walk the page tree from the root /Pages node for correct page order.
  let root = null;
  for (const [num, obj] of objects) {
    if (/\/Type\s*\/Pages\b/.test(obj.dict) && !/\/Parent\s+\d+/.test(obj.dict)) { root = num; break; }
  }
  const result = [];
  const seen = new Set();
  const walk = (num, depth) => {
    if (depth > 50 || seen.has(num)) return;
    seen.add(num);
    const obj = objects.get(num);
    if (!obj) return;
    if (/\/Type\s*\/Pages\b/.test(obj.dict)) {
      const kids = /\/Kids\s*\[([^\]]*)\]/.exec(obj.dict);
      if (kids) for (const k of refList(kids[1])) walk(k, depth + 1);
    } else if (/\/Type\s*\/Page\b/.test(obj.dict)) {
      result.push(...streamsOfContents(obj.dict));
    }
  };
  if (root != null) walk(root, 0);

  if (result.length) return result;
  // Fallback: any decoded stream that looks like page content.
  return [...objects.values()]
    .filter((o) => o.stream && !/\/Subtype\s*\/Image/.test(o.dict))
    .map((o) => o.stream)
    .filter((s) => {
      const head = bytesToBinaryString(s.subarray(0, 4000));
      return /\bBT\b/.test(head) && /\bT[jJ]\b/.test(head);
    });
}

function parseCMap(text) {
  const map = new Map();
  const lengths = new Set();
  const hexToStr = (hex) => {
    let s = '';
    for (let i = 0; i + 3 < hex.length + 0; i += 4) s += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
    if (hex.length % 4 === 2) s += String.fromCharCode(parseInt(hex.slice(-2), 16));
    return s;
  };
  const key = (len, code) => len * 0x1000000 + code;

  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) {
      const len = m[1].length / 2;
      lengths.add(len);
      map.set(key(len, parseInt(m[1], 16)), hexToStr(m[2]));
    }
  }
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    const re = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g;
    let m;
    while ((m = re.exec(block[1]))) {
      const len = m[1].length / 2;
      lengths.add(len);
      const lo = parseInt(m[1], 16);
      const hi = Math.min(parseInt(m[2], 16), lo + 0xffff);
      if (m[3].startsWith('[')) {
        const dsts = [...m[3].matchAll(/<([0-9a-fA-F]*)>/g)].map((x) => hexToStr(x[1]));
        for (let c = lo; c <= hi && c - lo < dsts.length; c++) map.set(key(len, c), dsts[c - lo]);
      } else {
        const base = hexToStr(m[3].slice(1, -1));
        const lastCode = base.charCodeAt(base.length - 1);
        for (let c = lo; c <= hi; c++) {
          map.set(key(len, c), base.slice(0, -1) + String.fromCharCode(lastCode + (c - lo)));
        }
      }
    }
  }
  if (!map.size) return null;
  return { map, lengths: [...lengths].sort((a, b) => b - a), key };
}

// Windows-1252 bytes 0x80-0x9F mapped to Unicode (common in simple PDF fonts).
const WIN_ANSI = {
  0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†',
  0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ',
  0x8e: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•',
  0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›',
  0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ',
};

function decodeShownString(bin, cmap) {
  if (!cmap) {
    let s = '';
    for (let i = 0; i < bin.length; i++) {
      const c = bin.charCodeAt(i);
      s += WIN_ANSI[c] || String.fromCharCode(c);
    }
    return s;
  }
  let s = '';
  let i = 0;
  while (i < bin.length) {
    let matched = false;
    for (const len of cmap.lengths) {
      if (i + len > bin.length) continue;
      let code = 0;
      for (let k = 0; k < len; k++) code = code * 256 + bin.charCodeAt(i + k);
      const v = cmap.map.get(cmap.key(len, code));
      if (v !== undefined) { s += v; i += len; matched = true; break; }
    }
    if (!matched) i += cmap.lengths[0] || 1;
  }
  return s;
}

// Tokenises a PDF content stream and reconstructs text with line breaks.
function contentStreamToText(src, cmapForFontName) {
  let out = '';
  let cmap = null;
  let lastY = null;
  let fontSize = 10;
  let runLen = 0; // characters shown since the last positioning operator
  const operands = [];
  const n = src.length;
  let i = 0;

  const newline = () => { if (out && !out.endsWith('\n')) out += '\n'; };
  const space = () => { if (out && !/[\s]$/.test(out)) out += ' '; };
  const show = (bin) => { const t = decodeShownString(bin, cmap); out += t; runLen += t.length; };

  const isWs = (c) => c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0';
  const isDelim = (c) => '()<>[]{}/%'.includes(c);

  const readLiteral = () => {
    i++; // skip (
    let depth = 1;
    let s = '';
    while (i < n) {
      const c = src[i];
      if (c === '\\') {
        const d = src[i + 1];
        i += 2;
        if (d === 'n') s += '\n';
        else if (d === 'r') s += '\r';
        else if (d === 't') s += '\t';
        else if (d === 'b') s += '\b';
        else if (d === 'f') s += '\f';
        else if (d === '\r') { if (src[i] === '\n') i++; }
        else if (d === '\n') { /* line continuation */ }
        else if (d >= '0' && d <= '7') {
          let oct = d;
          while (oct.length < 3 && src[i] >= '0' && src[i] <= '7') oct += src[i++];
          s += String.fromCharCode(parseInt(oct, 8) & 0xff);
        } else s += d;
        continue;
      }
      if (c === '(') depth++;
      else if (c === ')') { depth--; if (depth === 0) { i++; break; } }
      s += c;
      i++;
    }
    return { str: s };
  };

  const readHex = () => {
    i++; // skip <
    let hex = '';
    while (i < n && src[i] !== '>') { if (/[0-9a-fA-F]/.test(src[i])) hex += src[i]; i++; }
    i++;
    if (hex.length % 2) hex += '0';
    let s = '';
    for (let k = 0; k < hex.length; k += 2) s += String.fromCharCode(parseInt(hex.slice(k, k + 2), 16));
    return { str: s };
  };

  const readToken = () => {
    while (i < n) {
      const c = src[i];
      if (isWs(c)) { i++; continue; }
      if (c === '%') { while (i < n && src[i] !== '\n' && src[i] !== '\r') i++; continue; }
      break;
    }
    if (i >= n) return null;
    const c = src[i];
    if (c === '(') return readLiteral();
    if (c === '<') {
      if (src[i + 1] === '<') { i += 2; return { dictStart: true }; }
      return readHex();
    }
    if (c === '>' && src[i + 1] === '>') { i += 2; return { dictEnd: true }; }
    if (c === '[') { i++; return { arrStart: true }; }
    if (c === ']') { i++; return { arrEnd: true }; }
    if (c === '/') {
      i++;
      let name = '';
      while (i < n && !isWs(src[i]) && !isDelim(src[i])) name += src[i++];
      return { name };
    }
    let word = '';
    while (i < n && !isWs(src[i]) && !isDelim(src[i])) word += src[i++];
    if (!word) { i++; return { other: true }; }
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) return { num: parseFloat(word) };
    return { op: word };
  };

  let arrayStack = null;
  let dictDepth = 0;
  for (;;) {
    const t = readToken();
    if (!t) break;
    if (t.dictStart) { dictDepth++; continue; }
    if (t.dictEnd) { dictDepth = Math.max(0, dictDepth - 1); continue; }
    if (dictDepth) continue;
    if (t.arrStart) { arrayStack = []; continue; }
    if (t.arrEnd) { operands.push({ arr: arrayStack || [] }); arrayStack = null; continue; }
    if (arrayStack) { arrayStack.push(t); continue; }
    if (!t.op) { operands.push(t); continue; }

    const op = t.op;
    switch (op) {
      case 'Tf': {
        const nameTok = operands.find((o) => o.name);
        cmap = nameTok ? cmapForFontName(nameTok.name) : null;
        const sizeTok = operands.filter((o) => o.num != null).pop();
        if (sizeTok) fontSize = Math.abs(sizeTok.num) || fontSize;
        break;
      }
      case 'Tj': {
        const s = operands[operands.length - 1];
        if (s?.str != null) show(s.str);
        break;
      }
      case "'":
      case '"': {
        newline();
        const s = operands[operands.length - 1];
        if (s?.str != null) show(s.str);
        break;
      }
      case 'TJ': {
        const a = operands[operands.length - 1];
        for (const el of a?.arr || []) {
          if (el.str != null) show(el.str);
          else if (el.num != null && el.num < -200) space();
        }
        break;
      }
      case 'Td':
      case 'TD': {
        const ty = operands[1]?.num || 0;
        const tx = operands[0]?.num || 0;
        // Many PDFs place each glyph run separately; only treat a move wider than the
        // previous run (estimated at ~0.55em per character) as a word gap.
        if (Math.abs(ty) > 0.5) newline();
        else if (tx > runLen * fontSize * 0.55 + fontSize * 0.25 || tx < 0) space();
        runLen = 0;
        break;
      }
      case 'Tm': {
        const y = operands[5]?.num;
        if (lastY != null && y != null && Math.abs(y - lastY) > 0.5) newline();
        else space();
        if (y != null) lastY = y;
        runLen = 0;
        break;
      }
      case 'T*':
        newline();
        runLen = 0;
        break;
      case 'ET':
        space();
        break;
      case 'BI': {
        // Skip inline image data.
        const end = src.indexOf('EI', i);
        i = end === -1 ? n : end + 2;
        break;
      }
      default:
        break;
    }
    operands.length = 0;
  }
  return out;
}
