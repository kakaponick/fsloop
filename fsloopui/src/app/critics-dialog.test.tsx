// @vitest-environment jsdom
// The walk of surfaces/critics.md → WALK, each state on the dialog alone: the six stage groups and the A/B group in the
// run's order with their 13 lens rows; a lens turned off at once with the pencil square and its consequence; a critic
// already running; the stage a choice applied from and the launch a lens came back with; the amber mismatch; a locked
// row's blocked select with its reason; a row that never runs here; A/B's two selects — «в контексте» turning the model
// into text, A's «не запускать» listed and disabled —, the spend line; a failed save reverting with the toast; the
// reset, blocked while nothing differs; the run closing, a closed run and an unreadable critics.json read-only; focus
// back on close; nothing moving on a change (Strict 1).
import "../ui/test-setup.ts";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { runCritics, stageOf, type CriticChoices, type CriticLaunch, type CriticLocks } from "../../shared/critics.ts";
import type { ServedRun } from "../../shared/model.ts";
import { roleModels } from "../../shared/models.ts";
import { ApiProvider, type Api, type CriticsBody, type SavedCritics } from "@/api";
import { GROUP_HEADING, LinkButton } from "../ui/index.ts";
import { UiProvider } from "../ui/provider.tsx";
import { ClockProvider } from "./clock.tsx";
import { CriticsDialog } from "./critics-dialog.tsx";
import { abMissed, INLINE_LINE, lockedLine } from "./words.ts";

/** 24.11.2026 12:00 МСК. */
const NOW = Date.parse("2026-11-24T09:00:00Z");
const at = (minute: number) => new Date(Date.UTC(2026, 10, 24, 8, minute)).toISOString();
const KEY = "fsloop/a64b4978";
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

function runOf({ choices = NONE, launches = BASE, stages = STAGES, locks = LOCKS, running = [], closed = false, error = null }: { choices?: CriticChoices; launches?: CriticLaunch[]; stages?: typeof STAGES; locks?: CriticLocks; running?: { agent: string; description: string; name: string; startedAt: string }[]; closed?: boolean; error?: string | null } = {}): ServedRun {
  const critics = runCritics({ choices, locks, launches, running, stages, abDefault: "sonnet", error });
  const models = roleModels({ defaults: { "fsloop-critic": "opus" }, choices: {}, launches: [], running: [], error: null });
  return { key: KEY, closed, now: closed ? null : { stage: "p1-fix", step: null, since: null, running: running.length, redGate: null }, launches, findings: [], units: [], journal: [], models, critics } as unknown as ServedRun;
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
const trigger = (r: HTMLElement, name?: RegExp) => (name ? within(r).getByRole("combobox", { name }) : within(r).getByRole("combobox"));

describe("the dialog of the run's critics", () => {
  test("(2) the title, the reserved description, the six stages and A/B in the run's order, 13 lens rows and 2 assessments", async () => {
    const { dialog } = await open(runOf());
    expect(dialog.querySelector("[data-slot=settings-description]")).toHaveTextContent("Выбор действует со следующего запуска критика; критик, который уже работает, доработает как был запущен");
    // craft-6: a heading names its group alone — the launches are each row's own line, never a bare sum over them (ux 2)
    const headings = [...dialog.querySelectorAll("[data-slot=group-heading]")].map((h) => [h.querySelector("h3 span")?.textContent, h.querySelector("[data-slot=group-count]")?.textContent]);
    expect(headings).toEqual([
      ["карта", ""],
      ["декомпозиция", ""],
      ["ревью", ""],
      ["проверка исправлений", ""],
      ["приёмка", ""],
      ["интеграция", ""],
      ["Оценки A и B критика дизайна", ""],
    ]);
    expect(rows(dialog).map((r) => r.getAttribute("data-key"))).toEqual([
      "map.craft-assess",
      "decompose.shape",
      "decompose.design",
      "review.code",
      "review.runtime",
      "review.craft",
      "review.parity",
      "verdict.craft-verdict",
      "verdict.code-verdict",
      "assess.craft-assess",
      "assess.parity-assess",
      "assess.improve",
      "integrate.craft-verdict",
      "A",
      "B",
    ]);
    const map = row(dialog, "map.craft-assess");
    expect(map.querySelector("[data-slot=setting-word]")).toHaveTextContent("Базовая оценка дизайна");
    // craft-11: a default is the value alone, as on the A/B triggers; the operator's own carries the pencil square
    expect(trigger(map)).toHaveTextContent(/^запускать$/);
    expect(within(dialog).getAllByRole("combobox").filter((c) => c.textContent?.includes("по умолчанию"))).toEqual([]);
    expect(line(map)).toHaveTextContent("craft assess · 2 запуска");
    expect(line(map).querySelector(".font-mono")).toHaveTextContent("craft assess");
    expect(line(row(dialog, "review.runtime"))).toHaveTextContent(/^runtime · 0 запусков$/);
    expect(line(map)).toHaveClass("text-muted-foreground");
    // the spend of the assessments: 6 sub-agents of three craft launches
    expect([...dialog.querySelectorAll("[data-slot=group-heading]")].at(-1)?.querySelector("p")).toHaveTextContent(/^в этом прогоне 6 оценок · 6,3 млн токенов$/);
  });

  test("(3, 4) a lens turned off at once: the pencil square, its consequence from the next review; the trigger keeps its width, no row moves", async () => {
    const { api, calls } = fakeApi();
    const { user, dialog } = await open(runOf(), api);
    const runtime = row(dialog, "review.runtime");
    const width = trigger(runtime).className;
    const order = rows(dialog).map((r) => r.getAttribute("data-key"));
    await user.click(trigger(runtime));
    expect(screen.getByRole("option", { name: /^по умолчанию/ }).querySelector("[data-slot=option-detail]")).toHaveTextContent("— запускать");
    await user.click(screen.getByRole("option", { name: /^не запускать/ }));
    expect(trigger(runtime)).toHaveTextContent(/^не запускать$/);
    expect(trigger(runtime).querySelector("[data-slot=own-mark]")).toHaveClass("bg-pencil");
    expect(trigger(runtime).className).toBe(width);
    expect(line(runtime)).toHaveTextContent("runtime · со следующего ревью — серверную часть юнитов никто не проверит");
    expect(line(runtime)).toHaveClass("text-ink-2");
    expect(rows(dialog).map((r) => r.getAttribute("data-key"))).toEqual(order);
    expect(calls).toEqual([{ run: KEY, lenses: { "review.runtime": false } }]);
  });

  test("(5) a critic of that lens already running keeps its setup, and its line says so", async () => {
    const { user, dialog } = await open(runOf({ running: [{ agent: "fsloop-critic", description: "critic craft", name: "critic craft", startedAt: at(40) }] }));
    const craft = row(dialog, "review.craft");
    await user.click(trigger(craft));
    await user.click(screen.getByRole("option", { name: /^не запускать/ }));
    expect(line(craft)).toHaveTextContent("craft · со следующего ревью — дизайн юнитов никто не проверит · ревью · критик дизайна уже работает — доработает как запущен");
  });

  test("(6) applied: off from the stage gated after the choice with no launch of it; back on from its first launch, a link to its report", async () => {
    const off = await open(runOf({ choices: { lenses: { "review.runtime": { run: false, at: at(18) } }, assessments: {} } }));
    expect(line(row(off.dialog, "review.runtime"))).toHaveTextContent("runtime · выключен с ревью прохода 1 · 11:30 МСК");
    expect(trigger(row(off.dialog, "review.runtime")).querySelector("[data-slot=own-mark]")).not.toBeNull();
    off.view.unmount();
    const on = await open(runOf({ choices: { lenses: { "review.craft": { run: null, at: at(18) } }, assessments: {} } }));
    const craft = line(row(on.dialog, "review.craft"));
    expect(craft).toHaveTextContent("craft · с запуска critic craft · 11:21 МСК");
    expect(within(craft).getByRole("link", { name: "critic craft" })).toHaveAttribute("href", `/r/${KEY}?view=reports&report=p1-review-critic-craft`);
  });

  test("(7) not applied: a lens off, yet launched after the choice — the amber margin dot, its line in ink-1", async () => {
    const { dialog } = await open(runOf({ choices: { lenses: { "review.craft": { run: false, at: at(18) } }, assessments: {} } }));
    const craft = row(dialog, "review.craft");
    expect(craft.querySelector("[data-slot=setting-margin] [data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    // craft-12: the launch is a link to its report; the stage is the heading the row stands under (ux 2)
    expect(line(craft)).toHaveTextContent(/^craft · выключен, но прогон запустил его: critic craft · проход 1$/);
    expect(within(line(craft)).getByRole("link", { name: "critic craft" })).toHaveAttribute("href", `/r/${KEY}?view=reports&report=p1-review-critic-craft`);
    expect(line(craft)).toHaveClass("text-foreground");
  });

  test("craft-15: each heading in the dialog stands between two rules, so it opens its group and never reads as the foot of the row above", async () => {
    const { dialog } = await open(runOf());
    const headings = [...dialog.querySelectorAll("[data-slot=group-heading]")];
    expect(headings).toHaveLength(7);
    for (const h of headings) expect(h).toHaveClass("border-t", "border-b", "border-rule");
  });

  test("code-16: before the run is read, the loading box has the rows' height — 13 lens rows of 44 px and 2 assessments of 52 under 6 headings of 28 and one of 48, and the list's border", async () => {
    const { dialog } = await open(null);
    expect(dialog.querySelector<HTMLElement>("[data-slot=settings-loading]")?.style.height).toBe("893px");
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
    // the room: 720 − the body's pad and gutter − the margin − the line's pads ≈ 640 px of xs text, ≈ 90 characters
    const around = (w: { before: string; after: string }) => `${w.before}craft · notifications${w.after}`;
    const lines = [
      INLINE_LINE,
      around(abMissed({ reason: "mode", children: 12, models: [] })),
      around(abMissed({ reason: "mode", children: 0, models: [] })),
      around(abMissed({ reason: "model", children: 2, models: ["claude-opus-4-5", "claude-sonnet-4-5"] })),
    ];
    expect(lines).toEqual([
      "без независимого взгляда: отчёт критика помечается DEGRADED",
      "вопреки вашему выбору craft · notifications запустил 12 отдельных агентов",
      "вопреки вашему выбору craft · notifications не запустил ни одного отдельного агента",
      "вопреки вашему выбору craft · notifications запустил оценку на opus, sonnet",
    ]);
    expect(lines.map((l) => l.split(" ").length)).toEqual([7, 10, 12, 11]);
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(90);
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
    // ux 2: the trigger already says what was chosen, and the row's word which assessment — the line says what contradicts it
    expect(line(a)).toHaveTextContent(/^вопреки вашему выбору critic craft запустил 2 отдельных агента$/);
    expect(within(line(a)).getByRole("link", { name: "critic craft" })).toHaveAttribute("href", `/r/${KEY}?view=reports&report=p1-review-critic-craft`);
    expect(line(a)).toHaveClass("text-foreground");
  });

  test("(8) a lens a gate needs: its select is the blocked action, «обязателен» on its line, the reason in its tooltip", async () => {
    const { user, dialog } = await open(runOf());
    const code = row(dialog, "review.code");
    expect(line(code)).toHaveTextContent("code · каждое ревью · обязателен · 1 запуск");
    expect(trigger(code)).toHaveTextContent(/^запускать$/);
    expect(trigger(code)).toHaveAttribute("aria-readonly", "true");
    await user.keyboard("{Shift}");
    act(() => trigger(code).focus());
    await waitFor(() => expect(trigger(code)).toHaveAccessibleDescription("Не выключается: гейт ревью ждёт отчёт критика кода — без него прогон встанет"));
    expect(trigger(row(dialog, "review.runtime"))).not.toHaveAttribute("aria-readonly");
  });

  test("craft-8: a locked line reads whole beside the lens select of a 720 px dialog — its widest real form, the parts of WALK 8, within 70 characters", () => {
    // the room: 720 − the body's pad and gutter − the margin − the line's pads − the 144 px select ≈ 500 px of xs text
    const every = stageOf("verdict").every;
    const none = `craft verdict · ${lockedLine(every, 0)}`;
    expect(none).toBe("craft verdict · каждая проверка исправлений · обязателен · 0 запусков");
    expect(none.split(" ")).toHaveLength(11);
    const most = `craft verdict · ${lockedLine(every, 16)}`;
    expect(most).toBe("craft verdict · каждая проверка исправлений · обязателен · 16 запусков");
    expect(Math.max(none.length, most.length)).toBeLessThanOrEqual(70);
  });

  test("(9) a lens that never runs in this run: blocked, with why — no source, or its stage passed", async () => {
    const { user, dialog, view } = await open(runOf());
    const parity = row(dialog, "review.parity");
    // craft-2: the trigger takes the row's state, so it and line 2 say one thing, and line 2 does not repeat it (ux 2)
    expect(trigger(parity)).toHaveTextContent(/^не запускается$/);
    expect(line(parity)).toHaveTextContent(/^parity · 0 запусков$/);
    await user.keyboard("{Shift}");
    act(() => trigger(parity).focus());
    await waitFor(() => expect(trigger(parity)).toHaveAccessibleDescription("Не запускается: прогон ничего не переносит из старой системы"));
    view.unmount();
    const passed = await open(runOf({ locks: { locked: {}, never: { "map.craft-assess": "stage-passed" } } }));
    const map = trigger(row(passed.dialog, "map.craft-assess"));
    await passed.user.keyboard("{Shift}");
    act(() => map.focus());
    await waitFor(() => expect(map).toHaveAccessibleDescription("Этап «карта» в этом прогоне пройден — больше не запускается"));
  });

  test("(10) A/B: «Запуск» and «Модель»; in context the model is the critic's, as text; A's «не запускать» listed, disabled, with its reason", async () => {
    const { api, calls } = fakeApi();
    const { user, dialog } = await open(runOf(), api);
    const a = row(dialog, "A");
    expect(line(a)).toHaveTextContent(/^разбор дизайна, баллы critique$/);
    // code-53: each select is named by its row's word, then its own label — A's and B's never share a name
    expect(trigger(a, /^Оценка A Запуск/)).toHaveTextContent(/^Запуск:отдельным агентом$/);
    expect(trigger(a, /^Оценка A Модель/)).toHaveTextContent(/^Модель:sonnet$/);
    expect(trigger(row(dialog, "B"), /^Оценка B Запуск/)).toBeInTheDocument();
    expect(trigger(row(dialog, "B"), /^Оценка B Модель/)).toBeInTheDocument();
    const modeWidth = trigger(a, /^Оценка A Запуск/).className;
    await user.click(trigger(a, /^Оценка A Запуск/));
    const offA = screen.getByRole("option", { name: /^не запускать/ });
    expect(offA).toHaveAttribute("aria-disabled", "true");
    expect(offA).toHaveAttribute("title", "Без оценки A у критика дизайна нет баллов critique");
    await user.click(screen.getByRole("option", { name: /^в контексте критика/ }));
    expect(trigger(a, /^Оценка A Запуск/)).toHaveTextContent(/^Запуск:в контексте критика$/);
    expect(trigger(a, /^Оценка A Запуск/).className).toBe(modeWidth);
    expect(within(a).queryByRole("combobox", { name: /Модель/ })).toBeNull();
    expect(a.querySelector("[data-slot=setting-value]")).toHaveTextContent("модель критика · opus");
    // code-52: why the model is not chosen here is a Hint a keyboard user reaches (WALK 10)
    const model = a.querySelector("[data-slot=setting-value]")?.firstElementChild as HTMLElement;
    await user.keyboard("{Shift}");
    act(() => model.focus());
    expect(model).toHaveFocus();
    await waitFor(() => expect(model).toHaveAccessibleDescription("В контексте оценка идёт на модели критика — её меняют в «Модели агентов»"));
    expect(line(a)).toHaveTextContent(/^без независимого взгляда: отчёт критика помечается DEGRADED$/);
    expect(calls).toEqual([{ run: KEY, assessments: { A: { mode: "inline", model: null } } }]);
    // B off: no model to choose
    const b = row(dialog, "B");
    await user.click(trigger(b, /^Оценка B Запуск/));
    await user.click(screen.getByRole("option", { name: /^не запускать/ }));
    expect(b.querySelector("[data-slot=setting-value]")).toHaveTextContent("—");
  });

  test("(11) a failed save goes back to the saved value and raises «Критики не сохранились» with its cause and «Повторить»", async () => {
    let fail = true;
    const { api, calls } = fakeApi(async (body) => {
      if (fail) throw new Error("Прогон fsloop/a64b4978 закрыт — критики не меняются");
      return { critics: { lenses: { "review.craft": { run: body.lenses?.["review.craft"] ?? null, at: at(45) } }, assessments: {} }, at: at(45) };
    });
    const { user, dialog } = await open(runOf(), api);
    const craft = row(dialog, "review.craft");
    await user.click(trigger(craft));
    await user.click(screen.getByRole("option", { name: /^не запускать/ }));
    const toast = (await screen.findByText("Критики не сохранились")).closest("[data-slot=toast]") as HTMLElement;
    expect(toast).toHaveTextContent("Прогон fsloop/a64b4978 закрыт — критики не меняются");
    await waitFor(() => expect(trigger(craft)).toHaveTextContent(/^запускать$/));
    fail = false;
    await user.click(within(toast).getByRole("button", { name: "Повторить" }));
    await waitFor(() => expect(trigger(craft)).toHaveTextContent(/^не запускать$/));
    expect(calls).toHaveLength(2);
  });

  test("(12) «Вернуть все по умолчанию» in one write — blocked while nothing differs", async () => {
    const { api, calls } = fakeApi();
    const choices: CriticChoices = { lenses: { "review.runtime": { run: false, at: at(40) }, "map.craft-assess": { run: null, at: at(41) } }, assessments: { B: { mode: "off", model: null, at: at(40) } } };
    const { user, dialog } = await open(runOf({ choices }), api);
    const reset = within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" });
    expect(reset).not.toHaveAttribute("aria-disabled");
    await user.click(reset);
    expect(calls).toEqual([{ run: KEY, lenses: { "review.runtime": null }, assessments: { B: { mode: null, model: null } } }]);
    expect(trigger(row(dialog, "review.runtime"))).toHaveTextContent(/^запускать$/);
    expect(reset).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Shift}");
    act(() => reset.focus());
    expect(await screen.findByText("Всё уже по умолчанию — менять нечего")).toBeInTheDocument();
    await user.click(reset);
    expect(calls).toHaveLength(1);
  });

  test("(13) the run closes while the dialog is open: each select becomes its value as text, the description says why", async () => {
    const choices: CriticChoices = { lenses: { "review.runtime": { run: false, at: at(40) } }, assessments: {} };
    const { dialog, rerender } = await open(runOf({ choices }));
    rerender(runOf({ choices, closed: true }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    expect(dialog.querySelector("[data-slot=settings-description]")).toHaveTextContent("Прогон закрыт — критики больше не меняются");
    const runtime = row(dialog, "review.runtime");
    expect(runtime.querySelector("[data-slot=setting-value]")).toHaveTextContent(/^не запускать$/);
    expect(runtime.querySelector("[data-slot=setting-value] [data-slot=own-mark]")).not.toBeNull();
    expect(within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" })).toHaveAttribute("aria-disabled", "true");
  });

  test("(14) a closed run opens read-only: what ran per stage and what was off from when, no footer", async () => {
    const { dialog } = await open(runOf({ closed: true, choices: { lenses: { "review.runtime": { run: false, at: at(18) } }, assessments: {} } }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Вернуть все по умолчанию" })).toBeNull();
    expect(row(dialog, "review.code").querySelector("[data-slot=setting-value]")).toHaveTextContent(/^запускать$/);
    expect(row(dialog, "review.parity").querySelector("[data-slot=setting-value]")).toHaveTextContent(/^не запускается$/);
    expect(line(row(dialog, "review.runtime"))).toHaveTextContent("runtime · выключен с ревью прохода 1 · 11:30 МСК");
  });

  test("(15) critics.json cannot be read: the defaults read-only, the description names the file and its cause", async () => {
    const { dialog } = await open(runOf({ error: "Unexpected end of JSON input" }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    expect(dialog.querySelector("[data-slot=settings-description]")).toHaveTextContent("critics.json в папке прогона не прочитан: Unexpected end of JSON input — исправьте или удалите файл, чтобы менять критиков");
  });

  test("(16) Escape closes it and focus returns to «изменить»", async () => {
    const { user } = await open(runOf());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "изменить" })).toHaveFocus();
  });
});
