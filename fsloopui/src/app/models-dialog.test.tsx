// @vitest-environment jsdom
// The walk of surfaces/models.md → WALK, each state on the dialog alone: the nine roles in their fixed order with
// their models and defaults; a choice saved at once with the pencil square and «со следующего запуска»; a running
// launch's line; the launch a choice applied from; the amber mismatch; a failed save reverting with the toast and
// «Повторить»; back to default per role and for all; the setup roles blocked past «настройка проекта»; a closed run
// and an unreadable models.json read-only; the run closing while the dialog is open; focus back to the trigger.
import "../ui/test-setup.ts";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import type { ServedRun } from "../../shared/model.ts";
import { roleModels, type Choices, type RoleLaunch } from "../../shared/models.ts";
import { ApiProvider, type Api, type ModelsBody, type SavedModels } from "@/api";
import { LinkButton } from "../ui/index.ts";
import { UiProvider } from "../ui/provider.tsx";
import { ClockProvider } from "./clock.tsx";
import { textWidth } from "./layout-testing.ts";
import { ModelsDialog } from "./models-dialog.tsx";

/** 24.11.2026 12:00 МСК. */
const NOW = Date.parse("2026-11-24T09:00:00Z");
const at = (minute: number) => new Date(Date.UTC(2026, 10, 24, 8, minute)).toISOString();
const KEY = "fsloop/a64b4978";
const DEFAULTS = { "fsloop-implement": "opus", "fsloop-critic": "opus", "fsloop-debug": "opus", Explore: "sonnet", "spike-researcher": "opus", "cold-read": "haiku", "prod-check": "sonnet", "fsloop-shots": "opus", "shots-proof": "sonnet" } as const;

const implement = (k: number, minute: number, model: string): RoleLaunch & { agent: string; stage: string } => ({ id: `p1-units-u${k}-implement`, agent: "fsloop-implement", stage: "p1-units", name: `u${k} · исполнитель`, model, startedAt: at(minute) });
/** This run's shape: 16 implementer launches on opus, the map on sonnet, one critic on opus. */
const BASE = [...Array.from({ length: 16 }, (_, k) => implement(k + 1, k, "claude-opus-5-5")), { id: "p1-map-map", agent: "Explore", stage: "p1-map", name: "карта", model: "claude-sonnet-5-5", startedAt: at(0) }, { id: "p1-map-craft-shell", agent: "fsloop-critic", stage: "p1-map", name: "craft · shell", model: "claude-opus-5-5", startedAt: at(1) }];

function runOf({ choices = {}, launches = BASE, running = [{ agent: "fsloop-implement", name: "u19 · исполнитель", startedAt: at(30) }], closed = false, stage = "p1-units", error = null }: { choices?: Choices; launches?: typeof BASE; running?: { agent: string; name: string; startedAt: string }[]; closed?: boolean; stage?: string; error?: string | null } = {}): ServedRun {
  const models = roleModels({ defaults: DEFAULTS, choices, launches, running, error });
  return { key: KEY, closed, now: closed ? null : { stage, step: null, since: null, running: running.length, redGate: null }, launches, findings: [], units: [], journal: [], models } as unknown as ServedRun;
}

/** An API whose models write answers as the server would, or with the refusal given. */
function fakeApi(answer: (body: ModelsBody) => Promise<SavedModels> = async (body) => ({ models: Object.fromEntries(Object.entries(body.models).map(([k, m]) => [k, { model: m, at: at(45) }])), at: at(45) })) {
  const calls: ModelsBody[] = [];
  const api = { models: vi.fn(async (body: ModelsBody) => (calls.push(body), answer(body))) } as unknown as Api;
  return { api, calls };
}

function Tree({ run, api, children }: { run: ServedRun | null; api: Api; children?: ReactNode }) {
  return (
    <UiProvider>
      <ClockProvider now={NOW}>
        <ApiProvider value={api}>
          <MemoryRouter>
            <ModelsDialog run={run} now={NOW} trigger={<LinkButton>изменить</LinkButton>} />
            {children}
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
  const dialog = await screen.findByRole("dialog", { name: "Модели агентов" });
  return { user, view, dialog, rerender: (next: ServedRun) => view.rerender(<Tree run={next} api={api} />) };
}

const rows = (dialog: HTMLElement) => [...dialog.querySelectorAll<HTMLElement>("[data-slot=setting-row]")];
const row = (dialog: HTMLElement, word: string) => rows(dialog).find((r) => r.querySelector("[data-slot=setting-word]")?.textContent === word) as HTMLElement;
const line = (r: HTMLElement) => r.querySelector("[data-slot=setting-line]") as HTMLElement;
const trigger = (r: HTMLElement) => within(r).getByRole("combobox");

describe("the dialog of the run's agent models", () => {
  test("(2) the title, the reserved description, then the nine roles in their fixed order, each with its model and its launches", async () => {
    const { dialog } = await open(runOf());
    expect(dialog.querySelector("[data-slot=settings-description]")).toHaveTextContent("Выбор действует со следующего запуска роли; запуск, который уже идёт, доработает на прежней модели");
    expect(rows(dialog).map((r) => r.querySelector("[data-slot=setting-word]")?.textContent)).toEqual(["исполнитель", "критик", "отладчик", "карта", "разведка", "проверка текстов интерфейса", "проверка продакшена", "рецепт съёмки кадров", "проверка снятых кадров"]);
    const first = row(dialog, "исполнитель");
    // craft-11: a default is its value alone, as in «Критики прогона»; the operator's own carries the pencil square
    expect(trigger(first)).toHaveTextContent(/^opus$/);
    expect(trigger(first)).toHaveAccessibleName("исполнитель opus");
    expect(line(first)).toHaveTextContent("fsloop-implement · 16 запусков на opus · 1 работает");
    expect(line(first).querySelector(".font-mono")).toHaveTextContent("fsloop-implement");
    expect(line(row(dialog, "карта"))).toHaveTextContent("Explore · 1 запуск на sonnet");
    expect(trigger(row(dialog, "проверка текстов интерфейса"))).toHaveTextContent(/^haiku$/);
    expect(line(row(dialog, "отладчик"))).toHaveTextContent("fsloop-debug · запусков не было");
    // at rest the line is ink-3, and no margin holds a dot
    expect(line(first)).toHaveClass("text-muted-foreground");
    expect(dialog.querySelector("[data-slot=setting-row] [data-slot=dot]")).toBeNull();
  });

  test("(3–5) a choice is saved at once: the pencil square and the word, «со следующего запуска» and the running launch's line; the trigger keeps its width", async () => {
    const { api, calls } = fakeApi();
    const { user, dialog } = await open(runOf(), api);
    const first = row(dialog, "исполнитель");
    const width = trigger(first).className;
    await user.click(trigger(first));
    // craft-13: what the default holds against a pinned model — the default lets the run pick another
    expect(screen.getByRole("option", { name: /^по умолчанию/ }).querySelector("[data-slot=option-detail]")).toHaveTextContent(/^— opus, если прогон не выберет другую$/);
    expect(screen.getByRole("option", { name: /^opus/ })).toHaveTextContent("opus16");
    await user.click(screen.getByRole("option", { name: /^sonnet/ }));
    expect(trigger(first)).toHaveTextContent(/^sonnet$/);
    expect(trigger(first).querySelector("[data-slot=own-mark]")).toHaveClass("bg-pencil");
    expect(trigger(first).className).toBe(width);
    // the role word is the row's own, and the description already says a running launch keeps its model (ux 2)
    expect(line(first)).toHaveTextContent(/^fsloop-implement · со следующего запуска · запуск u19 уже работает$/);
    expect(line(first)).toHaveClass("text-ink-2");
    expect(calls).toEqual([{ run: KEY, models: { "fsloop-implement": "sonnet" } }]);
  });

  test("(6) once the next launch lands: «sonnet с запуска u17 · 11:42 МСК», the launch a link to its report", async () => {
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(40) } };
    const { dialog } = await open(runOf({ choices, launches: [...BASE, implement(17, 42, "claude-sonnet-5-5")], running: [] }));
    const first = row(dialog, "исполнитель");
    expect(line(first)).toHaveTextContent(/^fsloop-implement · sonnet с запуска u17 · 11:42 МСК$/);
    expect(within(line(first)).getByRole("link", { name: "u17" })).toHaveAttribute("href", `/r/${KEY}?view=reports&report=p1-units-u17-implement`);
    expect(trigger(first).querySelector("[data-slot=own-mark]")).not.toBeNull();
  });

  test("(7) craft-12: the role's latest launch went on another model — the amber dot in the margin, its line in ink-1, the launch a link to its report", async () => {
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(40) } };
    const { dialog } = await open(runOf({ choices, launches: [...BASE, implement(17, 42, "claude-sonnet-5-5"), implement(18, 50, "claude-opus-5-5")], running: [] }));
    const first = row(dialog, "исполнитель");
    expect(first.querySelector("[data-slot=setting-margin] [data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    // the trigger already reads the chosen sonnet (ux 2)
    expect(line(first)).toHaveTextContent(/^fsloop-implement · запуск u18 ушёл на opus$/);
    expect(within(line(first)).getByRole("link", { name: "u18" })).toHaveAttribute("href", `/r/${KEY}?view=reports&report=p1-units-u18-implement`);
    expect(line(first)).toHaveClass("text-foreground");
  });

  test("code-1: a choice the run reads back acts like any saved one — «с запуска …» once a later launch lands, amber once the latest goes on another family", async () => {
    const { api } = fakeApi();
    const { user, dialog, rerender } = await open(runOf({ running: [] }), api);
    const first = row(dialog, "исполнитель");
    await user.click(trigger(first));
    await user.click(screen.getByRole("option", { name: /^sonnet/ }));
    await waitFor(() => expect(api.models).toHaveBeenCalledOnce());
    // the server stamped it 11:45; the run reads it back with u17 started after it on sonnet
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(45) } };
    rerender(runOf({ choices, launches: [...BASE, implement(17, 50, "claude-sonnet-5-5")], running: [] }));
    await waitFor(() => expect(line(first)).toHaveTextContent(/^fsloop-implement · sonnet с запуска u17 · 11:50 МСК$/));
    rerender(runOf({ choices, launches: [...BASE, implement(17, 50, "claude-sonnet-5-5"), implement(18, 55, "claude-opus-5-5")], running: [] }));
    expect(line(first)).toHaveTextContent(/^fsloop-implement · запуск u18 ушёл на opus$/);
    expect(first.querySelector("[data-slot=setting-margin] [data-slot=dot]")).toHaveAttribute("data-tone", "warning");
  });

  test("craft-4: at 640 px the applied row and the amber row read whole — no role word in the role's own row, a short mismatch, «МСК» kept", async () => {
    // the dialog's 640 px, less its border and padding (2 + 32), the row's margin (24), the line's insets (8 + 12) and
    // the trigger (208); the body's gutter sits in the dialog's right padding
    const room = 640 - 2 - 32 - 24 - 8 - 12 - 208;
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(40) }, "fsloop-critic": { model: "haiku" as const, at: at(40) } };
    const schedules = { id: "p1-review-craft-schedules", agent: "fsloop-critic", stage: "p1-review", name: "craft · schedules", model: "claude-opus-5-5", startedAt: at(44) };
    const { dialog } = await open(runOf({ choices, launches: [...BASE, implement(17, 42, "claude-sonnet-5-5"), schedules], running: [] }));
    const pinned: [string, string, string][] = [
      ["исполнитель", "fsloop-implement", " · sonnet с запуска u17 · 11:42 МСК"],
      ["критик", "fsloop-critic", " · запуск craft · schedules ушёл на opus"],
    ];
    for (const [word, id, rest] of pinned) {
      expect(line(row(dialog, word)).textContent).toBe(`${id}${rest}`);
      expect(textWidth(id, { size: 12, mono: true }) + textWidth(rest, { size: 12 })).toBeLessThanOrEqual(room);
    }
  });

  test("code-16, code-56: before the run is read, the loading box has the rows' height — 9 × 44 px and the list's two borders — and the footer's box is reserved; the reset appears once the run reads writable", async () => {
    const { dialog, rerender } = await open(null);
    const loading = dialog.querySelector<HTMLElement>("[data-slot=settings-loading]");
    expect(loading?.style.height).toBe("398px");
    expect(loading?.querySelector("[data-slot=loading]")).toHaveTextContent("Загрузка…");
    const footer = dialog.querySelector("[data-slot=settings-footer]");
    expect(footer).toHaveClass("h-8");
    expect(within(dialog).queryByRole("button", { name: "Вернуть все по умолчанию" })).toBeNull();
    rerender(runOf());
    expect(within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" })).toBeInTheDocument();
  });

  test("(8) a failed save goes back to the saved value and raises «Модель не сохранилась» with its cause and «Повторить», which writes again", async () => {
    let fail = true;
    const { api, calls } = fakeApi(async (body) => {
      if (fail) throw new Error("Прогон fsloop/a64b4978 закрыт — модели не меняются");
      return { models: { "fsloop-critic": { model: body.models["fsloop-critic"] ?? null, at: at(45) } }, at: at(45) };
    });
    const { user, dialog } = await open(runOf(), api);
    const critic = row(dialog, "критик");
    await user.click(trigger(critic));
    await user.click(screen.getByRole("option", { name: /^haiku/ }));
    const toast = (await screen.findByText("Модель не сохранилась")).closest("[data-slot=toast]") as HTMLElement;
    expect(toast).toHaveTextContent("Прогон fsloop/a64b4978 закрыт — модели не меняются");
    await waitFor(() => expect(trigger(critic)).toHaveTextContent(/^opus$/));
    expect(line(critic)).toHaveTextContent("fsloop-critic · 1 запуск на opus");
    fail = false;
    await user.click(within(toast).getByRole("button", { name: "Повторить" }));
    await waitFor(() => expect(trigger(critic)).toHaveTextContent(/^haiku$/));
    expect(calls).toHaveLength(2);
  });

  test("(9) back to default: the option per role, and «Вернуть все по умолчанию» for every role at once — blocked while nothing differs", async () => {
    const { api, calls } = fakeApi();
    const { user, dialog } = await open(runOf({ choices: { "fsloop-debug": { model: "haiku", at: at(40) }, Explore: { model: null, at: at(41) } } }), api);
    const reset = within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" });
    expect(reset).not.toHaveAttribute("aria-disabled");
    await user.click(reset);
    expect(calls).toEqual([{ run: KEY, models: { "fsloop-debug": null } }]);
    expect(trigger(row(dialog, "отладчик"))).toHaveTextContent(/^opus$/);
    expect(reset).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Shift}");
    act(() => reset.focus());
    expect(await screen.findByText("Все роли уже по умолчанию — менять нечего")).toBeInTheDocument();
    await user.click(reset);
    expect(calls).toHaveLength(1);
  });

  test("(10) past «настройка проекта» the two setup roles are the blocked action with their reason", async () => {
    const { user, dialog, view } = await open(runOf({ stage: "p2-review" }));
    const shots = trigger(row(dialog, "рецепт съёмки кадров"));
    expect(shots).toHaveAttribute("aria-readonly", "true");
    expect(trigger(row(dialog, "проверка снятых кадров"))).toHaveAttribute("aria-readonly", "true");
    expect(trigger(row(dialog, "исполнитель"))).not.toHaveAttribute("aria-readonly");
    await user.keyboard("{Shift}");
    act(() => shots.focus());
    await waitFor(() => expect(shots).toHaveAccessibleDescription("Этап «настройка проекта» пройден — роль в прогоне больше не запускается"));
    view.unmount();
    const setup = await open(runOf({ stage: "init" }));
    expect(trigger(row(setup.dialog, "рецепт съёмки кадров"))).not.toHaveAttribute("aria-readonly");
  });

  test("(11) the run closes while the dialog is open: each select becomes its value as text, the description says why, the reset is blocked", async () => {
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(40) } };
    const { dialog, rerender } = await open(runOf({ choices }));
    rerender(runOf({ choices, closed: true }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    expect(dialog.querySelector("[data-slot=settings-description]")).toHaveTextContent("Прогон закрыт — модели больше не меняются");
    const first = row(dialog, "исполнитель");
    expect(first.querySelector("[data-slot=setting-value]")).toHaveTextContent(/^sonnet$/);
    expect(first.querySelector("[data-slot=setting-value] [data-slot=own-mark]")).not.toBeNull();
    expect(within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" })).toHaveAttribute("aria-disabled", "true");
  });

  test("(12) a closed run opens read-only: the models as text, the launches by model, no footer", async () => {
    const { dialog } = await open(runOf({ closed: true, running: [] }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Вернуть все по умолчанию" })).toBeNull();
    expect(row(dialog, "исполнитель").querySelector("[data-slot=setting-value]")).toHaveTextContent(/^opus$/);
    expect(line(row(dialog, "исполнитель"))).toHaveTextContent("fsloop-implement · 16 запусков на opus");
  });

  test("(13) models.json cannot be read: the defaults read-only, the description names the file and its cause", async () => {
    const { dialog } = await open(runOf({ error: "Unexpected end of JSON input" }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    expect(dialog.querySelector("[data-slot=settings-description]")).toHaveTextContent("models.json в папке прогона не прочитан: Unexpected end of JSON input — исправьте или удалите файл, чтобы выбирать модели");
    expect(within(dialog).queryByRole("button", { name: "Вернуть все по умолчанию" })).toBeNull();
  });

  test("(14) Escape closes it and focus returns to «изменить»", async () => {
    const { user } = await open(runOf());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "изменить" })).toHaveFocus();
  });
});
