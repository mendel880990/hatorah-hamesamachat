// Minimal .docx reader (no dependencies): paragraphs with their formatting, plus footnotes.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

function unzip(file) {
  const b = readFileSync(file);
  const e = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const n = b.readUInt16LE(e + 10);
  let o = b.readUInt32LE(e + 16);
  const files = {};
  for (let i = 0; i < n; i++) {
    const nl = b.readUInt16LE(o + 28), xl = b.readUInt16LE(o + 30), cl = b.readUInt16LE(o + 32);
    const name = b.toString('utf8', o + 46, o + 46 + nl), lo = b.readUInt32LE(o + 42), method = b.readUInt16LE(o + 10), cs = b.readUInt32LE(o + 20);
    const ln = b.readUInt16LE(lo + 26), lx = b.readUInt16LE(lo + 28);
    const data = b.subarray(lo + 30 + ln + lx, lo + 30 + ln + lx + cs);
    if (name.endsWith('.xml')) files[name] = (method ? inflateRawSync(data) : data).toString('utf8');
    o += 46 + nl + xl + cl;
  }
  return files;
}

const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

// Style id -> { size, bold, ind } (following basedOn).
function readStyles(xml = '') {
  const raw = {};
  for (const m of xml.matchAll(/<w:style [^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
    const body = m[2];
    raw[m[1]] = {
      basedOn: (body.match(/<w:basedOn w:val="([^"]+)"/) || [])[1],
      size: Number((body.match(/<w:szCs? w:val="(\d+)"/) || [])[1]) || 0,
      bold: /<w:bCs?\/>|<w:bCs? w:val="(1|true)"/.test(body),
      ind: /<w:ind [^>]*w:(left|right|start|end)="[1-9]/.test(body),
    };
  }
  const get = (id, depth = 0) => {
    const s = raw[id];
    if (!s || depth > 8) return { size: 0, bold: false, ind: false };
    const p = s.basedOn ? get(s.basedOn, depth + 1) : { size: 0, bold: false, ind: false };
    return { size: s.size || p.size, bold: s.bold || p.bold, ind: s.ind || p.ind };
  };
  const def = Number(((xml.match(/<w:rPrDefault>[\s\S]*?<\/w:rPrDefault>/) || [''])[0].match(/<w:szCs? w:val="(\d+)"/) || [])[1]) || 22;
  return { get, def };
}

function paragraphs(xml, styles, fnMark) {
  const out = [];
  for (const p of xml.split(/<\/w:p>/)) {
    const pPr = (p.match(/<w:pPr>([\s\S]*?)<\/w:pPr>/) || [])[1] || '';
    const sid = (pPr.match(/<w:pStyle w:val="([^"]+)"/) || [])[1];
    const st = styles.get(sid || 'Normal');
    let text = '', chars = 0, boldChars = 0, maxSize = 0;
    for (const r of p.matchAll(/<w:r[ >]([\s\S]*?)<\/w:r>/g)) {
      const rPr = (r[1].match(/<w:rPr>([\s\S]*?)<\/w:rPr>/) || [])[1] || '';
      const size = Number((rPr.match(/<w:szCs? w:val="(\d+)"/) || [])[1]) || st.size || styles.def;
      const bold = /<w:bCs?\/>|<w:bCs? w:val="(1|true)"/.test(rPr) || (st.bold && !/<w:bCs? w:val="(0|false)"/.test(rPr));
      const fn = r[1].match(/<w:footnoteReference [^>]*w:id="(\d+)"/);
      if (fn) { text += fnMark(fn[1]); continue; }
      let t = '';
      for (const m of r[1].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g)) t += m[1] !== undefined ? unxml(m[1]) : m[0] === '<w:tab/>' ? ' ' : '\n';
      text += t;
      const n = t.replace(/\s/g, '').length;
      chars += n; if (bold) boldChars += n; if (n) maxSize = Math.max(maxSize, size);
    }
    text = text.replace(/[ \u00a0]+/g, ' ').trim();
    if (!text) continue;
    out.push({
      text, size: maxSize || st.size || styles.def, bold: chars > 0 && boldChars / chars > 0.8,
      center: /<w:jc w:val="center"/.test(pPr), ind: /<w:ind [^>]*w:(left|right|start|end)="[1-9]/.test(pPr) || st.ind,
    });
  }
  return out;
}

export function readDocx(file) {
  const f = unzip(file);
  const styles = readStyles(f['word/styles.xml']);
  const notes = {};
  for (const m of (f['word/footnotes.xml'] || '').matchAll(/<w:footnote [^>]*w:id="(\d+)"[^>]*>([\s\S]*?)<\/w:footnote>/g)) {
    const t = paragraphs(m[2], styles, () => '').map((p) => p.text).join(' ').trim();
    if (t && Number(m[1]) > 0) notes[m[1]] = t;
  }
  const order = [];
  const paras = paragraphs(f['word/document.xml'], styles, (id) => { order.push(id); return `[[fn:${order.length}]]`; });
  return { paras, footnotes: order.map((id) => notes[id] || '') };
}
