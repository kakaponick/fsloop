import { describe, expect, test } from "vitest";
import { accusative, addSpend, ago, capital, count, duration, mskDateTime, mskTime, NOUNS, ofCount, plural, spendBy, tokens } from "./text.ts";

// Words as a reader counts them: a no-break space binds a grouped number into one.
const words = (s: string) => s.split(/[ \t\n]+/).filter(Boolean).length;
const NOW = "2026-11-16T10:00:00Z"; // 13:00 МСК, 16.11.2026

describe("plural (rules/ui → Copy 3)", () => {
  test("agrees a noun with its number in the three Russian forms", () => {
    expect(count(1, NOUNS.finding)).toBe("1 находка");
    expect(count(3, NOUNS.finding)).toBe("3 находки");
    expect(count(12, NOUNS.finding)).toBe("12 находок");
    expect(count(21, NOUNS.finding)).toBe("21 находка");
    expect(count(111, NOUNS.finding)).toBe("111 находок");
    expect(count(0, NOUNS.unit)).toBe("0 юнитов");
    expect(count(2, NOUNS.unit)).toBe("2 юнита");
    expect(count(97, NOUNS.launch)).toBe("97 запусков агента");
    expect([1, 3, 143].map((n) => count(n, NOUNS.decision))).toEqual(["1 решение", "3 решения", "143 решения"]);
    expect(count(11, NOUNS.decision)).toBe("11 решений");
    expect(plural(24, NOUNS.commit)).toBe("коммита");
  });

  test("groups a number of five digits and more by thousands with a no-break space", () => {
    const s = count(12345, NOUNS.finding);
    expect(s).toBe("12 345 находок");
    expect(words(s)).toBe(2);
    expect(count(8617, NOUNS.finding)).toBe("8617 находок");
  });

  test("p3-review-critic-code#code-10: a noun an action takes after its number is accusative — a feminine noun's «1» form turns, the rest read as counted", () => {
    expect([1, 3, 5, 21, 111].map((n) => `${n} ${accusative(n, NOUNS.finding, "f")}`)).toEqual(["1 находку", "3 находки", "5 находок", "21 находку", "111 находок"]);
    expect([1, 2, 21].map((n) => `${n} ${accusative(n, NOUNS.unit, "m")}`)).toEqual(["1 юнит", "2 юнита", "21 юнит"]);
    // a feminine noun whose «1» form ends in a soft sign keeps it: «1 запись»
    expect(accusative(1, NOUNS.entry, "f")).toBe("запись");
  });

  test("after «из» the noun is genitive: singular after a number ending in 1, plural otherwise (frame-counter-genitive)", () => {
    expect([1, 2, 4, 5, 11, 21, 22, 111].map((n) => ofCount(n, NOUNS.frame))).toEqual([
      "из 1 кадра",
      "из 2 кадров",
      "из 4 кадров",
      "из 5 кадров",
      "из 11 кадров",
      "из 21 кадра",
      "из 22 кадров",
      "из 111 кадров",
    ]);
    expect(ofCount(61, NOUNS.finding)).toBe("из 61 находки");
    expect(words(ofCount(723, NOUNS.finding))).toBe(3);
  });
});

describe("duration (rules/ui → Conventions 10)", () => {
  test("the largest unit from a minute up", () => {
    expect(duration(40_000)).toBe("меньше минуты");
    expect(duration(3 * 60_000)).toBe("3 мин");
    expect(duration((2 * 60 + 5) * 60_000)).toBe("2 ч 05 мин");
    expect(duration(2 * 3_600_000)).toBe("2 ч");
    expect(duration((28 * 60 + 30) * 60_000)).toBe("1 д 4 ч");
    expect(duration(3 * 86_400_000)).toBe("3 д");
  });

  test("a compact face keeps the largest unit only", () => {
    expect(duration((3 * 60 + 25) * 60_000, { compact: true })).toBe("3 ч");
    expect(duration(12 * 60_000, { compact: true })).toBe("12 мин");
    expect(duration(25 * 86_400_000 + 3_600_000, { compact: true })).toBe("25 д");
  });

  test("a negative or missing span reads as no duration", () => {
    expect(duration(null)).toBe("—");
    expect(duration(-5)).toBe("меньше минуты");
  });
});

describe("p3-verdict-critic-code-verdict-2#code-3: one capitalisation (code → No duplication)", () => {
  test("the first letter up, the rest as written — the one rule a sentence's first word takes", () => {
    expect(capital("юнит")).toBe("Юнит");
    expect(capital("находка")).toBe("Находка");
    expect(capital("решение")).toBe("Решение");
    expect(capital("соглашение")).toBe("Соглашение");
    // the rest of the word is kept as written, an id inside it too
    expect(capital("отчёт p1-map-craft")).toBe("Отчёт p1-map-craft");
    expect(capital("Юниты")).toBe("Юниты");
    expect(capital("")).toBe("");
  });
});

describe("Moscow time (rules/ui → Conventions 10)", () => {
  test("today's moment is the time with its zone", () => {
    expect(mskTime("2026-11-16T16:41:00Z", NOW)).toBe("19:41 МСК");
  });

  test("a moment off today's Moscow date carries its date, off this year the year", () => {
    expect(mskTime("2026-11-15T20:40:00Z", NOW)).toBe("15.11 23:40 МСК");
    expect(mskTime("2025-12-31T22:30:00Z", NOW)).toBe("01.01 01:30 МСК");
    expect(mskTime("2025-03-02T08:05:00Z", NOW)).toBe("02.03.2025 11:05 МСК");
  });

  test("the date moves when the conversion crosses midnight", () => {
    // 21:30 UTC on the 15th is 00:30 МСК on the 16th — today.
    expect(mskTime("2026-11-15T21:30:00Z", NOW)).toBe("00:30 МСК");
  });

  test("the full form for a title always has the date", () => {
    expect(mskDateTime("2026-11-16T02:24:15Z")).toBe("16.11.2026 05:24 МСК");
  });

  test("a past moment in a narrow place reads compact", () => {
    expect(ago("2026-11-16T09:55:00Z", NOW)).toBe("5 мин назад");
    expect(ago("2026-11-16T09:59:30Z", NOW)).toBe("меньше минуты назад");
    expect(ago("2026-11-16T06:30:00Z", NOW)).toBe("3 ч назад");
  });
});

describe("tokens of a launch", () => {
  test("a compact total with its noun, the split for a title", () => {
    const t = tokens({ input: 1200, output: 34_567, cacheWrite: 250_000, cacheRead: 1_000_000 });
    expect(t.compact).toBe("1,3 млн токенов");
    expect(t.title).toBe("вход 1200 · выход 34 567 · запись в кэш 250 000 · чтение кэша 1 000 000");
    expect(words(t.compact)).toBe(3);
  });

  test("thousands and small totals", () => {
    expect(tokens({ input: 12_400, output: 0, cacheWrite: 0, cacheRead: 0 }).compact).toBe("12 тыс. токенов");
    expect(tokens({ input: 2, output: 1, cacheWrite: 0, cacheRead: 0 }).compact).toBe("3 токена");
  });

  test("p4-review-critic-craft-3#craft-37: a total of a billion and more steps up to «млрд», to two decimals", () => {
    // tga a098a7d4's implementers: 1 164,4 million tokens over the run
    const t = tokens({ input: 0, output: 0, cacheWrite: 0, cacheRead: 1_164_400_000 });
    expect([t.compact, t.number]).toEqual(["1,16 млрд токенов", "1,16 млрд"]);
    expect(words(t.compact)).toBe(3);
    expect(tokens({ input: 0, output: 0, cacheWrite: 0, cacheRead: 2_000_000_000 }).number).toBe("2 млрд");
    // a total that rounds to a thousand million is a billion, never «1000 млн»
    expect(tokens({ input: 0, output: 0, cacheWrite: 0, cacheRead: 999_970_000 }).number).toBe("1 млрд");
    expect(tokens({ input: 0, output: 0, cacheWrite: 0, cacheRead: 999_900_000 }).number).toBe("999,9 млн");
  });

  test("p2-assess-critic-improve#improve-8 (5): a column under «Токены» reads the compact number alone — the noun is the header's", () => {
    const t = tokens({ input: 1200, output: 34_567, cacheWrite: 250_000, cacheRead: 1_000_000 });
    expect(t.number).toBe("1,3 млн");
    expect(words(t.number)).toBe(2);
    expect(tokens({ input: 12_400, output: 0, cacheWrite: 0, cacheRead: 0 }).number).toBe("12 тыс.");
    expect(tokens({ input: 2, output: 1, cacheWrite: 0, cacheRead: 0 }).number).toBe("3");
  });
});

describe("tokens summed (u6-shape cand-1)", () => {
  test("two spends add field by field", () => {
    expect(addSpend({ input: 1, output: 2, cacheWrite: 3, cacheRead: 4 }, { input: 10, output: 20, cacheWrite: 30, cacheRead: 40 })).toEqual({ input: 11, output: 22, cacheWrite: 33, cacheRead: 44 });
  });

  test("by a key, in the order the keys first appear; a launch with no spend counts with none", () => {
    const launches = [
      { stage: "p1-map", spend: { input: 1, output: 2, cacheWrite: 3, cacheRead: 4 } },
      { stage: "p1-review", spend: { input: 100, output: 0, cacheWrite: 0, cacheRead: 0 } },
      { stage: "p1-map", spend: { input: 10, output: 20, cacheWrite: 30, cacheRead: 40 } },
      { stage: "p1-review", spend: null },
    ];
    expect(spendBy(launches, (l) => l.stage, (l) => l.spend)).toEqual([
      { key: "p1-map", launches: 2, spend: { input: 11, output: 22, cacheWrite: 33, cacheRead: 44 } },
      { key: "p1-review", launches: 2, spend: { input: 100, output: 0, cacheWrite: 0, cacheRead: 0 } },
    ]);
  });
});
