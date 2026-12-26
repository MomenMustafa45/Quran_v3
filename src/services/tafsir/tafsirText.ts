/**
 * Tafsir text from Quran.com comes as light HTML. Only two things in it
 * matter for reading: paragraphs, and spans the source marks out (the
 * Quranic words being explained, and the author's own emphasis). Everything
 * else is dropped, so nothing from the network is ever rendered as markup.
 */

export type TafsirSegmentKind = 'plain' | 'quran' | 'note';

export type TafsirSegment = { text: string; kind: TafsirSegmentKind };

export type TafsirParagraph = TafsirSegment[];

/**
 * Span classes the sources use: Al-Muyassar marks the explained words
 * green, Al-Sa'di and Al-Baghawi quote the Quran in qpc-hafs / brown spans,
 * and blue marks the author's glosses ("أي: ...").
 */
function kindOfClass(className: string): TafsirSegmentKind | null {
  const classes = className.split(/\s+/);
  if (
    classes.includes('green') ||
    classes.includes('brown') ||
    classes.includes('qpc-hafs')
  ) {
    return 'quran';
  }
  if (classes.includes('blue')) return 'note';
  return null;
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const value =
        code[1] === 'x' || code[1] === 'X'
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      return Number.isFinite(value) && value > 0 && value <= 0x10ffff
        ? String.fromCodePoint(value)
        : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

const TAG = /<\s*(\/?)\s*([a-z0-9]+)([^>]*)>/gi;
const PARAGRAPH_BREAK = '\n';

/** Tafsir HTML -> paragraphs of plain and marked segments. */
export function parseTafsirHtml(html: string): TafsirParagraph[] {
  if (!html) return [];

  // Walk the tags, tracking which spans are open, and emit text runs.
  const runs: TafsirSegment[] = [];
  const spanKinds: Array<TafsirSegmentKind | null> = [];
  const currentKind = (): TafsirSegmentKind => {
    for (let i = spanKinds.length - 1; i >= 0; i--) {
      const kind = spanKinds[i];
      if (kind) return kind;
    }
    return 'plain';
  };
  const pushText = (text: string) => {
    if (text) runs.push({ text: decodeEntities(text), kind: currentKind() });
  };

  let last = 0;
  TAG.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TAG.exec(html))) {
    pushText(html.slice(last, match.index));
    last = TAG.lastIndex;
    const closing = match[1] === '/';
    const tag = match[2].toLowerCase();
    if (tag === 'span') {
      if (closing) spanKinds.pop();
      else {
        const cls = /class\s*=\s*"([^"]*)"/i.exec(match[3]);
        spanKinds.push(cls ? kindOfClass(cls[1]) : null);
      }
    } else if (tag === 'br' || tag === 'p' || tag === 'div') {
      runs.push({ text: PARAGRAPH_BREAK, kind: 'plain' });
    }
  }
  pushText(html.slice(last));

  // Split into paragraphs, tidy spaces, merge neighbours of the same kind.
  const paragraphs: TafsirParagraph[] = [];
  let paragraph: TafsirParagraph = [];
  const endParagraph = () => {
    const tidy = tidyParagraph(paragraph);
    if (tidy.length) paragraphs.push(tidy);
    paragraph = [];
  };
  for (const run of runs) {
    const parts = run.text.split(/\r?\n/);
    parts.forEach((part, i) => {
      if (i > 0) endParagraph();
      if (part) paragraph.push({ text: part, kind: run.kind });
    });
  }
  endParagraph();
  return paragraphs;
}

function tidyParagraph(segments: TafsirParagraph): TafsirParagraph {
  const merged: TafsirParagraph = [];
  for (const segment of segments) {
    const prev = merged[merged.length - 1];
    if (prev && prev.kind === segment.kind) prev.text += segment.text;
    else merged.push({ text: segment.text, kind: segment.kind });
  }
  // One space between words, also where two segments meet.
  let endsWithSpace = false;
  for (const segment of merged) {
    segment.text = segment.text.replace(/\s+/g, ' ');
    if (endsWithSpace) segment.text = segment.text.replace(/^ /, '');
    if (segment.text) endsWithSpace = segment.text.endsWith(' ');
  }
  // Trim the paragraph's ends (not the spaces between segments).
  if (merged.length) {
    merged[0].text = merged[0].text.replace(/^\s+/, '');
    const end = merged[merged.length - 1];
    end.text = end.text.replace(/\s+$/, '');
  }
  return merged.filter(s => s.text.length > 0);
}

/** The paragraphs as plain text (for sharing and copying). */
export const tafsirPlainText = (paragraphs: TafsirParagraph[]) =>
  paragraphs.map(p => p.map(s => s.text).join('')).join('\n\n');
