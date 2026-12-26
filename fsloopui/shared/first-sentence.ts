// The first sentence of running text, for a one-line row (code → No duplication): the one rule, read by the server for
// a finding's summary and by the client for a list's line of running text. A sentence that opens a list never ends on
// its colon: it runs through the list's first item, or — with no list on record — drops the colon.

/** A list mark that opens a line of running text («- », «1. »). */
export const LIST_MARK = /^\s*(?:[-*•]|\d+[.)])\s+/;
/** Where a paragraph ends: a blank line, or the first item of a list under it. */
const PARAGRAPH_END = /\n\s*\n|\n(?=\s*(?:[-*•]|\d+[.)])\s)/;
/** A stop before a capital, a quote, code, a parenthesis or a number, or at the end. */
const STOP = /[.!?…](?=\s+[«"(`\p{Lu}\d]|$)/gu;
/** The number that marks an inline list's item («…: 1. The list…»): its dot ends no sentence. */
const ITEM_NUMBER = /(?:^|[:;.]\s)\d{1,2}$/;
const OPENS_LIST = /\s*:$/;
/** The colon of a list an older run's record joined on one line: «…, card):; the edge mark…». */
const JOINED_LIST = /:;(?=\s|$)/g;
/** A sentence shorter than this names too little: the line runs on to the next stop. */
const SHORT = 40;

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();

/** The colon rule alone: a joined list's «:;» reads «:», a colon that closes the text goes — so a whole text compares
 * with the sentence cut from it (finding/article.tsx). */
export const plainColons = (text: string): string => text.replace(JOINED_LIST, ":").replace(OPENS_LIST, "");

/** The text with every code span and «quote» blanked at its own length: a stop inside one ends no sentence. */
function blanked(text: string): string {
  const blank = (span: string) => "Q".padEnd(span.length, "x");
  let out = text.replace(/`[^`]*`/g, blank);
  for (let before = ""; before !== out; ) {
    before = out;
    out = out.replace(/«[^«»]*»/g, blank);
  }
  return out;
}

/** `text` up to its first stop past `from`. */
function toStop(text: string, from: number): string {
  for (const m of blanked(text).matchAll(STOP)) if (m.index + 1 >= from && !ITEM_NUMBER.test(text.slice(0, m.index))) return text.slice(0, m.index + 1);
  return text;
}

/** The first sentence of running text on one line, its code marks kept. */
export function firstSentence(text: string): string {
  const body = text.replace(/\r\n/g, "\n").replace(JOINED_LIST, ":").replace(LIST_MARK, "").trim();
  const end = PARAGRAPH_END.exec(body);
  const lead = oneLine(end ? body.slice(0, end.index) : body);
  const sentence = toStop(lead, SHORT);
  if (!OPENS_LIST.test(sentence)) return sentence;
  const rest = end ? body.slice(end.index).trimStart() : "";
  if (!LIST_MARK.test(rest)) return sentence.replace(OPENS_LIST, "");
  const item = rest.replace(LIST_MARK, "");
  const next = PARAGRAPH_END.exec(item);
  const line = `${sentence} ${oneLine(next ? item.slice(0, next.index) : item)}`;
  return toStop(line, Math.max(SHORT, sentence.length + 1)).replace(OPENS_LIST, "");
}
