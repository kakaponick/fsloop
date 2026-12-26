// @vitest-environment jsdom
import "./test-setup.ts";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchIcon } from "lucide-react";
import { useState } from "react";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { LIVENESS } from "../../shared/liveness.ts";
import { SEVERITY, UNIT_STATE } from "../../shared/states.ts";
import { applyStylesheet, innerWidth, leftEdge, SCROLLBAR } from "../app/layout-testing.ts";
import { Button } from "./button.tsx";
import { AppDialog } from "./dialog.tsx";
import { keyLabel, Keys } from "./kbd.tsx";
import { copyItem, copyLabel, Menu, PLACE_WHAT } from "./menu.tsx";
import { comboboxValueText, CountCombobox, CountSelect } from "./select.tsx";
import { renderUi } from "./test-utils.tsx";
import { copyText, notify, toastTitle } from "./toast.tsx";
import { GlossaryTooltip, glossaryFrom, glossaryLines, Hint } from "./tooltip.tsx";

describe("toast", () => {
  test("a success leaves on its own; a failure stays with its one action until closed", async () => {
    const retry = vi.fn();
    const user = userEvent.setup();
    renderUi(<span />);
    act(() => {
      notify.success("Скопировано: путь брифа");
      notify.error("Оценка не сохранилась", { cause: "сервер не ответил", action: { label: "Повторить", onClick: retry } });
    });
    expect(await screen.findByText("Скопировано: путь брифа")).toBeInTheDocument();
    const error = (await screen.findByText("Оценка не сохранилась")).closest("[data-slot=toast]") as HTMLElement;
    expect(error).toHaveTextContent("сервер не ответил");
    expect(error).toHaveAttribute("data-type", "error");
    // raised like every overlay: the raised ground, a --rule border, the overlay shadow; the failure's dot, never a fill
    expect(error).toHaveClass("bg-popover", "border-rule", "shadow-overlay");
    expect(error.querySelector("[data-slot=dot]")).toHaveAttribute("data-tone", "danger");
    expect(within(error).getByRole("button", { name: "Закрыть уведомление" })).toBeInTheDocument();
    await user.click(within(error).getByRole("button", { name: "Повторить" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  test("a title over 60 characters is cut, never stretched", () => {
    expect(toastTitle("Скопировано: путь брифа")).toBe("Скопировано: путь брифа");
    const long = toastTitle(`Скопировано: ${"C:/Users/kakaponick/Desktop/dev/fsl/00558d48/".repeat(2)}`);
    expect(long).toHaveLength(60);
    expect(long.endsWith("…")).toBe(true);
  });

  test("the copy helper copies a selection joined by newlines, then says what it copied", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    renderUi(<span />);
    await act(async () => {
      await copyText(["p1-review-craft#craft-3", "p1-review-craft#craft-4"], "id");
    });
    expect(writeText).toHaveBeenCalledWith("p1-review-craft#craft-3\np1-review-craft#craft-4");
    expect(await screen.findByText("Скопировано: id")).toBeInTheDocument();
  });

  test("a refused copy says so and stays", async () => {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("Нет доступа к буферу обмена")) } });
    renderUi(<span />);
    await act(async () => {
      expect(await copyText("x", "ссылку")).toBe(false);
    });
    const toast = (await screen.findByText("Не скопировано: ссылку")).closest("[data-slot=toast]");
    expect(toast).toHaveAttribute("data-type", "error");
    expect(toast).toHaveTextContent("Нет доступа к буферу обмена");
  });
});

describe("dialog", () => {
  test("opens with its title, closes on Escape and returns focus to its opener", async () => {
    const user = userEvent.setup();
    renderUi(
      <AppDialog title="Оценка для 12 находок" trigger={<Button>Оценить…</Button>} footer={<Button>Сохранить</Button>}>
        <p>Тело</p>
      </AppDialog>,
    );
    const opener = screen.getByRole("button", { name: "Оценить…" });
    await user.click(opener);
    const dialog = screen.getByRole("dialog", { name: "Оценка для 12 находок" });
    expect(dialog).toHaveAttribute("data-slot", "dialog-content");
    expect(dialog).toHaveClass("max-h-dialog-cap", "bg-popover", "border-rule", "rounded-lg", "shadow-overlay");
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    expect(within(dialog).getByText("Тело").closest("[data-slot=dialog-body]")).toHaveClass("overflow-y-auto");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(opener).toHaveFocus();
  });

  test("closed with no trigger of its own, focus lands where `returnFocus` names", async () => {
    const user = userEvent.setup();
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button onClick={() => setOpen(true)}>Оценить 3 находки…</Button>
          <Button data-testid="list">Список</Button>
          <AppDialog open={open} onOpenChange={setOpen} title="Оценка для 3 находок" returnFocus={() => screen.getByTestId("list")} />
        </>
      );
    }
    renderUi(<Host />);
    await user.click(screen.getByRole("button", { name: "Оценить 3 находки…" }));
    await screen.findByRole("dialog", { name: "Оценка для 3 находок" });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByTestId("list")).toHaveFocus();
  });

  test("craft-10: a failure toast raised while a dialog is open keeps «Повторить» reachable — by Tab from the dialog, and by click", async () => {
    const retry = vi.fn();
    const user = userEvent.setup();
    // what Tab can reach is what the browser shows: jsdom lays nothing out, so every element reads visible here
    // (ui-sdk references/testing.md → jsdom)
    const proto = Element.prototype as unknown as Record<string, unknown>;
    proto.checkVisibility = () => true;
    onTestFinished(() => void delete proto.checkVisibility);
    renderUi(
      <AppDialog title="Модели агентов" trigger={<Button>изменить</Button>}>
        <Button>sonnet</Button>
      </AppDialog>,
    );
    await user.click(screen.getByRole("button", { name: "изменить" }));
    const dialog = await screen.findByRole("dialog", { name: "Модели агентов" });
    act(() => void notify.error("Модель не сохранилась", { cause: "сервер не ответил", action: { label: "Повторить", onClick: retry } }));
    const again = await screen.findByRole("button", { name: "Повторить" });
    expect(dialog).not.toContainElement(again);
    expect(again.closest("[inert]")).toBeNull();
    // the keyboard: Tab wraps inside the modal; the toasts' key (F6, ui-sdk toast → Keyboard) leads into them, then
    // Tab walks to «Повторить»
    await user.tab();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await user.keyboard("{F6}");
    let reached = false;
    for (let i = 0; i < 4 && !reached; i++) {
      reached = document.activeElement === again;
      if (!reached) await user.tab();
    }
    expect(reached).toBe(true);
    await user.keyboard("{Enter}");
    expect(retry).toHaveBeenCalledOnce();
    // and the pointer: a press on the toast is no press outside — the dialog stays open
    act(() => void notify.error("Модель не сохранилась", { cause: "сервер не ответил", action: { label: "Повторить", onClick: retry } }));
    await user.click((await screen.findAllByRole("button", { name: "Повторить" })).at(-1) as HTMLElement);
    expect(retry).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("dialog", { name: "Модели агентов" })).toBeInTheDocument();
  });

  test("craft-16: the body draws the cue of content past its bottom while rows run past it, gone at the scroll's end; its rows end at the footer's edges", async () => {
    const user = userEvent.setup();
    renderUi(
      <AppDialog title="Критики прогона" trigger={<Button>изменить</Button>} footer={<Button>Вернуть все по умолчанию</Button>}>
        <p>Тело</p>
      </AppDialog>,
    );
    await user.click(screen.getByRole("button", { name: "изменить" }));
    const dialog = await screen.findByRole("dialog", { name: "Критики прогона" });
    const body = within(dialog).getByText("Тело").closest("[data-slot=dialog-body]") as HTMLElement;
    // critics craft-5: the scroller, a tab stop while nothing in it takes focus, says what it holds
    expect(body).toBe(within(dialog).getByRole("region", { name: "Критики прогона" }));
    const cue = dialog.querySelector("[data-slot=overflow-cue]") as HTMLElement;
    expect(cue).toHaveAttribute("data-cue-edge", "bottom");
    await applyStylesheet();
    // the scroll area reads a scroll on its next frame (p2-fix-critic-ui-sdk#code-14)
    Object.defineProperties(body, { scrollHeight: { configurable: true, value: 900 }, clientHeight: { configurable: true, value: 600 }, scrollTop: { configurable: true, writable: true, value: 0 } });
    fireEvent.scroll(body);
    await waitFor(() => expect(getComputedStyle(cue).visibility).toBe("visible"));
    body.scrollTop = 300;
    fireEvent.scroll(body);
    await waitFor(() => expect(getComputedStyle(cue).visibility).toBe("hidden"));
    // the rows' right edge: the body frame's negative margin, the scrollbar's stable gutter, the scroller's padding —
    // the footer's edge is the dialog's padding edge, so the three sum to zero; the left edge likewise without a gutter
    const frame = getComputedStyle(body.parentElement as HTMLElement);
    const s = getComputedStyle(body);
    const px = (v: string) => Number.parseFloat(v) || 0;
    expect(px(frame.marginRight) + SCROLLBAR + px(s.paddingRight)).toBe(0);
    expect(px(frame.marginLeft) + px(s.paddingLeft)).toBe(0);
  });

  test("craft-23: its ✕ stands on the centre of the title's line", async () => {
    const user = userEvent.setup();
    renderUi(<AppDialog title="Модели агентов" trigger={<Button>изменить</Button>} />);
    await user.click(screen.getByRole("button", { name: "изменить" }));
    const dialog = await screen.findByRole("dialog", { name: "Модели агентов" });
    await applyStylesheet();
    const px = (v: string) => Number.parseFloat(v);
    const close = getComputedStyle(within(dialog).getByRole("button", { name: "Закрыть" }));
    const title = getComputedStyle(within(dialog).getByText("Модели агентов"));
    expect(px(close.top) + px(close.height) / 2).toBe(px(getComputedStyle(dialog).paddingTop) + (px(title.lineHeight) * (/rem$/.test(title.lineHeight) ? 16 : 1)) / 2);
  });

  test("its ✕ is named in Russian", async () => {
    const user = userEvent.setup();
    renderUi(<AppDialog title="Кадр" trigger={<Button>Открыть</Button>} />);
    await user.click(screen.getByRole("button", { name: "Открыть" }));
    await user.click(screen.getByRole("button", { name: "Закрыть" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("tooltip and glossary", () => {
  test("an icon-only control is named by its tooltip, its shortcut as Kbd", async () => {
    const user = userEvent.setup();
    renderUi(
      <Hint label="Найти находку" keys={["Slash"]}>
        <Button aria-label="Найти находку">
          <SearchIcon />
        </Button>
      </Hint>,
    );
    await user.tab();
    const tip = await screen.findByRole("tooltip");
    expect(tip).toHaveTextContent("Найти находку/");
    // raised, never an ink ground: plain xs text on the raised ground with a --rule border
    expect(tip).toHaveClass("bg-popover", "border-rule", "text-xs", "text-foreground", "shadow-overlay");
    expect(tip.className).not.toMatch(/\bbg-foreground\b/);
  });

  test("p3-review-critic-craft#craft-5: a hint opens on the side its caller names — below, where what stands above the control stays in view; above by default", async () => {
    const user = userEvent.setup();
    const view = renderUi(
      <Hint label="Оценить клавишей" keys={["Digit1"]} side="bottom">
        <Button>согласен</Button>
      </Hint>,
    );
    await user.tab();
    const below = await screen.findByRole("tooltip");
    expect(below).toHaveTextContent(/^Оценить клавишей1$/);
    expect(below).toHaveAttribute("data-slot", "tooltip-content");
    expect(below).toHaveAttribute("data-side", "bottom");
    view.unmount();
    renderUi(
      <Hint label="Найти находку">
        <Button>Найти</Button>
      </Hint>,
    );
    await user.tab();
    expect(await screen.findByRole("tooltip")).toHaveAttribute("data-side", "top");
  });

  test("a glossary keeps its bounds: at most 8 entries of at most 80 characters", () => {
    const severity = glossaryLines(glossaryFrom(SEVERITY, ["critical", "major", "minor"]));
    expect(severity[0]).toBe("critical — Находка ломает работу или данные: её смотрят первой.");
    for (const line of severity) expect(line.length).toBeLessThanOrEqual(80);
    const units = glossaryLines(glossaryFrom(UNIT_STATE, ["drafted", "ready", "implement", "verify", "debug", "land", "committed", "blocked"]));
    expect(units).toHaveLength(8);
    expect(glossaryLines(glossaryFrom(LIVENESS, ["working", "closed"]))[0]).toBe("работает — Прогон или его агенты писали файлы меньше 5 минут назад.");
    expect(() => glossaryLines(Array.from({ length: 9 }, (_, i) => ({ value: String(i), meaning: "x" })))).toThrow(/at most 8/);
    expect(() => glossaryLines([{ value: "v", meaning: "м".repeat(80) }])).toThrow(/at most 80/);
  });

  test("the glossary opens from the term's dotted label by keyboard", async () => {
    const user = userEvent.setup();
    renderUi(<GlossaryTooltip term="Серьёзность" entries={glossaryFrom(SEVERITY, ["critical", "major", "minor"])} />);
    expect(screen.getByRole("button", { name: "Серьёзность" })).toHaveClass("decoration-dotted");
    await user.tab();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("minor — Мелкое нарушение правила: исправляется при случае.");
  });
});

describe("select and combobox", () => {
  test("a select shows its field and value, each option with its count; the keyboard chooses", async () => {
    const user = userEvent.setup();
    function View() {
      const [v, setV] = useState("all");
      return (
        <CountSelect
          label="Вид"
          value={v}
          onValueChange={setV}
          options={[
            { value: "all", label: "Все", count: 723 },
            { value: "unrated", label: "Без оценки", count: 723 },
            { value: "fix", label: "В исправление", count: 163 },
            { value: "candidate", label: "Кандидаты", count: 506 },
            { value: "committed", label: "Закоммичены", count: 0 },
          ]}
        />
      );
    }
    renderUi(<View />);
    const trigger = screen.getByRole("combobox", { name: "Вид" });
    // the closed trigger reads «Поле: значение»: the count stays in the options (table #11)
    expect(trigger).toHaveTextContent(/^Вид:Все$/);
    trigger.focus();
    await user.keyboard("{Enter}");
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Все723", "Без оценки723", "В исправление163", "Кандидаты506", "Закоммичены0"]);
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Вид" })).toHaveTextContent(/^Вид:В исправление$/));
  });

  test("more than 7 options is not a select", () => {
    const options = Array.from({ length: 8 }, (_, i) => ({ value: String(i), label: String(i) }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<CountSelect label="Состояние" value="0" onValueChange={() => {}} options={options} />)).toThrow(/use CountCombobox/);
  });

  test("a combobox searches its options, chooses several by keyboard and says what it holds", async () => {
    const user = userEvent.setup();
    const units = Array.from({ length: 42 }, (_, i) => ({ value: `u${i + 1}`, label: `u${i + 1}`, count: i % 5 }));
    function Pick() {
      const [v, setV] = useState<string[]>([]);
      return <CountCombobox label="Юнит" placeholder="Найти юнит" value={v} onValueChange={setV} options={units} />;
    }
    renderUi(<Pick />);
    const trigger = screen.getByRole("combobox", { name: "Юнит: все" });
    trigger.focus();
    await user.keyboard("{Enter}");
    const search = await screen.findByPlaceholderText("Найти юнит");
    expect(search).toHaveFocus();
    await user.keyboard("u4");
    const shown = screen.getAllByRole("option").map((o) => o.textContent);
    expect(shown[0]).toBe("u43");
    expect(shown.length).toBeLessThan(42);
    await user.keyboard("{Enter}");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(screen.getByRole("combobox", { name: "Юнит: u4 и ещё 1" })).toBeInTheDocument();
    expect(comboboxValueText([], units)).toBe("все");
  });

  test("p2-verdict-critic-craft-verdict#craft-4: an option's `short` is the closed trigger's text; the open list keeps the whole label", async () => {
    const user = userEvent.setup();
    const reports = [
      { value: "p1-review-critic-craft", label: "critic craft · ревью, проход 1 · 5 critical · 10 major · 15 minor", short: "critic craft" },
      { value: "p1-map-map", label: "map · карта, проход 1 · итог: done", short: "map" },
    ];
    expect(comboboxValueText(["p1-review-critic-craft"], reports)).toBe("critic craft");
    expect(comboboxValueText(["p1-review-critic-craft", "p1-map-map"], reports)).toBe("critic craft и ещё 1");
    renderUi(<CountCombobox label="Отчёт" single placeholder="Найти отчёт" value={["p1-review-critic-craft"]} onValueChange={() => {}} options={reports} />);
    const trigger = screen.getByRole("combobox", { name: "Отчёт: critic craft" });
    expect(trigger).toHaveTextContent(/^Отчёт:critic craft$/);
    await user.click(trigger);
    expect((await screen.findAllByRole("option")).map((o) => o.textContent)).toEqual(["critic craft · ревью, проход 1 · 5 critical · 10 major · 15 minor", "map · карта, проход 1 · итог: done"]);
  });

  test("improve-4 (1), design-1: an option's muted second part follows its label — never part of the label, never in the closed trigger; one line, truncated, whole in its title", async () => {
    const user = userEvent.setup();
    renderUi(
      <CountSelect
        label="Вид"
        value="work"
        onValueChange={() => {}}
        options={[
          { value: "all", label: "Все", count: 42 },
          { value: "work", label: "В работе", detail: "пишется, проверяется, отладка, вливается", count: 2 },
        ]}
      />,
    );
    const trigger = screen.getByRole("combobox", { name: "Вид" });
    expect(trigger).toHaveTextContent(/^Вид:В работе$/);
    await user.click(trigger);
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["Все42", "В работе— пишется, проверяется, отладка, вливается2"]);
    expect(options[0].querySelector("[data-slot=option-detail]")).toBeNull();
    const second = options[1].querySelector("[data-slot=option-detail]") as HTMLElement;
    expect(second).toHaveTextContent(/^— пишется, проверяется, отладка, вливается$/);
    expect(second).toHaveAttribute("title", "пишется, проверяется, отладка, вливается");
    // the highlight on another option: a highlighted one takes the library's ink throughout
    await user.keyboard("{ArrowUp}");
    // the theme's muted ink, whatever its value: read off a span that wears the token
    const probe = document.body.appendChild(Object.assign(document.createElement("span"), { className: "text-muted-foreground" }));
    await applyStylesheet();
    const muted = getComputedStyle(probe).color;
    const s = getComputedStyle(second);
    // one line in muted ink, cut at its 18 rem cap with an ellipsis — its box is the option's one line
    expect([s.whiteSpace, s.overflow, s.textOverflow, s.color, s.maxWidth]).toEqual(["nowrap", "hidden", "ellipsis", muted, "288px"]);
    expect(getComputedStyle(second.previousElementSibling as HTMLElement).color).not.toBe(muted);
    probe.remove();
  });

  test("p3-review-critic-craft-2#craft-4: the counts stand in one right-aligned column — the option's text box spans the item, so every count ends at the same x", async () => {
    const user = userEvent.setup();
    renderUi(
      <CountSelect
        label="Вид"
        value="all"
        onValueChange={() => {}}
        options={[
          { value: "all", label: "Все", count: 42 },
          { value: "work", label: "В работе", detail: "пишется, проверяется, отладка, вливается", count: 2 },
          { value: "todo", label: "Не начаты", count: 9 },
          { value: "blocked", label: "Заблокированы", count: 1 },
          { value: "committed", label: "Закоммичены", count: 30 },
        ]}
      />,
    );
    await user.click(screen.getByRole("combobox", { name: "Вид" }));
    const options = await screen.findAllByRole("option");
    await applyStylesheet();
    // an open list whose items are 240 px wide: the item's padding is 8 px before, 32 px after (the check's room)
    const ITEM = 240;
    for (const option of options) {
      // the option's row holds the label and the count; the check of the chosen one sits in the room after it
      const row = option.querySelector("[data-slot=option-row]") as HTMLElement;
      const count = row.lastElementChild as HTMLElement;
      expect(count).toHaveTextContent(/^\d+$/);
      // the row fills the item's content box, the count is pushed to its end
      expect(getComputedStyle(row).flexGrow).toBe("1");
      expect(getComputedStyle(row).minWidth).toBe("0px");
      expect(getComputedStyle(count).marginLeft).toBe("auto");
      expect(leftEdge(row, option) + innerWidth(row, option, ITEM)).toBe(208);
    }
  });
});

describe("menu", () => {
  test("opens from its trigger by keyboard; a copy item goes through the copy helper", async () => {
    const open = vi.fn();
    const user = userEvent.setup();
    // After setup: user-event installs a clipboard of its own.
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    renderUi(
      <Menu label="Действия с находкой" groups={[[{ label: "Открыть отчёт", onSelect: open }], [copyItem("ссылку", "p1-review-craft#craft-3"), { label: "Скопировать место", onSelect: () => {}, blocked: "Критик не указал файл и строку находки" }]]}>
        <Button>Действия</Button>
      </Menu>,
    );
    screen.getByRole("button", { name: "Действия" }).focus();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("menu");
    expect(menu).toHaveAttribute("data-slot", "menu-content");
    expect(menu).toHaveClass("bg-popover", "border-rule", "rounded-lg", "shadow-overlay");
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Открыть отчёт", "Скопировать ссылку", "Скопировать место"]);
    expect(within(menu).getByRole("menuitem", { name: "Скопировать место" })).toHaveAttribute("aria-disabled", "true");
    for (let i = 0; i < 3 && document.activeElement?.textContent !== "Скопировать ссылку"; i++) await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toHaveTextContent("Скопировать ссылку");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("p1-review-craft#craft-3"));
    expect(await screen.findByText("Скопировано: ссылку")).toBeInTheDocument();
    expect(open).not.toHaveBeenCalled();
  });

  test("one copy label: «Скопировать <что>»", () => {
    expect(copyLabel("путь к отчёту")).toBe("Скопировать путь к отчёту");
    expect(copyLabel("путь к отчёту").split(" ")).toHaveLength(4);
    expect(copyItem("id", "u3").label).toBe("Скопировать id");
  });

  test("code-3: no «Скопировать …» is written by hand — the builder is the one place the word lives (a walk over src/)", () => {
    const src = resolve(__dirname, "..");
    const written = new Set<string>();
    let files = 0;
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) {
          if (relative(src, p).replace(/\\/g, "/") !== "components/ui") walk(p);
        } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) {
          files++;
          // a string or JSX text that opens with the word; a comment quoting it in «…» is not a label
          if (/(["'`]|>\s*)Скопировать\s/.test(readFileSync(p, "utf8"))) written.add(relative(src, p).replace(/\\/g, "/"));
        }
      }
    };
    walk(src);
    expect(files).toBeGreaterThan(50);
    expect([...written]).toEqual(["ui/menu.tsx"]);
  });

  test("p2-verdict-critic-code-verdict#verdict-3: one word for a place — «место» is written once, beside the builder, and both copies read «Скопировать место»", () => {
    expect(copyLabel(PLACE_WHAT)).toBe("Скопировать место");
    const src = resolve(__dirname, "..");
    const written: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        // any string literal of the word — an assignment, a call's argument, a template — in any quotes
        else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && /(["'`])место\1/.test(readFileSync(p, "utf8"))) written.push(relative(src, p).replace(/\\/g, "/"));
      }
    };
    walk(src);
    // the one exception by name: the fact label «место» of a finding's facts is a label, not the copy word
    expect(written.sort()).toEqual(["finding/words.ts", "ui/menu.tsx"]);
  });

  test("a context menu with a header, an item's id, shortcut and blocked reason, and a choice in a submenu", async () => {
    const user = userEvent.setup();
    const choose = vi.fn();
    renderUi(
      <Menu
        kind="context"
        label="Действия: находки"
        header={{ text: "p1-review-critic-craft#craft-12 The row wraps", title: "p1-review-critic-craft#craft-12 The row wraps in full" }}
        groups={[
          [{ id: "open", label: "Открыть", onSelect: () => {}, shortcut: "Enter" }],
          [{ id: "copy-location", label: "Скопировать место", onSelect: () => {}, blocked: "Место не записано" }],
          [{ id: "pin", label: "Действие по клику", value: "open", onChoose: choose, choices: [{ value: "open", label: "Открыть" }, { value: "report", label: "Открыть отчёт" }] }],
        ]}
      >
        <div data-testid="area">строка</div>
      </Menu>,
    );
    fireEvent.contextMenu(screen.getByTestId("area"));
    const menu = await screen.findByRole("menu");
    const header = menu.querySelector("[data-slot=menu-header]") as HTMLElement;
    expect(header).toHaveTextContent("p1-review-critic-craft#craft-12 The row wraps");
    expect(header).toHaveAttribute("title", "p1-review-critic-craft#craft-12 The row wraps in full");
    expect(header).toHaveClass("truncate");
    expect(within(menu).getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["ОткрытьEnter", "Скопировать место", "Действие по клику"]);
    expect(within(menu).getByRole("menuitem", { name: /^Открыть/ })).toHaveAttribute("data-action", "open");
    const blocked = within(menu).getByRole("menuitem", { name: "Скопировать место" });
    expect(blocked).toHaveAttribute("aria-disabled", "true");
    expect(blocked).toHaveAttribute("title", "Место не записано");
    within(menu).getByRole("menuitem", { name: "Действие по клику" }).focus();
    await user.keyboard("{ArrowRight}");
    await user.click(await screen.findByRole("menuitemradio", { name: "Открыть отчёт" }));
    expect(choose).toHaveBeenCalledWith("report");
  });
});

describe("Kbd", () => {
  test("a key is named from its physical code", () => {
    expect(keyLabel("Slash")).toBe("/");
    expect(keyLabel("KeyK")).toBe("K");
    expect(keyLabel("Escape")).toBe("Esc");
    expect(keyLabel("ArrowLeft")).toBe("←");
    const { container } = render(<Keys codes={["ArrowLeft", "ArrowRight"]} />);
    expect([...container.querySelectorAll('[data-slot="kbd"]')].map((k) => k.textContent)).toEqual(["←", "→"]);
  });
});
