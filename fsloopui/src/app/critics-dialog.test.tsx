// @vitest-environment jsdom
// The walk of surfaces/critics.md → WALK, each state on the dialog alone: the six stage groups and the A/B group in the
// run's order with their 13 lens rows; a lens turned off at once with the pencil square and its consequence; a critic
// already running; the stage a choice applied from and the rest a lens turned back on returns to; the amber mismatch; a locked
// or never-running row as its value in text with its reason on line 2, one test per reason; A/B's two selects — the
// values alone, «в контексте» turning the model into text, A offering no «не запускать» —, the spend line; a failed
// save reverting with the toast; the reset, armed in place with its count and blocked while nothing differs; the run
// closing, a closed run and an unreadable critics.json read-only; focus back on close; nothing moving on a change
// (Strict 1). The dialog is 720 px wide at 1440 and at 900 alike (`max-w-180`), so one room per line holds at both.
import "../ui/test-setup.ts";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { LENSES, runCritics, stageOf, type CriticChoices, type CriticLaunch, type CriticLocks, type LockReason, type NeverReason } from "../../shared/critics.ts";
import type { ServedRun } from "../../shared/model.ts";
import { roleModels } from "../../shared/models.ts";
import { ApiProvider, type Api, type CriticsBody, type SavedCritics } from "@/api";
import { GROUP_HEADING, LinkButton } from "../ui/index.ts";
import { UiProvider } from "../ui/provider.tsx";
import { ClockProvider } from "./clock.tsx";
import { CriticsDialog } from "./critics-dialog.tsx";
import { applyStylesheet, textWidth } from "./layout-testing.ts";
import { AB_DOES, abMissed, criticsSaveFailed, LENS_DOES, lensMissed, TELL_THE_RUN } from "./settings-words.ts";
import { inRunSession } from "./words.ts";

/** 24.11.2026 12:00 МСК. */
const NOW = Date.parse("2026-11-24T09:00:00Z");
const at = (minute: number) => new Date(Date.UTC(2026, 10, 24, 8, minute)).toISOString();
const KEY = "fsloop/a64b4978";
const SESSION = "f2973ade-ab5e-4f9a-8c1f-c71ab1e2cdb5";
const child = (launches: number) => ({ launches, input: 100, output: 20_000, cacheWrite: 300_000, cacheRead: 1_780_000 });
const critic = (id: string, stage: string, description: string, lens: string, minute: number, children = child(0)): CriticLaunch => ({ id, stage, agent: "fsloop-critic", description, name: description, startedAt: at(minute), sections: { LENS: { value: lens, items: [] } }, children });
/** This run's shape at Review: two baselines with their assessments, a design check, the review's code and craft critics. */
const BASE = [
  critic("p1-map-craft-shell", "p1-map", "craft · shell", "craft assess", 1, child(2)),
  critic("p1-map-craft-units", "p1-map", "craft · units", "craft assess", 2, child(2)),
  critic("p1-decompose-design-check", "p1-decompose", "design check", "design", 8),
  critic("p1-review-critic-code", "p1-review", "critic code", "code", 20),
  critic("p1-review-critic-craft", "p1-review", "critic craft", "craft", 21, child(2)),
];
const STAGES = [
  { stage: "p1-map", green: true, at: at(5) },
  { stage: "p1-decompose", green: true, at: at(10) },
  { stage: "p1-units", green: true, at: at(15) },
  { stage: "p1-review", green: true, at: at(30) },
];
/** This run's locks: N 4, no source, a Bar: line (surfaces/critics.md → RANGES). */
const LOCKS: CriticLocks = {
  locked: { "review.code": "review-gate", "verdict.craft-verdict": "verdict-gate", "verdict.code-verdict": "verdict-gate", "assess.improve": "next-pass", "assess.craft-assess": "bar" },
  never: { "review.parity": "no-source", "assess.parity-assess": "no-source" },
};
const NONE: CriticChoices = { lenses: {}, assessments: {} };

/** The room of a lens row's line 2: the dialog's 720 px, less its border and padding (2 + 32), the row's margin (24),
 * the line's insets (8 + 12) and the 144 px value box (`w-36`); an assessment's line runs across the row, no box. */
const LENS_ROOM = 720 - 2 - 32 - 24 - 8 - 12 - 144;
const ACROSS_ROOM = 720 - 2 - 32 - 24 - 8 - 12;

function runOf({ choices = NONE, launches = BASE, stages = STAGES, locks = LOCKS, running = [], closed = false, error = null }: { choices?: CriticChoices; launches?: CriticLaunch[]; stages?: typeof STAGES; locks?: CriticLocks; running?: { agent: string; description: string; name: string; startedAt: string }[]; closed?: boolean; error?: string | null } = {}): ServedRun {
  const critics = runCritics({ choices, locks, launches, running, stages, abDefault: "sonnet", error });
  const models = roleModels({ defaults: { "fsloop-critic": "opus" }, choices: {}, launches: [], running: [], error: null });
  return { key: KEY, closed, now: closed ? null : { stage: "p1-fix", step: null, since: null, running: running.length, redGate: null }, launches, findings: [], units: [], journal: [], models, critics, sessions: [{ id: SESSION, transcript: null }] } as unknown as ServedRun;
}

/** An API whose critics write answers as the server would, or with the refusal given. */
function fakeApi(answer?: (body: CriticsBody) => Promise<SavedCritics>) {
  const calls: CriticsBody[] = [];
  const echo = async (body: CriticsBody): Promise<SavedCritics> => ({
    critics: {
      lenses: Object.fromEntries(Object.entries(body.lenses ?? {}).map(([k, run]) => [k, { run, at: at(45) }])),
      assessments: Object.fromEntries(Object.entries(body.assessments ?? {}).map(([k, a]) => [k, { mode: a?.mode ?? null, model: a?.model ?? null, at: at(45) }])),
    },
    at: at(45),
  });
  const api = { critics: vi.fn(async (body: CriticsBody) => (calls.push(body), (answer ?? echo)(body))) } as unknown as Api;
  return { api, calls };
}

function Tree({ run, api }: { run: ServedRun | null; api: Api }) {
  return (
    <UiProvider>
      <ClockProvider now={NOW}>
        <ApiProvider value={api}>
          <MemoryRouter>
            <CriticsDialog run={run} now={NOW} trigger={<LinkButton>изменить</LinkButton>} />
          </MemoryRouter>
        </ApiProvider>
      </ClockProvider>
    </UiProvider>
  );
}

async function open(run: ServedRun | null, api = fakeApi().api) {
  const user = userEvent.setup();
  const view = render(<Tree run={run} api={api} />);
  await user.click(screen.getByRole("button", { name: "изменить" }));
  const dialog = await screen.findByRole("dialog", { name: "Критики прогона" });
  return { user, view, dialog, rerender: (next: ServedRun) => view.rerender(<Tree run={next} api={api} />) };
}

const rows = (dialog: HTMLElement) => [...dialog.querySelectorAll<HTMLElement>("[data-slot=setting-row]")];
const row = (dialog: HTMLElement, key: string) => dialog.querySelector(`[data-slot=setting-row][data-key="${key}"]`) as HTMLElement;
const line = (r: HTMLElement) => r.querySelector("[data-slot=setting-line]") as HTMLElement;
const value = (r: HTMLElement) => r.querySelector("[data-slot=setting-value]") as HTMLElement;
const trigger = (r: HTMLElement, name?: RegExp) => (name ? within(r).getByRole("combobox", { name }) : within(r).getByRole("combobox"));
/** The A/B heading's fact line, the last heading's. */
const abFact = (dialog: HTMLElement) => [...dialog.querySelectorAll("[data-slot=group-heading]")].at(-1)?.querySelector("p") ?? null;
const options = () => screen.getAllByRole("option").map((o) => o.textContent);
/** Every heading and row of the list with its offset from the list's top, by its computed height. */
const offsets = async (dialog: HTMLElement) => {
  await applyStylesheet();
  let top = 0;
  return [...dialog.querySelectorAll<HTMLElement>("[data-slot=group-heading], [data-slot=setting-row]")].map((el) => {
    const at = `${el.getAttribute("data-key") ?? el.querySelector("h3 span")?.textContent} ${top}`;
    top += Number.parseFloat(getComputedStyle(el).height);
    return at;
  });
};

describe("the dialog of the run's critics", () => {
  test("(2) craft-1, craft-3, improve-4, improve-5: the title, the description, the six stages and A/B in the run's order, the 11 lenses this run launches and 2 assessments; at rest line 2 says what the critic does, then its launches if any", async () => {
    const { dialog } = await open(runOf());
    // craft-3, craft-15: no repeat of the title and the headings — that a choice saves at once and acts from the next
    // launch, then the pencil square's legend, one sentence on each of the two lines reserved, neither wrapping; a critic
    // already running is named on its own row
    const lines = ["Выбор сохраняется сразу и действует со следующего запуска критика", "— ваш выбор, без него — по умолчанию"];
    expect([...(dialog.querySelector("[data-slot=settings-description]")?.children ?? [])].map((l) => l.textContent)).toEqual([lines[0], `квадрат ${lines[1]}`]);
    for (const l of lines) expect(textWidth(`■ ${l}`)).toBeLessThanOrEqual(720 - 2 - 32 - 32);
    const headings = [...dialog.querySelectorAll("[data-slot=group-heading]")].map((h) => [h.querySelector("h3 span")?.textContent, h.querySelector("[data-slot=group-count]")?.textContent]);
    expect(headings).toEqual([
      ["карта", ""],
      ["декомпозиция", ""],
      ["ревью", ""],
      ["проверка исправлений", ""],
      ["приёмка", ""],
      ["интеграция", ""],
      // p3 verdict craft-1: lowercase, as every heading above it
      ["разборы A и B критика дизайна", ""],
    ]);
    expect(rows(dialog).map((r) => r.getAttribute("data-key"))).toEqual([
      "map.craft-assess",
      "decompose.shape",
      "decompose.design",
      "review.code",
      "review.runtime",
      "review.craft",
      "verdict.craft-verdict",
      "verdict.code-verdict",
      "assess.craft-assess",
      "assess.improve",
      "integrate.craft-verdict",
      "A",
      "B",
    ]);
    // improve-5: no source — the two parity critics never run here, so they have no row
    expect(row(dialog, "review.parity")).toBeNull();
    expect(dialog).not.toHaveTextContent("не запускается");
    const map = row(dialog, "map.craft-assess");
    // craft-4: the lens id is the word's title, never line 2's lead
    expect(map.querySelector("[data-slot=setting-word]")).toHaveTextContent(/^исходный дизайн$/);
    expect(map.querySelector("[data-slot=setting-word]")).toHaveAttribute("title", "craft assess");
    expect(trigger(map)).toHaveTextContent(/^запускать$/);
    // craft-1: what the critic checks, before any click; the count after it, only above 0 (improve-4)
    // design-18: impeccable's scores are «баллы»; «оценивать» is the operator's
    expect(line(map)).toHaveTextContent(/^ставит дизайну баллы до изменений прогона · 2 запуска$/);
    expect(dialog.querySelector("[data-slot=setting-line] .font-mono")).toBeNull();
    expect(line(row(dialog, "review.runtime"))).toHaveTextContent(/^проверяет серверную часть юнитов$/);
    expect(dialog).not.toHaveTextContent("0 запусков");
    expect(line(map)).toHaveClass("text-muted-foreground");
    // p3 critics craft-2: the critics whose launches run A and B, then the spend — 6 sub-agents of three craft launches
    expect(abFact(dialog)).toHaveTextContent(/^у критиков «исходный дизайн», «дизайн», «дизайн вслепую» · 6 разборов · 6,3 млн токенов$/);
  });

  test("p3 craft-2: the A/B heading names the critics that still launch them — one turned off leaves the list at once, a stage passed too; with none left it says the choice changes nothing", async () => {
    const free: CriticLocks = { locked: { "review.code": "review-gate" }, never: LOCKS.never };
    const { user, dialog, view } = await open(runOf({ locks: free, launches: [] }));
    const heading = abFact(dialog)?.closest("[data-slot=group-heading]");
    // craft-3: with no sub-agent on record the heading claims nothing of the reviews — one may have run in the critic's own
    // context, one's launch may keep no record of them
    expect(abFact(dialog)).toHaveTextContent(/^у критиков «исходный дизайн», «дизайн», «дизайн вслепую»$/);
    for (const [key, left] of [
      ["map.craft-assess", "у критиков «дизайн», «дизайн вслепую»"],
      ["review.craft", "у критика «дизайн вслепую»"],
      ["assess.craft-assess", "критики с разборами выключены — выбор ничего не меняет"],
    ]) {
      await user.click(trigger(row(dialog, key)));
      await user.click(screen.getByRole("option", { name: /^не запускать/ }));
      expect(abFact(dialog)?.textContent).toBe(left);
    }
    // the same heading, in its fixed 48 px box: nothing moves (Strict 1)
    expect(abFact(dialog)?.closest("[data-slot=group-heading]")).toBe(heading);
    expect(heading).toHaveClass("h-12");
    view.unmount();
    // a locked one launches over a stale «off»; one whose stage has passed launches no more
    const passed: CriticLocks = { locked: { "assess.craft-assess": "bar" }, never: { ...LOCKS.never, "map.craft-assess": "stage-passed" } };
    const off = { run: false as const, at: at(40) };
    const later = await open(runOf({ locks: passed, launches: [], choices: { lenses: { "assess.craft-assess": off, "review.craft": off }, assessments: {} } }));
    expect(abFact(later.dialog)?.textContent).toBe("у критика «дизайн вслепую»");
    later.view.unmount();
    const over: CriticLocks = { locked: {}, never: { ...LOCKS.never, "map.craft-assess": "stage-passed", "review.craft": "stage-passed", "assess.craft-assess": "no-passes" } };
    const done = await open(runOf({ locks: over }));
    expect(abFact(done.dialog)?.textContent).toBe("этапы с разборами пройдены — выбор ничего не меняет · 6 разборов · 6,3 млн токенов");
    // its widest forms read whole on the heading's fact line: the dialog's 720 px less its border and padding, the
    // margin and the line's insets; tga a098a7d4's shape — 113 launches, 126 reviews of them
    for (const lead of ["у критиков «исходный дизайн», «дизайн», «дизайн вслепую»", "критики с разборами выключены — выбор ничего не меняет", "этапы с разборами пройдены — выбор ничего не меняет"]) expect(textWidth(`${lead} · 126 разборов · 126,3 млн токенов`, { size: 12 })).toBeLessThanOrEqual(ACROSS_ROOM);
  });

  test("craft-2: no heading sticks at the scroller's foot — at 1440 and at 900 alike the first view ends on «интеграция», with the overflow cue whole over it, so the list never reads as complete", async () => {
    const { dialog } = await open(runOf());
    const list = await offsets(dialog);
    const headings = [...dialog.querySelectorAll<HTMLElement>("[data-slot=group-heading]")];
    for (const h of headings) {
      expect(getComputedStyle(h).position).toBe("sticky");
      expect(getComputedStyle(h).bottom).not.toBe("0px");
    }
    const body = dialog.querySelector("[data-slot=dialog-body]") as HTMLElement;
    expect(getComputedStyle(body).scrollPaddingBottom).not.toBe("48px");
    // both frames are 900 px high: the 85 vh cap less the border and padding (2 + 32), the title over the description's
    // two lines (24 + 4 + 40), the two gaps (24) and the footer (32); the last row that starts above that foot
    const foot = 0.85 * 900 - 2 - 32 - 68 - 24 - 32;
    expect(list.filter((at) => Number(at.slice(at.lastIndexOf(" "))) < foot).at(-1)).toBe("интеграция 580");
    // that heading is a layer over its rows: the scroller keeps it to itself, so the cue, drawn after it, crosses it whole
    const cue = dialog.querySelector("[data-slot=overflow-cue]") as HTMLElement;
    expect(getComputedStyle(headings[5]).zIndex).toBe("10");
    expect(getComputedStyle(body).isolation).toBe("isolate");
    expect(body.compareDocumentPosition(cue) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test("craft-27: with no critic left to run the reviews, a changed review under «выбор ничего не меняет» promises no next launch — it is at rest; one turned back on brings the promise back", async () => {
    const free: CriticLocks = { locked: { "review.code": "review-gate" }, never: LOCKS.never };
    const off = { run: false as const, at: at(40) };
    const choices: CriticChoices = { lenses: { "map.craft-assess": off, "review.craft": off, "assess.craft-assess": off }, assessments: { A: { mode: "inline", model: null, at: at(41) }, B: { mode: null, model: "haiku", at: at(41) } } };
    const { user, dialog } = await open(runOf({ locks: free, choices }));
    expect(abFact(dialog)).toHaveTextContent(/^критики с разборами выключены — выбор ничего не меняет · /);
    expect(line(row(dialog, "A"))).toHaveTextContent(/^ставит интерфейсу баллы по правилам дизайна$/);
    expect(line(row(dialog, "A"))).toHaveClass("text-muted-foreground");
    expect(line(row(dialog, "B"))).toHaveTextContent(/^ищет дефекты автопроверкой и по кадрам страниц$/);
    await user.click(trigger(row(dialog, "review.craft")));
    await user.click(screen.getByRole("option", { name: /^запускать/ }));
    expect(line(row(dialog, "B"))).toHaveTextContent(/^со следующего запуска критика дизайна$/);
  });

  test("craft-26: a review off its default says from when, then what the run goes without — the lenses' one form, pending and applied alike", async () => {
    const review = async (key: "A" | "B", mode: "inline" | "off", minute: number) => {
      const { dialog, view } = await open(runOf({ choices: { lenses: {}, assessments: { [key]: { mode, model: null, at: at(minute) } } } }));
      const said = line(row(dialog, key)).textContent ?? "";
      view.unmount();
      expect(textWidth(said, { size: 12 })).toBeLessThanOrEqual(ACROSS_ROOM);
      return said;
    };
    expect(await review("B", "off", 40)).toBe("со следующего запуска критика дизайна — без автопроверки и кадров");
    expect(await review("B", "off", 18)).toBe("с запуска critic craft · 11:21 МСК — без автопроверки и кадров");
    expect(await review("A", "inline", 40)).toBe("со следующего запуска критика дизайна — без независимого взгляда, отчёт помечается DEGRADED");
    expect(await review("A", "inline", 18)).toBe("с запуска critic craft · 11:21 МСК — без независимого взгляда, отчёт помечается DEGRADED");
  });

  test("craft-22, craft-28: every value starts in one column, the pencil square's slot empty before a default; «обязателен», no choice, is quieter than one", async () => {
    const { dialog } = await open(runOf({ choices: { lenses: { "review.runtime": { run: false, at: at(40) } }, assessments: {} } }));
    await applyStylesheet();
    const lead = (el: HTMLElement) => {
      const said = (el.matches("[data-slot=setting-choice]") ? el : el.querySelector("[data-slot=setting-choice]")) as HTMLElement;
      const first = said.firstElementChild as HTMLElement;
      return [first.dataset.slot, getComputedStyle(first).width, getComputedStyle(said).columnGap];
    };
    expect(lead(trigger(row(dialog, "review.runtime")))).toEqual(["own-mark", "6px", "6px"]);
    for (const el of [trigger(row(dialog, "review.craft")), value(row(dialog, "review.code")), trigger(row(dialog, "A"), /Запуск/), trigger(row(dialog, "A"), /Модель/)]) expect(lead(el)).toEqual(["own-slot", "6px", "6px"]);
    expect(value(row(dialog, "review.code"))).toHaveClass("text-muted-foreground");
    expect(value(row(dialog, "review.code"))).not.toHaveClass("text-foreground");
  });

  test("p3 craft-1, design-5: every state of a lens's and a review's line on a closed run says what happened — no next stage or launch, no ask, no word of the run going on", async () => {
    const off = { run: false as const, at: at(18) };
    const read = async (key: string, shape: Parameters<typeof runOf>[0]) => {
      const { dialog, view } = await open(runOf({ closed: true, ...shape }));
      const said = line(row(dialog, key)).textContent;
      const all = dialog.textContent ?? "";
      view.unmount();
      expect(all).not.toMatch(/следующ|сообщите|в сессии прогона|уже работает|не пойдёт|никто не/);
      return said;
    };
    const lens = (choice: CriticChoices["lenses"]): CriticChoices => ({ lenses: choice, assessments: {} });
    const running = [{ agent: "fsloop-critic", description: "critic craft", name: "critic craft", startedAt: at(10) }];
    const late = { run: false as const, at: at(40) };
    expect(await read("review.craft", { running })).toBe("проверяет дизайн юнитов по кадрам · 1 запуск");
    expect(await read("review.craft", { choices: lens({ "review.craft": late }), running })).toBe("выбор не успел подействовать");
    expect(await read("review.runtime", { choices: lens({ "review.runtime": off }) })).toBe("с прохода 1 · 11:30 МСК — без проверки серверной части юнитов");
    expect(await read("review.craft", { choices: lens({ "review.craft": off }) })).toBe("всё равно прошёл запуск «critic craft»");
    // back on, with a launch since (craft-19) or with none: nothing differs from the default, the row is at rest
    expect(await read("review.craft", { choices: lens({ "review.craft": { run: null, at: at(18) } }) })).toBe("проверяет дизайн юнитов по кадрам · 1 запуск");
    expect(await read("review.craft", { choices: lens({ "review.craft": { run: null, at: at(40) } }) })).toBe("проверяет дизайн юнитов по кадрам · 1 запуск");
    expect(await read("verdict.code-verdict", {})).toBe("без проверки исправлений кода этап не пройти");
    expect(await read("assess.improve", {})).toBe("когда находки закрыты, новый проход строится из улучшений");
    const review = (key: "A" | "B", choice: { mode?: "inline" | "off"; model?: "opus" }, minute: number, launches = BASE) =>
      read(key, { launches, choices: { lenses: {}, assessments: { [key]: { mode: choice.mode ?? null, model: choice.model ?? null, at: at(minute) } } } });
    expect(await read("A", {})).toBe("ставит интерфейсу баллы по правилам дизайна");
    expect(await review("A", { model: "opus" }, 40)).toBe("выбор не успел подействовать");
    expect(await review("A", { mode: "inline" }, 40)).toBe("выбор не успел подействовать");
    expect(await review("A", { model: "opus" }, 18)).toBe("с запуска critic craft · 11:21 МСК");
    const both = { mode: "off" as const, model: null, at: at(0) };
    expect(await read("A", { choices: { lenses: {}, assessments: { A: { ...both, mode: "inline" }, B: both } } })).toBe("с 2 отдельными агентами ушёл запуск «critic craft»");
  });

  describe("Strict 1: the rows are taken as the dialog opens and hold for the visit", () => {
    const passed: CriticLocks["never"] = { "map.craft-assess": "stage-passed", "decompose.shape": "stage-passed", "decompose.design": "stage-passed" };

    test("the run moves past three lenses while the dialog is open: the same rows at the same offsets, each held row read-only and true now; the next opening leaves them out", async () => {
      const choices: CriticChoices = { lenses: { "decompose.design": { run: false, at: at(40) }, "review.runtime": { run: false, at: at(18) } }, assessments: {} };
      const { user, dialog, rerender } = await open(runOf({ choices }));
      const before = await offsets(dialog);
      expect(before.slice(0, 4)).toEqual(["карта 0", "map.craft-assess 28", "декомпозиция 72", "decompose.shape 100"]);
      expect(line(row(dialog, "decompose.design"))).toHaveTextContent(/^со следующей декомпозиции — /);
      rerender(runOf({ choices, locks: { locked: LOCKS.locked, never: { ...LOCKS.never, ...passed, "review.runtime": "stage-passed" } } }));
      expect(await offsets(dialog)).toEqual(before);
      for (const key of ["map.craft-assess", "decompose.shape"]) {
        expect(within(row(dialog, key)).queryByRole("combobox")).toBeNull();
        expect(value(row(dialog, key))).toHaveTextContent(/^—$/);
        expect(line(row(dialog, key))).toHaveTextContent(/^этап в этом прогоне пройден$/);
      }
      // the operator's own «off» stays his: one no stage came to honour says the stage has passed, never «со следующей …»
      expect(value(row(dialog, "decompose.design"))).toHaveTextContent(/^ваш выбор не запускать$/);
      expect(line(row(dialog, "decompose.design"))).toHaveTextContent(/^этап в этом прогоне пройден$/);
      // one a stage honoured keeps saying from when
      expect(within(row(dialog, "review.runtime")).queryByRole("combobox")).toBeNull();
      expect(line(row(dialog, "review.runtime"))).toHaveTextContent(/^с прохода 1 · 11:30 МСК — без проверки серверной части юнитов$/);
      expect(trigger(row(dialog, "review.craft"))).toBeInTheDocument();
      // the reviews' critics are those that still launch, and nothing the reset could change is left
      expect(abFact(dialog)).toHaveTextContent(/^у критиков «дизайн», «дизайн вслепую» · /);
      expect(within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" })).toHaveAttribute("aria-disabled", "true");
      await user.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await user.click(screen.getByRole("button", { name: "изменить" }));
      const again = await screen.findByRole("dialog", { name: "Критики прогона" });
      expect((await offsets(again)).slice(0, 2)).toEqual(["ревью 0", "review.code 28"]);
      expect(row(again, "review.runtime")).toBeNull();
    });

    test("a finding handed to pass 2 while the dialog is open: «поиск улучшений» keeps its row and says no приёмка waits for it", async () => {
      const { dialog, rerender } = await open(runOf());
      const before = await offsets(dialog);
      const locked = Object.fromEntries(Object.entries(LOCKS.locked).filter(([key]) => key !== "assess.improve"));
      rerender(runOf({ locks: { locked, never: { ...LOCKS.never, "assess.improve": "unasked" } } }));
      expect(await offsets(dialog)).toEqual(before);
      expect(value(row(dialog, "assess.improve"))).toHaveTextContent(/^—$/);
      expect(line(row(dialog, "assess.improve"))).toHaveTextContent(/^ни одна приёмка прогона его не ждёт$/);
    });

    test("the run closes under the open dialog: the passed lenses its locks no longer shut bring no row back, a held one promises nothing", async () => {
      const choices: CriticChoices = { lenses: { "review.craft": { run: false, at: at(40) } }, assessments: {} };
      const { dialog, rerender } = await open(runOf({ choices, locks: { locked: LOCKS.locked, never: { ...LOCKS.never, ...passed } } }));
      const before = await offsets(dialog);
      expect(before[0]).toBe("ревью 0");
      rerender(runOf({ choices, closed: true, locks: { locked: LOCKS.locked, never: { ...LOCKS.never, "assess.improve": "no-next-pass" } } }));
      expect(await offsets(dialog)).toEqual(before);
      expect(line(row(dialog, "review.craft"))).toHaveTextContent(/^выбор не успел подействовать$/);
      expect(line(row(dialog, "assess.improve"))).toHaveTextContent(/^это последний проход — новый не строится$/);
      expect(dialog.textContent).not.toMatch(/следующ|сообщите|в сессии прогона|уже работает|не будет/);
    });
  });

  test("p3 craft-4: in context with no model on record for the critic the box says whose model it is, whole; a longer value is cut with an ellipsis, not clipped", async () => {
    const run = runOf({ choices: { lenses: {}, assessments: { A: { mode: "inline", model: null, at: at(40) } } } });
    const critic = run.models.roles.find((r) => r.key === "fsloop-critic");
    if (critic) critic.default = null;
    const { dialog } = await open(run);
    await applyStylesheet();
    const box = value(row(dialog, "A"));
    expect(box).toHaveTextContent(/^как у критика$/);
    const words = box.querySelector("[data-slot=setting-choice] > span:last-child") as HTMLElement;
    expect([getComputedStyle(words).textOverflow, getComputedStyle(words).overflowX, getComputedStyle(words).minWidth]).toEqual(["ellipsis", "hidden", "0px"]);
  });

  test("craft-1: each lens's two forms — what it does at rest, what is lost once off — come from one map; the rest form with a launch count reads whole beside the value box", () => {
    expect(Object.keys(LENS_DOES)).toHaveLength(13);
    const over = Object.values(LENS_DOES).filter(({ does }) => textWidth(`${does} · 12 запусков`, { size: 12 }) > LENS_ROOM);
    expect(over).toEqual([]);
    for (const [key, { does, lost }] of Object.entries(LENS_DOES)) {
      expect(does).not.toMatch(/гейт|^\d/);
      const lens = LENSES.find((l) => l.key === key);
      expect(textWidth(`${lens && stageOf(lens.stage).next} — ${lost}`, { size: 12 })).toBeLessThanOrEqual(LENS_ROOM);
    }
    // design-5: what is lost reads the same on a run still going and on a closed one — «без …», no future tense
    for (const { lost } of Object.values(LENS_DOES)) expect(lost).toMatch(/^без /);
    for (const { does } of Object.values(LENS_DOES)) expect(does).not.toMatch(/оценива|следующ/);
    expect(LENS_DOES["review.runtime"]).toEqual({ does: "проверяет серверную часть юнитов", lost: "без проверки серверной части юнитов" });
    for (const does of Object.values(AB_DOES)) expect(textWidth(does, { size: 12 })).toBeLessThanOrEqual(ACROSS_ROOM);
  });

  test("code-5: the description and the reset's reason come from agent-settings.tsx's one order of causes, with this dialog's words", () => {
    const src = readFileSync(join(process.cwd(), "src", "app", "critics-dialog.tsx"), "utf8").replace(/\r\n/g, "\n");
    expect(src).toMatch(/settingsCauses\(.*CRITICS_SETTINGS/);
    expect(src).not.toMatch(/CRITICS_CLOSED|CRITICS_UNREAD_RESET|RESET_ALL_BLOCKED/);
  });

  test("craft-11: no group is a landmark of its own — its h3 names it; the dialog's scroller is the one region (p3 craft-5)", async () => {
    const { dialog } = await open(runOf());
    expect([...dialog.querySelectorAll("section[aria-label], [role=region]")].map((el) => el.getAttribute("data-slot"))).toEqual(["dialog-body"]);
    expect(within(dialog).getAllByRole("heading", { level: 3 })).toHaveLength(7);
  });

  test("(3, 4) craft-3: a lens turned off at once — the list holds the two values, the default marked, no count; the pencil square, the consequence; the trigger keeps its width, no row moves", async () => {
    const { api, calls } = fakeApi();
    const { user, dialog } = await open(runOf(), api);
    const runtime = row(dialog, "review.runtime");
    const width = trigger(runtime).className;
    const order = rows(dialog).map((r) => r.getAttribute("data-key"));
    await user.click(trigger(runtime));
    expect(options()).toEqual(["запускать— по умолчанию", "не запускать"]);
    expect(screen.getByRole("listbox").querySelector(".min-w-count")).toBeNull();
    await user.click(screen.getByRole("option", { name: /^не запускать/ }));
    expect(trigger(runtime)).toHaveTextContent(/^не запускать$/);
    expect(trigger(runtime).querySelector("[data-slot=own-mark]")).toHaveClass("bg-pencil");
    expect(trigger(runtime)).toHaveAccessibleName("работа системы ваш выбор не запускать");
    expect(trigger(runtime).className).toBe(width);
    expect(line(runtime)).toHaveTextContent(/^со следующего ревью — без проверки серверной части юнитов$/);
    expect(line(runtime)).toHaveClass("text-ink-2");
    expect(rows(dialog).map((r) => r.getAttribute("data-key"))).toEqual(order);
    expect(calls).toEqual([{ run: KEY, lenses: { "review.runtime": false } }]);
  });

  test("craft-12: each select is described by its row's line 2 — what it does and its launches at rest, the consequence once changed", async () => {
    const { user, dialog } = await open(runOf());
    const map = row(dialog, "map.craft-assess");
    expect(trigger(map)).toHaveAccessibleName("исходный дизайн запускать");
    expect(trigger(map)).toHaveAccessibleDescription("ставит дизайну баллы до изменений прогона · 2 запуска");
    await user.click(trigger(map));
    await user.click(screen.getByRole("option", { name: /^не запускать/ }));
    expect(trigger(map)).toHaveAccessibleDescription("со следующей карты — без баллов и находок по исходному дизайну");
    expect(trigger(row(dialog, "A"), /^разбор A Запуск/)).toHaveAccessibleDescription("ставит интерфейсу баллы по правилам дизайна");
  });

  test("(5) a critic of that lens already running keeps its setup, and its line says so", async () => {
    const { user, dialog } = await open(runOf({ running: [{ agent: "fsloop-critic", description: "critic craft", name: "critic craft", startedAt: at(40) }] }));
    const craft = row(dialog, "review.craft");
    await user.click(trigger(craft));
    await user.click(screen.getByRole("option", { name: /^не запускать/ }));
    expect(line(craft)).toHaveTextContent(/^со следующего ревью — без проверки дизайна юнитов · запуск critic craft уже работает$/);
  });

  test("(6) craft-2, craft-19: applied — off from the pass whose stage was gated with no launch of it; back on, from which stage it acts, then — once a launch has followed — the row at rest", async () => {
    const off = await open(runOf({ choices: { lenses: { "review.runtime": { run: false, at: at(18) } }, assessments: {} } }));
    // the stage is the heading the row stands under, «выключен» the trigger's «■ не запускать» (ux 2); p3 craft-2 · what
    // is lost stays once the choice is real, after the moment, so a cut takes it first — the whole in the title
    const applied = line(row(off.dialog, "review.runtime"));
    expect(applied).toHaveTextContent(/^с прохода 1 · 11:30 МСК — без проверки серверной части юнитов$/);
    expect(applied).toHaveAttribute("title", "с прохода 1 · 11:30 МСК — без проверки серверной части юнитов");
    expect(applied).toHaveClass("truncate");
    expect(trigger(row(off.dialog, "review.runtime")).querySelector("[data-slot=own-mark]")).not.toBeNull();
    off.view.unmount();
    const back = (minute: number) => runOf({ choices: { lenses: { "review.craft": { run: null, at: at(minute) } }, assessments: {} } });
    const on = await open(back(40));
    const craft = line(row(on.dialog, "review.craft"));
    expect(craft).toHaveTextContent(/^со следующего ревью$/);
    on.rerender(back(18));
    expect(craft).toHaveTextContent(/^проверяет дизайн юнитов по кадрам · 1 запуск$/);
    expect(craft).toHaveClass("text-muted-foreground");
  });

  test("(7) verdict craft-5, improve-14: not applied — a lens off, yet launched after the choice: the amber margin dot, the models' one frame for a mismatch, the launch a link, what to do kept whole after it", async () => {
    const { dialog } = await open(runOf({ choices: { lenses: { "review.craft": { run: false, at: at(18) } }, assessments: {} } }));
    const craft = row(dialog, "review.craft");
    expect(craft.querySelector("[data-slot=setting-margin] [data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    // craft-17: what happened first, so a long launch name takes the cut
    expect(line(craft)).toHaveTextContent(/^всё равно прошёл запуск «critic craft» · сообщите о нём в сессии прогона$/);
    expect(within(line(craft)).getByRole("link", { name: "critic craft" })).toHaveAttribute("href", `/r/${KEY}?view=reports&report=p1-review-critic-craft`);
    // two inks, as in «Модели агентов»: the amber dot marks the mismatch
    expect(line(craft)).toHaveClass("text-ink-2");
    expect(textWidth(line(craft).textContent ?? "", { size: 12 })).toBeLessThanOrEqual(LENS_ROOM);
    // tga a098a7d4's longest critic launch name: the line keeps one line; the launch's part gives way, the ask keeps its
    // width, the whole in the title
    const around = lensMissed;
    expect(`${around.before}verdict · craft integrate · запуск 2${around.after} · ${inRunSession(TELL_THE_RUN)}`).toBe("всё равно прошёл запуск «verdict · craft integrate · запуск 2» · сообщите о нём в сессии прогона");
    expect(line(craft).querySelector("[data-slot=ask-cause]")).toHaveClass("min-w-0", "truncate");
    expect(line(craft).querySelector("[data-slot=wait-ask]")).toHaveClass("shrink-0");
    expect(line(craft)).toHaveAttribute("title", "всё равно прошёл запуск «critic craft» · сообщите о нём в сессии прогона");
    // improve-6 · the phrase says which session, and copies its id
    expect(within(line(craft)).getByRole("button", { name: "в сессии прогона: скопировать её id" })).toHaveAttribute("title", `Скопировать id сессии прогона: ${SESSION}`);
  });

  test("improve-6: a closed run asks nothing — a lens and an assessment that went against the choice are named, with no ask and no control", async () => {
    const both = { mode: "off" as const, model: null, at: at(0) };
    const { dialog } = await open(runOf({ closed: true, choices: { lenses: { "review.craft": { run: false, at: at(18) } }, assessments: { A: { ...both, mode: "inline" }, B: both } } }));
    expect(line(row(dialog, "review.craft"))).toHaveTextContent(/^всё равно прошёл запуск «critic craft»$/);
    expect(line(row(dialog, "A"))).toHaveTextContent(/^с 2 отдельными агентами ушёл запуск «critic craft»$/);
    expect(within(dialog).queryByRole("button", { name: /в сессии прогона/ })).toBeNull();
  });

  test("craft-15: each heading in the dialog stands between two rules, so it opens its group and never reads as the foot of the row above", async () => {
    const { dialog } = await open(runOf());
    const headings = [...dialog.querySelectorAll("[data-slot=group-heading]")];
    expect(headings).toHaveLength(7);
    for (const h of headings) expect(h).toHaveClass("border-t", "border-b", "border-rule");
    // craft-5: over a list of settings the heading's margin drops its rule, as its rows' do — no orphan tick
    for (const h of headings) expect(h.querySelector("[data-slot=list-margin]")?.className).not.toMatch(/border-r/);
  });

  test("code-16: before the run is read, the loading box has the rows' height — 13 lens rows of 44 px and 2 assessments of 52 under 6 headings of 28 and one of 48; no rule closes the list, as in «Модели агентов» — the hairline at its foot is the cue alone", async () => {
    const { dialog, rerender } = await open(null);
    expect(dialog.querySelector<HTMLElement>("[data-slot=settings-loading]")?.style.height).toBe("892px");
    rerender(runOf());
    expect(dialog.querySelector("[data-slot=critics-body]")?.className ?? "").not.toMatch(/border/);
  });

  test("craft-7: an assessment's row puts its word and two selects on line 1 and gives line 2 the row's width; its widest lines read whole there", async () => {
    const { dialog } = await open(runOf());
    const a = row(dialog, "A");
    expect(a).toHaveClass("h-13");
    expect(row(dialog, "review.code")).toHaveClass("h-11");
    const head = a.querySelector("[data-slot=setting-head]") as HTMLElement;
    expect(within(head).getAllByRole("combobox")).toHaveLength(2);
    expect(head).toContainElement(a.querySelector<HTMLElement>("[data-slot=setting-word]"));
    expect(head).not.toContainElement(line(a));
    const around = (w: { before: string; after: string }) => `${w.before}craft · notifications${w.after}`;
    const lines = [
      around(abMissed({ reason: "mode", children: 12, models: [] })),
      around(abMissed({ reason: "mode", children: 1, models: [] })),
      around(abMissed({ reason: "mode", children: 0, models: [] })),
      around(abMissed({ reason: "model", children: 2, models: ["claude-opus-4-5", "claude-sonnet-4-5"] })),
    ];
    // verdict craft-5: the models' one frame for a launch that went against the choice — what happened first (craft-17) —,
    // then what to do (improve-14)
    expect(lines).toEqual([
      "с 12 отдельными агентами ушёл запуск «craft · notifications»",
      "с 1 отдельным агентом ушёл запуск «craft · notifications»",
      "без отдельных агентов ушёл запуск «craft · notifications»",
      "на opus, sonnet шёл разбор в запуске «craft · notifications»",
    ]);
    expect(lines.map((l) => l.split(" ").length)).toEqual([9, 9, 8, 10]);
    for (const l of lines) expect(textWidth(`${l} · ${inRunSession(TELL_THE_RUN)}`, { size: 12 })).toBeLessThanOrEqual(ACROSS_ROOM);
  });

  test("code-42: the body takes the A/B heading's exported scroll pad through AppDialog, with no structural selector", async () => {
    const { dialog } = await open(runOf());
    expect(dialog.querySelector("[data-slot=dialog-body]")).toHaveClass(GROUP_HEADING.scrollPad.withFact);
    expect(dialog.className).not.toContain("data-slot");
  });

  test("(7) A/B not applied: chosen in context with B off, yet the design critic started sub-agents — amber, by name and count", async () => {
    const both = { mode: "off" as const, model: null, at: at(0) };
    const { dialog } = await open(runOf({ choices: { lenses: {}, assessments: { A: { ...both, mode: "inline" }, B: both } } }));
    const a = row(dialog, "A");
    expect(a.querySelector("[data-slot=setting-margin] [data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    expect(line(a)).toHaveTextContent(/^с 2 отдельными агентами ушёл запуск «critic craft» · сообщите о нём в сессии прогона$/);
    expect(within(line(a)).getByRole("link", { name: "critic craft" })).toHaveAttribute("href", `/r/${KEY}?view=reports&report=p1-review-critic-craft`);
    expect(line(a)).toHaveClass("text-ink-2");
  });

  // craft-1, craft-2: a lens a gate needs reads «обязателен» as text, its line 2 the reason alone in plain words
  // (craft-6: no «гейт») — no dead select
  test.each<[LockReason, string, string]>([
    ["review-gate", "review.code", "без отчёта критика кода ревью не пройти"],
    // p3 craft-3: the two rows of one stage each name their own check
    ["verdict-gate", "verdict.craft-verdict", "без проверки исправлений дизайна этап не пройти"],
    ["verdict-gate", "verdict.code-verdict", "без проверки исправлений кода этап не пройти"],
    ["source", "review.parity", "без сверки со старой системой ревью не пройти"],
    ["next-pass", "assess.improve", "когда находки закрыты, новый проход строится из улучшений"],
    ["carried", "assess.improve", "проход 2 доделывает находки прохода 1 и на приёмке ищет улучшения"],
    ["bar", "assess.craft-assess", "цель прогона меряется баллами слепого критика дизайна"],
  ])("(8) craft-1: locked for %s — «обязателен» as text, the reason on line 2, read whole", async (reason, key, text) => {
    const { dialog } = await open(runOf({ locks: { locked: { [key]: reason }, never: {} } }));
    const r = row(dialog, key);
    expect(within(r).queryByRole("combobox")).toBeNull();
    expect(value(r)).toHaveTextContent(/^обязателен$/);
    expect(line(r)).toHaveTextContent(new RegExp(`^${text}$`));
    expect(line(r)).toHaveClass("text-muted-foreground");
    expect(textWidth(text, { size: 12 })).toBeLessThanOrEqual(LENS_ROOM);
  });

  test.each<[NeverReason, string]>([
    ["no-source", "review.parity"],
    ["no-passes", "assess.improve"],
    ["no-next-pass", "assess.improve"],
    ["stage-passed", "decompose.shape"],
  ])("(9) improve-5, craft-4: a lens that never runs here (%s) has no row — no value that shares «не запускать»'s verb", async (reason, key) => {
    const { dialog } = await open(runOf({ locks: { locked: { ...LOCKS.locked, "assess.improve": "next-pass" }, never: { [key]: reason } } }));
    expect(row(dialog, key)).toBeNull();
    expect(dialog).not.toHaveTextContent("не запускается");
  });

  test("improve-5: a stage whose every lens never runs here has no heading; the rest keep theirs", async () => {
    const never: CriticLocks["never"] = { "map.craft-assess": "stage-passed", "decompose.shape": "stage-passed", "decompose.design": "stage-passed" };
    const { dialog } = await open(runOf({ locks: { locked: LOCKS.locked, never } }));
    const headings = [...dialog.querySelectorAll("[data-slot=group-heading]")].map((h) => h.querySelector("h3 span")?.textContent);
    expect(headings).toEqual(["ревью", "проверка исправлений", "приёмка", "интеграция", "разборы A и B критика дизайна"]);
  });

  test("improve-6, runtime-3: at N = 2 with a carrying pass 1 no Assess launches «Поиск улучшений» — `criticLocks` shuts it as unasked — no row for it", async () => {
    const carrying: CriticLocks = { locked: { "review.code": "review-gate", "verdict.craft-verdict": "verdict-gate", "verdict.code-verdict": "verdict-gate" }, never: { "review.parity": "no-source", "assess.parity-assess": "no-source", "assess.improve": "unasked" } };
    const { dialog } = await open(runOf({ locks: carrying }));
    expect(row(dialog, "assess.improve")).toBeNull();
    expect(rows(dialog).map((r) => r.getAttribute("data-key"))).toContain("assess.craft-assess");
  });

  test("(10) craft-6, craft-7: A/B's values alone, each select named by its row and field; the default model the marked value, A offering no «не запускать»; in context the model is the critic's, as plain text", async () => {
    const { api, calls } = fakeApi();
    const { user, dialog } = await open(runOf(), api);
    const a = row(dialog, "A");
    expect(a.querySelector("[data-slot=setting-word]")).toHaveTextContent(/^разбор A$/);
    // craft-1: what each review does, plainly
    expect(line(a)).toHaveTextContent(/^ставит интерфейсу баллы по правилам дизайна$/);
    expect(line(row(dialog, "B"))).toHaveTextContent(/^ищет дефекты автопроверкой и по кадрам страниц$/);
    expect(trigger(a, /^разбор A Запуск/)).toHaveTextContent(/^отдельным агентом$/);
    expect(trigger(a, /^разбор A Модель/)).toHaveTextContent(/^sonnet$/);
    expect(trigger(row(dialog, "B"), /^разбор B Запуск/)).toBeInTheDocument();
    expect(trigger(row(dialog, "B"), /^разбор B Модель/)).toBeInTheDocument();
    await user.click(trigger(a, /^разбор A Модель/));
    expect(options()).toEqual(["opus", "sonnet— по умолчанию", "haiku", "fable"]);
    await user.click(screen.getByRole("option", { name: /^opus/ }));
    expect(trigger(a, /^разбор A Модель/)).toHaveTextContent(/^opus$/);
    expect(trigger(a, /^разбор A Модель/).querySelector("[data-slot=own-mark]")).not.toBeNull();
    const modeWidth = trigger(a, /^разбор A Запуск/).className;
    await user.click(trigger(a, /^разбор A Запуск/));
    expect(options()).toEqual(["отдельным агентом— по умолчанию", "в контексте критика"]);
    await user.click(screen.getByRole("option", { name: /^в контексте критика/ }));
    expect(trigger(a, /^разбор A Запуск/)).toHaveTextContent(/^в контексте критика$/);
    expect(trigger(a, /^разбор A Запуск/)).toHaveAccessibleName("разбор A Запуск ваш выбор в контексте критика");
    expect(trigger(a, /^разбор A Запуск/).className).toBe(modeWidth);
    expect(within(a).queryByRole("combobox", { name: /Модель/ })).toBeNull();
    // ui-sdk cand-3: the model is text, nothing in its box takes focus
    expect(value(a)).toHaveTextContent(/^как у критика · opus$/);
    expect(value(a).querySelector("[tabindex]")).toBeNull();
    // cand-3: what the report calls it, DEGRADED, beside its meaning
    expect(line(a)).toHaveTextContent(/^со следующего запуска критика дизайна — без независимого взгляда, отчёт помечается DEGRADED$/);
    expect(calls).toEqual([
      { run: KEY, assessments: { A: { mode: null, model: "opus" } } },
      { run: KEY, assessments: { A: { mode: "inline", model: "opus" } } },
    ]);
    // B off: no model to choose
    const b = row(dialog, "B");
    await user.click(trigger(b, /^разбор B Запуск/));
    expect(options()).toEqual(["отдельным агентом— по умолчанию", "в контексте критика", "не запускать"]);
    await user.click(screen.getByRole("option", { name: /^не запускать/ }));
    expect(value(b)).toHaveTextContent(/^—$/);
  });

  test("craft-6: each value box holds its widest form with less than a step to spare", async () => {
    const { dialog } = await open(runOf());
    const boxWidth = (el: Element) => Number(/(?:^|\s)w-(\d+)(?:\s|$)/.exec(el.className)?.[1]) * 4;
    // the pencil square and its gap (6 + 6), the chevron's gap and the chevron (6 + 16), the padding and border (20 + 2)
    const select = (text: string) => 6 + 6 + textWidth(text) + 6 + 16 + 20 + 2;
    const mode = boxWidth(trigger(row(dialog, "A"), /Запуск/));
    expect(mode).toBeGreaterThanOrEqual(select("в контексте критика"));
    expect(mode).toBeLessThan(select("в контексте критика") + 8);
    const lens = boxWidth(trigger(row(dialog, "review.runtime")));
    expect(lens).toBeGreaterThanOrEqual(select("не запускать"));
    expect(boxWidth(value(row(dialog, "review.code")))).toBe(lens);
    // as text: the square's slot (craft-22), no chevron
    expect(boxWidth(trigger(row(dialog, "A"), /Модель/))).toBeGreaterThanOrEqual(6 + 6 + textWidth("как у критика · sonnet") + 20 + 2);
  });

  test("(11) a failed save goes back to the saved value and raises «Настройка не сохранилась: дизайн» — the lens named — with its cause and «Повторить»", async () => {
    let fail = true;
    const { api, calls } = fakeApi(async (body) => {
      if (fail) throw new Error("Прогон fsloop/a64b4978 закрыт — критики не меняются");
      return { critics: { lenses: { "review.craft": { run: body.lenses?.["review.craft"] ?? null, at: at(45) } }, assessments: {} }, at: at(45) };
    });
    const { user, dialog } = await open(runOf(), api);
    const craft = row(dialog, "review.craft");
    await user.click(trigger(craft));
    await user.click(screen.getByRole("option", { name: /^не запускать/ }));
    const toast = (await screen.findByText("Настройка не сохранилась: дизайн")).closest("[data-slot=toast]") as HTMLElement;
    expect(toast).toHaveTextContent("Прогон fsloop/a64b4978 закрыт — критики не меняются");
    expect(criticsSaveFailed(["Перенос из старой системы"]).length).toBeLessThanOrEqual(60);
    expect(criticsSaveFailed(["Код", "разбор B"])).toBe("Критики не сохранились: 2 настройки");
    await waitFor(() => expect(trigger(craft)).toHaveTextContent(/^запускать$/));
    fail = false;
    await user.click(within(toast).getByRole("button", { name: "Повторить" }));
    await waitFor(() => expect(trigger(craft)).toHaveTextContent(/^не запускать$/));
    expect(calls).toHaveLength(2);
  });

  test("(12) craft-10, improve-15: «Вернуть все по умолчанию» arms in place with the count it discards — never a locked lens's stale «off» —, then writes all at once — blocked while nothing differs", async () => {
    const { api, calls } = fakeApi();
    // «Код» was turned off before a gate locked it: the reset cannot change it, so it neither counts nor writes it
    const choices: CriticChoices = { lenses: { "review.runtime": { run: false, at: at(40) }, "map.craft-assess": { run: null, at: at(41) }, "review.code": { run: false, at: at(39) } }, assessments: { B: { mode: "off", model: null, at: at(40) } } };
    const { user, dialog } = await open(runOf({ choices }), api);
    const reset = within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" });
    expect(reset).not.toHaveAttribute("aria-disabled");
    await user.click(reset);
    expect(reset).toHaveAccessibleName("Вернуть 2 настройки по умолчанию?");
    expect(calls).toEqual([]);
    // leaving the button disarms it
    await user.tab();
    expect(reset).toHaveAccessibleName("Вернуть все по умолчанию");
    await user.click(reset);
    await user.click(reset);
    expect(calls).toEqual([{ run: KEY, lenses: { "review.runtime": null }, assessments: { B: { mode: null, model: null } } }]);
    expect(trigger(row(dialog, "review.runtime"))).toHaveTextContent(/^запускать$/);
    expect(reset).toHaveAccessibleName("Вернуть все по умолчанию");
    expect(reset).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Shift}");
    act(() => reset.focus());
    expect(await screen.findByText("Менять нечего — всё, что ещё можно изменить, по умолчанию")).toBeInTheDocument();
    await user.click(reset);
    expect(calls).toHaveLength(1);
  });

  test("(13) craft-9: the run closes while the dialog is open — each select becomes its value as text, the locked rows keep their reason, the description says why", async () => {
    const choices: CriticChoices = { lenses: { "review.runtime": { run: false, at: at(40) } }, assessments: {} };
    const { dialog, rerender } = await open(runOf({ choices }));
    rerender(runOf({ choices, closed: true }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    expect(dialog.querySelector("[data-slot=settings-description]")).toHaveTextContent(/^Прогон закрыт — критики больше не меняются\s*квадрат — ваш выбор, без него — по умолчанию$/);
    const runtime = row(dialog, "review.runtime");
    expect(value(runtime)).toHaveTextContent(/^ваш выбор не запускать$/);
    expect(runtime.querySelector("[data-slot=setting-value] [data-slot=own-mark]")).not.toBeNull();
    expect(value(row(dialog, "review.code"))).toHaveTextContent(/^обязателен$/);
    expect(line(row(dialog, "review.code"))).toHaveTextContent(/^без отчёта критика кода ревью не пройти$/);
    expect(within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" })).toHaveAttribute("aria-disabled", "true");
  });

  test("craft-4 (models', one family): critics.json turns unreadable while the dialog is open — the reset is blocked for that cause", async () => {
    const choices: CriticChoices = { lenses: { "review.runtime": { run: false, at: at(40) } }, assessments: {} };
    const { user, dialog, rerender } = await open(runOf({ choices }));
    rerender(runOf({ error: "Unexpected end of JSON input" }));
    const reset = within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" });
    expect(reset).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Shift}");
    act(() => reset.focus());
    expect(await screen.findByText("critics.json не прочитан — исправьте или удалите его: без файла всё по умолчанию")).toBeInTheDocument();
  });

  test("(14) a closed run opens read-only: what ran per stage and what was off from when, no footer", async () => {
    const { dialog } = await open(runOf({ closed: true, choices: { lenses: { "review.runtime": { run: false, at: at(18) } }, assessments: {} } }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Вернуть все по умолчанию" })).toBeNull();
    expect(value(row(dialog, "review.craft"))).toHaveTextContent(/^запускать$/);
    expect(row(dialog, "review.parity")).toBeNull();
    expect(line(row(dialog, "review.runtime"))).toHaveTextContent(/^с прохода 1 · 11:30 МСК — без проверки серверной части юнитов$/);
    // p3 craft-3 · the operator's own value says «ваш выбор» to a screen reader too, in its own text
    expect(value(row(dialog, "review.runtime"))).toHaveTextContent(/^ваш выбор не запускать$/);
  });

  test("(15) craft-9, craft-3 (models', one family): critics.json cannot be read — the defaults read-only with the locks' reasons; the description says what failed, then its cause giving way to the fix", async () => {
    const { dialog } = await open(runOf({ error: "Unexpected end of JSON input" }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    const description = dialog.querySelector("[data-slot=settings-description]") as HTMLElement;
    expect(description.firstElementChild).toHaveTextContent(/^critics\.json в папке прогона не прочитан — критики запускаются по умолчанию$/);
    expect(description.querySelector("[data-slot=ask-cause]")).toHaveTextContent(/^Unexpected end of JSON input$/);
    expect(description.querySelector("[data-slot=wait-ask]")).toHaveTextContent(/^· исправьте или удалите файл$/);
    expect(description.querySelector("[data-slot=wait-ask]")).toHaveClass("shrink-0");
    expect(line(row(dialog, "assess.improve"))).toHaveTextContent(/^когда находки закрыты, новый проход строится из улучшений$/);
  });

  test("(16) Escape closes it and focus returns to «изменить»", async () => {
    const { user } = await open(runOf());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "изменить" })).toHaveFocus();
  });
});
