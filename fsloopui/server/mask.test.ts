// The environment viewer's masking (surfaces/env.md → CONTRACT → Masking): a pure function, text in, the text with every
// secret-shaped value turned into «••••••» and their count out. Every value below is planted and fake; the token
// shapes are built by concatenation, so no file of the tree holds one whole.
import { describe, expect, test } from "vitest";
import { MASK, maskSecrets } from "./mask.ts";

const x = (n: number, c = "x") => c.repeat(n);

describe("maskSecrets — assignments by name", () => {
  test.each([
    ["an env line", "API_KEY=abcdefgh1234", "API_KEY=••••••"],
    ["a JSON pair", '{ "apiKey": "abcdefgh1234" }', '{ "apiKey": "••••••" }'],
    ["a YAML line", "password: hunter2hunter2", "password: ••••••"],
    ["a quoted env value", 'GITHUB_TOKEN="abcdefgh1234"', 'GITHUB_TOKEN="••••••"'],
    ["a session id", "session_id = 0123456789ab", "session_id = ••••••"],
    ["a cookie", "cookie: a1b2c3d4e5f6", "cookie: ••••••"],
    ["a private key name", "private-key: zzzzzzzzzzzz", "private-key: ••••••"],
  ])("%s", (_, text, masked) => {
    expect(maskSecrets(text)).toEqual({ text: masked, masked: 1 });
  });

  test.each([
    ["a shell reference", "API_KEY=$API_KEY_FROM_ENV"],
    ["a braced reference", "TOKEN=${SOME_TOKEN_VALUE}"],
    ["process.env", "const token = process.env.GITHUB_TOKEN"],
    ["a placeholder", "password: <your-password-here>"],
    ["a short value", "token: abc123"],
    ["a name that is no secret", "description: a very long description"],
  ])("leaves %s alone", (_, text) => {
    expect(maskSecrets(text)).toEqual({ text, masked: 0 });
  });
});

describe("maskSecrets — token shapes anywhere", () => {
  test.each([
    ["sk-ant", `use sk-ant-api03-${x(40, "A")} here`],
    ["sk-", `key sk-${x(40, "b")} here`],
    ["ghp_", `ghp_${x(36, "c")} here`],
    ["gho_", `gho_${x(36, "d")} here`],
    ["github_pat_", `github_pat_${x(30, "E")}_${x(20, "f")} here`],
    ["xoxb-", `xoxb-${x(12, "1")}-${x(12, "2")}-abcdef here`],
    ["AKIA", `AKIA${x(16, "Q")} here`],
    ["AIza", `AIza${x(35, "g")} here`],
    ["a JWT", `eyJ${x(20, "h")}.eyJ${x(20, "i")}.${x(30, "j")} here`],
    ["a Telegram bot token", `1234567890:${x(35, "k")} here`],
  ])("%s", (_, text) => {
    const out = maskSecrets(text);
    expect(out.masked).toBe(1);
    expect(out.text).toMatch(/^(use |key )?•••••• here$/);
  });

  test("Bearer keeps its word, the token goes", () => {
    expect(maskSecrets(`Authorization header: Bearer ${x(24, "z")}`)).toEqual({ text: "Authorization header: Bearer ••••••", masked: 1 });
  });

  test("a whole PEM private-key block is one mask", () => {
    const pem = ["-----BEGIN RSA PRIVATE KEY-----", x(64, "M"), x(64, "N"), "-----END RSA PRIVATE KEY-----"].join("\n");
    expect(maskSecrets(`before\n${pem}\nafter`)).toEqual({ text: "before\n••••••\nafter", masked: 1 });
  });
});

describe("maskSecrets — SECRET_<NAME>", () => {
  test("any SECRET_ value is masked, however short", () => {
    expect(maskSecrets("SECRET_DEPLOY=abc\nSECRET_X: 12")).toEqual({ text: "SECRET_DEPLOY=••••••\nSECRET_X: ••••••", masked: 2 });
  });
  test("a SECRET_ name alone, in prose, is no value", () => {
    expect(maskSecrets("apix reads SECRET_DEPLOY from the store")).toEqual({ text: "apix reads SECRET_DEPLOY from the store", masked: 0 });
  });
});

describe("maskSecrets — a value never borrowed from the next line", () => {
  test.each([
    ["a YAML key that opens a map", "mcp:\n  api_key: abcd1234efgh5678", "mcp:\n  api_key: ••••••"],
    ["an env key with an empty value", "EMPTY=\nAPI_TOKEN=abcd1234efgh5678", "EMPTY=\nAPI_TOKEN=••••••"],
    ["a YAML oauth token under its host", "github.com:\n    user: someone\n    oauth_token: fakefake9876abcd", "github.com:\n    user: someone\n    oauth_token: ••••••"],
  ])("%s", (_, text, masked) => {
    expect(maskSecrets(text)).toEqual({ text: masked, masked: 1 });
  });
});

describe("maskSecrets — names that only look like secrets", () => {
  test("a package's author is no auth: not masked, not counted", () => {
    const text = '{ "name": "impeccable", "author": "pbakaus/impeccable" }';
    expect(maskSecrets(text)).toEqual({ text, masked: 0 });
  });
  test("an Authorization value still is", () => {
    expect(maskSecrets('"Authorization": "Basic Zm9vYmFyYmF6cXV4"')).toEqual({ text: '"Authorization": "••••••"', masked: 1 });
  });
});

describe("maskSecrets — a long run of word characters", () => {
  test("256 KB of them is answered well within 200 ms", () => {
    // no separator after the run: an unanchored name pattern tries every start in it (32 KB took 4.8 s, runtime-4)
    const text = `${x(256 * 1024, "a")} end`;
    const start = performance.now();
    const out = maskSecrets(text);
    expect(performance.now() - start).toBeLessThan(200);
    expect(out.masked).toBe(0);
  });
});

describe("maskSecrets — the count and the fixed width", () => {
  test("every match counts once and reads the same six dots, whatever its length", () => {
    const out = maskSecrets(`a: ghp_${x(36)}\nb: ghp_${x(80)}\nTOKEN=${x(200)}`);
    expect(out.masked).toBe(3);
    expect(out.text).toBe(`a: ${MASK}\nb: ${MASK}\nTOKEN=${MASK}`);
    expect(MASK).toBe("••••••");
  });
  test("text with no secret is returned as it is", () => {
    const text = "# impeccable\n\nRun `impeccable detect` on a file.\n";
    expect(maskSecrets(text)).toEqual({ text, masked: 0 });
  });
});
