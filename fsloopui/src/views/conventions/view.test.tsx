// @vitest-environment jsdom
// «Соглашения» over u1's handler on the fixture run of 26 conventions, redesigned in the «Поля» world (u8;
// surfaces/shell.md → VIEWS «Соглашения»): an index, not a wall — one 44 px two-line row per convention, the pattern
// leading and the solution's first line under it, grouped by design check under the shared sticky headings; a row
// opens in place into the solution whole, «Пример» (each place a copy button on ui-sdk's button) and «Правило» as
// running text. Enter and a click open a row; the address menu opens by a right click, the ContextMenu key and
// Shift+F10. A link to a convention opens it, scrolls to it, marks it and takes focus; the search narrows the list, the
// hits marked; the conventions in view in the status bar; a part that cannot be read fails in its own place.
import "../../ui/test-setup.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { settle } from "@ui-sdk/core/testing";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSearchParams } from "react-router-dom";
import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import type { Convention } from "../../../shared/model.ts";
import type { ViewProps } from "../index.ts";
import { FOUND_INSIDE, glossaryLines, GROUP_HEADING, OPEN_FRAME, TARGET_MARK, writePref } from "@/ui";
import { applyStylesheet, innerWidth, leftEdge, ringRoom, SCROLLBAR, usedBlockSize } from "../../app/layout-testing.ts";
import { runPath } from "../../app/routes.ts";
import { fixtureApp, keyOf, loadedRun, renderOver, renderView } from "../reports/testing.tsx";
import { rowLine } from "@/ui";
import { drawnWidth, lineRoom } from "../../ui/line-testing.ts";
import { observeResizes } from "../../ui/resize-testing.ts";
import { conventionPath, ConventionsView, copiedWhat, emptyFor, partsOf, placesOf, SEARCH } from "./index.tsx";
import { checkName, CONVENTION_GLOSSARY, LABELS, LAW_NAMES, NEVER_DESCRIPTION, NONE_WRITTEN, reportPart, SEARCH_PLACEHOLDER, TOOLBAR_LABEL } from "./words.ts";

const N = 40;
const SMALL = 24;
const KEY = keyOf(N);
const fx = fixtureApp({ only: [N, SMALL] });
afterAll(() => fx.close());
const run = loadedRun(fx, N, KEY);

const scroller = () => document.querySelector("[data-slot=conventions-scroll]") as HTMLElement;
/** What the scroller scrolls: the scroll area's content part (`ScrollBox`). */
const content = () => scroller().firstElementChild as HTMLElement;
const rows = () => [...scroller().querySelectorAll<HTMLElement>("[data-convention]")];
const row = (n: number) => scroller().querySelector(`[data-convention="${n}"]`) as HTMLElement;
const loaded = (count = 26) => waitFor(() => expect(rows()).toHaveLength(count), { timeout: 4000 });
const bar = () => document.querySelector("[data-slot=status-bar]") as HTMLElement;
const lines = (r: HTMLElement) => [...r.querySelectorAll<HTMLElement>("[data-slot=list-line]")];
const panel = (n: number) => row(n).closest("[data-slot=collapsible]")?.querySelector<HTMLElement>("[data-slot=collapsible-panel]") ?? null;
/** The open row's block under a label: the `dd` after its `dt`; undefined — the row draws no such block. */
const block = (n: number, label: string) => [...(panel(n)?.querySelectorAll("dt") ?? [])].find((dt) => dt.textContent === label)?.nextElementSibling as HTMLElement | undefined;
const groups = () => [...scroller().querySelectorAll<HTMLElement>("[data-slot=convention-group]")];
const heading = (launch: string) => scroller().querySelector(`[data-slot=convention-group][data-launch="${launch}"] > [data-slot=group-heading]`) as HTMLElement;
const PATH = runPath(KEY, { view: "conventions" });
const at = (convention: string) => `${PATH}&convention=${convention}`;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const px = (value: string) => Number.parseFloat(value) || 0;
const base: Convention = { n: 1, text: "", pattern: "Owners of the shared parts", solution: "u1 `fsloopui/shared/`: every word", example: null, rule: "`ui` → Existing component first", launch: "p1-decompose-design-check", stage: "p1-decompose" };
type User = ReturnType<typeof userEvent.setup>;
const open = async (user: User, n: number) => {
  await user.click(row(n));
  await act(settle);
};
const clipboard = () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  return writeText;
};

describe("«Соглашения» as an index of conventions", () => {
  test("craft-1: each convention is a 44 px row — the pattern sm 600 ink-1, then the solution's first line ink-2 after a muted «—»; no number on the row (f24 craft-7)", async () => {
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    expect(rows().map((r) => r.dataset.convention)).toEqual(Array.from({ length: 26 }, (_, k) => String(k + 1)));
    const r = row(5);
    expect(r.tagName).toBe("BUTTON");
    expect(r).toHaveAttribute("data-slot", "list-row");
    expect(r).toHaveAttribute("aria-expanded", "false");
    const [l1, l2] = lines(r);
    expect(l1).toHaveClass("text-sm");
    expect(l1.firstElementChild).toHaveTextContent(/^Pattern 5$/);
    expect(l1.firstElementChild).toHaveClass("font-semibold", "text-foreground");
    // f24 craft-7: the number is the address — the row's name, its menu, its URL — never a bare «5» at the row's end
    expect(l1).toHaveTextContent(/^Pattern 5$/);
    expect(l2).toHaveClass("text-xs", "text-ink-2");
    // f24 map craft-3: the split keeps the check's own connector, muted, so the solution reads on from the pattern
    expect(l2).toHaveTextContent(/^— one solution for every brief$/);
    expect(l2.querySelector("[data-slot=line-lead]")).toHaveClass("text-muted-foreground");
    expect(l2.querySelector("[data-slot=line-lead]")).toHaveAttribute("aria-hidden", "true");
    // a convention has no state: no dot in its margin
    expect(r.querySelector("[data-slot=list-margin] [data-slot=dot]")).toBeNull();
    await applyStylesheet();
    expect(getComputedStyle(r).height).toBe("44px");
  });

  test("craft-1: the row's second line is the solution on one line — its breaks, list marks and code marks gone, its words as written", () => {
    expect(rowLine("решает `confirmMode`:\n  - Разрушающее действие → `ConfirmDialog`.\n  - Внутри окна → взвод.")).toBe("решает confirmMode: Разрушающее действие → ConfirmDialog. Внутри окна → взвод.");
    expect(rowLine("one solution for every brief")).toBe("one solution for every brief");
    expect(rowLine("1. first\n2) second")).toBe("first second");
  });

  test("craft-1, ux 6: the real largest run's 15 conventions — every row 44 px whatever its solution's length; at 1440×900 under the run header the list holds 11 whole", async () => {
    const solution = "о молчании говорит только полоса оболочки: по роли, с возрастом, со шагом к исправлению. ".repeat(10);
    const real: Convention[] = Array.from({ length: 15 }, (_, k) => ({ ...base, n: k + 1, pattern: `Молчание фонового сервиса на странице ${k + 1}`, solution, example: "`src/web/settings/worker-silence.tsx:31`" }));
    renderOver(fx, { ...run, conventions: real }, PATH, ConventionsView);
    await applyStylesheet();
    for (const r of rows()) expect(getComputedStyle(r).height).toBe("44px");
    const view = document.querySelector("[data-slot=conventions-view]") as HTMLElement;
    const v = getComputedStyle(view);
    const toolbar = usedBlockSize(document.querySelector("[data-slot=adaptive-toolbar]") as HTMLElement) as number;
    const status = usedBlockSize(bar()) as number;
    // the run header with its tabs takes at most 230 px at 1440 (src/app/runpage.test.tsx → design-17)
    const list = 900 - 230 - px(v.paddingTop) - px(v.paddingBottom) - 2 * px(v.rowGap) - toolbar - status;
    // f24 craft-1: no caption above the rows — the list opens on its group's heading
    expect(content().querySelector(":scope > [data-slot=list-caption]")).toBeNull();
    const head = usedBlockSize(heading("p1-decompose-design-check")) as number;
    expect(head).toBe(GROUP_HEADING.height);
    const step = 44 + px(getComputedStyle(row(1).closest("li") as HTMLElement).borderBottomWidth);
    const whole = Math.floor((list - head) / step);
    // 15 would need a header of under 100 px — the row height is settled, the count yields (j31, as «Журнал»)
    expect(whole).toBeGreaterThanOrEqual(11);
  });

  test("p3-review-critic-craft#craft-1: tga/a098a7d4's 15 conventions, measured against the row — a first sentence that fits the row at 1440 or at 900 stays whole; one past it ends on a clause or a whole word that fits, never on a preposition", () => {
    // tga/a098a7d4 reports/p1-decompose-design-check.md → CONVENTIONS, each solution's first sentence as written
    const REAL15: [string, string][] = [
      ["Молчание фонового сервиса на странице", "о молчании говорит только полоса оболочки: по роли, с возрастом, со шагом к исправлению. Страница не повторяет это ни в фактах шапки, ни в `PageFactsRow`, ни в «Следующем действии»."],
      ["Ширины столбцов по умолчанию на 1280", "фиксированный столбец берёт ширину по самому широкому обычному значению из карты `*_ORDINARY_VALUES` рядом со столбцами и по заголовку вместе с иконкой сортировки. Ширина без запаса сверх этого, иначе на 1440 остаются пустые полосы."],
      ["Ход идущего пакета", "один факт шапки «<обработано> из <всего> · <работа>». Когда есть сбои, часть «· N без итога» стоит отдельно."],
      ["Итог пакета", "после конца итог остаётся фактом шапки, пока оператор его не открыл; id увиденного итога хранится в браузере. Это верно для любого конца: готово, с ошибками, отменён, истёк."],
      ["Подтверждение", "решает `confirmMode`:\n  - Разрушающее действие (удаляет, снимает, останавливает, чистит очередь, стирает) вне модального окна → `ConfirmDialog`."],
      ["Не прочитано состояние страницы", "не «читается…» навсегда и не пустота. Факт шапки в тоне danger: «Состояние не прочитано · <причина из failureText>» со ссылкой «Повторить»."],
      ["Число с существительным", "любое число пишется через `formatCount` и согласованное существительное через `countText(n, FORMS)` («Поставлено 12 чатов», «2 ошибки»). Охват действия: выбор — «N выбранных»."],
      ["Код на экране (Telegram, Bot API, HTTP, имена классов)", "никогда. Отказ Telegram переводит одна общая карта «код или семейство → слова», без субъекта."],
      ["Тулбар", "- Закреплены только: поиск (`pinned flexible`), главное действие страницы с текстом (`pinned primary separated`) и, пока идёт пакет, его «Остановить» (`pinned primary`).\n- «Вид» и самый частый фильтр — `sticky`; остальные фильтры — обычные пункты."],
      ["Главное действие страницы", "кнопка с текстом, а не квадратная иконка («Пригласить», «Добавить сервер», «Импортировать»)"],
      ["Пустое состояние таблицы", "- «Ещё нет»: заголовок говорит, чего нет; одно-два предложения о настоящей причине (молчит фоновый сервис, нет аккаунтов, не было работы за период) и шаг `DataTableEmptyStep` — ссылка туда, где это создают. Без «ещё не подключено».\n- «Нет права» — `NoObjectAccess`."],
      ["Причина, которую можно исправить", "это ссылка на место исправления, открытое на нужных строках (`tableHref` с фильтром или адрес настройки), либо пункт меню строки, который туда ведёт. «Повторить» не предлагается для отказа, который повтор не исправит."],
      ["Переименованное место (j12)", "одно русское имя везде, где его читает оператор. На заголовке или вкладке — `GlossaryLabel`."],
      ["Действие строки в работе", "ячейка состояния показывает `PendingWords` со словами «…ется» из одной карты раздела рядом с подписями действий. Пункт меню открывается заблокированным с теми же словами."],
      ["Время и пояс", "время показывается в поясе отображения, пояс называется один раз: у столбца — в глоссарии заголовка (`SortableHeader zoned`), на странице объекта — в одном факте. Граница, которую сервер считает в UTC, пишет «UTC» прямо в строке."],
    ];
    const real: Convention[] = REAL15.map(([pattern, solution], k) => ({ ...base, n: k + 1, pattern, solution }));
    // the room L2 has: the view region at 1440 beside the 20 rem sidebar, at 900 under the band, less the list's
    // gutter, the view's gutters and the row's margin, its 8 px before and 12 px after the text
    const ROW_EDGE = 24 + 8 + 12;
    const room = { 1440: 1440 - 320 - SCROLLBAR - 2 * 24 - ROW_EDGE, 900: 900 - SCROLLBAR - 2 * 16 - ROW_EDGE };
    // the rows whose first sentence the line holds whole at each width (p3-final-conventions.png: at 1440 six rows were
    // cut with ~300 px of the row still empty); the others are cut
    const WHOLE = { 1440: [1, 3, 4, 5, 6, 7, 8, 10, 12, 13, 14], 900: [1, 3, 4, 8, 10, 13, 14] }; // u31: 5 and 6 say more than 900 holds
    const cuts: Record<number, Record<number, string>> = {};
    for (const width of [1440, 900] as const) {
      const restore = lineRoom(room[width]);
      const view = renderOver(fx, { ...run, conventions: real }, PATH, ConventionsView);
      const second = (n: number) => lines(row(n))[1];
      cuts[width] = {};
      for (let n = 1; n <= 15; n++) {
        const line = second(n);
        const text = line.textContent ?? "";
        expect(drawnWidth(line), `${width} ${n}: ${text}`).toBeLessThanOrEqual(room[width]);
        if (WHOLE[width].includes(n)) {
          expect(text, `${width} ${n} whole`).not.toMatch(/…$/);
          expect(`${text.replace(/^— /, "")}`, `${width} ${n} whole`).toBe((line.firstElementChild as HTMLElement).title);
        } else {
          // a cut ends on a clause or a whole word, then «…» — never mid-word, never on a preposition, a conjunction or
          // an article that leaves the line hanging («…рядом со…»)
          expect(text, `${width} ${n} cut`).toMatch(/[\p{L}\d)`»]…$/u);
          expect(text, `${width} ${n} cut`).not.toMatch(/[\s(«](?:в|во|на|с|со|к|ко|по|о|об|от|до|из|у|за|над|под|при|про|для|без|через|и|а|но|или|что|как|не|of|to|in|on|at|by|for|with|from|into|the|a|an|and|or|but|as)…$/iu);
          expect((line.firstElementChild as HTMLElement).title.startsWith(text.replace(/^— /, "").replace(/…$/, "")), `${width} ${n}: ${text}`).toBe(true);
          cuts[width][n] = text;
        }
      }
      view.unmount();
      restore();
    }
    // a long first sentence ends on the last clause that fits — a comma, a semicolon, a colon, before a parenthesis or a
    // dash —, never inside code, a quote or a parenthesis; with none, on its last whole word that leaves nothing hanging:
    // the frame's «…рядом со…» ends before «рядом» at 900 and on «по заголовку» at 1440
    expect(cuts).toEqual({
      900: {
        2: "— фиксированный столбец берёт ширину по самому широкому обычному значению из карты *_ORDINARY_VALUES…",
        // u31: a list's lead-in takes its first item (shared/first-sentence.ts), which 900 cuts and 1440 holds whole
        5: "— решает confirmMode: Разрушающее действие (удаляет, снимает, останавливает, чистит очередь, стирает) вне модального…",
        // … and a first sentence under 40 characters, which names too little, runs on to the next
        6: "— не «читается…» навсегда и не пустота. Факт шапки в тоне danger…",
        7: "— любое число пишется через formatCount и согласованное существительное через countText(n, FORMS)…",
        9: "— Закреплены только: поиск (pinned flexible), главное действие страницы с текстом…",
        11: "— «Ещё нет»: заголовок говорит, чего нет; одно-два предложения о настоящей причине…",
        12: "— это ссылка на место исправления, открытое на нужных строках (tableHref с фильтром или адрес настройки)…",
        15: "— время показывается в поясе отображения, пояс называется один раз: у столбца — в глоссарии заголовка…",
      },
      1440: {
        2: "— фиксированный столбец берёт ширину по самому широкому обычному значению из карты *_ORDINARY_VALUES рядом со столбцами и по заголовку…",
        9: "— Закреплены только: поиск (pinned flexible), главное действие страницы с текстом (pinned primary separated) и, пока идёт пакет, его «Остановить»…",
        11: "— «Ещё нет»: заголовок говорит, чего нет; одно-два предложения о настоящей причине…",
        15: "— время показывается в поясе отображения, пояс называется один раз: у столбца — в глоссарии заголовка (SortableHeader zoned), на странице объекта…",
      },
    });
  });

  test("grouped by design check under the shared sticky heading — its label the link to the check's report, named so; the launch id is not a second label", async () => {
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    expect(groups().map((g) => g.dataset.launch)).toEqual(["p1-decompose-design-check", "p2-decompose-design-check"]);
    const h = heading("p1-decompose-design-check");
    expect(h).toHaveClass("sticky", "top-0", "z-10", "h-7");
    // p2-assess craft-4: one compact heading names what the rows are and where they come from (f24 cand-3);
    // p3-review-critic-craft#craft-3: only where they come from is the link to the check's report — the words naming the
    // list the operator is on are not
    expect(within(h).getByRole("heading", { level: 3 })).toHaveTextContent(/^Соглашения проверки дизайна, проход 1$/);
    const link = within(h).getByRole("link", { name: "проверки дизайна, проход 1" });
    expect(within(h).getAllByRole("link")).toHaveLength(1);
    // a check outside any pass: «Соглашения проверки дизайна»
    expect(checkName(null)).toBe("проверки дизайна");
    expect(link).toHaveAttribute("href", runPath(KEY, { view: "reports", report: "p1-decompose-design-check" }));
    expect(link).not.toHaveAttribute("title");
    expect(within(h).getByRole("heading", { level: 3 })).toBeInTheDocument();
    expect(h).not.toHaveTextContent("p1-decompose-design-check");
    // f24 craft-5: the group holds the run's every convention — its count is the tab's, said again (ux 2)
    expect(h.querySelector("[data-slot=group-count]")).toHaveTextContent(/^$/);
    // the second check wrote none, and says so in its line — no «0» over it repeating that line (ux 2)
    const second = heading("p2-decompose-design-check");
    expect(second.querySelector("[data-slot=group-count]")).toHaveTextContent(/^$/);
    expect(second.parentElement).toHaveTextContent(NONE_WRITTEN);
    // f24 craft-8: the fact the check recorded, no cause the view cannot know
    expect(NONE_WRITTEN).toBe("Эта проверка дизайна соглашений не записала.");
    // nothing filtered: the total is the tab's count, not said again (ux 2)
    expect(bar().querySelector("[data-slot=shown]")).toBeNull();
    expect(scroller()).toHaveClass("[scrollbar-gutter:stable]", GROUP_HEADING.scrollPad.plain);
    expect(bar()).toHaveClass("h-8", "shrink-0");
    // no group adds a landmark
    expect(scroller().querySelector("section, [role=region]")).toBeNull();
  });

  test("f24 craft-1: no caption — the rows show what opening does (the chevron); an unknown convention's line first in the list's scroller", async () => {
    renderOver(fx, run, at("99"), ConventionsView);
    // a caption of the list's own; the line of a check that recorded none stays in its group
    expect(content().querySelector(":scope > [data-slot=list-caption]")).toBeNull();
    expect(content().firstElementChild).toHaveAttribute("data-slot", "convention-missing");
    // p2-assess craft-5: one concept, one word — the open row's block and the search's placeholder both say «место в коде»
    expect(LABELS).toEqual({ example: "Место в коде", rule: "Правило" });
    expect(SEARCH_PLACEHOLDER).toBe("Текст соглашения, место в коде, правило");
    await applyStylesheet();
    // p3-assess-craft-journal#craft-5: the not-found line opens with the list's margin cell, its rule running on, and
    // its text starts on the rows' content edge, after it
    const line = scroller().querySelector("[data-slot=convention-missing]") as HTMLElement;
    expect(leftEdge(line, scroller())).toBe(0);
    expect(line.firstElementChild).toHaveAttribute("data-slot", "list-margin");
    expect(px(getComputedStyle(line.lastElementChild as HTMLElement).paddingLeft)).toBe(8);
  });

  test("design-5: Enter and a click open a row in place — the solution whole, then «Пример» and «Правило», as running text; several rows stay open", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    expect(panel(5)?.querySelector("[data-slot=running-text]") ?? null).toBeNull();
    row(4).focus();
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(row(5));
    expect(row(5)).toHaveClass("focus-visible:shadow-focus-row");
    await user.keyboard("{Enter}");
    await act(settle);
    expect(row(5)).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByRole("menu")).toBeNull();
    const solution = panel(5)?.querySelector("[data-slot=convention-solution] > [data-slot=running-text]") as HTMLElement;
    // f24 map craft-3: the solution reads on from the pattern after the check's own dash
    expect(solution).toHaveTextContent(/^— one solution for every brief$/);
    expect(solution).toHaveClass("text-base", "max-w-measure");
    // the open row says the solution once: its second line gives way to the running text (ux 2)
    expect(lines(row(5))).toHaveLength(1);
    expect([...(panel(5)?.querySelectorAll("dt") ?? [])].map((dt) => dt.textContent)).toEqual([LABELS.example, LABELS.rule]);
    expect(block(5, LABELS.rule)?.querySelector("[data-slot=running-text]")).toHaveClass("text-base");
    // f24 map craft-2: a law's code is named beside it, as written, so a stranger reads which rule it is
    expect(block(5, LABELS.rule)).toHaveTextContent(/^ux 1 «Строка отвечает на вопросы читателя», impeccable critique: Consistency and Standards$/);
    expect(block(5, LABELS.rule)?.querySelector("code")).toHaveTextContent("ux 1");
    await open(user, 5);
    expect(row(5)).toHaveAttribute("aria-expanded", "false");
    expect(lines(row(5))).toHaveLength(2);
    await open(user, 7);
    await open(user, 8);
    expect(row(7)).toHaveAttribute("aria-expanded", "true");
    expect(row(8)).toHaveAttribute("aria-expanded", "true");
  });

  test("design-5: the address menu opens by a right click and Shift+F10, never by Enter, and copies the convention's address", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    const writeText = clipboard();
    fireEvent.contextMenu(row(3));
    const menu = await screen.findByRole("menu");
    expect(within(menu).getByText("3 · Pattern 3")).toBeInTheDocument();
    await user.click(within(menu).getByRole("menuitem", { name: "Скопировать адрес соглашения" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}${conventionPath(KEY, 3)}`);
    // Shift+F10 as a browser presses it: the key, then the `contextmenu` it fires at the focused row (jsdom fires none)
    act(() => row(4).focus());
    await user.keyboard("{Shift>}{F10}{/Shift}");
    fireEvent.contextMenu(document.activeElement as HTMLElement);
    expect(await screen.findByRole("menu")).toHaveTextContent("4 · Pattern 4");
  });

  test("design-5: the ContextMenu key opens the address menu", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    // the key as a browser presses it: the key, then the `contextmenu` it fires at the focused row (jsdom fires none)
    act(() => row(6).focus());
    await user.keyboard("{ContextMenu}");
    fireEvent.contextMenu(document.activeElement as HTMLElement);
    const menu = await screen.findByRole("menu");
    expect(menu).toHaveTextContent("6 · Pattern 6");
    expect(within(menu).getByRole("menuitem", { name: "Скопировать адрес соглашения" })).toBeInTheDocument();
    expect(row(6)).toHaveAttribute("aria-expanded", "false");
  });

  test("the list is one Tab stop — ↑/↓, Home and End move between rows; a row is named by its number, then its pattern", async () => {
    const user = userEvent.setup({ delay: null });
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    const stops = () => [...scroller().querySelectorAll<HTMLElement>("[data-slot=flat-list] [data-convention], [data-slot=flat-list] [data-slot=collapsible-panel] button")].filter((el) => el.tabIndex >= 0);
    expect(stops()).toEqual([row(1)]);
    row(1).focus();
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(row(2));
    await user.keyboard("{End}");
    expect(document.activeElement).toBe(row(26));
    expect(row(12)).toHaveAccessibleName("Соглашение 12: Pattern 12");
  });

  test("craft-1: the median run — 11 conventions of one check", async () => {
    renderOver(fx, { ...run, conventions: run.conventions.slice(0, 11) }, PATH, ConventionsView);
    expect(rows()).toHaveLength(11);
    expect(bar().querySelector("[data-slot=shown]")).toBeNull();
  });
});

describe("the open row: «Пример» as written, each place copied in place; «не записано»; a line with no split", () => {
  test("craft-7: a place of «Пример» is the shared button on ui-sdk — the theme's full-strength focus ring, no height of its own — and a click copies it, named in the toast", async () => {
    const user = userEvent.setup({ delay: null });
    const writeText = clipboard();
    renderOver(fx, run, PATH, ConventionsView);
    await open(user, 2);
    const place = within(block(2, LABELS.example) as HTMLElement).getByRole("button", { name: "Скопировать место src/web/shared/part-2.tsx:4" });
    expect(place).toHaveTextContent(/^src\/web\/shared\/part-2\.tsx:4$/);
    expect(place).toHaveClass("focus-visible:ring-2", "focus-visible:ring-ring");
    expect(place).not.toHaveClass("focus-visible:ring-ring/50");
    // the place sizes by its text, never by a height of its own
    expect(place.className).not.toMatch(/(?:^|\s)(?:min-)?h-(?:auto|\d)/);
    await user.click(place);
    expect(writeText).toHaveBeenCalledWith("src/web/shared/part-2.tsx:4");
    expect(await screen.findByText("Скопировано: src/web/shared/part-2.tsx:4")).toBeInTheDocument();
  });

  test("craft-4: the example reads as written — the words between its places stay, each place a copy button in place, a long place wraps whole", async () => {
    const user = userEvent.setup({ delay: null });
    const real: Convention = { ...base, n: 1, example: "`host-entry.tsx:813-815`, `host-project-panels.tsx:232-244`, slot `readout-view.tsx:17`" };
    const named: Convention = { ...base, n: 2, example: "`a.tsx` (AppDialog)" };
    const long = "fsloopui/src/views/reports/components/sections/very-long-folder-name/reader-panel.tsx:120-145";
    const deep: Convention = { ...base, n: 3, example: `\`${long}\`` };
    renderOver(fx, { ...run, conventions: [real, named, deep] }, PATH, ConventionsView);
    for (const n of [1, 2, 3]) await open(user, n);
    expect(block(1, LABELS.example)).toHaveTextContent(/^host-entry\.tsx:813-815, host-project-panels\.tsx:232-244, slot readout-view\.tsx:17$/);
    expect(within(block(1, LABELS.example) as HTMLElement).getAllByRole("button").map((x) => x.textContent)).toEqual(["host-entry.tsx:813-815", "host-project-panels.tsx:232-244", "readout-view.tsx:17"]);
    expect(block(2, LABELS.example)).toHaveTextContent(/^a\.tsx \(AppDialog\)$/);
    expect(within(block(2, LABELS.example) as HTMLElement).getByRole("button", { name: "Скопировать место a.tsx" })).toBeInTheDocument();
    const button = within(block(3, LABELS.example) as HTMLElement).getByRole("button");
    expect(button).toHaveTextContent(long);
    expect(button).toHaveClass("whitespace-normal");
    expect(button.querySelector(".truncate")).toBeNull();
  });

  test("craft-4: the places of an example — each `quoted` span, or a bare example that is one place; prose quotes none", () => {
    expect(placesOf("`.claude/rules/ui.md:34`, `.claude/rules/ui.md:36`")).toEqual([".claude/rules/ui.md:34", ".claude/rules/ui.md:36"]);
    expect(placesOf("units/u7/brief.md:20")).toEqual(["units/u7/brief.md:20"]);
    expect(placesOf("the run page header")).toEqual([]);
    expect(placesOf(null)).toEqual([]);
  });

  test("cand-14: a place too long for a toast's title keeps its end — the file name: «…/reader-panel.tsx:120-145»", () => {
    expect(copiedWhat("src/web/shared/part-2.tsx:4")).toBe("src/web/shared/part-2.tsx:4");
    const long = "fsloopui/src/views/reports/components/sections/very-long-folder-name/reader-panel.tsx:120-145";
    expect(copiedWhat(long)).toBe("…/reader-panel.tsx:120-145");
    expect(`Скопировано: ${copiedWhat(long)}`.length).toBeLessThanOrEqual(60);
    expect(words(`Скопировано: ${copiedWhat(long)}`)).toBe(2);
    expect(copiedWhat(`a/${"x".repeat(60)}.tsx:1`)).toBe(`…${"x".repeat(40)}.tsx:1`);
  });

  test("cand-13: a convention whose example or rule the design check left empty keeps its block, «не записано»", async () => {
    const user = userEvent.setup({ delay: null });
    renderOver(fx, { ...run, conventions: [{ ...base, example: "", rule: " " }] }, PATH, ConventionsView);
    await open(user, 1);
    expect([...(panel(1)?.querySelectorAll("dt") ?? [])].map((dt) => dt.textContent)).toEqual([LABELS.example, LABELS.rule]);
    expect(block(1, LABELS.example)).toHaveTextContent(/^не записано$/);
    expect(block(1, LABELS.rule)).toHaveTextContent(/^не записано$/);
  });

  // craft-3, code-49: the three lines tga/a098a7d4's design check wrote with no split, as its run.json holds them
  // (rows 5, 9 and 11 of p1-final-conventions.png), and the first of them with the list its report wrote under it.
  const unsplit = (n: number, text: string): Convention => ({ n, text, pattern: null, solution: null, example: null, rule: null, launch: "p1-decompose-design-check", stage: "p1-decompose" });
  const REAL = [unsplit(5, "Подтверждение — решает `confirmMode`:"), unsplit(9, "Тулбар:"), unsplit(11, "Пустое состояние таблицы:")];
  const LISTED = unsplit(1, "Подтверждение — решает `confirmMode`:\n  - Разрушающее действие вне модального окна → `ConfirmDialog`.\n  - Внутри модального окна → взвод на месте.");

  test("craft-3: a line with no split leads with its first clause, no «:» dangling after it; the text after the lead is the second line", () => {
    for (const c of [...REAL, LISTED]) expect(partsOf(c)).toBeNull();
    renderOver(fx, { ...run, conventions: [LISTED, ...REAL] }, PATH, ConventionsView);
    const read = (n: number) => lines(row(n)).map((l, k) => (k === 0 ? l.firstElementChild?.textContent : l.textContent));
    expect(read(5)).toEqual(["Подтверждение", "решает confirmMode"]);
    expect(read(9)).toEqual(["Тулбар"]);
    expect(read(11)).toEqual(["Пустое состояние таблицы"]);
    // u31: with its list on record the second line takes the list's first item (shared/first-sentence.ts); with none it
    // drops the colon, as line 5 above (f24 cand-1)
    expect(read(1)).toEqual(["Подтверждение", "решает confirmMode: Разрушающее действие вне модального окна → ConfirmDialog."]);
    expect(row(9)).toHaveAccessibleName("Соглашение 9: Тулбар");
  });

  // f24 assess craft-3: «Тулбар», as the server now reads it whole from tga a098a7d4's report (server/run.test.ts)
  const TOOLBAR: Convention = {
    ...base,
    n: 9,
    text: "Тулбар:",
    pattern: "Тулбар",
    solution: "- Закреплены только: поиск (`pinned flexible`), главное действие страницы с текстом (`pinned primary separated`) и, пока идёт пакет, его «Остановить» (`pinned primary`).\n- «Вид» и самый частый фильтр — `sticky`; остальные фильтры — обычные пункты.\n- Тест упаковки на 1280 со всеми фактами, которые страница может поднять разом.",
    example: "`src/components/toolbar/pack-toolbar-items.ts:55`, `src/web/proxies/page.tsx:642`",
    rule: "`table #14`, `ui` → Page chrome, ux 2",
  };
  const SILENCE: Convention = {
    ...base,
    n: 1,
    pattern: "Молчание фонового сервиса на странице",
    solution: "о молчании говорит только полоса оболочки: по роли, с возрастом, со шагом к исправлению. Страница не повторяет это ни в фактах шапки, ни в `PageFactsRow`, ни в «Следующем действии».",
  };

  /** The room L2 has at a 900 px viewport (the craft-1 test above derives it). */
  const ROOM_900 = 900 - SCROLLBAR - 2 * 16 - (24 + 8 + 12);

  test("f24 craft-3: a convention read whole opens on its list — no «не записано»; its row leads with the list's first item", async () => {
    const user = userEvent.setup({ delay: null });
    const restore = lineRoom(ROOM_900);
    try {
      renderOver(fx, { ...run, conventions: [SILENCE, TOOLBAR] }, PATH, ConventionsView);
      await open(user, 9);
      const solution = panel(9)?.querySelector("[data-slot=convention-solution]") as HTMLElement;
      expect(solution.querySelectorAll("li")).toHaveLength(3);
      expect(panel(9)).not.toHaveTextContent("не записано");
      await open(user, 9);
      expect(lines(row(9))[1]).toHaveTextContent(/^— Закреплены только: поиск \(pinned flexible\), главное действие страницы с текстом…$/);
    } finally {
      restore();
    }
  });

  test("f24 craft-4, cand-1: the second line ends on the solution's first sentence, its code spans in mono as in the open row", () => {
    const restore = lineRoom(ROOM_900);
    try {
      renderOver(fx, { ...run, conventions: [SILENCE, TOOLBAR] }, PATH, ConventionsView);
      const second = lines(row(1))[1];
      expect(second).toHaveTextContent(/^— о молчании говорит только полоса оболочки: по роли, с возрастом, со шагом к исправлению\.$/);
      expect(second.firstElementChild).toHaveAttribute("title", "о молчании говорит только полоса оболочки: по роли, с возрастом, со шагом к исправлению.");
      // p3-review-critic-craft#craft-1: a first sentence past the row's room ends on its last clause that fits, the
      // sentence whole in the title
      const codes = [...lines(row(9))[1].querySelectorAll("code")];
      expect(codes.map((c) => c.textContent)).toEqual(["pinned flexible"]);
      for (const c of codes) expect(c).toHaveClass("font-mono");
      expect(lines(row(9))[1].firstElementChild).toHaveAttribute("title", "Закреплены только: поиск (pinned flexible), главное действие страницы с текстом (pinned primary separated) и, пока идёт пакет, его «Остановить» (pinned primary).");
    } finally {
      restore();
    }
  });

  test("f24 map craft-2: every law code of «Правило» is named beside it — in code or bare as the check wrote it; any other words stay as written", async () => {
    const user = userEvent.setup({ delay: null });
    renderOver(fx, { ...run, conventions: [TOOLBAR] }, PATH, ConventionsView);
    await open(user, 9);
    expect(block(9, LABELS.rule)).toHaveTextContent(/^table #14 «Тулбар в одну строку», ui → Page chrome, ux 2 «Каждый факт один раз»$/);
    expect([...(block(9, LABELS.rule)?.querySelectorAll("code") ?? [])].map((c) => c.textContent)).toEqual(["table #14", "ui", "ux 2"]);
    expect(LAW_NAMES["ux 2"]).toBe("Каждый факт один раз");
    expect(Object.keys(LAW_NAMES)).toHaveLength(26);
  });

  test("code-49: open, a line with no split reads on from after its lead — no clause twice; nothing after the lead reads «не записано»", async () => {
    const user = userEvent.setup({ delay: null });
    renderOver(fx, { ...run, conventions: [LISTED, ...REAL] }, PATH, ConventionsView);
    const text = (n: number) => panel(n)?.querySelector("[data-slot=convention-text]") as HTMLElement;
    for (const n of [1, 5, 9]) await open(user, n);
    expect(text(1).querySelector("[data-slot=running-text]")).toHaveTextContent(/^решает confirmMode:\s*Разрушающее действие вне модального окна → ConfirmDialog\.\s*Внутри модального окна → взвод на месте\.$/);
    expect(text(1).querySelectorAll("li")).toHaveLength(2);
    expect(text(5)).toHaveTextContent(/^решает confirmMode$/);
    expect(text(9)).toHaveTextContent(/^не записано$/);
    // the open row drops its second line: the detail says it whole
    expect(lines(row(5))).toHaveLength(1);
    expect(panel(5)?.querySelector("dl")).toBeNull();
  });
});

describe("the address, the search and the states", () => {
  test("`convention=` opens the convention, marks it and focuses it; closed, it wears the current mark", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, run, at("12"), ConventionsView);
    await act(settle);
    expect(row(12)).toHaveAttribute("data-target");
    expect(row(12)).toHaveAttribute("aria-expanded", "true");
    expect(row(12)).toHaveClass(OPEN_FRAME.target);
    await waitFor(() => expect(document.activeElement).toBe(row(12)));
    expect(row(12)).toHaveAttribute("tabindex", "0");
    expect(row(3)).not.toHaveAttribute("data-target");
    await open(user, 12);
    expect(row(12)).toHaveClass(...TARGET_MARK.split(" "));
    // p4-review-critic-craft-2#craft-3: a closed row leaves no address
    expect(new URLSearchParams(view.probe.location?.search).get("convention")).toBeNull();
    expect(conventionPath(KEY, 12)).toBe(runPath(KEY, { view: "conventions", convention: "12" }));
  });

  test("`convention=` moves the list's own scroller and nothing above it — the convention at its group heading's foot, never scrollIntoView", async () => {
    const into = vi.spyOn(window.HTMLElement.prototype, "scrollIntoView");
    // jsdom lays nothing out: the list's box stands 100 px down, each convention 90 px under the one before it
    const rects = vi.spyOn(window.HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const n = this.dataset.convention;
      const top = this.dataset.slot === "conventions-scroll" ? 100 : n ? 100 + Number(n) * 90 - scroller().scrollTop : 0;
      return { top, bottom: top + 90, left: 0, right: 0, width: 0, height: 90, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    renderOver(fx, run, at("12"), ConventionsView);
    // #12 stands under the group's 28 px sticky heading, 8 px clear of it: 12 × 90 − 36
    await waitFor(() => expect(scroller().scrollTop).toBe(12 * 90 - GROUP_HEADING.height - 8));
    expect(document.activeElement).toBe(row(12));
    expect((document.querySelector("[data-slot=view-body]") as HTMLElement).scrollTop).toBe(0);
    expect(document.querySelector("[data-slot=conventions-view]")?.firstElementChild).toHaveAttribute("data-slot", "adaptive-toolbar");
    expect(into).not.toHaveBeenCalled();
    expect(scroller()).toHaveClass("relative", "overflow-y-auto");
    rects.mockRestore();
    into.mockRestore();
  });

  test("f24 craft-6: the status bar names no conventions in view — the rows on screen say which they are", () => {
    renderOver(fx, run, at("12"), ConventionsView);
    expect(bar().querySelector("[data-slot=in-view]")).toBeNull();
    expect(bar()).not.toHaveTextContent("на экране");
  });

  test("an unknown convention says what the run holds, and «Закрыть» drops the address and lands on the list", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, run, at("99"), ConventionsView);
    const missing = document.querySelector("[data-slot=convention-missing]") as HTMLElement;
    expect(missing).toHaveTextContent(/^Соглашение 99 не найдено: в этом прогоне 26 соглашений\.\s*Закрыть$/);
    expect(rows()).toHaveLength(26);
    await user.click(within(missing).getByRole("button", { name: "Закрыть" }));
    expect(document.querySelector("[data-slot=convention-missing]")).toBeNull();
    expect(new URLSearchParams(view.probe.location?.search).get("convention")).toBeNull();
    expect(new URLSearchParams(view.probe.location?.search).get("view")).toBe("conventions");
    expect(document.activeElement).toBe(row(1));
  });

  test("distill, ux 2: a run with one design check gives its heading no count — the tab says the total, the status bar what a search keeps", () => {
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "part-12" });
    renderOver(fx, { ...run, launches: run.launches.filter((l) => l.id !== "p2-decompose-design-check") }, PATH, ConventionsView);
    expect(groups()).toHaveLength(1);
    // p1-verdict-critic-craft-verdict#cand-2: a heading that never counts keeps no room for a count
    expect(heading("p1-decompose-design-check").querySelector("[data-slot=group-count]")).toHaveTextContent(/^$/);
    expect(heading("p1-decompose-design-check").querySelector("[data-slot=group-count]")).not.toHaveClass("min-w-count");
    expect(bar()).toHaveTextContent("1 из 26 соглашений");
  });

  test("the search keeps the conventions it names and marks the hits; a group's heading reads «1 из 20», the bar «1 из 26 соглашений»; a group with none left is hidden", async () => {
    const user = userEvent.setup({ delay: null });
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "part-12" });
    // two checks that each wrote some: 20 in pass 1, 6 in pass 2
    const split = run.conventions.map((c) => (c.n > 20 ? { ...c, launch: "p2-decompose-design-check", stage: "p2-decompose" } : c));
    renderOver(fx, { ...run, conventions: split }, PATH, ConventionsView);
    expect(rows().map((r) => r.dataset.convention)).toEqual(["12"]);
    // f24 map craft-5: the heading counts what the search keeps of its group, «shown из total»
    expect(heading("p1-decompose-design-check").querySelector("[data-slot=group-count]")).toHaveTextContent(/^1 из 20$/);
    expect(bar()).toHaveTextContent("1 из 26 соглашений");
    expect(groups().map((g) => g.dataset.launch)).toEqual(["p1-decompose-design-check"]);
    await open(user, 12);
    expect(block(12, LABELS.example)?.querySelector("mark[data-slot=hit]")).toHaveTextContent("part-12");
  });

  test("the search names what it looks in by the words the view shows; a convention a link opens shows past the search, «вне фильтра»", () => {
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "part-12" });
    renderOver(fx, run, at("3"), ConventionsView);
    expect(document.querySelector("[data-slot=table-search] input")).toHaveAttribute("placeholder", SEARCH.placeholder);
    expect(SEARCH.placeholder).toBe("Текст соглашения, место в коде, правило");
    expect(document.querySelector("[data-slot=adaptive-toolbar]")).toHaveClass("h-7", "shrink-0");
    expect(rows().map((r) => r.dataset.convention)).toEqual(["3", "12"]);
    expect(within(row(3)).getByText("вне фильтра")).toBeInTheDocument();
  });

  test("p2-assess-craft-conventions#craft-2: a search that keeps none names the search, the view's one narrowing — «Нет соглашений, подходящих под поиск», and «Сбросить поиск» brings them back", async () => {
    const user = userEvent.setup({ delay: null });
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "nothing-like-it" });
    renderOver(fx, run, PATH, ConventionsView);
    expect(screen.getByText("Нет соглашений, подходящих под поиск")).toBeInTheDocument();
    expect(screen.getByText("Поиск: «nothing-like-it»")).toBeInTheDocument();
    expect(screen.queryByText(/фильтр/i)).toBeNull();
    // the field's ✕ says the same verb; this is the empty state's own button
    await user.click(within(document.querySelector("[data-slot=empty-state]") as HTMLElement).getByRole("button", { name: "Сбросить поиск" }));
    expect(rows()).toHaveLength(26);
  });

  test("before decompose: «Соглашений ещё нет — они появятся на этапе «декомпозиция»»", () => {
    const small = loadedRun(fx, SMALL, keyOf(SMALL));
    const now = { stage: "p1-map", step: null, since: null, running: 0, redGate: null };
    expect(emptyFor({ closed: false, mode: "worktree", now })).toBe("not-yet");
    renderOver(fx, { ...small, now, conventions: [] }, runPath(keyOf(SMALL), { view: "conventions" }), ConventionsView);
    expect(screen.getByText("Соглашений ещё нет — они появятся на этапе «декомпозиция»")).toBeInTheDocument();
  });

  test("craft-9: past decompose with no design check — what the run's record shows, «В папке прогона нет проверки дизайна», and when it runs", () => {
    const small = loadedRun(fx, SMALL, keyOf(SMALL));
    expect(emptyFor({ closed: true, mode: "worktree", now: null })).toBe("never");
    expect(emptyFor({ closed: false, mode: "init", now: null })).toBe("never");
    renderOver(fx, { ...small, conventions: [] }, runPath(keyOf(SMALL), { view: "conventions" }), ConventionsView);
    expect(small.now?.stage).toBe("p1-review");
    expect(screen.getByText("В папке прогона нет проверки дизайна")).toBeInTheDocument();
    expect(screen.queryByText(/не было/)).toBeNull();
    expect(screen.getByText(NEVER_DESCRIPTION)).toBeInTheDocument();
    expect(NEVER_DESCRIPTION).toBe("Проверку дизайна прогон запускает на этапе «декомпозиция», когда интерфейс в одном проходе делают два юнита или больше.");
  });

  test("craft-15: a design check whose report cannot be read fails in its group — no count, never «0» or «не записала»", () => {
    const launches = run.launches.map((l) => (l.id === "p1-decompose-design-check" ? { ...l, report: "reports/p1-decompose-design-check.md", reportMissing: true, sections: {} } : l));
    const errors = [...run.errors, { file: "reports/p1-decompose-design-check.md", cause: "файла нет" }];
    renderOver(fx, { ...run, launches, errors, conventions: run.conventions.filter((c) => c.launch !== "p1-decompose-design-check") }, PATH, ConventionsView);
    const group = heading("p1-decompose-design-check").parentElement as HTMLElement;
    const alert = within(group).getByRole("alert");
    expect(alert).toHaveTextContent("Отчёт p1-decompose-design-check.md не прочитан: файла нет");
    // it stands on the list's margin as the rows do, never placed by hand (p3-assess-craft-journal#craft-5)
    expect(alert.previousElementSibling).toHaveAttribute("data-slot", "list-margin");
    expect(group).not.toHaveTextContent(NONE_WRITTEN);
    // p1-review-critic-code-2#code-40: the heading's unknown-count form — its box kept, empty — never a call site
    // reaching into the heading's internals
    const count = heading("p1-decompose-design-check").querySelector("[data-slot=group-count]") as HTMLElement;
    expect(count).toHaveTextContent(/^$/);
    expect(count).toHaveClass("min-w-count");
    expect(heading("p1-decompose-design-check").className).not.toMatch(/group-count/);
  });

  test("craft-15: a run folder that cannot be read with no run.json behind it: «Список соглашений не прочитан: …», never «не было»", () => {
    const small = loadedRun(fx, SMALL, keyOf(SMALL));
    const errors = [{ file: "папка прогона", cause: "EISDIR: illegal operation on a directory, read" }];
    renderOver(fx, { ...small, source: "live", launches: [], conventions: [], errors }, runPath(keyOf(SMALL), { view: "conventions" }), ConventionsView);
    expect(screen.getByRole("alert")).toHaveTextContent("Список соглашений не прочитан: EISDIR: illegal operation on a directory, read");
    expect(screen.queryByText("В этом прогоне не было проверки дизайна")).toBeNull();
  });
});

describe("p4-review: the open row's address, what a search says, a pattern's code", () => {
  const search = (text: string) => writePref(`table:conventions:run:${KEY}`, { filters: {}, search: text });
  const oneCheck = { ...run, launches: run.launches.filter((l) => l.id !== "p2-decompose-design-check") };
  /** The view as the run page mounts it: only while the address names it. */
  function Routed({ run: of }: ViewProps) {
    const [params] = useSearchParams();
    return params.get("view") === "conventions" ? <ConventionsView run={of} /> : null;
  }

  test("p4-review-critic-craft-2#craft-3: opening a row writes its address in place of the last, closing it drops the key, «Развернуть все соглашения» writes none; Back from the check's report gives the row open and in focus", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, run, PATH, Routed);
    const address = () => new URLSearchParams(view.probe.location?.search).get("convention");
    await user.click(screen.getByRole("button", { name: "Развернуть все соглашения" }));
    await act(settle);
    expect(address()).toBeNull();
    await user.click(screen.getByRole("button", { name: "Свернуть все соглашения" }));
    await act(settle);
    await open(user, 5);
    await open(user, 12);
    expect(address()).toBe("12");
    expect(row(12)).not.toHaveAttribute("data-target");
    await open(user, 12);
    expect(address()).toBeNull();
    await open(user, 12);
    await user.click(within(heading("p1-decompose-design-check")).getByRole("link"));
    await act(settle);
    expect(document.querySelector("[data-slot=conventions-view]")).toBeNull();
    await act(async () => void view.probe.navigate?.(-1));
    await act(settle);
    expect(address()).toBe("12");
    expect(rows().filter((r) => r.getAttribute("aria-expanded") === "true")).toEqual([row(12)]);
    expect(row(12)).toHaveFocus();
  });

  test("p4-review-critic-craft-2#craft-7: the search looks only in what the view shows — a word the check's id alone holds keeps nothing", () => {
    expect(run.conventions.every((c) => c.launch.includes("design-check"))).toBe(true);
    search("design-check");
    renderOver(fx, run, PATH, ConventionsView);
    expect(rows()).toHaveLength(0);
    expect(screen.getByText("Нет соглашений, подходящих под поиск")).toBeInTheDocument();
  });

  test("p4-review-critic-craft-2#craft-8: a closed run with one check, whose status bar draws nothing, counts in its heading while a search runs — «1 из 26» — and nothing without one", () => {
    const count = () => heading("p1-decompose-design-check").querySelector("[data-slot=group-count]");
    const quiet = renderOver(fx, { ...oneCheck, closed: true }, PATH, ConventionsView);
    expect(bar()).toBeNull();
    expect(count()).toHaveTextContent(/^$/);
    quiet.unmount();
    search("part-12");
    renderOver(fx, { ...oneCheck, closed: true }, PATH, ConventionsView);
    expect(bar()).toBeNull();
    expect(count()).toHaveTextContent(/^1 из 26$/);
    expect(count()).toHaveAttribute("title", "1 из 26 соглашений");
  });

  test("p4-review-critic-craft-2#craft-9: a code name in a pattern reads in mono on its row, split or not; the row's title and name are its plain text", () => {
    const split: Convention = { ...base, n: 1, pattern: "`TARGET_MARK` на текущей строке" };
    const unsplit: Convention = { n: 2, text: "Подтверждение `confirmMode` — решает общая карта", pattern: null, solution: null, example: null, rule: null, launch: base.launch, stage: base.stage };
    renderOver(fx, { ...run, conventions: [split, unsplit] }, PATH, ConventionsView);
    for (const [n, code, plain] of [
      [1, "TARGET_MARK", "TARGET_MARK на текущей строке"],
      [2, "confirmMode", "Подтверждение confirmMode"],
    ] as const) {
      const name = lines(row(n))[0].firstElementChild as HTMLElement;
      expect([...name.querySelectorAll("code")].map((c) => c.textContent)).toEqual([code]);
      expect(name.querySelector("code")).toHaveClass("font-mono");
      expect(name).toHaveTextContent(plain);
      expect(name).toHaveAttribute("title", plain);
      expect(row(n)).toHaveAccessibleName(`Соглашение ${n}: ${plain}`);
    }
  });

  test("p4-review-critic-craft-2#craft-11: a check whose report could not be read stays, its failure said, whatever is searched; a run it left with no conventions is not said to hold none that match", () => {
    const id = "p2-decompose-design-check";
    const launches = run.launches.map((l) => (l.id === id ? { ...l, report: `reports/${id}.md`, reportMissing: true, sections: {} } : l));
    const broken = { ...run, launches, errors: [...run.errors, { file: `reports/${id}.md`, cause: "файла нет" }] };
    const failure = "Отчёт p2-decompose-design-check.md не прочитан: файла нет";
    search("part-12");
    const some = renderOver(fx, broken, PATH, ConventionsView);
    expect(rows().map((r) => r.dataset.convention)).toEqual(["12"]);
    expect(screen.getByRole("alert")).toHaveTextContent(failure);
    some.unmount();
    search("nothing-like-it");
    const none = renderOver(fx, broken, PATH, ConventionsView);
    expect(screen.getByRole("alert")).toHaveTextContent(failure);
    expect(screen.getByText("Нет соглашений, подходящих под поиск")).toBeInTheDocument();
    none.unmount();
    renderOver(fx, { ...broken, launches: launches.filter((l) => l.id !== base.launch), conventions: [] }, PATH, ConventionsView);
    expect(screen.getByRole("alert")).toHaveTextContent(failure);
    expect(document.querySelector("[data-slot=empty-state]")).toBeNull();
  });

  test("p4-review-critic-craft-2#craft-31: «Сбросить поиск» goes with the empty state, and focus goes to the search field", async () => {
    const user = userEvent.setup({ delay: null });
    search("nothing-like-it");
    renderOver(fx, run, PATH, ConventionsView);
    await user.click(within(document.querySelector("[data-slot=empty-state]") as HTMLElement).getByRole("button", { name: "Сбросить поиск" }));
    expect(rows()).toHaveLength(26);
    expect(screen.getByRole("combobox", { name: /^Поиск/ })).toHaveFocus();
  });

  test("p4-review-critic-craft-2#craft-17: the toolbar keeps the list's scrollbar gutter, so its control ends where the rows do", async () => {
    renderOver(fx, run, PATH, ConventionsView);
    await applyStylesheet();
    const toolbar = document.querySelector("[data-slot=adaptive-toolbar]") as HTMLElement;
    expect(getComputedStyle(toolbar).getPropertyValue("scrollbar-gutter")).toBe("stable");
    expect(getComputedStyle(scroller()).getPropertyValue("scrollbar-gutter")).toBe("stable");
    // a gutter stands only on a scroll box; the room for a control's 2 px focus ring is taken back by the margin
    expect(ringRoom(toolbar)).toEqual({ overflow: "hidden", padding: ["2px", "2px", "2px", "2px"], margin: ["-2px", "-2px", "-2px", "-2px"] });
    // so the line is as wide as the rows, in the view's box at 1440 and at 900
    for (const width of [1440 - 320 - SCROLLBAR - 2 * 24, 900 - SCROLLBAR - 2 * 16]) {
      expect(innerWidth(scroller(), scroller(), width)).toBe(width - SCROLLBAR);
      expect(innerWidth(toolbar, toolbar, width + 2 + 2)).toBe(width - SCROLLBAR);
    }
  });
});

describe("u28: a set read in one go", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test("p3-assess-craft-conventions#craft-1: «Развернуть все соглашения» opens every row the list shows and «Свернуть все соглашения» closes them; under a search, the rows it keeps", async () => {
    const user = userEvent.setup({ delay: null });
    const view = renderOver(fx, run, PATH, ConventionsView);
    expect([...document.querySelectorAll<HTMLElement>("[data-toolbar-item]")].map((el) => el.dataset.toolbarItem)).toEqual(["search", "expand-all"]);
    await user.click(screen.getByRole("button", { name: "Развернуть все соглашения" }));
    await act(settle);
    expect(rows().filter((r) => r.getAttribute("aria-expanded") === "true")).toHaveLength(26);
    expect(panel(26)?.querySelector("[data-slot=convention-solution]")).toHaveTextContent("one solution for every brief");
    await user.click(screen.getByRole("button", { name: "Свернуть все соглашения" }));
    await act(settle);
    expect(rows().filter((r) => r.getAttribute("aria-expanded") === "true")).toHaveLength(0);
    view.unmount();
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "part-1" });
    renderOver(fx, run, PATH, ConventionsView);
    const kept = rows().length;
    expect(kept).toBeLessThan(26);
    await user.click(screen.getByRole("button", { name: "Развернуть все соглашения" }));
    await act(settle);
    expect(rows().map((r) => r.getAttribute("aria-expanded"))).toEqual(Array.from({ length: kept }, () => "true"));
  });

  test("p3-assess-craft-conventions#craft-2: one glossary, on the word «Соглашения» of the first heading shown — what a convention is and who writes them —, the link to the report beside it; no later heading carries one", async () => {
    const user = userEvent.setup({ delay: null });
    const split = run.conventions.map((c) => (c.n > 20 ? { ...c, launch: "p2-decompose-design-check", stage: "p2-decompose" } : c));
    renderOver(fx, { ...run, conventions: split }, PATH, ConventionsView);
    const first = heading("p1-decompose-design-check");
    const term = within(first).getByRole("button", { name: "Соглашения" });
    expect([...document.querySelectorAll("[data-slot=glossary-term]")]).toEqual([term]);
    expect(term.querySelector("a")).toBeNull();
    expect(within(first).getByRole("link", { name: "проверки дизайна, проход 1" })).toBeInTheDocument();
    expect(within(first).getByRole("heading", { level: 3 })).toHaveTextContent(/^Соглашения проверки дизайна, проход 1/);
    expect(heading("p2-decompose-design-check")).toHaveTextContent(/^Соглашения проверки дизайна, проход 2/);
    await user.tab();
    act(() => term.focus());
    const tip = await screen.findByRole("tooltip");
    // PRODUCT.md → Glossary «соглашение прогона»: a design decision the design check fixed once for every unit
    expect([...tip.querySelectorAll("span")].map((s) => s.textContent)).toEqual([
      "соглашение — решение по дизайну, принятое один раз для всех юнитов прогона",
      "проверка дизайна — до начала работы агент сверяет задания юнитов друг с другом",
    ]);
    expect(glossaryLines(CONVENTION_GLOSSARY)).toHaveLength(2);
  });

  test("p3-verdict-critic-craft-verdict-2#craft-verdict-1: a convention the search keeps for a word past its line's cut says so at 900, where the line is cut before it, and not at 1440, where the line draws it", () => {
    // tga/a098a7d4 reports/p1-decompose-design-check.md, «Ширины столбцов по умолчанию на 1280», as written
    const wide: Convention = { ...base, n: 2, pattern: "Ширины столбцов по умолчанию на 1280", solution: "фиксированный столбец берёт ширину по самому широкому обычному значению из карты `*_ORDINARY_VALUES` рядом со столбцами и по заголовку вместе с иконкой сортировки. Ширина без запаса сверх этого, иначе на 1440 остаются пустые полосы." };
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "столбцами" });
    const ROW_EDGE = 24 + 8 + 12;
    const room = { 1440: 1440 - 320 - SCROLLBAR - 2 * 24 - ROW_EDGE, 900: 900 - SCROLLBAR - 2 * 16 - ROW_EDGE };
    for (const width of [900, 1440] as const) {
      const restore = lineRoom(room[width]);
      const view = renderOver(fx, { ...run, conventions: [wide] }, PATH, ConventionsView);
      expect(lines(row(2))[1].querySelector("mark[data-slot=hit]") !== null, `${width}`).toBe(width === 1440);
      expect(row(2).querySelector("[data-slot=found-inside]") !== null, `${width}`).toBe(width === 900);
      view.unmount();
      restore();
    }
  });

  test("p3-assess-craft-journal#craft-4: while rows run past the list's edge its bottom wears the overflow cue; at the end it is gone; drawn over the list, it takes no height", async () => {
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "conventions-scroll" ? 500 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.dataset.slot === "conventions-scroll" ? 28 + 26 * 44 : 0;
    });
    const { report } = observeResizes();
    renderOver(fx, run, PATH, ConventionsView);
    report();
    await applyStylesheet();
    const cue = document.querySelector("[data-slot=overflow-cue][data-cue-edge=bottom]") as HTMLElement;
    expect(getComputedStyle(cue).visibility).toBe("visible");
    expect(getComputedStyle(cue).position).toBe("absolute");
    scroller().scrollTop = 28 + 26 * 44 - 500;
    fireEvent.scroll(scroller());
    await waitFor(() => expect(getComputedStyle(cue).visibility).toBe("hidden"));
  });
});

describe("f2: the list idiom's rules on the conventions", () => {
  test("p1-review-critic-code-2#code-41: every word the view says or announces lives in its words file — index.tsx holds none outside its comments", () => {
    const code = readFileSync(join(process.cwd(), "src/views/conventions/index.tsx"), "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(code.match(/[а-яё][^"'`\n]*/gi) ?? []).toEqual([]);
    expect(SEARCH.placeholder).toBe(SEARCH_PLACEHOLDER);
    expect(TOOLBAR_LABEL).toBe("Поиск по соглашениям");
    expect(reportPart("p1-decompose-design-check.md")).toBe("Отчёт p1-decompose-design-check.md");
  });

  test("p1-review-critic-craft#craft-10: a convention the search keeps only for a hit in its place or its rule says «найдено поиском под строкой» on its row; open, the hit shows itself", async () => {
    const user = userEvent.setup({ delay: null });
    writePref(`table:conventions:run:${KEY}`, { filters: {}, search: "part-12" });
    renderOver(fx, run, PATH, ConventionsView);
    expect(rows().map((r) => r.dataset.convention)).toEqual(["12"]);
    expect(row(12).querySelector("[data-slot=found-inside]")).toHaveTextContent(FOUND_INSIDE);
    await open(user, 12);
    expect(row(12).querySelector("[data-slot=found-inside]")).toBeNull();
    expect(block(12, LABELS.example)?.querySelector("mark[data-slot=hit]")).toHaveTextContent("part-12");
  });

  test("p1-review-critic-craft#craft-11: a row is named by its number and pattern and described by its solution's first line", async () => {
    renderView(fx, KEY, PATH, ConventionsView);
    await loaded();
    expect(row(12)).toHaveAccessibleName("Соглашение 12: Pattern 12");
    expect(row(12)).toHaveAccessibleDescription("one solution for every brief");
  });
});
