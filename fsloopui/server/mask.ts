// The environment viewer's second defence (surfaces/env.md → CONTRACT → Masking): before a file's text leaves the
// server, every value shaped like a secret becomes «••••••» — six dots whatever its length, so the length is not
// leaked — and is counted. Patterns only: the viewer never reads the secret store, so it cannot match a stored value by
// equality; the denylist in env.ts is the first defence.

export const MASK = "••••••";

/** Token shapes, masked wherever they stand. The PEM block first: it spans lines. */
const SHAPES: readonly RegExp[] = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
  /\bsk-ant-[\w-]{20,}/g,
  /\bsk-[A-Za-z0-9]{32,}/g,
  /\bgh[pousr]_[A-Za-z0-9]{36,}/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/g,
  /\bxox[abpr]-[A-Za-z0-9-]{10,}/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bAIza[0-9A-Za-z_-]{35}/g,
  /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/g,
  /\b\d{8,10}:[\w-]{35}\b/g,
];

/** «Bearer <token>»: the word stays, the token goes. */
const BEARER = /\b(Bearer\s+)[A-Za-z0-9._~+/=-]{20,}/g;

/** A name that holds a secret. `auth` is any auth but an author's: `authorization` still is one. */
const SECRET_NAME = /secret|token|passw|pwd|api[-_]?key|auth(?!or(?!i[sz]ation))|bearer|cookie|credential|private[-_]?key|session[-_]?id/i;

/** `NAME=value`, `"name": "value"`, `name: value`: the name, the separator, then a quoted or a bare value — all on one
 * line, so a key with an empty value never takes the next line as its value. The name starts where no name character
 * stands before it, so a long run of them is tried once, not from each of its characters. */
const ASSIGNMENT = /(?<![\w.-])(["']?)([A-Za-z_][\w.-]*)\1([ \t]*[:=][ \t]*)(?:"([^"\n]*)"|'([^'\n]*)'|([^\s,;'"]+))/g;

/** A value that names another value and holds none: `$X`, `${X}`, `process.env.X`, `<…>`. */
const isReference = (value: string) => /^\$\{?\w+\}?$/.test(value) || /^process\.env\.\w+$/.test(value) || /^<[^>]*>$/.test(value);

export interface Masked {
  text: string;
  /** How many values were masked. */
  masked: number;
}

export function maskSecrets(input: string): Masked {
  let masked = 0;
  let text = input;
  for (const shape of SHAPES)
    text = text.replace(shape, () => {
      masked++;
      return MASK;
    });
  text = text.replace(BEARER, (_, word: string) => {
    masked++;
    return `${word}${MASK}`;
  });
  text = text.replace(ASSIGNMENT, (whole, quote: string, name: string, sep: string, dq?: string, sq?: string, bare?: string) => {
    const value = dq ?? sq ?? bare ?? "";
    if (value === MASK || isReference(value.trim())) return whole;
    // a SECRET_<NAME> value is the apix guard's, however short; any other name needs a literal of 8 non-space characters
    const guarded = /^SECRET_\w+$/.test(name) ? value.trim() !== "" : SECRET_NAME.test(name) && value.replace(/\s/g, "").length >= 8;
    if (!guarded) return whole;
    masked++;
    const wrap = dq !== undefined ? '"' : sq !== undefined ? "'" : "";
    return `${quote}${name}${quote}${sep}${wrap}${MASK}${wrap}`;
  });
  return { text, masked };
}
