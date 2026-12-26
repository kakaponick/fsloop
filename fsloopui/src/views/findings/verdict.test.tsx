// @vitest-environment jsdom
// Done-criterion 1 (rules/ui → Conventions 6; ux 6): the user's verdict from the detail and from «Оценить…» on a
// selection of 12 with one note — shown at once, written to human.jsonl through u1's handler, kept on a re-read; a
// failing write reverts the rows, keeps the note and raises «Оценка не сохранилась» with «Повторить»; a later
// verdict replaces the earlier one.
import "../../ui/test-setup.ts";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, describe, expect, test } from "vitest";
import { criticReport, lines } from "../../../fixtures/make.ts";
import { readRun } from "../../../server/run.ts";
import { appendVerdicts } from "../../../server/verdict.ts";
import type { Verdict } from "../../../shared/states.ts";
import { runPath } from "../../app/routes.ts";
import { clearedText, DIALOG_PROMPT, failedCause, NOTE_SAVE, NOTE_UNSAVED, NOTE_UNSAVED_FIRST, ratedText, SAVE_FAILED, SECTION, verdictLine, verdictTitle, verdictValue } from "@/finding";
import { shortIds } from "@/finding/cells.tsx";
import { rateSelectedText } from "@/finding/words.ts";
import { FINDINGS_TABLE } from "@/finding/facets.ts";
import { tableKey } from "@/table/view-state.ts";
import { FIELD, writePref } from "@/ui";
import { applyStylesheet } from "../../app/layout-testing.ts";
import { findingsApp, keyOf, MIN, NOW, renderFindings } from "./testing.tsx";
import { allRatedLine, VERDICT_KEY_HINT } from "./verdict.tsx";

// A live fixture run whose second critic of the map reported 14 findings: one page holds every row, and a
// selection of 12 fits it (the 723-finding run is view.test.tsx's).
const N = 24;
const KEY = keyOf(N);
const app = findingsApp([N]);
app.fx.write(N, "reports/p1-map-craft-schedules.md", criticReport({ lens: "craft assess", findings: Array.from({ length: 14 }, (_, k) => lines.craft(k + 1, "schedules", null)) }), NOW - MIN);
const TOTAL = readRun(app.fx.dirOf(N)).findings.length;
afterAll(() => app.close());

const AT = new Date(NOW).toISOString();
const bodyRows = () => [...document.querySelectorAll<HTMLTableRowElement>("tr[data-row-id]")];
const row = (id: string) => bodyRows().find((r) => r.dataset.rowId === id) as HTMLTableRowElement;
const detail = (id: string) => [...document.querySelectorAll<HTMLElement>("tr[data-detail-for]")].find((r) => r.dataset.detailFor === id) as HTMLElement;
const loaded = (count = TOTAL) => waitFor(() => expect(bodyRows()).toHaveLength(count), { timeout: 4000 });
/** A page of `size` rows: a walk that needs only the first rows renders only them on each of its re-renders (p1 code-1). */
const pageOf = (size: number) => writePref(tableKey(FINDINGS_TABLE), { pageSize: size });
/** Writes a note as one paste: the field, not the keystrokes, is under test. */
const writeNote = async (user: ReturnType<typeof userEvent.setup>, scope: HTMLElement, text: string) => {
  await user.click(within(scope).getByLabelText("Заметка к оценке"));
  await user.paste(text);
};
/** The verdict on the row: the operator's square beside the severity, its words for a screen reader — «Оценка» waits in
 * the columns menu (craft-1); «—» while the row has none. */
const verdictOf = (id: string) => row(id).querySelector("td[data-col=severity] [data-slot=verdict-mark]")?.textContent ?? "—";
const linesOf = (id: string) => app.human(N).filter((l) => l.finding === id);
/** A case's own setup (p3-review-critic-code#code-19): finding `id` holds `verdict` with `note`, written to human.jsonl
 * as the server writes it, and the view's run re-reads it — no case inherits a row's state from another. */
async function holds(view: ReturnType<typeof renderFindings>, id: string, verdict: Verdict, note: string | null = null) {
  appendVerdicts(app.fx.dirOf(N), { findings: [id], verdict, note }, AT);
  app.fx.app.pulse();
  app.fx.app.pulse();
  await waitFor(() => {
    const s = view.store.getSnapshot().runs[KEY];
    const v = s?.status === "ready" ? s.run.findings.find((f) => f.id === id)?.verdict : null;
    expect([v?.verdict, v?.note]).toEqual([verdict, note]);
  });
}

describe("the verdict's words", () => {
  test("the saved line, the dialog's title, the failure's cause", () => {
    expect(verdictLine({ verdict: "agree", at: AT }, NOW)).toBe("Ваша оценка: согласен · 19:41 МСК");
    expect(verdictLine({ verdict: "wrong-severity", at: "2026-11-15T20:00:00Z" }, NOW)).toBe("Ваша оценка: не та серьёзность · 15.11 23:00 МСК");
    expect(verdictLine({ verdict: "false-positive", at: null }, NOW)).toBe("Ваша оценка: ложная находка");
    expect(verdictTitle(Array.from({ length: 12 }, (_, i) => `f${i}`))).toBe("Оценка для 12 находок");
    expect(verdictTitle(Array.from({ length: 21 }, (_, i) => `f${i}`))).toBe("Оценка для 21 находки");
    expect(verdictTitle(["p1-review-critic-craft#craft-12"])).toBe("Оценка находки p1-review-critic-craft#craft-12");
    expect(failedCause("Оценка не сохранилась: EACCES: permission denied")).toBe("EACCES: permission denied");
    expect(failedCause("")).toBe("сервер не ответил");
    expect(TOTAL).toBe(18);
  });

  test("p3-review-critic-craft-2 (f35, the coordinator's judge-1): what a screen reader hears when a verdict is cleared — on one finding, on a selection", () => {
    expect(clearedText(1)).toBe("Оценка снята");
    expect(clearedText(12)).toBe("Оценка снята с 12 находок");
    expect(clearedText(21)).toBe("Оценка снята с 21 находки");
    expect(clearedText(12).split(" ")).toHaveLength(5);
  });

  test("p4-review-critic-craft-3#craft-6: the status bar's control over the selected findings, the noun in the accusative", () => {
    expect(rateSelectedText(1)).toBe("Оценить 1 находку");
    expect(rateSelectedText(21)).toBe("Оценить 21 находку");
    expect(rateSelectedText(12)).toBe("Оценить 12 находок");
    expect(rateSelectedText(1054)).toBe("Оценить 1054 находки");
    expect(rateSelectedText(1054).split(" ")).toHaveLength(3);
  });

  test("p3-review-critic-craft#craft-4: the line of the list's last finding rated by a key — its value and time first, then the list's words", () => {
    expect(allRatedLine({ verdict: "wrong-severity", at: "2026-11-15T20:00:00Z" }, NOW)).toBe("не та серьёзность · 15.11 23:00 МСК · в этом списке всё оценено");
    expect(allRatedLine({ verdict: "wrong-severity", at: "2026-11-15T20:00:00Z" }, NOW).split(" ")).toHaveLength(13);
    expect(allRatedLine({ verdict: "agree", at: AT }, NOW)).toBe("согласен · 19:41 МСК · в этом списке всё оценено");
  });

  test("craft-9, craft-20, craft-24: the value under «Ваша оценка», the short prompt, the note's status words", () => {
    expect(verdictValue({ verdict: "agree", at: AT }, NOW)).toBe("согласен · 19:41 МСК");
    expect(verdictValue({ verdict: "wrong-severity", at: "2026-11-15T20:00:00Z" }, NOW)).toBe("не та серьёзность · 15.11 23:00 МСК");
    expect(verdictValue({ verdict: "false-positive", at: null }, NOW)).toBe("ложная находка");
    expect(SECTION.verdict).toBe("Ваша оценка");
    expect(DIALOG_PROMPT).toBe("Выберите оценку — она сразу сохранится вместе с заметкой");
    expect(DIALOG_PROMPT.split(" ")).toHaveLength(9);
    expect(NOTE_UNSAVED).toBe("Заметка не сохранена");
    expect(NOTE_UNSAVED_FIRST).toBe("Заметка не сохранена — она сохранится вместе с оценкой");
    expect(NOTE_UNSAVED_FIRST.split(" ")).toHaveLength(9);
    expect(NOTE_SAVE).toBe("Сохранить заметку");
  });
});

describe("setting a verdict over u1's handler", () => {
  test("from the detail: shown at once, one line in human.jsonl, kept on a re-read; its line's box is reserved", async () => {
    const user = userEvent.setup({ delay: null });
    pageOf(10);
    const view = renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded(10);
    const id = bodyRows()[0].dataset.rowId as string;
    await user.click(row(id).querySelector("td[data-col=summary]") as HTMLElement);
    const line = detail(id).querySelector("[data-slot=verdict-line]") as HTMLElement;
    expect(line).toHaveTextContent(/^$/);
    expect(line).toHaveClass("h-5", "truncate");
    await user.click(within(detail(id)).getByRole("button", { name: "согласен" }));
    // at once, before the write returns
    expect(detail(id).querySelector("[data-slot=verdict-line]")).toHaveTextContent(/^согласен · 19:41 МСК$/);
    expect(detail(id).querySelector("[data-slot=verdict-line]")).toBe(line);
    expect(line).toHaveClass("h-5");
    expect(verdictOf(id)).toBe("Ваша оценка: согласен");
    await waitFor(() => expect(linesOf(id)).toEqual([{ finding: id, verdict: "agree", note: null, at: AT }]));
    // the note the choice brought, saved with its own button
    await writeNote(user, detail(id), "верно, проверил");
    await user.click(within(detail(id)).getByRole("button", { name: NOTE_SAVE }));
    await waitFor(() => expect(linesOf(id).at(-1)).toEqual({ finding: id, verdict: "agree", note: "верно, проверил", at: AT }));
    view.unmount();

    // a re-read: the run comes from the server again, the link opens the finding with its verdict and note
    renderFindings(app, KEY, runPath(KEY, { view: "findings", finding: id }));
    await loaded(10);
    await waitFor(() => expect(detail(id)).toBeTruthy());
    expect(detail(id).querySelector("[data-slot=verdict-line]")).toHaveTextContent(/^согласен · 19:41 МСК$/);
    expect(within(detail(id)).getByLabelText("Заметка к оценке")).toHaveValue("верно, проверил");
    // design-10: the pressed state is the toggle's own `aria-pressed`, its tooltip around it or not
    expect(within(detail(id)).getByRole("button", { name: "согласен" })).toHaveAttribute("aria-pressed", "true");
  });

  test("«Оценить…» on a selection of 12 with one note: 12 rows at once, 12 lines, kept on a re-read", async () => {
    const user = userEvent.setup({ delay: null });
    pageOf(14);
    const view = renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded(14);
    const twelve = bodyRows()
      .slice(2, 14)
      .map((r) => r.dataset.rowId as string);
    // the first, then Shift on the twelfth: the range between them
    await user.click(within(row(twelve[0])).getByRole("checkbox"));
    await user.keyboard("{Shift>}");
    await user.click(within(row(twelve[11])).getByRole("checkbox"));
    await user.keyboard("{/Shift}");
    fireEvent.contextMenu(row(twelve[3]));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("12 находок")).toBeInTheDocument();
    await user.click(within(menu).getByRole("menuitem", { name: "Оценить…" }));
    const dialog = await screen.findByRole("dialog", { name: "Оценка для 12 находок" });
    expect(within(dialog).getByLabelText("Заметка к оценке")).toHaveFocus();
    await writeNote(user, dialog, "один повод на всех");
    await user.click(within(dialog).getByRole("button", { name: "не согласен" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    for (const id of twelve) expect(verdictOf(id)).toBe("Ваша оценка: не согласен");
    await waitFor(() => expect(app.human(N).filter((l) => l.note === "один повод на всех")).toHaveLength(12));
    expect(new Set(app.human(N).filter((l) => l.note === "один повод на всех").map((l) => l.finding))).toEqual(new Set(twelve));
    expect(app.sent.at(-1)).toMatchObject({ run: KEY, verdict: "disagree", note: "один повод на всех" });
    expect(new Set(app.sent.at(-1)?.findings)).toEqual(new Set(twelve));
    // the live store re-reads the run: every one of the 12 carries the verdict from the run folder itself
    await waitFor(() => {
      const s = view.store.getSnapshot().runs[KEY];
      expect(s?.status === "ready" ? s.run.findings.filter((f) => f.verdict?.note === "один повод на всех").map((f) => f.id) : []).toHaveLength(12);
    });
    for (const id of twelve) expect(verdictOf(id)).toBe("Ваша оценка: не согласен");
  });

  test("a failing write reverts the row, keeps the note — the detail holds it, not saved yet — and «Повторить» on the toast writes it", async () => {
    const user = userEvent.setup({ delay: null });
    renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded();
    const id = bodyRows()[16].dataset.rowId as string;
    expect(verdictOf(id)).toBe("—");
    app.fail("Оценка не сохранилась: EACCES: permission denied, open 'human.jsonl'");
    // the note written first, in «Оценить…», whose choice saves and closes
    fireEvent.contextMenu(row(id));
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Оценить…" }));
    const dialog = await screen.findByRole("dialog");
    await writeNote(user, dialog, "ложная: место другое");
    await user.click(within(dialog).getByRole("button", { name: "ложная находка" }));
    const toast = (await screen.findByText(SAVE_FAILED)).closest("[data-slot=toast]") as HTMLElement;
    expect(toast).toHaveTextContent("EACCES: permission denied, open 'human.jsonl'");
    expect(verdictOf(id)).toBe("—");
    // the opened finding has no verdict, yet its note waits in its field (improve-12: the field shows with a note to keep)
    await user.click(row(id).querySelector("td[data-col=summary]") as HTMLElement);
    expect(detail(id).querySelector("[data-slot=verdict-line]")).toHaveTextContent(/^$/);
    expect(within(detail(id)).getByLabelText("Заметка к оценке")).toHaveValue("ложная: место другое");
    expect(detail(id).querySelector("[data-slot=note-status]")).toHaveTextContent(NOTE_UNSAVED_FIRST);
    expect(linesOf(id)).toEqual([]);
    app.fail(null);
    await user.click(within(toast).getByRole("button", { name: "Повторить" }));
    expect(verdictOf(id)).toBe("Ваша оценка: ложная находка");
    await waitFor(() => expect(linesOf(id)).toEqual([{ finding: id, verdict: "false-positive", note: "ложная: место другое", at: AT }]));
  });

  test("craft-9, craft-20, p2-assess-critic-improve#improve-12: «Ваша оценка» heads the block, the four choices right under its line; the note only once a verdict is chosen, after them, so nothing clicked moves; every box reserved", async () => {
    const user = userEvent.setup({ delay: null });
    renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded();
    const id = bodyRows()[14].dataset.rowId as string;
    await user.click(row(id).querySelector("td[data-col=summary]") as HTMLElement);
    const d = detail(id);
    const heading = within(d).getByRole("heading", { name: SECTION.verdict });
    const line = d.querySelector("[data-slot=verdict-line]") as HTMLElement;
    const group = d.querySelector("[data-slot=toggle-group]") as HTMLElement;
    const radios = within(group).getAllByRole("button");
    expect(radios.map((r) => r.textContent)).toEqual(["согласен", "не согласен", "не та серьёзность", "ложная находка"]);
    // assess craft-4: before a verdict the line says nothing — the four unpressed choices say there is none and where
    // one is chosen; its box stays (Strict 1)
    expect(line).toHaveTextContent(/^$/);
    // improve-12: a finding opened to read holds no empty 64 px field — the note follows the choice (Conventions 6)
    expect(within(d).queryByLabelText("Заметка к оценке")).toBeNull();
    expect(d.querySelector("[data-slot=note-status]")).toBeNull();
    // the choice brings the note under the toggles: everything above it, the toggle clicked included, stays
    await user.click(radios[0]);
    const note = within(d).getByLabelText("Заметка к оценке");
    const status = d.querySelector("[data-slot=note-status]") as HTMLElement;
    // reading order: heading → the line → the four choices → the note → its status
    const order = [heading, line, radios[0], radios[3], note, status];
    for (let i = 1; i < order.length; i++) expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING, `${i}`).toBeTruthy();
    // improve-2 (2): the group follows the line itself — each toggle holds its own key's tooltip, no box around them
    expect(line.nextElementSibling).toBe(group);
    // the hint is gone: what it said is now the note's own status line
    expect(d).not.toHaveTextContent("выберите оценку ещё раз");
    // Strict 1: the line, the field and the status line keep fixed boxes
    expect(line).toHaveClass("h-5", "truncate");
    expect(note).toHaveClass("h-16", "min-h-16");
    // code-6: the note is the product's one field, its textarea form
    expect(note).toHaveClass(...FIELD.textarea.split(" "));
    expect(status).toHaveClass("h-6");
    expect(status).toHaveTextContent(/^$/);
    await waitFor(() => expect(linesOf(id)).toHaveLength(1));
  });

  test("improve-2 (1, 2), design-10: the detail's toggles are the shared choice toggles — Tab onto «согласен» opens its own tooltip «Оценить клавишей 1»; the pressed one is ink", async () => {
    const user = userEvent.setup({ delay: null });
    renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded();
    // a row no other case of this file rates
    const id = bodyRows()[1].dataset.rowId as string;
    await user.click(row(id).querySelector("td[data-col=summary]") as HTMLElement);
    expect(VERDICT_KEY_HINT).toBe("Оценить клавишей");
    expect(VERDICT_KEY_HINT.split(" ")).toHaveLength(2);
    // the choice brings the note (improve-12); from its field Shift+Tab goes back onto the group's one stop, the pressed
    // toggle
    await user.click(within(detail(id)).getByRole("button", { name: "не согласен" }));
    await user.click(within(detail(id)).getByLabelText("Заметка к оценке"));
    await user.tab({ shift: true });
    expect(within(detail(id)).getByRole("button", { name: "не согласен" })).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(/^Оценить клавишей2$/);
    // the theme's pencil, whatever its value: read off a span that wears the token
    const pencil = document.body.appendChild(Object.assign(document.createElement("span"), { className: "bg-pencil" }));
    await applyStylesheet();
    // the pressed item is the operator's own, in pencil, under its open tooltip's trigger
    expect(getComputedStyle(within(detail(id)).getByRole("button", { name: "не согласен" })).backgroundColor).toBe(getComputedStyle(pencil).backgroundColor);
    pencil.remove();
    await waitFor(() => expect(linesOf(id)).toHaveLength(1));
  });

  test("craft-24: a typed note outlives a collapse; the reserved line says it is not saved, and saves it", async () => {
    const user = userEvent.setup({ delay: null });
    renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded();
    const id = bodyRows()[15].dataset.rowId as string;
    const summary = () => row(id).querySelector("td[data-col=summary]") as HTMLElement;
    const status = () => detail(id).querySelector("[data-slot=note-status]") as HTMLElement;
    const field = () => within(detail(id)).getByLabelText("Заметка к оценке");
    await user.click(summary());
    // the note follows the choice (improve-12)
    await user.click(within(detail(id)).getByRole("button", { name: "согласен" }));
    await waitFor(() => expect(linesOf(id)).toEqual([{ finding: id, verdict: "agree", note: null, at: AT }]));
    await writeNote(user, detail(id), "черновик");
    expect(status()).toHaveTextContent(NOTE_UNSAVED);
    // collapsed and expanded again: the draft is the view's, not the row's
    await user.click(summary());
    expect(detail(id)).toBeUndefined();
    await user.click(summary());
    expect(field()).toHaveValue("черновик");
    expect(status()).toHaveTextContent(NOTE_UNSAVED);
    expect(status()).toHaveClass("h-6");
    // its button saves it with the same verdict
    await user.click(within(status()).getByRole("button", { name: NOTE_SAVE }));
    expect(status()).toHaveTextContent(/^$/);
    await waitFor(() => expect(linesOf(id).map((l) => [l.verdict, l.note])).toEqual([
      ["agree", null],
      ["agree", "черновик"],
    ]));
  });

  test("p1-map-craft-findings#craft-4: the note is ui-sdk's field — its status line is the field's description; the keys go toggles → note → «Сохранить заметку», the primary button, and Enter writes", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded();
    const id = bodyRows()[0].dataset.rowId as string;
    // the case's own setup (code-19): the row holds «согласен», with no note
    await holds(view, id, "agree");
    await user.click(row(id).querySelector("td[data-col=summary]") as HTMLElement);
    const d = () => detail(id);
    const before = linesOf(id).length;
    const mine = () => linesOf(id).slice(before);
    // the choice by the keyboard: onto the group's one stop, the pressed «согласен» — a press would clear it (craft-5),
    // so focus alone puts the keys on it —, → to «не согласен», Enter
    act(() => within(d()).getByRole("button", { name: "согласен" }).focus());
    await user.keyboard("{ArrowRight}{Enter}");
    await waitFor(() => expect(mine().map((l) => l.verdict)).toEqual(["disagree"]));
    // Tab leaves the group for the note, whose label names it
    await user.tab();
    const note = within(d()).getByRole("textbox", { name: "Заметка к оценке" });
    expect(note).toHaveFocus();
    expect(note).toHaveAttribute("data-slot", "textarea");
    expect(note).toHaveAccessibleDescription("");
    await user.clear(note);
    await user.keyboard("место другое");
    // the field says itself that its text is not saved, as its description
    expect(note).toHaveAccessibleDescription(NOTE_UNSAVED);
    await user.tab();
    const save = within(d()).getByRole("button", { name: NOTE_SAVE });
    expect(save).toHaveFocus();
    // the operator's own commit: the primary button, pencil
    expect(save).toHaveClass("bg-pencil", "text-primary-foreground");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(mine().map((l) => l.verdict)).toEqual(["disagree", "disagree"]));
    expect(mine().at(-1)?.note).toBe("место другое");
    expect(note).toHaveAccessibleDescription("");
  });

  test("assess craft-6, done-criterion: a verdict by its key shows on its row at once — the square beside the severity, which never yields at 1440 or 900 — and is announced «<id>: <verdict>»", async () => {
    const user = userEvent.setup({ delay: null });
    renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded();
    const id = bodyRows()
      .map((r) => r.dataset.rowId as string)
      .find((x) => verdictOf(x) === "—") as string;
    row(id).focus();
    await user.keyboard("3");
    expect(verdictOf(id)).toBe("Ваша оценка: не та серьёзность");
    // the id as its row shows it
    const form = shortIds(readRun(app.fx.dirOf(N)).findings.map((f) => f.id)).get(id) ?? id;
    // the polite region: the assertive one keeps an earlier case's failure toast for the whole file
    const said = () => document.querySelector("[data-ui-sdk-announcer][aria-live=polite]")?.textContent;
    await waitFor(() => expect(said()).toBe(`${form}: не та серьёзность`));
    expect(ratedText("settings-agent-servers#craft-10", "wrong-severity")).toBe("settings-agent-servers#craft-10: не та серьёзность");
    expect(ratedText("settings-agent-servers#craft-10", "wrong-severity").split(" ")).toHaveLength(4);
    await waitFor(() => expect(linesOf(id).map((l) => l.verdict)).toEqual(["wrong-severity"]));
  });

  test("a later verdict replaces the earlier one; both stay in human.jsonl", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded();
    const id = bodyRows()[17].dataset.rowId as string;
    // every row of the page is another case's too (the keys' case rates the first one left without a verdict): this one
    // reads only the lines it writes
    const before = linesOf(id).length;
    const mine = () => linesOf(id).slice(before);
    await user.click(row(id).querySelector("td[data-col=summary]") as HTMLElement);
    await user.click(within(detail(id)).getByRole("button", { name: "согласен" }));
    await waitFor(() => expect(mine()).toHaveLength(1));
    await user.click(within(detail(id)).getByRole("button", { name: "не та серьёзность" }));
    expect(detail(id).querySelector("[data-slot=verdict-line]")).toHaveTextContent(/^не та серьёзность · 19:41 МСК$/);
    await waitFor(() => expect(mine().map((l) => l.verdict)).toEqual(["agree", "wrong-severity"]));
    await waitFor(() => {
      const s = view.store.getSnapshot().runs[KEY];
      expect(s?.status === "ready" ? s.run.findings.find((f) => f.id === id)?.verdict?.verdict : null).toBe("wrong-severity");
    });
    expect(verdictOf(id)).toBe("Ваша оценка: не та серьёзность");
  });

});

describe("p4-review-critic-craft-3#craft-1: «Оценить…» over several findings loses no note", () => {
  /** Three findings holding three notes of their own, selected, and «Оценить…» opened over them from the status bar. */
  async function over(verdicts: readonly [Verdict, string][]) {
    const user = userEvent.setup({ delay: null });
    // the page that shows these three alone: each re-render draws three rows
    pageOf(3);
    const view = renderFindings(app, KEY, `${runPath(KEY, { view: "findings" })}&page=4`);
    await loaded(3);
    const three = bodyRows().map((r) => r.dataset.rowId as string);
    for (const [i, id] of three.entries()) appendVerdicts(app.fx.dirOf(N), { findings: [id], verdict: verdicts[i][0], note: verdicts[i][1] }, AT);
    app.fx.app.pulse();
    app.fx.app.pulse();
    await waitFor(() => {
      const s = view.store.getSnapshot().runs[KEY];
      const read = s?.status === "ready" ? three.map((id) => s.run.findings.find((f) => f.id === id)?.verdict) : [];
      expect(read.map((v) => [v?.verdict, v?.note])).toEqual(verdicts);
    });
    for (const id of three) await user.click(within(row(id)).getByRole("checkbox"));
    const before = Object.fromEntries(three.map((id) => [id, linesOf(id).length]));
    await user.click(screen.getByRole("button", { name: "Оценить 3 находки" }));
    const dialog = await screen.findByRole("dialog", { name: "Оценка для 3 находок" });
    /** Each finding's lines since the dialog opened. */
    const written = () => three.map((id) => linesOf(id).slice(before[id]).map((l) => [l.verdict, l.note]));
    return { user, three, dialog, field: within(dialog).getByLabelText("Заметка к оценке"), written };
  }
  const NOTES = ["первая", "вторая", "третья"] as const;

  test("with the note untouched a verdict over all three keeps each its own", async () => {
    const { user, dialog, field, written } = await over([["agree", NOTES[0]], ["disagree", NOTES[1]], ["agree", NOTES[2]]]);
    expect(field).toHaveValue("");
    await user.click(within(dialog).getByRole("button", { name: "ложная находка" }));
    await waitFor(() => expect(written()).toEqual(NOTES.map((note) => [["false-positive", note]])));
  });

  test("a typed note goes to all three", async () => {
    const { user, dialog, field, written } = await over([["agree", NOTES[0]], ["agree", NOTES[1]], ["agree", NOTES[2]]]);
    await user.click(field);
    await user.paste("одна на всех");
    // the verdict the three share, pressed: the natural save of a changed note, not a clear
    await user.click(within(dialog).getByRole("button", { name: "согласен" }));
    await waitFor(() => expect(written()).toEqual(NOTES.map(() => [["agree", "одна на всех"]])));
  });

  test("a note the findings share shows in the field, and the verdict they share, pressed over it untouched, clears it as on one finding", async () => {
    const { user, dialog, field, written } = await over([["disagree", "общая"], ["disagree", "общая"], ["disagree", "общая"]]);
    expect(field).toHaveValue("общая");
    await user.clear(field);
    await user.paste("общая");
    await user.click(within(dialog).getByRole("button", { name: "не согласен" }));
    await waitFor(() => expect(written()).toEqual(NOTES.map(() => [[null, null]])));
  });

  test("a failed write of several notes raises one toast; «Повторить» writes each finding its own", async () => {
    const { user, dialog, written } = await over([["agree", NOTES[0]], ["disagree", NOTES[1]], ["agree", NOTES[2]]]);
    app.fail("Оценка не сохранилась: EBUSY");
    const raised = screen.queryAllByText(SAVE_FAILED).length;
    await user.click(within(dialog).getByRole("button", { name: "не та серьёзность" }));
    const toast = await waitFor(() => {
      const at = screen.getAllByText("EBUSY");
      expect(at).toHaveLength(1);
      return at[0].closest("[data-slot=toast]") as HTMLElement;
    });
    expect(screen.queryAllByText(SAVE_FAILED).length - raised).toBe(1);
    expect(written()).toEqual([[], [], []]);
    app.fail(null);
    await user.click(within(toast).getByRole("button", { name: "Повторить" }));
    await waitFor(() => expect(written()).toEqual(NOTES.map((note) => [["wrong-severity", note]])));
  });
});

describe("p2-assess-craft-findings#craft-5, p3-decompose-design-check#design-11: pressing the pressed verdict clears it", () => {
  const CLEARED = (id: string) => ({ finding: id, verdict: null, note: null, at: AT });
  /** The findings view with row `n`'s detail open, and a choice the row does not hold — another case may have rated
   * it — pressed once: set at once on the row; its write follows, in order before any later one. */
  async function rated(n: number) {
    const user = userEvent.setup({ delay: null });
    const view = renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded();
    const id = bodyRows()[n].dataset.rowId as string;
    const before = linesOf(id).length;
    await user.click(row(id).querySelector("td[data-col=summary]") as HTMLElement);
    const toggle = (name: string) => within(detail(id)).getByRole("button", { name });
    const choice = toggle("ложная находка").getAttribute("aria-pressed") === "true" ? "не согласен" : "ложная находка";
    await user.click(toggle(choice));
    expect(toggle(choice)).toHaveAttribute("aria-pressed", "true");
    return { user, view, id, toggle, choice, value: choice === "ложная находка" ? "false-positive" : "disagree", mine: () => linesOf(id).slice(before) };
  }

  test("in the detail: at once — no verdict on the row, the line empty, no toggle pressed — then one cleared line in human.jsonl after the verdict's", async () => {
    const { user, id, toggle, choice, value, mine } = await rated(14);
    await user.click(toggle(choice));
    expect(verdictOf(id)).toBe("—");
    expect(detail(id).querySelector("[data-slot=verdict-line]")).toHaveTextContent(/^$/);
    expect(toggle(choice)).toHaveAttribute("aria-pressed", "false");
    // the clear is announced once, as its key's is (`ui` → Every async action surfaces its full lifecycle)
    await waitFor(() => expect(document.querySelector("[data-ui-sdk-announcer][aria-live=polite]")?.textContent).toBe(clearedText(1)));
    await waitFor(() => expect(mine()).toEqual([expect.objectContaining({ verdict: value }), CLEARED(id)]));
  });

  test("in «Оценить…» from the row menu: the pressed choice clears and closes, as a choice there saves and closes", async () => {
    const { user, id, choice, value, mine } = await rated(13);
    fireEvent.contextMenu(row(id));
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Оценить…" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: choice })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(dialog).getByRole("button", { name: choice }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(verdictOf(id)).toBe("—");
    await waitFor(() => expect(mine()).toEqual([expect.objectContaining({ verdict: value }), CLEARED(id)]));
  });

  test("read back: once the run re-reads human.jsonl, the finding holds no verdict and its row shows none", async () => {
    const { user, view, id, toggle, choice, value } = await rated(12);
    const stored = () => {
      const s = view.store.getSnapshot().runs[KEY];
      return s?.status === "ready" ? s.run.findings.find((f) => f.id === id)?.verdict : undefined;
    };
    // the run holds the verdict first, so the clear's read-back is the run's and not the state before it
    await waitFor(() => expect(stored()?.verdict).toBe(value));
    await user.click(toggle(choice));
    await waitFor(() => expect(stored()).toBeNull());
    expect(linesOf(id).at(-1)).toEqual(CLEARED(id));
    expect(verdictOf(id)).toBe("—");
  });

  /** «Оценить…» from finding `id`'s row menu; its note field. */
  async function dialogOf(user: ReturnType<typeof userEvent.setup>, id: string) {
    fireEvent.contextMenu(row(id));
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: "Оценить…" }));
    const dialog = await screen.findByRole("dialog");
    return { dialog, field: within(dialog).getByLabelText("Заметка к оценке") };
  }

  test("p3-review-critic-craft-2#craft-1, p3-review-critic-code#code-1: in «Оценить…» the note changed and the held verdict pressed saves the note with that verdict — nothing is cleared, nothing typed is lost", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded();
    const id = bodyRows()[5].dataset.rowId as string;
    await holds(view, id, "agree", "первая заметка");
    const before = linesOf(id).length;
    const { dialog, field } = await dialogOf(user, id);
    expect(field).toHaveValue("первая заметка");
    await user.clear(field);
    await user.paste("вторая заметка");
    await user.click(within(dialog).getByRole("button", { name: "согласен" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(verdictOf(id)).toBe("Ваша оценка: согласен");
    await waitFor(() => expect(linesOf(id).slice(before)).toEqual([{ finding: id, verdict: "agree", note: "вторая заметка", at: AT }]));
  });

  test("p3-verdict-critic-craft-verdict-3#craft-1: in «Оценить…» the note unchanged, the held verdict pressed clears it with its saved note, as the toggle and the key do — no «Заметка не сохранена» over a text nobody typed", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderFindings(app, KEY, runPath(KEY, { view: "findings" }));
    await loaded();
    const id = bodyRows()[6].dataset.rowId as string;
    await holds(view, id, "disagree", "своя заметка");
    const before = linesOf(id).length;
    const { dialog, field } = await dialogOf(user, id);
    expect(field).toHaveValue("своя заметка");
    await user.click(within(dialog).getByRole("button", { name: "не согласен" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(verdictOf(id)).toBe("—");
    await waitFor(() => expect(linesOf(id).slice(before)).toEqual([CLEARED(id)]));
    await user.click(row(id).querySelector("td[data-col=summary]") as HTMLElement);
    expect(within(detail(id)).queryByLabelText("Заметка к оценке")).toBeNull();
    expect(detail(id)).not.toHaveTextContent(NOTE_UNSAVED_FIRST);
  });
});
