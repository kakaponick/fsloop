// @vitest-environment jsdom
// The walk of surfaces/models.md → WALK, each state on the dialog alone: the eight roles in their fixed order with
// their models — a default saying so on its row, the operator's own after the pencil square; a choice saved at once
// with «со следующего запуска»; a running launch's line; the launch a choice applied from; the amber mismatch; a failed
// save reverting with the toast and «Повторить»; back to default per role and for all; the setup roles past «настройка
// проекта»; a closed run and an unreadable models.json read-only; the run closing while the dialog is open; focus back
// to the trigger.
import "../ui/test-setup.ts";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import type { ServedRun } from "../../shared/model.ts";
import { MODEL_WORDS, roleModels, type Choices, type ModelWord, type RoleLaunch } from "../../shared/models.ts";
import { ApiProvider, type Api, type ModelsBody, type SavedModels } from "@/api";
import { LinkButton } from "../ui/index.ts";
import { UiProvider } from "../ui/provider.tsx";
import { ClockProvider } from "./clock.tsx";
import { applyStylesheet, textWidth } from "./layout-testing.ts";
import { ModelsDialog } from "./models-dialog.tsx";
import { modelSaveFailed, ROLE_DOES } from "./settings-words.ts";

/** 24.11.2026 12:00 МСК. */
const NOW = Date.parse("2026-11-24T09:00:00Z");
const at = (minute: number) => new Date(Date.UTC(2026, 10, 24, 8, minute)).toISOString();
const KEY = "fsloop/a64b4978";
/** The run's last session, the one the operator resumes. */
const SESSION = "f2973ade-ab5e-4f9a-8c1f-c71ab1e2cdb5";
const DEFAULTS = { "fsloop-implement": "opus", "fsloop-critic": "opus", "fsloop-debug": "opus", Explore: "sonnet", "spike-researcher": "opus", "prod-check": "sonnet", "fsloop-shots": "opus", "shots-proof": "sonnet" } as const;

type TestLaunch = RoleLaunch & { agent: string; stage: string };
const implement = (k: number, minute: number, model: string): TestLaunch => ({ id: `p1-units-u${k}-implement`, agent: "fsloop-implement", stage: "p1-units", name: `u${k} · исполнитель`, model, startedAt: at(minute) });
/** This run's shape: 16 implementer launches on opus, the map on sonnet, one critic on opus. */
const BASE: TestLaunch[] = [...Array.from({ length: 16 }, (_, k) => implement(k + 1, k, "claude-opus-5-5")), { id: "p1-map-map", agent: "Explore", stage: "p1-map", name: "карта", model: "claude-sonnet-5-5", startedAt: at(0) }, { id: "p1-map-craft-shell", agent: "fsloop-critic", stage: "p1-map", name: "craft · shell", model: "claude-opus-5-5", startedAt: at(1) }];

function runOf({ choices = {}, launches = BASE, running = [{ agent: "fsloop-implement", name: "u19 · исполнитель", startedAt: at(30) }], closed = false, stage = "p1-units", error = null, fast = null }: { choices?: Choices; launches?: TestLaunch[]; running?: { agent: string; name: string; startedAt: string }[]; closed?: boolean; stage?: string; error?: string | null; fast?: ModelWord | null } = {}): ServedRun {
  const models = roleModels({ defaults: DEFAULTS, choices, launches, running, error, fast });
  return { key: KEY, closed, now: closed ? null : { stage, step: null, since: null, running: running.length, redGate: null }, launches, findings: [], units: [], journal: [], models, sessions: [{ id: "a2f12c17-6714-4451-a28a-9093dfa5578f", transcript: null }, { id: SESSION, transcript: null }] } as unknown as ServedRun;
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
/** A box's width as its `w-<n>` class sets it, on the 4 px spacing scale. */
const boxWidth = (el: Element) => Number(/(?:^|\s)w-(\d+)(?:\s|$)/.exec(el.className)?.[1]) * 4;

describe("the dialog of the run's agent models", () => {
  test("(2) critics craft-2, craft-3: the title, the description — the pencil square's legend, then when a choice acts —, then the roles the run still launches in their fixed order, each named once, with its model; at rest line 2 says what the role does, then only a state", async () => {
    const { dialog } = await open(runOf());
    // the default is said once, by the legend, not «по умолчанию» on every row; the rows carry their «со следующего запуска»
    const description = dialog.querySelector("[data-slot=settings-description]") as HTMLElement;
    // craft-15: one sentence on each of the two reserved lines, the save rule first — neither wraps
    const lines = ["Выбор сохраняется сразу и действует со следующего запуска роли", "— ваш выбор, без него — по умолчанию"];
    expect([...description.children].map((l) => l.textContent)).toEqual([lines[0], `квадрат ${lines[1]}`]);
    expect(description.children[1].querySelector("[data-slot=own-mark]")).toHaveClass("bg-pencil");
    expect(description.querySelector(".sr-only")).toHaveTextContent(/^квадрат$/);
    expect(description).toHaveClass("min-h-10");
    // each within the 640 px dialog, less its border, padding and the close button's room (2 + 32 + 32), at 13 px
    for (const l of lines) expect(textWidth(`■ ${l}`)).toBeLessThanOrEqual(640 - 2 - 32 - 32);
    expect(rows(dialog).map((r) => r.querySelector("[data-slot=setting-word]")?.textContent)).toEqual(["исполнитель", "критик", "отладчик", "карта", "разведка", "проверка продакшена"]);
    const first = row(dialog, "исполнитель");
    expect(trigger(first)).toHaveTextContent(/^opus$/);
    // craft-3: one name per role — the agent id is the word's title, never a second name on line 2
    expect(first.querySelector("[data-slot=setting-word]")).toHaveAttribute("title", "fsloop-implement");
    expect(dialog.querySelector("[data-slot=setting-line] .font-mono")).toBeNull();
    // craft-2: no launches on the trigger's own model — the 16 on opus are the open list's counts
    expect(line(first)).toHaveTextContent(/^пишет код юнитов по брифам · запуск u19 работает$/);
    expect(line(row(dialog, "отладчик"))).toHaveTextContent(/^чинит красные тесты и проверки$/);
    expect(line(row(dialog, "карта"))).toHaveTextContent(/^обходит код проекта до плана$/);
    expect(line(first)).toHaveClass("text-muted-foreground");
    expect(dialog.querySelector("[data-slot=setting-row] [data-slot=dot]")).toBeNull();
  });

  test("critics craft-2: each role's line at rest, with its widest running state after it, reads whole beside the 100 px box", () => {
    const room = 640 - 2 - 32 - 24 - 8 - 12 - 100;
    for (const does of Object.values(ROLE_DOES)) expect(does.split(" ").length).toBeLessThanOrEqual(7);
    // the production check launches alone, once after a push (integrate.md): its widest is a launch on another model
    const { "prod-check": prod, ...others } = ROLE_DOES;
    const over = Object.values(others).filter((does) => textWidth(`${does} · запуск u19 и ещё 2 работают`, { size: 12 }) > room);
    expect(over).toEqual([]);
    // craft-20: what it looks at, never its own name said twice
    expect(prod).toBe("смотрит выкладку, логи и ошибки после отправки");
    expect(textWidth(`${prod} · 1 запуск на opus`, { size: 12 })).toBeLessThanOrEqual(room);
  });

  test("craft-22: a default value starts where a chosen one does — the pencil square's slot stands empty before it, on a trigger and on a read-only value alike, so a choice moves no word", async () => {
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(40) } };
    const { dialog, rerender } = await open(runOf({ choices, running: [] }));
    await applyStylesheet();
    const lead = (word: string) => {
      const value = row(dialog, word).querySelector("[data-slot=setting-choice]") as HTMLElement;
      const first = value.firstElementChild as HTMLElement;
      return [first.dataset.slot, getComputedStyle(first).width, getComputedStyle(value).columnGap];
    };
    expect(lead("исполнитель")).toEqual(["own-mark", "6px", "6px"]);
    expect(lead("отладчик")).toEqual(["own-slot", "6px", "6px"]);
    rerender(runOf({ choices, running: [], closed: true }));
    await applyStylesheet();
    expect(lead("исполнитель")).toEqual(["own-mark", "6px", "6px"]);
    expect(lead("отладчик")).toEqual(["own-slot", "6px", "6px"]);
  });

  test("craft-18: a choice that equals the default says nothing of the default — «■ opus» beside «по умолчанию opus» reads as a contradiction", async () => {
    const choices = { "fsloop-implement": { model: "opus" as const, at: at(40) } };
    const { dialog, rerender } = await open(runOf({ choices, running: [] }));
    const first = row(dialog, "исполнитель");
    expect(line(first)).toHaveTextContent(/^со следующего запуска$/);
    rerender(runOf({ choices, running: [], launches: [...BASE, implement(17, 42, "claude-opus-5-5")] }));
    expect(line(first)).toHaveTextContent(/^с запуска u17 · 11:42 МСК$/);
    rerender(runOf({ choices, running: [], launches: [...BASE, implement(17, 42, "claude-haiku-4-5")] }));
    expect(line(first)).toHaveTextContent(/^на haiku ушёл запуск «u17» · сообщите о нём в сессии прогона$/);
    expect(trigger(first).querySelector("[data-slot=own-mark]")?.closest("[title]")).toHaveAttribute("title", "ваш выбор");
  });

  test("craft-19: once a launch has followed the return to the default, the row is at rest again — what the role does, in the rest ink", async () => {
    const choices = { "fsloop-implement": { model: null, at: at(40) } };
    const { dialog, rerender } = await open(runOf({ choices, running: [] }));
    const first = row(dialog, "исполнитель");
    expect(line(first)).toHaveTextContent(/^по умолчанию со следующего запуска$/);
    rerender(runOf({ choices, running: [], launches: [...BASE, implement(17, 42, "claude-opus-5-5")] }));
    expect(line(first)).toHaveTextContent(/^пишет код юнитов по брифам$/);
    expect(line(first)).toHaveClass("text-muted-foreground");
  });

  test("craft-5: a fast run — every role's default is the run's family, launches on another model stand out, and the default option promises no choice of the run's: it makes none", async () => {
    const { user, dialog } = await open(runOf({ fast: "fable", running: [], launches: [{ ...implement(1, 0, "claude-opus-5-5") }, implement(2, 1, "claude-fable-5-2")] }));
    expect(rows(dialog).map((r) => trigger(r).textContent)).toEqual(Array(6).fill("fable"));
    expect(line(row(dialog, "исполнитель"))).toHaveTextContent(/^пишет код юнитов по брифам · 1 запуск на opus$/);
    await user.click(trigger(row(dialog, "исполнитель")));
    expect(screen.getAllByRole("option")[0]).toHaveTextContent(/^по умолчанию— fable$/);
  });

  test("craft-29: a closed run whose models.json cannot be read says so — its rows show the defaults, not what was chosen — and never that launches go on", async () => {
    const { dialog } = await open(runOf({ closed: true, running: [], error: "Unexpected end of JSON input" }));
    const description = dialog.querySelector("[data-slot=settings-description]") as HTMLElement;
    expect(description.firstElementChild).toHaveTextContent(/^models\.json в папке прогона не прочитан — ваш выбор неизвестен$/);
    expect(description.querySelector("[data-slot=ask-cause]")).toHaveTextContent(/^Unexpected end of JSON input$/);
    expect(description.querySelector("[data-slot=wait-ask]")).toHaveTextContent(/^· исправьте файл$/);
    expect(description).not.toHaveTextContent(/запуски идут|Прогон закрыт/);
  });

  test("craft-8 at tga a098a7d4's shape: the map at its default sonnet ran on opus — its row says so", async () => {
    const map = { id: "p1-map-map", agent: "Explore", stage: "p1-map", name: "карта", model: "claude-opus-5-5", startedAt: at(0) };
    const { dialog } = await open(runOf({ launches: [...BASE.slice(0, 16), map], running: [] }));
    expect(trigger(row(dialog, "карта"))).toHaveTextContent(/^sonnet$/);
    expect(line(row(dialog, "карта"))).toHaveTextContent(/^обходит код проекта до плана · 1 запуск на opus$/);
  });

  test("craft-1: a role at its default and one the operator chose read differently on the row and to a screen reader", async () => {
    const { dialog } = await open(runOf({ choices: { "fsloop-implement": { model: "sonnet", at: at(40) } }, running: [] }));
    const own = row(dialog, "исполнитель");
    const plain = row(dialog, "отладчик");
    expect(trigger(own)).toHaveAccessibleName("исполнитель ваш выбор sonnet");
    expect(trigger(plain)).toHaveAccessibleName("отладчик opus");
    expect(own.querySelector("[title='ваш выбор'] [data-slot=own-mark]")).not.toBeNull();
    // the hidden words are the name's only: the row and the trigger read as before
    expect(trigger(own)).toHaveTextContent(/^sonnet$/);
    // p3 craft-3: the changed row names the default it replaced; a row at its default never says the word
    expect(line(own)).toHaveTextContent(/^со следующего запуска · по умолчанию opus$/);
    expect(line(plain)).toHaveTextContent(/^чинит красные тесты и проверки$/);
  });

  test("p3 craft-3: read-only — a closed run — the operator's own value says «ваш выбор» to a screen reader too, in its own text; a default value does not", async () => {
    const { dialog } = await open(runOf({ closed: true, choices: { "fsloop-implement": { model: "sonnet", at: at(40) } }, running: [] }));
    const own = row(dialog, "исполнитель").querySelector("[data-slot=setting-value]") as HTMLElement;
    expect(own).toHaveTextContent(/^ваш выбор sonnet$/);
    expect(own.querySelector(".sr-only")).toHaveTextContent(/^ваш выбор$/);
    expect(row(dialog, "отладчик").querySelector("[data-slot=setting-value]")).toHaveTextContent(/^opus$/);
  });

  test("code-5: the description and the reset's reason come from agent-settings.tsx's one order of causes, with this dialog's words", () => {
    const src = readFileSync(join(process.cwd(), "src", "app", "models-dialog.tsx"), "utf8").replace(/\r\n/g, "\n");
    expect(src).toMatch(/settingsCauses\(.*MODELS_SETTINGS/);
    expect(src).not.toMatch(/MODELS_CLOSED|MODELS_UNREAD_RESET|RESET_ALL_BLOCKED/);
  });

  test("(3–5) a choice is saved at once: the pencil square, «со следующего запуска» and the running launch's line; the trigger keeps its width", async () => {
    const { api, calls } = fakeApi();
    const { user, dialog } = await open(runOf(), api);
    const first = row(dialog, "исполнитель");
    const width = trigger(first).className;
    await user.click(trigger(first));
    // the default option names the default's model; what a default means is the description's
    // craft-21: and that the run may pick another for a launch — which a model chosen here overrides
    expect(screen.getByRole("option", { name: /^по умолчанию/ }).querySelector("[data-slot=option-detail]")).toHaveTextContent(/^— opus или как выберет прогон$/);
    // models craft-4: the count goes with its noun, and a model the role never ran on says nothing — no bare «0»
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["по умолчанию— opus или как выберет прогон", "opus— 16 запусков", "sonnet", "haiku", "fable"]);
    await user.click(screen.getByRole("option", { name: /^sonnet/ }));
    expect(trigger(first)).toHaveTextContent(/^sonnet$/);
    expect(trigger(first).querySelector("[data-slot=own-mark]")).toHaveClass("bg-pencil");
    expect(trigger(first).className).toBe(width);
    // models craft-3: a changed row names the default it would return to
    expect(line(first)).toHaveTextContent(/^со следующего запуска · по умолчанию opus · запуск u19 уже работает$/);
    expect(line(first)).toHaveClass("text-ink-2");
    expect(calls).toEqual([{ run: KEY, models: { "fsloop-implement": "sonnet" } }]);
  });

  test("(6) craft-6: once the next launch lands — «с запуска u17 · 11:42 МСК», the launch a link to its report, no model the trigger already reads; then the default (p3 craft-3)", async () => {
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(40) } };
    const { dialog } = await open(runOf({ choices, launches: [...BASE, implement(17, 42, "claude-sonnet-5-5")], running: [] }));
    const first = row(dialog, "исполнитель");
    expect(line(first)).toHaveTextContent(/^с запуска u17 · 11:42 МСК · по умолчанию opus$/);
    expect(within(line(first)).getByRole("link", { name: "u17" })).toHaveAttribute("href", `/r/${KEY}?view=reports&report=p1-units-u17-implement`);
    expect(trigger(first).querySelector("[data-slot=own-mark]")).not.toBeNull();
    // craft-1: the link's underline stays inside the line's clip — 4 px above and below its 16 px, the row still 44 px
    expect(line(first)).toHaveClass("-my-1", "py-1", "truncate");
    expect(line(first)).not.toHaveClass("h-4");
    expect(first).toHaveClass("h-11");
  });

  test("(7) craft-7, cand-2, improve-14: the role's latest launch went on another model — the amber dot, the launch set off in quotes, then what to do at its own width, line 2 in the changed ink", async () => {
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(40) } };
    const { dialog } = await open(runOf({ choices, launches: [...BASE, implement(17, 42, "claude-sonnet-5-5"), implement(18, 50, "claude-opus-5-5")], running: [] }));
    const first = row(dialog, "исполнитель");
    expect(first.querySelector("[data-slot=setting-margin] [data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    // models craft-5: what to tell the session about — the launch the line names
    // craft-17: what happened first, so a long launch name takes the cut
    expect(line(first)).toHaveTextContent(/^на opus ушёл запуск «u18» · сообщите о нём в сессии прогона$/);
    expect(line(first).querySelector("[data-slot=wait-ask]")).toHaveTextContent(/^· сообщите о нём$/);
    // models craft-3: the ask takes the line's room, so the default stands in the value's own title
    expect(trigger(first).querySelector("[data-slot=own-mark]")?.closest("[title]")).toHaveAttribute("title", "ваш выбор, по умолчанию opus");
    // improve-6 · the phrase after it says which session, and copies its id
    expect(within(line(first)).getByRole("button", { name: "в сессии прогона: скопировать её id" })).toHaveAttribute("title", `Скопировать id сессии прогона: ${SESSION}`);
    expect(within(line(first)).getByRole("link", { name: "u18" })).toHaveAttribute("href", `/r/${KEY}?view=reports&report=p1-units-u18-implement`);
    expect(line(first)).toHaveClass("text-ink-2");
  });

  test("improve-6: a closed run asks nothing — the launch that went on another model is named, with no ask and no control", async () => {
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(40) } };
    const { dialog } = await open(runOf({ closed: true, choices, launches: [...BASE, implement(18, 50, "claude-opus-5-5")], running: [] }));
    const first = line(row(dialog, "исполнитель"));
    expect(first).toHaveTextContent(/^на opus ушёл запуск «u18» · по умолчанию opus$/);
    expect(first).toHaveAttribute("title", "на opus ушёл запуск «u18» · по умолчанию opus");
    expect(within(first).queryByRole("button")).toBeNull();
  });

  test("p3 craft-1, design-5: every state of a role's line on a closed run says what happened — no next launch, no ask, no launch still running", async () => {
    const sonnet = { model: "sonnet" as const, at: at(40) };
    const u19 = [{ agent: "fsloop-implement", name: "u19 · исполнитель", startedAt: at(30) }];
    const read = async (shape: Parameters<typeof runOf>[0]) => {
      const { dialog, view } = await open(runOf({ closed: true, ...shape }));
      const said = line(row(dialog, "исполнитель")).textContent ?? "";
      const all = dialog.textContent ?? "";
      view.unmount();
      expect(all).not.toMatch(/следующ|сообщите|в сессии прогона|работает/);
      return said;
    };
    const choices = { "fsloop-implement": sonnet };
    const haiku = Array.from({ length: 4 }, (_, k) => implement(k + 1, k, "claude-haiku-4-5"));
    // no choice: what the role does, though the record still lists a launch as running
    expect(await read({ running: u19 })).toBe("пишет код юнитов по брифам");
    // chosen, and no launch of the role since — the run closed first
    expect(await read({ choices, running: u19 })).toBe("выбор не успел подействовать · по умолчанию opus");
    // chosen, and a launch since whose model the record does not hold: neither applied nor missed
    expect(await read({ choices, launches: [...BASE, { ...implement(17, 42, ""), model: null }] })).toBe("модель запуска после выбора не записана · по умолчанию opus");
    expect(await read({ choices, launches: [...BASE, implement(17, 42, "claude-sonnet-5-5")] })).toBe("с запуска u17 · 11:42 МСК · по умолчанию opus");
    expect(await read({ choices, launches: [...BASE, implement(17, 42, "claude-opus-5-5")] })).toBe("на opus ушёл запуск «u17» · по умолчанию opus");
    // back to the default with no launch since: nothing differs from the default, the row is at rest
    const back = { "fsloop-implement": { model: null, at: at(40) } };
    expect(await read({ choices: back, launches: haiku })).toBe("пишет код юнитов по брифам · 4 запуска на haiku");
    // craft-19: and with one since, too
    expect(await read({ choices: back, launches: [...haiku, implement(17, 42, "claude-opus-5-5")] })).toBe("пишет код юнитов по брифам · 4 запуска на haiku");
  });

  test("p3 craft-2: a closed run is past «настройка проекта» too — the same six roles an open one lists; closing with the dialog open takes no row away (Strict 1)", async () => {
    const six = ["исполнитель", "критик", "отладчик", "карта", "разведка", "проверка продакшена"];
    const words = (dialog: HTMLElement) => rows(dialog).map((r) => r.querySelector("[data-slot=setting-word]")?.textContent);
    const closed = await open(runOf({ closed: true }));
    expect(words(closed.dialog)).toEqual(six);
    closed.view.unmount();
    const { dialog, rerender, user } = await open(runOf({ stage: "init" }));
    expect(rows(dialog)).toHaveLength(8);
    rerender(runOf({ stage: "init", closed: true }));
    expect(rows(dialog)).toHaveLength(8);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(screen.getByRole("button", { name: "изменить" }));
    expect(words(await screen.findByRole("dialog", { name: "Модели агентов" }))).toEqual(six);
  });

  test("Strict 1: the run leaves «настройка проекта» while the dialog is open — the setup roles keep their rows, read-only, and say they launch no more; the reset counts none of them", async () => {
    const choices = { "shots-proof": { model: "haiku" as const, at: at(40) } };
    const { dialog, rerender } = await open(runOf({ stage: "init", choices }));
    const before = rows(dialog).map((r) => r.getAttribute("data-key"));
    expect(line(row(dialog, "проверка снятых кадров"))).toHaveTextContent(/^со следующего запуска · /);
    rerender(runOf({ stage: "p1-map", choices }));
    expect(rows(dialog).map((r) => r.getAttribute("data-key"))).toEqual(before);
    for (const word of ["рецепт съёмки кадров", "проверка снятых кадров"]) {
      expect(within(row(dialog, word)).queryByRole("combobox")).toBeNull();
      expect(line(row(dialog, word))).toHaveTextContent(/^этап «настройка проекта» пройден — роль больше не запускается$/);
    }
    expect(trigger(row(dialog, "исполнитель"))).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" })).toHaveAttribute("aria-disabled", "true");
  });

  test("p3 craft-7: arming the reset is announced — the question and that a second press answers it", async () => {
    const said = () => [...document.querySelectorAll("[data-ui-sdk-announcer]")].map((region) => region.textContent).join(" ");
    const { user, dialog } = await open(runOf({ choices: { "fsloop-debug": { model: "haiku", at: at(40) } } }));
    await user.click(within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" }));
    await waitFor(() => expect(said()).toContain("Вернуть 1 роль по умолчанию? Нажмите ещё раз"));
  });

  test("p3 craft-8: the legend's square stands on the centre of its 20 px line, as a value's does in its box", async () => {
    const { dialog } = await open(runOf());
    await applyStylesheet();
    const description = dialog.querySelector("[data-slot=settings-description]") as HTMLElement;
    const box = getComputedStyle(description.querySelector("[data-slot=own-mark]")?.parentElement as HTMLElement);
    expect([box.display, box.alignItems, box.verticalAlign, box.height]).toEqual(["inline-flex", "center", "top", "20px"]);
    expect(getComputedStyle(description).lineHeight).toBe(box.height);
  });

  test("verdict craft-1, code-1: a choice the run reads back acts like any saved one — «с запуска …» from the first launch on the chosen model, amber once the latest goes on another", async () => {
    const { api } = fakeApi();
    const { user, dialog, rerender } = await open(runOf({ running: [] }), api);
    const first = row(dialog, "исполнитель");
    await user.click(trigger(first));
    await user.click(screen.getByRole("option", { name: /^sonnet/ }));
    await waitFor(() => expect(api.models).toHaveBeenCalledOnce());
    // the server stamped it 11:45; u17 started after it still on opus, u18 on sonnet
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(45) } };
    rerender(runOf({ choices, launches: [...BASE, implement(17, 47, "claude-opus-5-5"), implement(18, 50, "claude-sonnet-5-5")], running: [] }));
    await waitFor(() => expect(line(first)).toHaveTextContent(/^с запуска u18 · 11:50 МСК · по умолчанию opus$/));
    rerender(runOf({ choices, launches: [...BASE, implement(17, 47, "claude-opus-5-5"), implement(18, 50, "claude-sonnet-5-5"), implement(19, 55, "claude-opus-5-5")], running: [] }));
    expect(line(first)).toHaveTextContent(/^на opus ушёл запуск «u19» · сообщите о нём в сессии прогона$/);
    expect(first.querySelector("[data-slot=setting-margin] [data-slot=dot]")).toHaveAttribute("data-tone", "warning");
  });

  test("craft-4: every trigger and read-only value is one box sized to the widest real value — «■ sonnet» — and the chevron, with less than a step to spare", async () => {
    const { dialog, rerender } = await open(runOf({ stage: "p2-review" }));
    // the pencil square (6) and its gap (6), the widest model word, the chevron's gap (6) and the chevron (16), the
    // field's padding (2 × 10) and border (2)
    const widest = Math.max(...MODEL_WORDS.map((w) => textWidth(w)));
    const needed = 6 + 6 + widest + 6 + 16 + 20 + 2;
    const live = trigger(row(dialog, "исполнитель"));
    expect(boxWidth(live)).toBeGreaterThanOrEqual(needed);
    expect(boxWidth(live)).toBeLessThan(needed + 8);
    rerender(runOf({ closed: true }));
    expect(boxWidth(row(dialog, "исполнитель").querySelector("[data-slot=setting-value]") as Element)).toBe(boxWidth(live));
  });

  test("craft-4, improve-14 at tga a098a7d4's shape, 640 px wide at 1440 and at 900: the applied line, another day's included, and the amber line of a typical launch read whole beside the box; the longest name gives way, the ask keeps its width, whole in the title", async () => {
    // the dialog's 640 px, less its border and padding (2 + 32), the row's margin (24), the line's insets (8 + 12) and
    // the value box; the body's gutter sits in the dialog's right padding
    // the implementer's choice made the day before, so the launch it applies from carries its date
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: "2026-11-23T08:40:00.000Z" }, "fsloop-critic": { model: "haiku" as const, at: at(40) } };
    const critic = (name: string) => ({ id: `p1-review-${name}`, agent: "fsloop-critic", stage: "p1-review", name, model: "claude-opus-5-5", startedAt: at(44) });
    const yesterday = { ...implement(17, 42, "claude-sonnet-5-5"), startedAt: "2026-11-23T08:42:00.000Z" };
    // the implementer's launches of today would follow yesterday's choice on opus: left out, u17 is the latest
    const shape = (name: string) => runOf({ choices, launches: [...BASE.slice(16), yesterday, critic(name)], running: [] });
    const { dialog, rerender } = await open(shape("craft · schedules"));
    const room = 640 - 2 - 32 - 24 - 8 - 12 - boxWidth(trigger(row(dialog, "исполнитель")));
    for (const [word, text] of [
      ["исполнитель", "с запуска u17 · 23.11 11:42 МСК · по умолчанию opus"],
      ["критик", "на opus ушёл запуск «craft · schedules» · сообщите о нём в сессии прогона"],
    ]) {
      expect(line(row(dialog, word)).textContent).toBe(text);
      expect(textWidth(text, { size: 12 })).toBeLessThanOrEqual(room);
    }
    // the run's longest critic launch name (launchNames over its 88 launches): the line keeps one line; the launch's
    // part gives way and the ask keeps its width, the whole text in the title
    rerender(shape("verdict · craft integrate · запуск 2"));
    const long = line(row(dialog, "критик"));
    expect(long.querySelector("[data-slot=ask-cause]")).toHaveClass("min-w-0", "truncate");
    expect(long.querySelector("[data-slot=wait-ask]")).toHaveClass("shrink-0", "whitespace-pre");
    expect(long).toHaveAttribute("title", "на opus ушёл запуск «verdict · craft integrate · запуск 2» · сообщите о нём в сессии прогона");
  });

  test("craft-9, craft-10, cand-5, critics craft-5: the margin keeps its room for the dot without a rule, through the margin's own `ruled`; the rows rule themselves, the last none — no border round the list", async () => {
    const { dialog } = await open(runOf());
    const list = dialog.querySelector("[data-slot=setting-row]")?.parentElement as HTMLElement;
    expect(list.className).not.toMatch(/border-y|divide-y/);
    const first = rows(dialog)[0];
    expect(first.querySelector("[data-slot=setting-margin]")).toHaveClass("w-margin");
    expect(first.querySelector("[data-slot=setting-margin]")?.className).not.toMatch(/border-r/);
    expect(first).toHaveClass("after:bg-border", "last:after:hidden");
  });

  test("code-16, code-56, code-1: before the run is read, the loading box has the rows' height — 8 × 44 px — and the footer's box is reserved; the reset appears once the run reads writable", async () => {
    const { dialog, rerender } = await open(null);
    const loading = dialog.querySelector<HTMLElement>("[data-slot=settings-loading]");
    expect(loading?.style.height).toBe("352px");
    expect(loading?.querySelector("[data-slot=loading]")).toHaveTextContent("Загрузка…");
    expect(dialog.querySelector("[data-slot=settings-footer]")).toHaveClass("h-8");
    expect(within(dialog).queryByRole("button", { name: "Вернуть все по умолчанию" })).toBeNull();
    rerender(runOf());
    expect(within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" })).toBeInTheDocument();
  });

  test("improve-5, Strict 1: opened before the run is read, the rows that land — fewer past «настройка проекта» — keep the loading box until the dialog closes", async () => {
    const { dialog, rerender, user } = await open(null);
    rerender(runOf({ stage: "p2-review" }));
    expect(rows(dialog)).toHaveLength(6);
    expect(dialog.querySelector<HTMLElement>("[data-slot=settings-rows]")?.style.minHeight).toBe("352px");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await user.click(screen.getByRole("button", { name: "изменить" }));
    const again = await screen.findByRole("dialog", { name: "Модели агентов" });
    expect(again.querySelector<HTMLElement>("[data-slot=settings-rows]")?.style.minHeight).toBe("");
  });

  test("verdict-2 code-1: a run that reads closed once the dialog is open keeps the footer's reserved box until the dialog closes — the centred dialog's top does not move", async () => {
    const { dialog, rerender } = await open(null);
    const footer = dialog.querySelector("[data-slot=settings-footer]");
    rerender(runOf({ closed: true }));
    expect(dialog.querySelector("[data-slot=settings-footer]")).toBe(footer);
    expect(footer).toHaveClass("h-8");
    expect(within(dialog).queryByRole("button", { name: "Вернуть все по умолчанию" })).toBeNull();
  });

  test("(8) craft-2: a failed save goes back to the saved value and raises «Модель не сохранилась: критик» — the role named — with its cause and «Повторить», which writes again; the reset's names how many", async () => {
    let fail = true;
    const { api, calls } = fakeApi(async (body) => {
      if (fail) throw new Error("Прогон fsloop/a64b4978 закрыт — модели не меняются");
      return { models: { "fsloop-critic": { model: body.models["fsloop-critic"] ?? null, at: at(45) } }, at: at(45) };
    });
    const { user, dialog } = await open(runOf(), api);
    const critic = row(dialog, "критик");
    await user.click(trigger(critic));
    await user.click(screen.getByRole("option", { name: /^haiku/ }));
    const toast = (await screen.findByText("Модель не сохранилась: критик")).closest("[data-slot=toast]") as HTMLElement;
    expect(toast).toHaveTextContent("Прогон fsloop/a64b4978 закрыт — модели не меняются");
    await waitFor(() => expect(trigger(critic)).toHaveTextContent(/^opus$/));
    expect(line(critic)).toHaveTextContent(/^проверяет брифы, юниты и проходы$/);
    // the widest title, within the toast's 60 characters; the reset's names its count
    expect(modelSaveFailed(["проверка текстов интерфейса"])).toBe("Модель не сохранилась: проверка текстов интерфейса");
    expect(modelSaveFailed(["проверка текстов интерфейса"]).length).toBeLessThanOrEqual(60);
    expect(modelSaveFailed(["исполнитель", "критик", "отладчик"])).toBe("Модели не сохранились: 3 роли");
    fail = false;
    await user.click(within(toast).getByRole("button", { name: "Повторить" }));
    await waitFor(() => expect(trigger(critic)).toHaveTextContent(/^haiku$/));
    expect(calls).toHaveLength(2);
  });

  test("(9) f20 open-3: back to default — the option per role, and «Вернуть все по умолчанию» armed in place with the count it discards, then every role at once; blocked while nothing differs; each select described by its line 2", async () => {
    const { api, calls } = fakeApi();
    const { user, dialog } = await open(runOf({ choices: { "fsloop-debug": { model: "haiku", at: at(40) }, Explore: { model: null, at: at(41) } } }), api);
    const reset = within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" });
    expect(reset).not.toHaveAttribute("aria-disabled");
    await user.click(reset);
    expect(reset).toHaveAccessibleName("Вернуть 1 роль по умолчанию?");
    expect(calls).toEqual([]);
    await user.click(reset);
    expect(calls).toEqual([{ run: KEY, models: { "fsloop-debug": null } }]);
    expect(reset).toHaveAccessibleName("Вернуть все по умолчанию");
    expect(trigger(row(dialog, "отладчик"))).toHaveTextContent(/^opus$/);
    expect(line(row(dialog, "отладчик"))).toHaveTextContent(/^по умолчанию со следующего запуска$/);
    expect(trigger(row(dialog, "отладчик"))).toHaveAccessibleDescription("по умолчанию со следующего запуска");
    expect(reset).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Shift}");
    act(() => reset.focus());
    expect(await screen.findByText("Менять нечего — всё, что ещё можно изменить, по умолчанию")).toBeInTheDocument();
    await user.click(reset);
    expect(calls).toHaveLength(1);
  });

  test("(10) improve-5: past «настройка проекта» the two setup roles launch no more — they have no row; during it they are set like any role", async () => {
    const { dialog, view } = await open(runOf({ stage: "p2-review" }));
    expect(row(dialog, "рецепт съёмки кадров")).toBeUndefined();
    expect(row(dialog, "проверка снятых кадров")).toBeUndefined();
    expect(dialog).not.toHaveTextContent("не запускается");
    expect(trigger(row(dialog, "исполнитель"))).not.toHaveAttribute("aria-readonly");
    view.unmount();
    const setup = await open(runOf({ stage: "init" }));
    expect(rows(setup.dialog)).toHaveLength(8);
    expect(trigger(row(setup.dialog, "рецепт съёмки кадров"))).not.toHaveAttribute("aria-readonly");
    expect(line(row(setup.dialog, "рецепт съёмки кадров"))).toHaveTextContent(/^находит, как снимать кадры страниц$/);
  });

  test("(11) the run closes while the dialog is open: each select becomes its value as text, the description says why, the reset is blocked", async () => {
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(40) } };
    const { dialog, rerender } = await open(runOf({ choices }));
    rerender(runOf({ choices, closed: true }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    expect(dialog.querySelector("[data-slot=settings-description]")).toHaveTextContent(/^Прогон закрыт — модели больше не меняются\s*квадрат — ваш выбор, без него — по умолчанию$/);
    const first = row(dialog, "исполнитель");
    // p3 craft-3 · read-only, the operator's own says «ваш выбор» in its own text
    expect(first.querySelector("[data-slot=setting-value]")).toHaveTextContent(/^ваш выбор sonnet$/);
    expect(first.querySelector("[data-slot=setting-value] [data-slot=own-mark]")).not.toBeNull();
    const reset = within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" });
    expect(reset).toHaveAttribute("aria-disabled", "true");
    await userEvent.setup().keyboard("{Shift}");
    act(() => reset.focus());
    // the reason in the button's tooltip, beside the description's own line
    expect(await screen.findByText("Прогон закрыт — модели больше не меняются", { ignore: "[data-slot=settings-description] *" })).toBeInTheDocument();
  });

  test("craft-4: models.json turns unreadable while the dialog is open — the reset is blocked for that cause, never «прогон закрыт»", async () => {
    const choices = { "fsloop-implement": { model: "sonnet" as const, at: at(40) } };
    const { user, dialog, rerender } = await open(runOf({ choices }));
    rerender(runOf({ error: "Unexpected end of JSON input" }));
    const reset = within(dialog).getByRole("button", { name: "Вернуть все по умолчанию" });
    expect(reset).toHaveAttribute("aria-disabled", "true");
    await user.keyboard("{Shift}");
    act(() => reset.focus());
    expect(await screen.findByText("models.json не прочитан — исправьте или удалите его: без файла всё по умолчанию")).toBeInTheDocument();
    expect(screen.queryByText("Прогон закрыт — модели больше не меняются")).toBeNull();
  });

  test("(12) a closed run opens read-only: the models as text, what each role does on line 2, no footer", async () => {
    const { dialog } = await open(runOf({ closed: true, running: [] }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    expect(dialog.querySelector("[data-slot=settings-footer]")).toBeNull();
    expect(row(dialog, "исполнитель").querySelector("[data-slot=setting-value]")).toHaveTextContent(/^opus$/);
    expect(line(row(dialog, "исполнитель"))).toHaveTextContent(/^пишет код юнитов по брифам$/);
  });

  test("(13) craft-3: models.json cannot be read — the defaults read-only; the description says what failed, then its cause giving way to the fix, which stays whole", async () => {
    const cause = "Unexpected token '}', \"{\"version\": 1, \"models\": {\"fsloop-implement\": }\" is not valid JSON at position 48";
    const { dialog } = await open(runOf({ error: cause }));
    expect(within(dialog).queryByRole("combobox")).toBeNull();
    const description = dialog.querySelector("[data-slot=settings-description]") as HTMLElement;
    // p3 craft-6: what the run does meanwhile, not «не меняются», which reads two ways
    expect(description.firstElementChild).toHaveTextContent(/^models\.json в папке прогона не прочитан — запуски идут на моделях по умолчанию$/);
    expect(description.querySelector("[data-slot=ask-cause]")).toHaveTextContent(cause);
    expect(description.querySelector("[data-slot=ask-cause]")).toHaveClass("truncate");
    expect(description.querySelector("[data-slot=wait-ask]")).toHaveTextContent(/^· исправьте или удалите файл$/);
    expect(description.querySelector("[data-slot=wait-ask]")).toHaveClass("shrink-0");
    expect(description).toHaveAttribute("title", `models.json в папке прогона не прочитан — запуски идут на моделях по умолчанию: ${cause} · исправьте или удалите файл`);
    // craft-25: it opens with the amber dot of a part that failed, and still fits one line of the dialog whole, at 13 px
    expect(description.firstElementChild?.querySelector("[data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    expect(8 + 6 + textWidth("models.json в папке прогона не прочитан — запуски идут на моделях по умолчанию")).toBeLessThanOrEqual(640 - 2 - 32 - 32);
    expect(within(dialog).queryByRole("button", { name: "Вернуть все по умолчанию" })).toBeNull();
  });

  test("(14) Escape closes it and focus returns to «изменить»", async () => {
    const { user } = await open(runOf());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("button", { name: "изменить" })).toHaveFocus();
  });
});
