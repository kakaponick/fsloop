// The environment's one state map (surfaces/env.md → STATUS; rules/ui → Conventions 1) and the rules every surface of
// it reads: the worst state over places, the foot row's attention fact, a dependency's compact line and where `/env`
// with no address leads. Expected words are written out here, from the surface's own text.
import { describe, expect, test } from "vitest";
import { attention, depLine, DEPS, DIR_MAX, ENV_STATE, envHome, TEXT_MAX, waits, worstState, type EnvDep } from "./env.ts";

const dep = (id: EnvDep["id"], state: EnvDep["state"], over: Partial<EnvDep> = {}): EnvDep => ({ id, state, version: null, cause: null, step: null, recordedIn: null, at: `user:skills/${id}`, places: [], checks: [], ...over });

describe("waits — the one rule of a state that waits on the operator (p1-review-critic-code-2#code-23)", () => {
  test.each([
    ["broken", true],
    ["missing", true],
    ["scriptMissing", true],
    ["outdated", true],
    ["optional", false],
    ["installed", false],
  ] as const)("%s → %s", (state, expected) => {
    expect(waits(state)).toBe(expected);
  });
});

describe("ENV_STATE", () => {
  test("each state's word, tone and rank, worst first", () => {
    expect(ENV_STATE.broken).toMatchObject({ compact: "сломан", tone: "danger", rank: 0 });
    expect(ENV_STATE.missing).toMatchObject({ compact: "не установлен", tone: "danger", rank: 1 });
    expect(ENV_STATE.outdated).toMatchObject({ compact: "устарел", tone: "warning", rank: 2 });
    expect(ENV_STATE.optional).toMatchObject({ compact: "не установлен", tone: "neutral", rank: 3 });
    expect(ENV_STATE.installed).toMatchObject({ compact: "установлен", tone: "success", rank: 4 });
    expect(ENV_STATE.optional.full).toBe("не установлен — необязателен: fsloop обходится без него");
  });
  test("a hook whose script is gone: amber «устарел», and its full form says what fails — not that it works", () => {
    expect(ENV_STATE.scriptMissing).toMatchObject({ compact: "устарел", tone: "warning", rank: 2 });
    expect(ENV_STATE.scriptMissing.full).toBe("устарел — скрипта нет на месте, и на своих событиях хук завершается ошибкой");
  });
  test("the limits the server reads under and the page states: 256 KB of a file, 500 entries of a folder", () => {
    expect([TEXT_MAX, DIR_MAX]).toEqual([262_144, 500]);
  });
  test("the six rows in their fixed order, with their names", () => {
    expect(DEPS.map((d) => [d.id, d.label])).toEqual([
      ["fsloop", "fsloop"],
      ["impeccable", "impeccable"],
      ["mattpocock-skills", "mattpocock-skills"],
      ["ui-sdk", "ui-sdk"],
      ["ai-socket", "ai-socket"],
      ["hooks", "Хуки настроек"],
    ]);
  });
});

describe("worstState — the row's state is the worst over its places", () => {
  test.each([
    [["installed", "outdated", "installed"], "outdated"],
    [["outdated", "broken"], "broken"],
    [["missing", "outdated"], "missing"],
    [["installed"], "installed"],
  ] as const)("%j → %s", (states, worst) => {
    expect(worstState(states)).toBe(worst);
  });
  test("no place at all reads «не установлен»", () => {
    expect(worstState([])).toBe("missing");
  });
});

describe("attention — the sidebar foot row's dot and fact", () => {
  test("two amber rows: an amber dot and «2 требуют внимания»", () => {
    const deps = [dep("fsloop", "installed"), dep("impeccable", "outdated"), dep("ai-socket", "optional"), dep("hooks", "outdated")];
    expect(attention(deps)).toEqual({ count: 2, tone: "warning", text: "2 требуют внимания" });
  });
  test("one red row wins the tone: «1 требует внимания»", () => {
    expect(attention([dep("impeccable", "outdated"), dep("fsloop", "broken")])).toEqual({ count: 2, tone: "danger", text: "2 требуют внимания" });
    expect(attention([dep("fsloop", "missing")])).toEqual({ count: 1, tone: "danger", text: "1 требует внимания" });
  });
  test("everything in place, or only an optional one absent: no dot, no fact", () => {
    expect(attention([dep("fsloop", "installed"), dep("ai-socket", "optional")])).toEqual({ count: 0, tone: null, text: "" });
  });
  test("five rows: «5 требуют внимания»", () => {
    expect(attention(["fsloop", "impeccable", "mattpocock-skills", "ui-sdk", "hooks"].map((id) => dep(id as EnvDep["id"], "broken"))).text).toBe("5 требуют внимания");
  });
});

describe("depLine — the compact «state · version · cause»", () => {
  test("the widest real row", () => {
    const line = depLine(dep("impeccable", "outdated", { version: "скил 4.7.0, вышла 4.10.0", cause: "в 4 проектах своя копия, движок 0.1.14" }));
    expect(line).toBe("устарел · скил 4.7.0, вышла 4.10.0 · в 4 проектах своя копия, движок 0.1.14");
    expect(line.split(/\s+/)).toHaveLength(14);
  });
  test("a row with neither version nor cause is its word", () => {
    expect(depLine(dep("fsloop", "installed"))).toBe("установлен");
  });
});

describe("envHome — where /env with no address leads", () => {
  test("the first dependency that is not «установлен», in the rows' order", () => {
    const deps = [dep("fsloop", "installed"), dep("impeccable", "outdated"), dep("hooks", "outdated", { at: "hooks" })];
    expect(envHome(deps)).toBe("user:skills/impeccable");
  });
  test("an optional one absent does not lead", () => {
    expect(envHome([dep("fsloop", "installed"), dep("ai-socket", "optional", { at: null }), dep("hooks", "outdated", { at: "hooks" })])).toBe("hooks");
  });
  test("all in place: fsloop's own copy", () => {
    expect(envHome([dep("fsloop", "installed", { at: "user:skills/fsloop" }), dep("impeccable", "installed")])).toBe("user:skills/fsloop");
  });
  test("nothing with an address: none", () => {
    expect(envHome([dep("fsloop", "missing", { at: null })])).toBeNull();
  });
});
