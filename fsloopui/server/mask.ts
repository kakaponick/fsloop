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

/** «Basic <base64>»: the word stays, the credentials go. A base64 of «user:password» holds a digit, «+», «/» or «=»; a
 * word of prose after «Basic» holds none, so it stays. */
const BASIC = /\b(Basic\s+)(?=[A-Za-z]*[0-9+/=])[A-Za-z0-9+/]{8,}={0,2}(?![\w+/=])/g;

/** «Authorization: Basic <base64>», any case: after the header word the credentials go whatever their characters — a
 * letters-only base64 holds none of the marks BASIC looks for (improve-16). */
const AUTH_BASIC = /\b(Authorization\s*:\s*Basic\s+)[A-Za-z0-9+/]+={0,2}/gi;

/** `scheme://user:password@host`: the user stays, the password goes. Tried only where «://» stands. */
const URL_PASSWORD = /(:\/\/[^\s:@/]+:)([^\s@/]+)(?=@)/g;

/** A name that holds a secret. `auth` is any auth but an author's: `authorization` still is one. */
const SECRET_NAME = /secret|token|passw|pwd|api[-_]?key|auth(?!or(?!i[sz]ation))|bearer|cookie|credential|private[-_]?key|session[-_]?id/i;

/** `NAME=value`, `"name": "value"`, `name: value`, `--name=value`, `-Dname=value`: a flag's dashes, the name, the
 * separator, then a quoted or a bare value — all on one line, so a key with an empty value never takes the next line as
 * its value. The dashes and the name start where no name character stands before them, so a long run of them is tried
 * once, not from each of its characters. */
const ASSIGNMENT = /(?<![\w.-])(-*)(["']?)([A-Za-z_][\w.-]*)\2([ \t]*[:=][ \t]*)(?:"([^"\n]*)"|'([^'\n]*)'|([^\s,;'"]+))/g;

/** A value that names another value and holds none: `$X`, `${X}`, `process.env.X`, `<…>`. */
const isReference = (value: string) => /^\$\{?\w+\}?$/.test(value) || /^process\.env\.\w+$/.test(value) || /^<[^>]*>$/.test(value);

export interface Masked {
  text: string;
  /** How many values were masked. */
  masked: number;
}

/** `input` masked, up to `limit` characters of it: a secret the limit cuts is shown whole, as its mask, so no prefix of
 * it leaves; a secret past the limit is neither shown nor counted. The caller passes more text than it shows, so a
 * secret that crosses its cap is still seen whole. */
export function maskSecrets(input: string, limit = input.length): Masked {
  let masked = 0;
  let text = input;
  let cut = limit;
  /** One pass of `re`; `swap` gives a match's replacement, or null to keep it. The cut moves with the text. */
  const pass = (re: RegExp, swap: (m: (string | undefined)[]) => string | null) => {
    let delta = 0;
    let crossing: number | null = null;
    text = text.replace(re, (...args: unknown[]) => {
      const at = args[args.length - 2] as number;
      const m = args.slice(0, args.length - 2) as (string | undefined)[];
      const whole = m[0] as string;
      const next = swap(m);
      if (next === null) return whole;
      if (at < cut) masked++;
      if (at + whole.length <= cut) delta += next.length - whole.length;
      else if (at < cut) crossing = at + delta + next.length;
      return next;
    });
    cut = crossing ?? cut + delta;
  };
  for (const shape of SHAPES) pass(shape, () => MASK);
  pass(BEARER, (m) => `${m[1]}${MASK}`);
  pass(URL_PASSWORD, (m) => (isReference(m[2] ?? "") ? null : `${m[1]}${MASK}`));
  pass(ASSIGNMENT, ([, dashes, quote, name, sep, dq, sq, bare]) => {
    const value = dq ?? sq ?? bare ?? "";
    if (value === MASK || isReference(value.trim())) return null;
    // a SECRET_<NAME> value is the apix guard's, however short; any other name needs a literal of 8 non-space characters
    const guarded = /^SECRET_\w+$/.test(name ?? "") ? value.trim() !== "" : SECRET_NAME.test(name ?? "") && value.replace(/\s/g, "").length >= 8;
    if (!guarded) return null;
    const wrap = dq !== undefined ? '"' : sq !== undefined ? "'" : "";
    return `${dashes}${quote}${name}${quote}${sep}${wrap}${MASK}${wrap}`;
  });
  // after the assignments: «"Authorization": "Basic …"» is one value there, masked whole
  pass(AUTH_BASIC, (m) => `${m[1]}${MASK}`);
  pass(BASIC, (m) => `${m[1]}${MASK}`);
  return { text: text.slice(0, cut), masked };
}
