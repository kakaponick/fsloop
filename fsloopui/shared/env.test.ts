// The environment's one state map (surfaces/env.md → STATUS; rules/ui → Conventions 1) and the rules every surface of
// it reads: the worst state over places, the foot row's attention fact, a dependency's compact line and where `/env`
// with no address leads. Expected words are written out here, from the surface's own text.
import { describe, expect, test } from "vitest";
import { attention, depLine, DEPS, DIR_MAX, ENV_STATE, envHome, statusFold, TEXT_MAX, waits, worstState, type EnvDep } from "./env.ts";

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
  test("p1-assess-craft-env#craft-1: a hook whose script is gone is amber «сбой» — its own word, never «устарел», the word for a newer version — and its full form says what fails", () => {
    expect(ENV_STATE.scriptMissing).toMatchObject({ compact: "сбой", tone: "warning", rank: 2 });
    expect(ENV_STATE.scriptMissing.compact).not.toBe(ENV_STATE.outdated.compact);
    expect(ENV_STATE.scriptMissing.full).toBe("сбой — скрипта нет на месте, и на своих событиях хук завершается ошибкой");
    expect(depLine({ state: "scriptMissing", version: null, cause: "1 скрипт не найден" })).toBe("сбой · 1 скрипт не найден");
  });
  test("u29: no hook in any settings file is amber «нет ни одного», reading with «Хуки настроек», and says what is left unprotected", () => {
    expect(ENV_STATE.noHooks).toMatchObject({ compact: "нет ни одного", tone: "warning", rank: 2, full: "нет ни одного — сессии входа, которые сохранили прогоны, ничто не защищает" });
    expect(waits("noHooks")).toBe(true);
  });
  test("f52: a part whose projects keep a copy of their own is amber «задвоен» — never «устарел», which says a comparison found something newer", () => {
    expect(ENV_STATE.doubled).toMatchObject({ compact: "задвоен", tone: "warning", rank: 2, full: "задвоен — в проекте лежит ещё одна копия" });
    expect(ENV_STATE.doubled.meaning).toBe("Работает, но в проекте лежит ещё одна копия, а она там не нужна.");
    expect(waits("doubled")).toBe(true);
    expect(worstState(["installed", "doubled"])).toBe("doubled");
    expect(worstState(["doubled", "broken"])).toBe("broken");
    // «устарел» keeps what is compared: the release's version, and a project's copy against the account's
    expect(ENV_STATE.outdated.meaning).toBe("Работает, но вышла версия новее или копия в проекте старше копии в папке аккаунта.");
  });
  test("p4-review-critic-runtime#runtime-1: hooks whose script no command names are «не проверены» — neutral: nothing is asked, and nothing says they are in place", () => {
    expect(ENV_STATE.scriptless).toMatchObject({ compact: "не проверены", tone: "neutral", full: "не проверены — fsloopUI проверяет только хуки, в команде которых есть путь к файлу скрипта" });
    expect(waits("scriptless")).toBe(false);
    expect(statusFold([dep("fsloop", "broken"), dep("impeccable", "installed"), dep("ui-sdk", "installed"), dep("hooks", "scriptless")])).toEqual(["impeccable", "ui-sdk"]);
    expect(depLine({ state: "scriptless", version: null, cause: "13 хуков без пути к файлу скрипта" })).toBe("не проверены · 13 хуков без пути к файлу скрипта");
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

describe("attention — the sidebar foot row's dot and fact; p1-assess-craft-shell#craft-4: the number goes with its noun", () => {
  test("two amber rows: an amber dot and «2 проблемы»", () => {
    const deps = [dep("fsloop", "installed"), dep("impeccable", "outdated"), dep("ai-socket", "optional"), dep("hooks", "scriptMissing")];
    expect(attention(deps)).toEqual({ count: 2, tone: "warning", text: "2 проблемы" });
  });
  test("one red row wins the tone: «1 проблема»", () => {
    expect(attention([dep("impeccable", "outdated"), dep("fsloop", "broken")])).toEqual({ count: 2, tone: "danger", text: "2 проблемы" });
    expect(attention([dep("fsloop", "missing")])).toEqual({ count: 1, tone: "danger", text: "1 проблема" });
  });
  test("everything in place, or only an optional one absent: no dot, no fact", () => {
    expect(attention([dep("fsloop", "installed"), dep("ai-socket", "optional")])).toEqual({ count: 0, tone: null, text: "" });
  });
  test("five rows, the widest: «5 проблем», two words", () => {
    const text = attention(["fsloop", "impeccable", "mattpocock-skills", "ui-sdk", "hooks"].map((id) => dep(id as EnvDep["id"], "broken"))).text;
    expect(text).toBe("5 проблем");
    expect(text.split(/\s+/)).toHaveLength(2);
  });
});

describe("statusFold — p1-assess-craft-env#cand-5: while a row waits, the rows «установлен» fold into one line", () => {
  test("the measured machine: impeccable and the hooks wait, the other four fold, in the rows' order", () => {
    const deps = [dep("fsloop", "installed"), dep("impeccable", "outdated"), dep("mattpocock-skills", "installed"), dep("ui-sdk", "installed"), dep("ai-socket", "installed"), dep("hooks", "scriptMissing")];
    expect(statusFold(deps)).toEqual(["fsloop", "mattpocock-skills", "ui-sdk", "ai-socket"]);
  });
  test("nothing waits: every row stands; an optional one absent neither waits nor folds", () => {
    expect(statusFold([dep("fsloop", "installed"), dep("impeccable", "installed"), dep("ai-socket", "optional")])).toEqual([]);
    expect(statusFold([dep("fsloop", "installed"), dep("impeccable", "installed"), dep("ai-socket", "optional"), dep("hooks", "broken")])).toEqual(["fsloop", "impeccable"]);
  });
  test("one row «установлен» is no fold: it stands as itself", () => {
    expect(statusFold([dep("fsloop", "installed"), dep("impeccable", "outdated"), dep("hooks", "broken")])).toEqual([]);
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
