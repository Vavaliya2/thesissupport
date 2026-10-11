import mammoth from 'mammoth';
import JSZip from 'jszip';
import { getDocument } from 'pdfjs-serverless';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PROFILE_INFO = {
  isma: {
    label: 'ISMA — 2023 Bachelor / Master guidelines',
    notes: 'The supplied ISMA guideline specifies Times New Roman 12 pt body text, 16 pt bold chapter headings, 14 pt bold subchapter headings, 1.5 spacing and margins of 35 mm left, 20 mm right, 25 mm top and bottom. Bachelor theses are 50–60 pages and master theses 70–90 pages, annexes excluded. The guideline points to a separate ISMA Moodle citation/bibliography guide that was not supplied; no exact citation style is enforced here.',
    citationMode: 'manual',
    pageScope: 'annexes-excluded'
  },
  rai: {
    label: 'RAI — 2018 Bachelor / Master regulation supplied',
    notes: 'The supplied RAI regulation specifies Times New Roman 12 pt, 1.5 spacing, first-line indent 1.25 cm, margins 30 mm left, 15 mm right, 20 mm top and bottom, and numeric square-bracket citations in first-citation order. Minimum paper volume is 60 pages for bachelor, 80 for master and 40 for qualification, appendices excluded. Confirm that this 2018 regulation remains applicable to the current programme.',
    citationMode: 'numeric',
    pageScope: 'annexes-excluded'
  },
  'rtu-fcsite': {
    label: 'RTU FCSITE — 2024 Formatting and Style Guidelines',
    notes: 'The supplied RTU FCSITE guide specifies Times New Roman 12 pt, 1.5 spacing, margins 3.18 cm left/right and 2.54 cm top/bottom. Bachelor theses are at least 50 pages (recommended maximum 80) and master theses at least 70 pages (recommended maximum 100), excluding references and appendices. Author–year is preferred; numbered referencing may be used if the programme requires it.',
    citationMode: 'author-year-or-numeric',
    pageScope: 'references-and-appendices-excluded'
  },
  'turiba-business': {
    label: 'Turiba N134 — Business Administration / IT / Tourism',
    notes: 'The supplied Turiba N134 guide specifies A4, Times New Roman 12 pt or Arial 11 pt, 1.5 spacing, 30 mm left, 15 mm right, 20 mm top/bottom margins, and a 1.25 cm first-line indent. Main-text ranges: bachelor/professional bachelor 50–60 pages, master 60–80, qualification 35–45, first-year study paper 15–25, second/third-year study paper 25–35. The supplied guide specifies author–year references and APA Sixth Edition style for Business Administration, International Tourism and IT.',
    citationMode: 'author-year-apa6',
    pageScope: 'introduction-to-conclusions'
  },
  'turiba-healthcare': {
    label: 'Turiba N134 — Health Care',
    notes: 'The supplied Turiba N134 guide specifies A4, Times New Roman 12 pt or Arial 11 pt, 1.5 spacing, 30 mm left, 15 mm right, 20 mm top/bottom margins, and a 1.25 cm first-line indent. It states that Health Care students may use an APA-adapted version or footnotes. Confirm the latest department instructions.',
    citationMode: 'footnotes-or-apa-adapted',
    pageScope: 'introduction-to-conclusions'
  },
  'turiba-law': {
    label: 'Turiba N134 — Law',
    notes: 'The supplied Turiba N134 guide specifies A4, Times New Roman 12 pt or Arial 11 pt, 1.5 spacing, 30 mm left, 15 mm right, 20 mm top/bottom margins, and a 1.25 cm first-line indent. The supplied guide specifies footnotes for Law students; author–year-only checks are not suitable as a pass/fail test.',
    citationMode: 'footnotes',
    pageScope: 'introduction-to-conclusions'
  },
  'turiba-general': {
    label: 'Turiba N134 — Other programme / unsure',
    notes: 'The supplied Turiba N134 guide specifies A4, Times New Roman 12 pt or Arial 11 pt, 1.5 spacing, 30 mm left, 15 mm right and 20 mm top/bottom margins. Additional faculty/department requirements may apply; verify the citation style against your programme guide.',
    citationMode: 'manual',
    pageScope: 'introduction-to-conclusions'
  },
  other: {
    label: 'Other university / unsure — general checks only',
    notes: 'No university-specific page range or citation style is enforced. Use the current official guide for your programme. Exact fonts, margins, spacing and visual layout cannot be verified from extracted text.',
    citationMode: 'manual',
    pageScope: 'unknown'
  }
};

const PROFILE_RANGES = {
  isma: {
    bachelor: [50, 60, 'Bachelor thesis'],
    'professional-bachelor': [50, 60, 'Bachelor thesis'],
    master: [70, 90, 'Master thesis']
  },
  rai: {
    bachelor: [60, null, 'Bachelor thesis'],
    'professional-bachelor': [60, null, 'Bachelor thesis (verify programme-specific rule)'],
    master: [80, null, 'Master thesis'],
    qualification: [40, null, 'Qualification paper']
  },
  'rtu-fcsite': {
    bachelor: [50, 80, 'Bachelor thesis'],
    master: [70, 100, 'Master thesis']
  },
  'turiba-business': {
    bachelor: [50, 60, 'Bachelor thesis'],
    'professional-bachelor': [50, 60, 'Professional bachelor thesis'],
    master: [60, 80, 'Master thesis'],
    qualification: [35, 45, 'Qualification paper'],
    'study-year-1': [15, 25, 'Study paper — first year'],
    'study-year-2-3': [25, 35, 'Study paper — second / third year']
  },
  'turiba-healthcare': {
    bachelor: [50, 60, 'Bachelor thesis'],
    'professional-bachelor': [50, 60, 'Professional bachelor thesis'],
    master: [60, 80, 'Master thesis'],
    qualification: [35, 45, 'Qualification paper'],
    'study-year-1': [15, 25, 'Study paper — first year'],
    'study-year-2-3': [25, 35, 'Study paper — second / third year']
  },
  'turiba-law': {
    bachelor: [50, 60, 'Bachelor thesis'],
    'professional-bachelor': [50, 60, 'Professional bachelor thesis'],
    master: [60, 80, 'Master thesis'],
    qualification: [35, 45, 'Qualification paper'],
    'study-year-1': [15, 25, 'Study paper — first year'],
    'study-year-2-3': [25, 35, 'Study paper — second / third year']
  },
  'turiba-general': {
    bachelor: [50, 60, 'Bachelor thesis'],
    'professional-bachelor': [50, 60, 'Professional bachelor thesis'],
    master: [60, 80, 'Master thesis'],
    qualification: [35, 45, 'Qualification paper'],
    'study-year-1': [15, 25, 'Study paper — first year'],
    'study-year-2-3': [25, 35, 'Study paper — second / third year']
  }
};

function profileRange(profile, level) { return PROFILE_RANGES[profile]?.[level] || null; }
const LEVEL_LABELS = {
  master: 'Master thesis',
  bachelor: 'Bachelor thesis',
  'professional-bachelor': 'Professional bachelor thesis',
  qualification: 'Qualification paper',
  'study-year-1': 'Study paper — first year',
  'study-year-2-3': 'Study paper — second / third year',
  other: 'Other / not specified'
};

function wordsOf(text) { return (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu) || []).length; }
function compact(text) { return String(text || '').replace(/\u0000/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); }
function escapeRegExp(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function addCheck(checks, id, title, status, detail) { checks.push({ id, title, status, detail }); }

export async function extractDocument(buffer, extension) {
  if (!Buffer.isBuffer(buffer)) buffer = Buffer.from(buffer);
  if (buffer.length > MAX_FILE_BYTES) throw new Error('The uploaded file is larger than 10 MB.');
  if (extension === 'pdf') {
    if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') throw new Error('The file does not appear to be a valid PDF.');

    // Use the dedicated serverless PDF.js build. Loading PDF.js's browser/legacy
    // build can fail in Workers with "_isSameOrigin" initialization errors.
    const loadingTask = getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      isEvalSupported: false
    });
    let pdf;
    try {
      pdf = await loadingTask.promise;
      const pageCount = Number(pdf.numPages) || null;
      if (pageCount && pageCount > 240) {
        throw new Error('This PDF is over the 240-page screening limit. Please upload a shorter draft or contact us for a manual assessment.');
      }

      const pageTexts = [];
      for (let pageNumber = 1; pageNumber <= (pageCount || 0); pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        try {
          const content = await page.getTextContent();
          let line = '';
          const lines = [];
          for (const item of content.items || []) {
            if (typeof item?.str !== 'string') continue;
            line += item.str;
            if (item.hasEOL) {
              if (line.trim()) lines.push(line.trim());
              line = '';
            } else if (item.str && !/\\s$/.test(item.str)) {
              line += ' ';
            }
          }
          if (line.trim()) lines.push(line.trim());
          pageTexts.push(compact(lines.join('\\n')));
        } finally {
          if (typeof page.cleanup === 'function') page.cleanup();
        }
      }

      const text = compact(pageTexts.join('\\n'));
      return { text, pageCount, pageTexts, fileType: 'PDF' };
    } finally {
      try {
        if (typeof loadingTask.destroy === 'function') await loadingTask.destroy();
        else if (pdf && typeof pdf.cleanup === 'function') await pdf.cleanup();
      } catch {
        // Cleanup errors should not replace a useful extraction result/error.
      }
    }
  }
  if (extension === 'docx') {
    if (buffer.subarray(0, 2).toString('hex') !== '504b') throw new Error('The file does not appear to be a valid DOCX document.');
    const zip = await JSZip.loadAsync(buffer);
    const entries = Object.values(zip.files || {});
    if (entries.length > 5000) throw new Error('This DOCX contains too many internal entries to screen safely. Please save a clean copy in Word and try again.');
    const totalExpandedBytes = entries.reduce((total, entry) => total + Number(entry?._data?.uncompressedSize || 0), 0);
    if (totalExpandedBytes > 80 * 1024 * 1024) throw new Error('This DOCX expands to an unusually large internal archive and cannot be screened safely. Please save a clean copy in Word and try again.');
    const documentXml = zip.file('word/document.xml');
    if (!documentXml || !zip.file('[Content_Types].xml')) throw new Error('This file is not a standard DOCX document.');
    const documentXmlBytes = Number(documentXml?._data?.uncompressedSize || 0);
    if (documentXmlBytes > 35 * 1024 * 1024) throw new Error('The DOCX document text is unusually large to extract safely. Please save a clean copy in Word and try again.');
    const appXmlFile = zip.file('docProps/app.xml');
    let storedPageCount = null;
    if (appXmlFile) {
      const appXml = await appXmlFile.async('text');
      const match = appXml.match(/<Pages>(\d+)<\/Pages>/i);
      if (match) storedPageCount = Number(match[1]);
    }
    const result = await mammoth.extractRawText({ buffer });
    const text = compact(result.value);
    return { text, pageCount: storedPageCount, pageTexts: [], fileType: 'DOCX' };
  }
  throw new Error('Only PDF and DOCX files are supported.');
}

function findHeadingLineIndex(text, headingPattern, startRatio, endRatio, chooseLast = true) {
  const from = Math.floor(text.length * startRatio);
  const to = Math.floor(text.length * endRatio);
  const headingRe = new RegExp(`^(?:${headingPattern})$`, 'i');
  let best = -1;
  let offset = 0;
  for (const line of text.split('\n')) {
    const trimmed = line.trim().replace(/[ \t]+/g, ' ');
    const linePosition = offset + Math.max(0, line.indexOf(line.trim()));
    if (trimmed && trimmed.length <= 130 && linePosition >= from && linePosition <= to && headingRe.test(trimmed)) {
      best = linePosition;
      if (!chooseLast) return best;
    }
    offset += line.length + 1;
  }
  return best;
}

function findPageInBand(pageTexts, regex, startRatio, endRatio, chooseLast = true) {
  if (!pageTexts?.length) return -1;
  const start = Math.max(0, Math.floor(pageTexts.length * startRatio));
  const end = Math.min(pageTexts.length, Math.ceil(pageTexts.length * endRatio));
  const headingRe = new RegExp(`^(?:${regex.source})$`, regex.flags.replace(/[gy]/g, ''));
  let hit = -1;
  for (let i = start; i < end; i++) {
    const lines = String(pageTexts[i] || '').split('\n');
    const hasHeading = lines.some(line => {
      const trimmed = line.trim().replace(/[ \t]+/g, ' ');
      return trimmed.length > 0 && trimmed.length <= 130 && headingRe.test(trimmed);
    });
    if (hasHeading) { hit = i; if (!chooseLast) return i; }
  }
  return hit;
}

function sequenceStats(text, noun) {
  const singular = noun === 'Figure' ? '(?:Figures?|Figs?\\.?)' : '(?:Tables?)';
  const re = new RegExp(`\\b${singular}\\s*(\\d+)(?:\\.(\\d+))?\\b`, 'gi');
  const found = new Map();
  let match;
  while ((match = re.exec(text)) !== null) {
    const first = Number(match[1]);
    const second = match[2] === undefined ? null : Number(match[2]);
    const key = second === null ? `global:${first}` : `${first}:${second}`;
    found.set(key, { first, second });
  }
  const labels = [...found.values()];
  if (!labels.length) return { count: 0, gaps: [], labels: [] };
  const hierarchical = labels.some(x => x.second !== null);
  const groups = new Map();
  for (const item of labels) {
    const group = hierarchical ? String(item.first) : 'global';
    const n = hierarchical ? item.second : item.first;
    if (n === null) continue;
    if (!groups.has(group)) groups.set(group, new Set());
    groups.get(group).add(n);
  }
  const gaps = [];
  for (const [group, nums] of groups.entries()) {
    const sorted = [...nums].sort((a, b) => a - b);
    if (!sorted.length) continue;
    for (let n = 1; n <= Math.min(sorted[sorted.length - 1], 80); n++) {
      if (!nums.has(n)) gaps.push(hierarchical ? `${noun} ${group}.${n}` : `${noun} ${n}`);
    }
  }
  return { count: labels.length, gaps, labels: [...found.keys()] };
}

function checkCitationAlignment(text, referenceIndex, profile) {
  if (referenceIndex < 0) return { status: 'action', detail: 'A reference-list heading was not detected, so citation alignment could not be checked.' };
  const refTail = text.slice(referenceIndex);
  const sourceBody = text.slice(0, referenceIndex);

  if (profile === 'rai') {
    const numericRefs = [...sourceBody.matchAll(/\[(\d+)(?:\s*,\s*(?:\d+|(?:pages?|p\.?|lpp\.?)\s*\d+))*\]/gi)].map(m => Number(m[1]));
    if (!numericRefs.length) return { status: 'warning', detail: 'The supplied RAI 2018 regulation uses numbered references in square brackets, ordered by first mention (for example, [1]). No clear numeric citations were detected in the extracted body text. They may be in footnotes or image content; check manually and confirm the current programme rules.' };
    const unique = [...new Set(numericRefs)].sort((a,b)=>a-b);
    const refEntries = [...refTail.matchAll(/^\s*\[?(\d{1,4})\]?[.)]?\s+\S/gm)].map(m => Number(m[1]));
    if (!refEntries.length) return { status: 'warning', detail: `Detected ${unique.length} distinct numeric citation number(s), but reference-list entries could not be confidently parsed. Confirm every cited number resolves to the reference list in first-citation order.` };
    const missing = unique.filter(n => !refEntries.includes(n));
    return { status: missing.length ? 'warning' : 'pass', detail: missing.length ? `Possible numeric citation numbers without a matching numbered reference entry: ${missing.slice(0,8).join(', ')}. This is a heuristic check; inspect the complete document manually.` : `Detected ${unique.length} distinct numeric citation number(s) with apparent matching numbered reference-list entries. Order and completeness still require manual verification.` };
  }

  if (['isma','turiba-healthcare','turiba-law','turiba-general','other'].includes(profile)) {
    const message = profile === 'isma'
      ? 'The supplied ISMA 2023 guideline points to a separate “Methodological Guidelines for Citing References and Compiling Bibliography” in Moodle, which was not included. The reference list was detected, but this audit does not enforce a style; verify it against that specific guide.'
      : profile === 'turiba-healthcare'
        ? 'The supplied Turiba N134 guidance allows an APA-adapted style or footnotes for Health Care. The reference list was detected, but author–year matching is not a universal pass/fail test for this profile.'
        : profile === 'turiba-law'
          ? 'The supplied Turiba N134 guidance specifies footnotes for Law students. The reference list was detected, but footnote-to-reference matching requires manual review.'
          : 'A single citation format was not assumed for this profile. The list was detected, but citation-to-reference matching needs manual checking against the current programme guide.';
    return { status: 'warning', detail: message };
  }

  const candidates = new Set();
  const groups = sourceBody.match(/\(([^()\n]{1,180}\b(?:19|20)\d{2}[a-z]?(?:[^()]*)?)\)/g) || [];
  for (const group of groups) {
    const inner = group.slice(1, -1);
    for (const segment of inner.split(/\s*;\s*/)) {
      const m = segment.match(/^\s*([\p{Lu}][\p{L}'’.-]{1,45}?)(?:\s*(?:&|\band\b)\s*[\p{Lu}][\p{L}'’.-]+)?\s*,?\s*(19\d{2}|20\d{2})/u);
      if (m) candidates.add(`${m[1].trim().toLocaleLowerCase()}|${m[2]}`);
    }
  }
  const numericSeen = /\[\s*\d{1,4}\s*\]/.test(sourceBody);
  if (profile === 'rtu-fcsite' && !candidates.size && numericSeen) {
    return { status: 'warning', detail: 'The supplied RTU FCSITE 2024 guide prefers author–year references but permits numbered references if required by the study programme. Numbered citations were detected; confirm your programme permits that style and verify matching entries/order manually.' };
  }
  if (!candidates.size) return { status: 'warning', detail: 'No confident parenthetical author–year citations were detected. Narrative citations, footnotes, numeric references and some styles may not be captured; verify manually.' };

  const unmatched = [];
  const matched = [];
  for (const key of candidates) {
    const [surname, year] = key.split('|');
    const escaped = escapeRegExp(surname);
    const re = new RegExp(`(?:${escaped}[^\\n]{0,260}${year}|${year}[^\\n]{0,260}${escaped})`, 'iu');
    if (re.test(refTail)) matched.push(`${surname} (${year})`); else unmatched.push(`${surname} (${year})`);
  }
  const andCount = (groups.join(' ').match(/[\p{L}]+\s+and\s+[\p{L}]+,?\s+(?:19|20)\d{2}/giu) || []).length;
  const ampCount = (groups.join(' ').match(/[\p{L}]+\s*&\s*[\p{L}]+,?\s+(?:19|20)\d{2}/giu) || []).length;
  const detailParts = [`Heuristic comparison: ${matched.length} recognisable author–year citation patterns appeared to match the detected reference-list text out of ${candidates.size} unique patterns.`];
  if (unmatched.length) detailParts.push('Possible unmatched citations: ' + unmatched.slice(0, 6).join(', ') + (unmatched.length > 6 ? ', …' : '') + '. Check spelling, year, organisation names and reference formatting manually.');
  else detailParts.push('No obvious unmatched author–year patterns were found, but this is not proof that every citation is correct or every reference is cited.');
  if (profile === 'turiba-business' && andCount) detailParts.push('Parenthetical two-author citations using “and” were detected. The supplied Turiba N134 example for Business / IT / Tourism uses “&” between two authors and references author/year/page as applicable; check the current programme guide.');
  else if (profile === 'rtu-fcsite' && andCount) detailParts.push('Some parenthetical two-author citations use “and”. The supplied RTU guide shows “&” for two authors inside author–year citations; standardise the in-text format if your programme follows that example.');
  else if (andCount && ampCount) detailParts.push('Both “and” and “&” were detected between two author names; review consistency against the rules for your specific programme.');
  const connectorWarning = (profile === 'turiba-business' || profile === 'rtu-fcsite') ? andCount > 0 : (andCount > 0 && ampCount > 0);
  return { status: unmatched.length || connectorWarning ? 'warning' : 'pass', detail: detailParts.join(' ') };
}

function mainTextRange(text) {
  // Use a standalone Introduction heading in the expected early main-text band, avoiding table-of-contents entries.
  const introIndex = findHeadingLineIndex(text, '(?:\\d{1,2}(?:\\.\\d+)?\\s+)?INTRODUCTION', 0.03, 0.38, false);
  // Reference-list headings normally appear in the final part of the document; constrain this search to avoid in-text mentions.
  const referenceIndex = findHeadingLineIndex(text, '(?:LIST OF )?(?:LITERATURE AND SOURCES USED|LITERATURE|REFERENCES?|BIBLIOGRAPHY|SOURCES(?: USED)?)(?: AND SOURCES)?', 0.55, 1, false);
  const start = introIndex >= 0 ? introIndex : 0;
  const end = referenceIndex > start ? referenceIndex : text.length;
  return { start, end, text: text.slice(start, end), introIndex, referenceIndex };
}

function numberingCheck(text, noun, displayName) {
  const stats = sequenceStats(text, noun);
  if (!stats.count) return { status: 'warning', detail: `No consistently numbered ${displayName.toLowerCase()} were detected. This may be because none are included or because a different label format was used.` };
  if (stats.gaps.length) return { status: 'action', detail: `Possible numbering gaps: ${stats.gaps.slice(0, 8).join(', ')}${stats.gaps.length > 8 ? ', …' : ''}. Duplicates and references from lists can affect this automatic result.` };
  return { status: 'pass', detail: `${stats.count} distinct ${displayName.toLowerCase()} label(s) detected with no obvious gap in the sequence. This does not check caption quality or university formatting.` };
}

function visualReferenceCheck(text, noun, displayName, hasListHeading) {
  const stats = sequenceStats(text, noun);
  if (!stats.count) return { status: 'pass', detail: `No numbered ${displayName.toLowerCase()} detected; this check is not applicable.` };
  const issues = [];
  for (const label of stats.labels) {
    let labelText;
    if (label.startsWith('global:')) labelText = `${noun} ${label.slice(7)}`;
    else { const parts=label.split(':'); labelText=`${noun} ${parts[0]}.${parts[1]}`; }
    const regex = new RegExp(`\\b${noun}\\s*${escapeRegExp(labelText.replace(noun + ' ', ''))}\\b`, 'i');
    const occurrences = (text.match(new RegExp(regex.source, 'gi')) || []).length;
    const threshold = hasListHeading ? 3 : 2;
    if (occurrences < threshold) issues.push(labelText);
  }
  if (issues.length) return { status: 'warning', detail: `Some labels may not be mentioned clearly in the narrative text: ${issues.slice(0, 6).join(', ')}${issues.length > 6 ? ', …' : ''}. This check is heuristic; captions and lists can affect counts.` };
  return { status: 'pass', detail: `All ${stats.count} detected labels appeared more than once (or enough times to suggest a cross-reference). This cannot reliably distinguish narrative mentions from a list of figures/tables.` };
}

function headingNumbers(text) {
  const numbers = new Set();
  const lines = text.split(/\n+/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length > 130 || trimmed.length < 4) continue;
    const m = trimmed.match(/^(?:CHAPTER\s+)?(\d{1,2})\s*[.)]?\s+[A-Z][A-Za-zÀ-ž0-9][^.!?]{2,95}$/i);
    if (m && Number(m[1]) < 20) numbers.add(Number(m[1]));
  }
  return [...numbers].sort((a,b)=>a-b);
}

export function runMechanicalChecks(extracted, profile, level) {
  const text = extracted.text;
  const checks = [];
  const abstractIndex = findHeadingLineIndex(text, '(?:ABSTRACT|ANNOTATION|ANOTĀCIJA|EXECUTIVE SUMMARY)', 0, 0.18, false);
  const abstract = abstractIndex >= 0;
  addCheck(checks, 'abstract', 'Abstract / annotation', abstract ? 'pass' : 'action', abstract ? 'An abstract, annotation or executive summary heading was detected. Verify its required language, keywords and length manually.' : 'No abstract / annotation heading was detected. Check whether your programme requires an annotation or abstract.');
  const toc = findHeadingLineIndex(text, '(?:TABLE OF CONTENTS|CONTENTS)', 0, 0.22, false) >= 0;
  addCheck(checks, 'contents', 'Table of contents', toc ? 'pass' : 'action', toc ? 'A contents heading was detected near the beginning. Page numbers and links have not been verified.' : 'A table-of-contents heading was not detected in the opening portion of the document.');
  const introductionIndex = findHeadingLineIndex(text, '(?:\\d{1,2}(?:\\.\\d+)?\\s+)?INTRODUCTION', 0.03, 0.38, false);
  addCheck(checks, 'introduction', 'Introduction section', introductionIndex >= 0 ? 'pass' : 'action', introductionIndex >= 0 ? 'A standalone introduction heading was detected. Confirm it includes the elements required by your programme.' : 'A standalone introduction heading was not detected in the expected part of the document.');
  const hasAim = /\b(research aim|aim of (the|this) (research|study|thesis|paper)|the aim is to|aims to|research objectives?|objectives? of (the|this) (research|study|thesis|paper)|research questions?|research question|hypotheses?)\b/i.test(text);
  addCheck(checks, 'aim', 'Aim, objectives or research questions', hasAim ? 'pass' : 'warning', hasAim ? 'Phrases indicating an aim, objectives, questions or hypothesis were detected. Their logic and alignment with the methods have not been verified by this check.' : 'No clear aim/objective/question wording was detected by the keyword check. It may use different wording; review the introduction manually.');
  const conclusionsIndex = findHeadingLineIndex(text, '(?:\\d{1,2}(?:\\.\\d+)?\\s+)?CONCLUSIONS?(?:\\s+AND\\s+(?:RECOMMENDATIONS?|PROPOSALS))?', 0.45, 0.99, false);
  addCheck(checks, 'conclusion', 'Conclusions / recommendations', conclusionsIndex >= 0 ? 'pass' : 'warning', conclusionsIndex >= 0 ? 'A standalone conclusion or recommendation heading was detected. The audit does not determine whether every objective is answered or recommendations are supported.' : 'A standalone conclusion/recommendation heading was not confidently detected. Check its label and whether it addresses the study objectives.');
  const majors = headingNumbers(text);
  if (!majors.length) addCheck(checks, 'chapters', 'Major chapter structure', 'warning', 'No confident sequence of major numbered headings was detected. Some heading styles do not survive text extraction; confirm chapter order and hierarchy manually.');
  else {
    const gaps = [];
    for (let n = 1; n <= majors[majors.length-1]; n++) if (!majors.includes(n)) gaps.push(n);
    addCheck(checks, 'chapters', 'Major chapter structure', gaps.length ? 'warning' : 'pass', gaps.length ? `Possible gaps in detected major heading numbers: ${gaps.join(', ')}. This heuristic may also detect numbered items or miss Word-styled headings.` : `Detected major heading numbers: ${majors.join(', ')}. Review whether chapter titles and subheadings follow your programme's required structure.`);
  }
  const referenceIndex = findHeadingLineIndex(text, '(?:LIST OF )?(?:LITERATURE AND SOURCES USED|LITERATURE|REFERENCES?|BIBLIOGRAPHY|SOURCES(?: USED)?)(?: AND SOURCES)?', 0.55, 1, false);
  addCheck(checks, 'references', 'Reference list present', referenceIndex >= 0 ? 'pass' : 'action', referenceIndex >= 0 ? 'A reference-list heading was detected. Individual sources, DOI/URLs and completeness have not been verified.' : 'A references / bibliography / literature-list heading was not detected.');
  const figureNumbering = numberingCheck(text, 'Figure', 'Figure');
  addCheck(checks, 'figureNumbers', 'Figure numbering', figureNumbering.status, figureNumbering.detail);
  const tableNumbering = numberingCheck(text, 'Table', 'Table');
  addCheck(checks, 'tableNumbers', 'Table numbering', tableNumbering.status, tableNumbering.detail);
  const hasFigureList = /\blist of figures\b/i.test(text.slice(0, Math.min(text.length, 22000)));
  const figureMentions = visualReferenceCheck(text, 'Figure', 'figure', hasFigureList);
  addCheck(checks, 'referencesToVisuals', 'Figures / tables referenced in text', figureMentions.status, 'Figures: ' + figureMentions.detail + ' Table captions and narrative references may be detected differently, so check both types manually.');
  const citation = checkCitationAlignment(text, referenceIndex, profile);
  addCheck(checks, 'citationAlignment', 'Citation/reference consistency and style', citation.status, citation.detail);
  const tableListExists = /\blist of (?:figures and )?tables\b|\blist of tables\b/i.test(text.slice(0, Math.min(text.length, 22000)));
  const tableMentions = visualReferenceCheck(text, 'Table', 'table', tableListExists);
  const visualCheck = checks.find(c => c.id === 'referencesToVisuals');
  if (visualCheck) visualCheck.detail += ' Tables: ' + tableMentions.detail;
  if (tableMentions.status === 'action' && visualCheck.status === 'pass') visualCheck.status = 'warning';

  const range = profileRange(profile, level);
  const profileInfo = PROFILE_INFO[profile] || PROFILE_INFO.other;
  const mainRange = mainTextRange(text);
  const mainWords = wordsOf(mainRange.text);
  let introPage = -1, conclusionPage = -1, mainPages = null;
  if (extracted.pageTexts?.length) {
    introPage = findPageInBand(extracted.pageTexts, /(?:\d{1,2}(?:\.\d+)?\s+)?INTRODUCTION/i, 0.03, 0.38, false);
    if (introPage >= 0) conclusionPage = findPageInBand(extracted.pageTexts, /(?:\d{1,2}(?:\.\d+)?\s+)?CONCLUSIONS?(?:\s+AND\s+(?:RECOMMENDATIONS?|PROPOSALS))?/i, 0.45, 0.99, false);
    if (introPage >= 0 && conclusionPage >= introPage) mainPages = conclusionPage - introPage + 1;
  }
  const approximateMainPages = Math.max(1, Math.round(mainWords / 300));
  let lengthStatus = 'warning';
  let lengthDetail = `Detected approximately ${mainWords.toLocaleString()} words in the estimated main-text range (about ${approximateMainPages} pages at 300 words/page). Word count is only a rough proxy; page length depends on layout.`;
  if (range) {
    const [min, max, label] = range;
    if (profile === 'turiba-business' || profile === 'turiba-healthcare' || profile === 'turiba-law' || profile === 'turiba-general') {
      if (mainPages !== null) {
        lengthStatus = mainPages >= min && mainPages <= max ? 'pass' : 'warning';
        lengthDetail = `Selected Turiba N134 main-text range for ${label}: ${min}–${max} pages from Introduction through Conclusions / proposals (excluding front matter, references and appendices). The PDF heading-based estimate is about ${mainPages} pages. Verify actual pagination and any programme-specific exceptions.`;
      } else {
        lengthDetail += ` Turiba N134 gives ${min}–${max} pages from Introduction through Conclusions / proposals for ${label}; a DOCX text extraction cannot reliably determine rendered page count, so verify the actual range in Word.`;
      }
    } else if (max === null) {
      lengthDetail += ` The supplied ${profileInfo.label} specifies at least ${min} pages for ${label}, with appendices excluded. This check does not try to pass/fail the total because front matter and appendices cannot be reliably separated in text extraction; verify the count as defined by your programme.`;
    } else {
      lengthDetail += ` The supplied ${profileInfo.label} indicates ${min} pages minimum and ${max} as the recommended upper range for ${label}, excluding references and appendices. This check does not pass/fail the range because the supplied guide's page scope differs from the extracted Introduction-to-conclusions range; verify final pagination manually.`;
    }
  } else {
    lengthDetail += ` No profile-specific page range was applied for ${profileInfo.label} at the selected study level. See the selected profile notes and verify your programme's current requirements.`;
  }
  addCheck(checks, 'length', 'Document length', lengthStatus, lengthDetail);

  return {
    checks,
    metadata: {
      fileType: extracted.fileType,
      filePageCount: extracted.pageCount,
      wordCount: wordsOf(text),
      mainTextWords: mainWords,
      mainTextPages: mainPages,
      studyLevel: range ? range[2] : (LEVEL_LABELS[level] || 'Other / not specified'),
      profile,
      profileLabel: profileInfo.label,
      profileNotes: profileInfo.notes,
      extractionTruncated: false
    },
    text,
    mainText: mainRange.text,
    conclusionExcerpt: conclusionsIndex >= 0 ? text.slice(conclusionsIndex, Math.min(text.length, conclusionsIndex + 9000)) : text.slice(-7000)
  };
}

export function selectAIExcerpts(audit) {
  const main = audit.mainText || audit.text;
  const opening = main.slice(0, 26000);
  const conclusion = (audit.conclusionExcerpt || '').slice(0, 8000);
  return { opening, conclusion };
}
