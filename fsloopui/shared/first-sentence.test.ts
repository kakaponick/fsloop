import { describe, expect, test } from "vitest";
import { firstSentence, plainColons } from "./first-sentence.ts";

describe("the first sentence of running text, for a one-line row", () => {
  test("ends at its stop before the next sentence, on one line, its code marks kept", () => {
    expect(firstSentence("The page reads only `data` from `creatorStateQuery`\nand never `isError`. The retry is dead.")).toBe("The page reads only `data` from `creatorStateQuery` and never `isError`.");
    expect(firstSentence("Нужна ли пагинация на экране с 20 строками? Нет, 20 строк видны сразу.")).toBe("Нужна ли пагинация на экране с 20 строками?");
    // a dot inside a file name, a number or an abbreviation ends nothing
    expect(firstSentence("The type in src/web/page.tsx:17 is 12.5 px, i.e. below the floor of the body text")).toBe("The type in src/web/page.tsx:17 is 12.5 px, i.e. below the floor of the body text");
  });

  test("a stop inside a quote or a code span ends nothing", () => {
    expect(firstSentence("Before any report arrives, the status bar reads «0 крит. 0 вним. 0 в норме», which looks like an all-clear. Say so.")).toBe(
      "Before any report arrives, the status bar reads «0 крит. 0 вним. 0 в норме», which looks like an all-clear.",
    );
    expect(firstSentence("The table is `outline-none` with `tabIndex={tabStop.container ? 0 : undefined}` on its root. Fix it.")).toBe("The table is `outline-none` with `tabIndex={tabStop.container ? 0 : undefined}` on its root.");
  });

  test("a sentence too short to name the matter runs on to the next stop", () => {
    expect(firstSentence("Rules: ux 2. «Показано 100 из 200» names no noun in the status bar. Fix it.")).toBe("Rules: ux 2. «Показано 100 из 200» names no noun in the status bar.");
  });

  test("a sentence that opens a list runs through the list's first item", () => {
    expect(firstSentence("The background strip has four problems:\n- It is role-blind. The cap is never read.\n- It says «не запущен».")).toBe("The background strip has four problems: It is role-blind.");
    expect(firstSentence("The background strip has four problems:\n\n1. It is blind to the role whose worker died while cron is alive.\n2. It says «не запущен».")).toBe(
      "The background strip has four problems: It is blind to the role whose worker died while cron is alive.",
    );
    // the list written on the line itself (tga/a098a7d4, p1-map-craft-settings-schedules)
    expect(firstSentence("Problems: (1) On /settings/schedules the strip and the header fact say the same words. (2) Neither says since when.")).toBe("Problems: (1) On /settings/schedules the strip and the header fact say the same words.");
    expect(firstSentence("Three gaps in the palette of commands: 1. The list has no name for a screen reader. 2. Escape closes the page.")).toBe("Three gaps in the palette of commands: 1. The list has no name for a screen reader.");
  });

  test("a colon with no list after it goes: the line promises nothing it does not hold", () => {
    // tga/a098a7d4: the record keeps the lead-in and not the list under it
    expect(firstSentence("The background strip has four problems:")).toBe("The background strip has four problems");
  });

  test("p4-review-critic-code#code-3: a list an older record joined on one line («…, card):; the edge mark…») loses the «;» after its colon, for the server's summary and the client's line alike", () => {
    // 00558d48's convention 14, as an older block parser joined its list
    expect(firstSentence("u2 owns both, for every list (table row, rail item, journal entry, card):; the edge mark (a changed row) is neutral. The target is pencil.")).toBe(
      "u2 owns both, for every list (table row, rail item, journal entry, card): the edge mark (a changed row) is neutral.",
    );
    // the record keeps the joined lead-in and nothing after it
    expect(firstSentence("Every list of the run, whatever it holds (row, card):;")).toBe("Every list of the run, whatever it holds (row, card)");
  });

  test("p4-review-critic-code#code-3: the colon rule alone, for a text compared with a summary", () => {
    expect(plainColons("Every list of the run (row, card):; the edge mark, then:")).toBe("Every list of the run (row, card): the edge mark, then");
    expect(plainColons("The bar reads «0 крит.»: nothing waits.")).toBe("The bar reads «0 крит.»: nothing waits.");
  });

  test("a list mark that opens the text goes; an empty text stays empty", () => {
    expect(firstSentence("- One noun per fact on every surface of the run.\n- Two.")).toBe("One noun per fact on every surface of the run.");
    expect(firstSentence("")).toBe("");
  });
});
