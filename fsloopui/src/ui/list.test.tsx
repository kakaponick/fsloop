// @vitest-environment jsdom
import "./test-setup.ts";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { settle } from "@ui-sdk/core/testing";
import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { applyStylesheet, textWidth, usedBlockSize } from "../app/layout-testing.ts";
import { NOUNS } from "../../shared/text.ts";
import { flatItem, FlatList } from "./flat-list.tsx";
import { lineRoom } from "./line-testing.ts";
import { ASK_LINE, AskAfter, codeLine, cutLine, ExpandRow, FOUND_INSIDE, GROUP_HEADING, GroupHeading, ListCaption, ListRow, MarginCell, ROW_RULE, rowLine, runLine, useOpenRows } from "./list.tsx";
import { ListPopover } from "./list-popover.tsx";
import { copyItem, Menu } from "./menu.tsx";
import { useReveal } from "./reveal.ts";
import { drawnShadows, LIGHT } from "./test-marks.ts";

// The production shape (surfaces/shell.md → RANGES, BLOCKS): an open run's row — the project, its id and liveness on
// L1, what waits on L2, the settings on L3; a closed run's row on two lines; a convention's row with no state.
const OPEN = {
  name: "db.ren.net",
  fact: "молчит · 32 д",
  second: "проверка этапа не пройдена",
  third: "worktree · 4 прохода · по 3 юнита · claude-opus-5-5 · sonnet для критиков",
};

const lines = (row: HTMLElement) => [...row.querySelectorAll<HTMLElement>("[data-slot=list-line]")];
const margin = (row: HTMLElement) => row.querySelector<HTMLElement>("[data-slot=list-margin]") as HTMLElement;

describe("p1-decompose-design-check#design-1: ListRow — the two-line row of every flat list", () => {
  test("one, two or three lines stand at 32, 44 and 60 px (4 + 20 + 16 + 4)", async () => {
    render(
      <div>
        <ListRow data-testid="one" name="Решения прохода 1" />
        <ListRow data-testid="two" name={OPEN.name} second={OPEN.second} />
        <ListRow data-testid="three" name={OPEN.name} second={OPEN.second} third={OPEN.third} />
      </div>,
    );
    await applyStylesheet();
    expect(usedBlockSize(screen.getByTestId("one"))).toBe(32);
    expect(usedBlockSize(screen.getByTestId("two"))).toBe(44);
    expect(usedBlockSize(screen.getByTestId("three"))).toBe(60);
    const three = lines(screen.getByTestId("three"));
    expect(three.map((l) => usedBlockSize(l))).toEqual([20, 16, 16]);
  });

  test("L1 is sm with the name at 600; L2 and L3 are xs, ink-2 then ink-3; every line is one line, truncated, whole in its title", async () => {
    render(<ListRow data-testid="row" name={OPEN.name} second={OPEN.second} third={OPEN.third} />);
    const [l1, l2, l3] = lines(screen.getByTestId("row"));
    expect(l1).toHaveClass("text-sm");
    expect(within(l1).getByText(OPEN.name)).toHaveClass("font-semibold", "text-foreground");
    expect(l2).toHaveClass("text-xs", "text-ink-2");
    expect(l3).toHaveClass("text-xs", "text-muted-foreground");
    expect(within(l1).getByText(OPEN.name)).toHaveAttribute("title", OPEN.name);
    expect(l2.querySelector("[title]")).toHaveAttribute("title", OPEN.second);
    expect(l3.querySelector("[title]")).toHaveAttribute("title", OPEN.third);
    await applyStylesheet();
    for (const el of [within(l1).getByText(OPEN.name), l2.querySelector("[title]"), l3.querySelector("[title]")] as HTMLElement[]) {
      const s = getComputedStyle(el);
      expect([s.overflow, s.textOverflow, s.whiteSpace]).toEqual(["hidden", "ellipsis", "nowrap"]);
    }
  });

  test("a line of rich text — the id in mono after the project — names its whole text in the title the caller gives", () => {
    render(
      <ListRow
        data-testid="row"
        name={{
          text: (
            <>
              db.ren.net <span className="font-mono">413d1b17</span>
            </>
          ),
          title: "db.ren.net · 413d1b17",
        }}
      />,
    );
    const [l1] = lines(screen.getByTestId("row"));
    expect(l1.querySelector("[title]")).toHaveAttribute("title", "db.ren.net · 413d1b17");
  });

  test("a short fact at L1's right keeps its width while the name truncates", async () => {
    render(<ListRow data-testid="row" name={OPEN.name} fact={OPEN.fact} />);
    const [l1] = lines(screen.getByTestId("row"));
    const fact = within(l1).getByText(OPEN.fact);
    await applyStylesheet();
    expect(getComputedStyle(fact).flexShrink).toBe("0");
    expect(getComputedStyle(fact).whiteSpace).toBe("nowrap");
    expect(getComputedStyle(within(l1).getByText(OPEN.name)).minWidth).toBe("0px");
    expect(l1.lastElementChild).toBe(fact);
  });

  test("the 24 px margin cell opens the row, ruled on its right; it holds the lead dot, centred on the first line, only when the row has a state", async () => {
    render(
      <div>
        <ListRow data-testid="waits" name={OPEN.name} second={OPEN.second} tone="warning" />
        <ListRow data-testid="convention" name="Статус — точка" second="Цвет состояния — точка рядом со словом" />
      </div>,
    );
    const waits = screen.getByTestId("waits");
    const cell = margin(waits);
    expect(waits.firstElementChild).toBe(cell);
    expect(cell).toHaveClass("w-margin", "shrink-0", "border-r", "border-rule");
    const dot = cell.querySelector("[data-slot=dot]") as HTMLElement;
    expect(dot).toHaveAttribute("data-tone", "warning");
    // no state, no dot: the margin stays, empty
    expect(margin(screen.getByTestId("convention")).querySelector("[data-slot=dot]")).toBeNull();
    expect(margin(screen.getByTestId("convention"))).toHaveClass("w-margin", "border-r");
    // the dot's box is the first line's box: the same 20 px at the same top
    await applyStylesheet();
    const box = dot.parentElement as HTMLElement;
    const [l1] = lines(waits);
    const content = l1.parentElement as HTMLElement;
    expect(usedBlockSize(box)).toBe(20);
    expect(getComputedStyle(box).alignItems).toBe("center");
    expect(getComputedStyle(cell).paddingTop).toBe(getComputedStyle(content).paddingTop);
    // content starts at 32 px: the margin's 24 and 8 more
    expect(getComputedStyle(content).paddingLeft).toBe("8px");
  });

  test("the row is one link or one item of the flat list: what it renders as takes its lines, its marks and the list's stop", () => {
    render(
      <FlatList label="Прогоны">
        <ListRow name={OPEN.name} second={OPEN.second} tone="warning" aria-current="page" {...flatItem("db.ren.net/413d1b17")} render={<a href="/r/db.ren.net/413d1b17" />} />
        <ListRow name="tga" second="ревью · проход 1 из 3" {...flatItem("tga/a098a7d4")} render={<a href="/r/tga/a098a7d4" />} />
      </FlatList>,
    );
    const [first, second] = screen.getAllByRole("link");
    expect(first).toHaveAttribute("href", "/r/db.ren.net/413d1b17");
    expect(first).toHaveAttribute("data-slot", "list-row");
    expect(first).toHaveTextContent("db.ren.netпроверка этапа не пройдена");
    expect(first.tabIndex).toBe(0);
    expect(second.tabIndex).toBe(-1);
    // nothing inside the row takes focus
    expect(first.querySelectorAll("a, button, [tabindex]")).toHaveLength(0);
  });
});

describe("AskAfter — the ask after a cause that gives way (code-9: beside ListRow's name/fact idiom)", () => {
  test("u21 open-1 (models craft-1): a link inside the cause keeps its underline — the cause's clip stands 4 px above and below its line (`LINK_CLIP`), the ask still at its width", () => {
    const view = render(
      <span className={ASK_LINE}>
        <AskAfter
          cause={
            <>
              запуск «<a href="/r/fsloop/a64b4978?view=reports&report=p1-units-u18-implement">u18</a>» ушёл на opus
            </>
          }
          ask="сообщите в сессии прогона"
        />
      </span>,
    );
    const cause = view.container.querySelector("[data-slot=ask-cause]") as HTMLElement;
    expect(cause).toHaveClass("min-w-0", "truncate", "-my-1", "py-1");
    expect(within(cause).getByRole("link", { name: "u18" })).toBeInTheDocument();
    expect(view.container.querySelector("[data-slot=wait-ask]")).toHaveClass("shrink-0");
  });

  test("p4-fix-f48-implement#open-1: the ask's own code reads in mono, its marks gone; an ask with none is plain text as before", () => {
    const ask = (text: string) => {
      const view = render(
        <span className={ASK_LINE}>
          <AskAfter cause="нет skills/fsloop" ask={text} />
        </span>,
      );
      return view.container.querySelector("[data-slot=wait-ask]") as HTMLElement;
    };
    const step = ask("запустите `node install.mjs` в репозитории fsloop");
    expect(step.textContent).toBe(" · запустите node install.mjs в репозитории fsloop");
    expect(within(step).getByText("node install.mjs")).toHaveClass("font-mono");
    expect(within(step).getByText("node install.mjs").tagName).toBe("CODE");
    const plain = ask("сообщите в сессии прогона");
    expect(plain.textContent).toBe(" · сообщите в сессии прогона");
    expect(plain.children).toHaveLength(0);
  });

  test("code-9: the shell's settings dialogs take it from `@/ui`, not from the run lead's module", () => {
    expect(source("app/agent-settings.tsx")).not.toMatch(/from ["']\.\/facts\.tsx["']/);
  });
});

describe("p1-decompose-design-check#design-1: GroupHeading — the sticky group heading", () => {
  test("28 px, sticky at the scroller's top over its rows, on the sheet's ground, the rule under it, the margin cell first", async () => {
    const { container } = render(
      <div>
        <GroupHeading label="Ждут вас" count={2} />
      </div>,
    );
    const heading = container.querySelector("[data-slot=group-heading]") as HTMLElement;
    expect(heading).toHaveClass("bg-background", "border-b", "border-rule");
    expect(heading.firstElementChild).toHaveAttribute("data-slot", "list-margin");
    expect(heading.firstElementChild).toHaveClass("w-margin", "border-r", "border-rule");
    await applyStylesheet();
    const s = getComputedStyle(heading);
    expect([s.position, s.top, s.zIndex]).toEqual(["sticky", "0px", "10"]);
    expect(usedBlockSize(heading)).toBe(GROUP_HEADING.height);
    expect(GROUP_HEADING.height).toBe(28);
  });

  test("in the sidebar it stands on the shell's ground", () => {
    const { container } = render(<GroupHeading label="Открытые" count={4} ground="shell" />);
    const heading = container.querySelector("[data-slot=group-heading]") as HTMLElement;
    expect(heading).toHaveClass("bg-shell");
    expect(heading).not.toHaveClass("bg-background");
  });

  test("the label slot is xs 600 ink-2 and takes a link; the heading is a heading of the level asked", () => {
    render(<GroupHeading level={2} label={<a href="#pass-1">проход 1 · ревью</a>} count={12} />);
    const heading = screen.getByRole("heading", { level: 2 });
    const label = within(heading).getByRole("link", { name: "проход 1 · ревью" }).parentElement as HTMLElement;
    expect(label).toHaveClass("text-xs", "font-semibold", "text-ink-2", "truncate");
  });

  test("the count at the right reads «N», and «shown из total» while a search or filter narrows the group; its noun in its title", () => {
    const { rerender } = render(<GroupHeading label="Закрытые" count={64} noun={NOUNS.run} />);
    const count = () => document.querySelector("[data-slot=group-count]") as HTMLElement;
    expect(count()).toHaveTextContent(/^64$/);
    expect(count()).toHaveAttribute("title", "64 прогона");
    expect(count()).toHaveClass("tabular-nums", "text-muted-foreground", "shrink-0");
    rerender(<GroupHeading label="Закрытые" count={64} shown={1} noun={NOUNS.run} />);
    expect(count()).toHaveTextContent(/^1 из 64$/);
    expect(count()).toHaveAttribute("title", "1 из 64 прогонов");
    // the widest real count: every closed run of the root shown
    rerender(<GroupHeading label="Закрытые" count={64} shown={64} noun={NOUNS.run} />);
    expect(count()).toHaveTextContent(/^64$/);
  });

  test("p2-fix-f24-implement#open-1: a list that is one group draws no count on its heading and keeps no room for one, whatever count the view passes; a list nested in it keeps its own", () => {
    render(
      <FlatList label="Решения" oneGroup>
        <GroupHeading label="проход 1 · карта" count={12} shown={3} noun={NOUNS.decision} />
        <div {...flatItem("a")}>
          <FlatList label="Находки">
            <GroupHeading label="ревью" count={4} noun={NOUNS.finding} />
          </FlatList>
        </div>
      </FlatList>,
    );
    const [outer, inner] = [...document.querySelectorAll<HTMLElement>("[data-slot=group-count]")];
    expect(outer).toHaveTextContent(/^$/);
    expect(outer).not.toHaveAttribute("title");
    expect(outer).not.toHaveClass("min-w-count");
    expect(inner).toHaveTextContent(/^4$/);
    expect(inner).toHaveClass("min-w-count");
  });

  test("p1-verdict-critic-craft-verdict#cand-2: a heading that takes no count keeps no room for one; one that counts, or whose count is unknown, keeps its three-digit box", () => {
    const { container } = render(
      <div>
        <GroupHeading label="Ревью" ground="raised" />
        <GroupHeading label="Проверка дизайна, проход 1" noun={NOUNS.convention} />
        <GroupHeading label="разведка" count={1} noun={NOUNS.decision} />
      </div>,
    );
    const [plain, unknown, one] = [...container.querySelectorAll<HTMLElement>("[data-slot=group-heading]")].map((h) => h.querySelector("[data-slot=group-count]") as HTMLElement);
    expect(plain).not.toHaveClass("min-w-count");
    expect(plain).toHaveTextContent(/^$/);
    expect(unknown).toHaveClass("min-w-count");
    // p1-assess-craft-journal#cand-3, decided: a group of one row keeps its «1» — a heading without the number its
    // neighbours carry would ask «why none here?» (ux 0 rung 2)
    expect(one).toHaveTextContent(/^1$/);
    expect(one).toHaveClass("min-w-count");
  });

  test("p1-verdict-critic-craft-verdict#craft-6: on the raised ground a heading under a ruled row draws no rule of its own — a row is never ruled twice; after rows that end on no rule (a dialog's list) it draws it", async () => {
    const { container } = render(
      <div className="flex flex-col">
        <GroupHeading label="Ждут вас" ground="raised" level={2} />
        <ListRow name="tga" />
        <GroupHeading label="Открытые" ground="raised" level={2} />
        <ul className="m-0 p-0">
          <li>модель</li>
        </ul>
        <GroupHeading label="Оценки A и B" ground="raised" level={2} />
      </div>,
    );
    const [first, underRow, underList] = [...container.querySelectorAll<HTMLElement>("[data-slot=group-heading]")];
    await applyStylesheet();
    expect(getComputedStyle(first).borderTopWidth).toBe("1px");
    expect(getComputedStyle(underRow).borderTopWidth).toBe("0px");
    expect(getComputedStyle(underList).borderTopWidth).toBe("1px");
    expect(usedBlockSize(underRow)).toBe(GROUP_HEADING.height);
  });

  test("an optional fixed 20 px second line holds the group's shared fact, whole in its title: 48 px in all", async () => {
    const fact = "итог у 15 из 16: исправлено, коммит отправлен";
    const { container } = render(
      <div>
        <GroupHeading label="проход 1 · юниты в работе" count={16} fact={fact} />
      </div>,
    );
    const heading = container.querySelector("[data-slot=group-heading]") as HTMLElement;
    const line = within(heading).getByText(fact);
    expect(line).toHaveAttribute("title", fact);
    expect(line).toHaveClass("text-xs", "text-muted-foreground", "truncate");
    await applyStylesheet();
    expect(usedBlockSize(line)).toBe(20);
    expect(usedBlockSize(heading)).toBe(GROUP_HEADING.withFact);
    expect(GROUP_HEADING.withFact).toBe(48);
  });

  test("its heights go to the scroller's scroll-padding-top and to `revealIn`'s head: a row under the heading comes to its foot", async () => {
    const { container } = render(<div className={GROUP_HEADING.scrollPad.withFact} />);
    await applyStylesheet();
    expect(getComputedStyle(container.firstElementChild as HTMLElement).scrollPaddingTop).toBe("48px");

    const scroller = document.createElement("div");
    const row = document.createElement("div");
    row.dataset.id = "u7";
    scroller.append(row);
    document.body.append(scroller);
    scroller.getBoundingClientRect = () => ({ top: 0, bottom: 400 }) as DOMRect;
    // the row sits 10 px from the scroller's top: under the 28 px heading
    row.getBoundingClientRect = () => ({ top: 10, bottom: 54 }) as DOMRect;
    scroller.scrollTop = 100;
    const find = (box: HTMLElement, id: string) => box.querySelector<HTMLElement>(`[data-id="${id}"]`);
    const { result } = renderHook(() => useReveal(null, find, { head: GROUP_HEADING.height }));
    (result.current.scroller as { current: HTMLDivElement | null }).current = scroller;
    result.current.reveal("u7");
    // at the heading's foot, 8 px clear: 100 + 10 − (28 + 8)
    expect(scroller.scrollTop).toBe(74);
    scroller.remove();
  });
});

describe("p1-decompose-design-check#design-1: ExpandRow — the row expanded in place, on ui-sdk collapsible", () => {
  // The production shape: conventions of a design check (surfaces/shell.md → VIEWS Соглашения) — a pattern, the first
  // line of its solution, the full solution as running text.
  const CONVENTIONS = [
    { id: "c1", name: "Статус — точка", second: "Цвет состояния — точка рядом со словом", detail: "Цвет состояния — точка рядом со словом.\n\n- `StatusDot` в каждой ячейке\n- тон из одной карты" },
    { id: "c2", name: "Липкий заголовок группы", second: "28 px, под ним линия поля", detail: "Высота 28 px, `sticky top-0`; счёт справа." },
    { id: "c3", name: "Подпись вида", second: "Одна строка xs ink-3", detail: "Одна строка, не переносится." },
  ];
  const trigger = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });

  test("the ListRow is the trigger; a click opens the detail under the row as running text within the measure, a second click closes it", async () => {
    const user = userEvent.setup();
    const c = CONVENTIONS[0];
    render(<ExpandRow name={c.name} second={c.second} detail={c.detail} />);
    const row = trigger(c.name);
    expect(row).toHaveAttribute("data-slot", "list-row");
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelector("[data-slot=running-text]")).toBeNull();
    await user.click(row);
    await act(settle);
    expect(row).toHaveAttribute("aria-expanded", "true");
    const text = document.querySelector("[data-slot=running-text]") as HTMLElement;
    expect(text).toHaveClass("max-w-measure", "text-base");
    expect(within(text).getByText("StatusDot")).toBeInTheDocument();
    const panel = text.closest("[data-slot=collapsible-panel]") as HTMLElement;
    expect(panel.id).not.toBe("");
    expect(row).toHaveAttribute("aria-controls", panel.id);
    await user.click(row);
    await act(settle);
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelector("[data-slot=running-text]")).toBeNull();
  });

  test("p1-assess-craft-journal#craft-3, p1-assess-craft-conventions#craft-2: a row of lines and a row of cells say they open the same way — one chevron in the margin, turning as the row opens (ux 0)", async () => {
    const user = userEvent.setup();
    const c = CONVENTIONS[0];
    render(
      <div>
        <ExpandRow name={c.name} second={c.second} detail={c.detail} />
        <ExpandRow line={<span>craft-3 · major</span>} toggle={(open) => (open ? "Свернуть находку craft-3" : "Развернуть находку craft-3")} detail="Подробно" />
      </div>,
    );
    const lines = trigger(c.name);
    const cells = screen.getByRole("button", { name: "Развернуть находку craft-3" }).closest("[data-slot=expand-line]") as HTMLElement;
    const chevronOf = (row: HTMLElement) => margin(row).querySelector<HTMLElement>("[data-slot=expand-chevron]");
    for (const row of [lines, cells]) {
      const chevron = chevronOf(row);
      expect(chevron, row.textContent ?? "").not.toBeNull();
      expect(chevron?.querySelector("svg.lucide-chevron-right")).not.toBeNull();
      expect(chevron).toHaveAttribute("aria-hidden", "true");
      expect(chevron).not.toHaveClass("rotate-90");
    }
    // the two forms draw the one glyph in the one box
    expect(chevronOf(lines)?.className).toBe(chevronOf(cells)?.className);
    await user.click(lines);
    await user.click(screen.getByRole("button", { name: "Развернуть находку craft-3" }));
    await act(settle);
    expect(chevronOf(lines)).toHaveClass("rotate-90");
    expect(chevronOf(cells)).toHaveClass("rotate-90");
    // the row of lines stays one Tab stop: its chevron is a glyph, not a control
    expect(margin(lines).querySelectorAll("button, a, [tabindex]")).toHaveLength(0);
  });

  test("Enter and Space toggle it from the keyboard; Enter opens no menu", async () => {
    const user = userEvent.setup();
    render(<ExpandRow name="Статус — точка" detail="Точка." menu={(row) => <Menu kind="context" label="Соглашение 1" groups={[[copyItem("адрес соглашения", "http://127.0.0.1:4747/r/tga/a098a7d4?view=conventions&convention=1")]]}>{row}</Menu>} />);
    const row = trigger("Статус — точка");
    row.focus();
    await user.keyboard("{Enter}");
    await act(settle);
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByRole("menu")).toBeNull();
    await user.keyboard(" ");
    await act(settle);
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(row).toHaveFocus();
  });

  test("the address menu opens by a right click, the ContextMenu key and Shift+F10 (design-19's amendment of Object Address) — p1-review-critic-code-2#code-17: ui-sdk's context trigger takes the real keys, the row adds no handler of its own", async () => {
    const user = userEvent.setup();
    // a menu key as a browser presses it: the key, then the `contextmenu` the browser fires at the focused element as
    // its default action — jsdom fires none, and the row handles the key itself no more
    const keys = (combo: string) => async (el: HTMLElement) => {
      act(() => el.focus());
      await user.keyboard(combo);
      expect(screen.queryByRole("menu")).toBeNull();
      fireEvent.contextMenu(document.activeElement as HTMLElement);
    };
    for (const open of [async (el: HTMLElement) => fireEvent.contextMenu(el), keys("{ContextMenu}"), keys("{Shift>}{F10}{/Shift}")]) {
      const { unmount } = render(
        <ExpandRow
          name="Статус — точка"
          detail="Точка."
          menu={(row) => (
            <Menu kind="context" label="Соглашение 1" groups={[[copyItem("адрес соглашения", "http://127.0.0.1:4747/r/tga/a098a7d4?view=conventions&convention=1")]]}>
              {row}
            </Menu>
          )}
        />,
      );
      const row = trigger("Статус — точка");
      await open(row);
      expect(await screen.findByRole("menu")).toHaveTextContent("Скопировать адрес соглашения");
      // the menu does not toggle the row
      expect(row).toHaveAttribute("aria-expanded", "false");
      unmount();
    }
  });

  test("OPEN_FRAME runs round the open row and its detail — in the rule's ink, pencil on a link's target; the open row shows its lines whole, with no title; f2 distill: the frame alone says «open», the row stays on the sheet", async () => {
    const user = userEvent.setup();
    const [a, b] = CONVENTIONS;
    render(
      <>
        <ExpandRow name={a.name} second={a.second} detail={a.detail} />
        <ExpandRow name={b.name} second={b.second} detail={b.detail} marks={{ target: true }} defaultOpen />
      </>,
    );
    await act(settle);
    // p1-review-critic-code-2#code-30: each look read as the browser paints it, from the product's stylesheet (light:
    // pencil #3552d4, rule #c6c3d4, muted #ecebf2), with no focus on a row
    const look = async () => {
      act(() => (document.activeElement as HTMLElement | null)?.blur());
      await applyStylesheet();
    };
    const panel = (row: HTMLElement) => row.closest("[data-slot=collapsible]")?.querySelector("[data-slot=collapsible-panel]") as HTMLElement;
    const frame = (ink: string, edge: "top" | "bottom") => [`${ink} 0px ${edge === "top" ? "1px" : "-1px"} inset`, `${ink} 1px 0px inset`, `${ink} -1px 0px inset`];
    const open = trigger(b.name);
    await look();
    expect(drawnShadows(open)).toEqual(frame(LIGHT.pencil, "top"));
    expect(getComputedStyle(open).backgroundColor).not.toBe(LIGHT.muted);
    expect(drawnShadows(panel(open))).toEqual(frame(LIGHT.pencil, "bottom"));
    expect(open.querySelectorAll("[title]")).toHaveLength(0);
    expect(open).toHaveAttribute("data-target");

    const closed = trigger(a.name);
    expect(drawnShadows(closed)).toEqual([]);
    expect(closed.querySelectorAll("[title]")).toHaveLength(2);
    await user.click(closed);
    await act(settle);
    await look();
    expect(drawnShadows(closed)).toEqual(frame(LIGHT.rule, "top"));
    expect(drawnShadows(panel(closed))).toEqual(frame(LIGHT.rule, "bottom"));
    // a target row that is closed wears the current mark: the muted ground and the 2 px pencil bar, no frame
    await user.click(open);
    await act(settle);
    await look();
    expect(drawnShadows(open)).toEqual([`${LIGHT.pencil} 2px 0px inset`]);
    expect(getComputedStyle(open).backgroundColor).toBe(LIGHT.muted);
  });

  test("several rows may be open; opening one moves nothing above it — the detail follows the clicked row, which keeps its place and focus (Strict 1)", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <div>
        {CONVENTIONS.map((c) => (
          <ExpandRow key={c.id} name={c.name} second={c.second} detail={c.detail} />
        ))}
      </div>,
    );
    const list = container.firstElementChild as HTMLElement;
    const above = (el: HTMLElement) => {
      const all = [...list.querySelectorAll("*")];
      return all.slice(0, all.indexOf(el));
    };
    const second = trigger(CONVENTIONS[1].name);
    const was = above(second);
    await user.click(second);
    await act(settle);
    expect(above(second)).toEqual(was);
    expect(second).toHaveFocus();
    const item = second.closest("[data-slot=collapsible]") as HTMLElement;
    expect([...item.children].map((el) => el.getAttribute("data-slot"))).toEqual(["list-row", "collapsible-panel"]);
    // a second row opens beside it; the first stays open
    await user.click(trigger(CONVENTIONS[2].name));
    await act(settle);
    expect(screen.getAllByRole("button", { expanded: true })).toHaveLength(2);
  });
});

describe("p1-decompose-design-check#design-1: ListCaption — how a view's caption reads", () => {
  test("one line of xs ink-3 on the content edge after the margin, never wrapping, whole in its title", async () => {
    const text = "Решения, принятые прогоном без вас, по проходам и этапам";
    const { container } = render(<ListCaption>{text}</ListCaption>);
    const caption = container.querySelector("[data-slot=list-caption]") as HTMLElement;
    expect(caption.firstElementChild).toHaveAttribute("data-slot", "list-margin");
    const line = within(caption).getByText(text);
    expect(line).toHaveClass("text-xs", "text-muted-foreground");
    expect(line).toHaveAttribute("title", text);
    await applyStylesheet();
    expect(getComputedStyle(line).whiteSpace).toBe("nowrap");
    expect(getComputedStyle(line).paddingLeft).toBe("8px");
    expect(usedBlockSize(caption)).toBe(28);
  });
});

describe("p3-decompose-design-check: the list's shared parts of pass 3 (u19)", () => {
  test("inline code in a one-line row, p2-assess-craft-journal#craft-2: the run's code marks become mono spans through the caller's paint, the plain text whole in the line's title", () => {
    // tga/a098a7d4 journal.md, decision #3, as written
    const line = codeLine("none: every brief `Slice: —`, `## Parity` `—`", (t) => <b>{t}</b>);
    expect(line.title).toBe("none: every brief Slice: —, ## Parity —");
    render(<ListRow name="Source configured — which slices does this run port?" second={line} />);
    const second = lines(document.querySelector("[data-slot=list-row]") as HTMLElement)[1];
    expect(second).toHaveTextContent(/^none: every brief Slice: —, ## Parity —$/);
    expect([...second.querySelectorAll("code")].map((c) => [c.textContent, c.className])).toEqual([
      ["Slice: —", "font-mono text-xs"],
      ["## Parity", "font-mono text-xs"],
      ["—", "font-mono text-xs"],
    ]);
    // the caller's paint (a search's hits) reaches the code and the words between alike
    expect(second.querySelectorAll("code > b")).toHaveLength(3);
    expect(second.firstElementChild).toHaveAttribute("title", line.title);
    // running text's breaks and list marks become spaces, a stray mark is no code
    expect(codeLine("- a `b`\n- c ` d").title).toBe("a b c d");
  });

  test("u31: a row's line of running text ends where a finding's summary ends (shared/first-sentence.ts): a line wrapped in its paragraph runs on, a list's lead-in takes its first item, a stop inside a quote ends nothing", () => {
    expect(runLine("The page reads only `data` from the query\nand never its error. The retry is dead.").title).toBe("The page reads only data from the query and never its error.");
    expect(runLine("The background strip has four problems:\n- It is role-blind. The cap is never read.\n- It says «не запущен».").title).toBe("The background strip has four problems: It is role-blind.");
    expect(runLine("The status bar reads «0 крит. 0 вним. 0 в норме», which looks like an all-clear. Say so.").title).toBe("The status bar reads «0 крит. 0 вним. 0 в норме», which looks like an all-clear.");
    // 00558d48's convention 14, as an older block parser joined its list: the colon stands without the «;» after it
    expect(runLine("u2 owns both, for every list (table row, rail item, journal entry, card):; the edge mark (a changed row) is neutral.").title).toBe(
      "u2 owns both, for every list (table row, rail item, journal entry, card): the edge mark (a changed row) is neutral.",
    );
  });

  test("p3-review-critic-craft#craft-1, #craft-2: running text on a row's line is cut to the line's own room — its first sentence whole where it fits, else a clause or a whole word that leaves nothing hanging; open, whole", async () => {
    const user = userEvent.setup({ delay: null });
    // tga/a098a7d4 reports/p1-decompose-design-check.md, «Ширины столбцов по умолчанию на 1280», its solution as written
    const solution = "фиксированный столбец берёт ширину по самому широкому обычному значению из карты `*_ORDINARY_VALUES` рядом со столбцами и по заголовку вместе с иконкой сортировки. Ширина без запаса сверх этого, иначе на 1440 остаются пустые полосы.";
    const sentence = "фиксированный столбец берёт ширину по самому широкому обычному значению из карты *_ORDINARY_VALUES рядом со столбцами и по заголовку вместе с иконкой сортировки.";
    const line = runLine(solution, { lead: "—", paint: (t) => <b>{t}</b> });
    expect(line.title).toBe(sentence);
    const measure = (t: string, mono: boolean) => textWidth(t, { size: 12, mono });
    // unmeasured, the sentence whole, which the box cuts; with room for it, whole; narrower, cut where nothing hangs
    expect(cutLine(solution, 0, measure)).toBe("фиксированный столбец берёт ширину по самому широкому обычному значению из карты `*_ORDINARY_VALUES` рядом со столбцами и по заголовку вместе с иконкой сортировки.");
    expect(cutLine(solution, 1200, measure)).toMatch(/сортировки\.$/);
    expect(cutLine(solution, 640, measure)).toBe("фиксированный столбец берёт ширину по самому широкому обычному значению из карты…");
    expect(cutLine(solution, 760, measure)).toBe("фиксированный столбец берёт ширину по самому широкому обычному значению из карты `*_ORDINARY_VALUES`…");
    // a clause that fits wins over more words when it fills half the line
    const decision = "one decision for every brief of the pass, as the run wrote it in its journal, with more words after the last comma than any line of the journal holds at any width the run page is ever drawn at";
    expect(cutLine(decision, 520, measure)).toBe("one decision for every brief of the pass, as the run wrote it in its journal…");
    // one that leaves most of the line empty gives way to the last whole word that fits, never a hanging one
    const wide = cutLine(decision, 1000, measure);
    expect(wide).toMatch(/^one decision for every brief of the pass, as the run wrote it in its journal, with more words .*\w…$/);
    expect(wide).not.toMatch(/\s(?:of|the|at|than|any|is)…$/);
    expect(textWidth(wide, { size: 12 })).toBeLessThanOrEqual(1000);
    const restore = lineRoom(640);
    try {
      render(<ExpandRow name="Ширины столбцов по умолчанию на 1280" second={line} detail="Ширина без запаса." />);
      const second = lines(document.querySelector("[data-slot=list-row]") as HTMLElement)[1];
      expect(second).toHaveTextContent(/^— фиксированный столбец берёт ширину по самому широкому обычному значению из карты…$/);
      expect(second.firstElementChild).toHaveAttribute("title", sentence);
      expect(second.querySelector("[data-slot=line-lead]")).toHaveAttribute("aria-hidden", "true");
      expect(second.querySelectorAll("b").length).toBeGreaterThan(0);
      // open, the row's lines read whole — the running text whole, every sentence
      await user.click(document.querySelector("[data-slot=list-row]") as HTMLElement);
      await act(settle);
      expect(lines(document.querySelector("[data-slot=list-row]") as HTMLElement)[1]).toHaveTextContent(/остаются пустые полосы\.$/);
    } finally {
      restore();
    }
  });

  test("p2-assess-craft-critics#craft-5: a list of settings keeps the 24 px margin with no rule — its rows and headings alike (`ruled={false}`); every other list keeps the rule", () => {
    const { container } = render(
      <div>
        <GroupHeading label="Ревью" ground="raised" ruled={false} />
        <MarginCell ruled={false} />
        <GroupHeading label="проход 1 · карта" />
      </div>,
    );
    const [heading, cell, ruled] = [...container.querySelectorAll<HTMLElement>("[data-slot=list-margin]")];
    for (const plain of [heading, cell]) {
      expect(plain).toHaveClass("w-margin", "shrink-0");
      expect(plain).not.toHaveClass("border-r");
    }
    expect(ruled).toHaveClass("w-margin", "border-r", "border-rule");
  });

  test("p2-assess-craft-journal#craft-4: a heading's bare count is named in full — «1 решение» — its face unchanged; with a reveal handler it is a control of that name", async () => {
    const user = userEvent.setup();
    const onCount = vi.fn();
    const { rerender } = render(<GroupHeading label="проход 1 · разведка" count={1} noun={NOUNS.decision} />);
    const heading = screen.getByRole("heading", { level: 3 });
    expect(heading).toHaveTextContent(/^проход 1 · разведка1$/);
    const count = within(heading).getByRole("img", { name: "1 решение" });
    expect(count).toHaveTextContent(/^1$/);
    expect(count).toHaveAttribute("title", "1 решение");
    rerender(<GroupHeading label="проход 2 · ревью" count={44} shown={10} noun={NOUNS.decision} onCount={onCount} />);
    const control = within(screen.getByRole("heading", { level: 3 })).getByRole("button", { name: "10 из 44 решений" });
    expect(control).toHaveTextContent(/^10 из 44$/);
    await user.click(control);
    expect(onCount).toHaveBeenCalledOnce();
    // a heading with no noun, or one of one group, names nothing
    rerender(<GroupHeading label="Ревью" />);
    expect(screen.queryByRole("img")).toBeNull();
  });

  test("p2-assess-craft-conventions#craft-3: a link in a cut line keeps its underline inside the clip — 4 px above and below the 16 px line — and neither the heading nor the row grows", async () => {
    const { container } = render(
      <div>
        <GroupHeading label={<a href="#report">Соглашения проверки дизайна, проход 1</a>} />
        <ListRow name="Модель" second={{ text: <a href="#role">fsloop-critic · по умолчанию</a>, title: "fsloop-critic · по умолчанию" }} />
      </div>,
    );
    await applyStylesheet();
    for (const link of container.querySelectorAll("a")) {
      const clip = link.parentElement as HTMLElement;
      const s = getComputedStyle(clip);
      expect(s.overflow).toBe("hidden");
      // the link's underline sits 3 px under the text and is 1 px thick (LINK_LOOK): 4 px of room holds it
      expect([s.paddingTop, s.paddingBottom, s.marginTop, s.marginBottom]).toEqual(["4px", "4px", "-4px", "-4px"]);
    }
    expect(usedBlockSize(container.querySelector("[data-slot=group-heading]") as HTMLElement)).toBe(28);
    expect(usedBlockSize(container.querySelector("[data-slot=list-row]") as HTMLElement)).toBe(44);
  });

  test("u23's stage glossary: a caption takes a node, whole in the title its caller gives", () => {
    const { container } = render(
      <ListCaption title="Что прогон решил без вас, по этапам.">
        Что прогон решил без вас, по <abbr>этапам</abbr>.
      </ListCaption>,
    );
    const caption = container.querySelector("[data-slot=list-caption]") as HTMLElement;
    expect(caption).toHaveTextContent("Что прогон решил без вас, по этапам.");
    expect(caption.querySelector("[title]")).toHaveAttribute("title", "Что прогон решил без вас, по этапам.");
  });
});

describe("u28: the list's shared parts of pass 4", () => {
  test("p3-assess-craft-findings#craft-3: a code span takes the mono step 12/16 inside a 13 px line, so it reads no louder than the sentence round it", async () => {
    // tga/a098a7d4: a finding's sentence, as «Находки» draws it
    render(<p className="text-sm">{codeLine("the reader is written twice: `DataTableRegion` and `READ_LABEL = TITLE`").text}</p>);
    await applyStylesheet();
    const line = document.querySelector("p") as HTMLElement;
    const step = (el: Element) => [getComputedStyle(el).fontSize, getComputedStyle(el).lineHeight];
    const xs = document.body.appendChild(Object.assign(document.createElement("span"), { className: "text-xs" }));
    await applyStylesheet();
    expect(step(xs)).not.toEqual(step(line));
    for (const code of line.querySelectorAll("code")) expect(step(code)).toEqual(step(xs));
    xs.remove();
  });

  test("p3-assess-craft-journal#craft-3: `countNoun` puts the noun in the count's face, which then needs no title and no second name; the face stays bare where no one asks", () => {
    const { rerender } = render(<GroupHeading label="проход 1 · карта" count={12} noun={NOUNS.decision} countNoun />);
    const count = () => document.querySelector("[data-slot=group-count]") as HTMLElement;
    expect(count()).toHaveTextContent(/^12 решений$/);
    expect(count()).not.toHaveAttribute("title");
    expect(screen.queryByRole("img")).toBeNull();
    rerender(<GroupHeading label="проход 1 · карта" count={59} shown={1} noun={NOUNS.decision} countNoun />);
    expect(count()).toHaveTextContent(/^1 из 59 решений$/);
    rerender(<GroupHeading label="проход 1 · карта" count={12} noun={NOUNS.decision} />);
    expect(count()).toHaveTextContent(/^12$/);
    expect(count()).toHaveAttribute("title", "12 решений");
  });

  test("p3-assess-craft-shell#craft-5, design-16: `level=\"text\"` draws the label as plain text — no heading before the page's own —, its look and its height the same", async () => {
    const { container } = render(
      <div>
        <GroupHeading label="Открытые" count={3} noun={NOUNS.run} ground="shell" level={2} />
        <GroupHeading label="Закрытые" count={66} noun={NOUNS.run} ground="shell" level="text" />
      </div>,
    );
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["Открытые3"]);
    const [heading, plain] = [...container.querySelectorAll<HTMLElement>("[data-slot=group-heading]")];
    expect(plain).toHaveTextContent(/^Закрытые66$/);
    expect(plain.lastElementChild?.firstElementChild?.tagName).toBe("DIV");
    expect(plain.lastElementChild?.firstElementChild?.className).toBe(heading.lastElementChild?.firstElementChild?.className);
    await applyStylesheet();
    expect(usedBlockSize(plain)).toBe(GROUP_HEADING.height);
  });

  test("p3-assess-craft-shell#craft-7: a count that is a control takes a target of 24 × 24 px at least, and its heading stays 28 px", async () => {
    const { container } = render(
      <div>
        <GroupHeading label="Ждут вас" count={2} noun={NOUNS.run} ground="shell" level={2} onCount={() => {}} />
      </div>,
    );
    await applyStylesheet();
    const s = getComputedStyle(screen.getByRole("button", { name: "2 прогона" }));
    expect([s.minWidth, s.height]).toEqual(["24px", "24px"]);
    expect(usedBlockSize(container.querySelector("[data-slot=group-heading]") as HTMLElement)).toBe(GROUP_HEADING.height);
  });

  test("p3-verdict-critic-craft-verdict-2#craft-verdict-1: a hit past the cut the line draws marks the row; the same hit inside a wider line does not", () => {
    const solution = "фиксированный столбец берёт ширину по самому широкому обычному значению из карты `*_ORDINARY_VALUES` рядом со столбцами и по заголовку вместе с иконкой сортировки.";
    const mark = (room: number, token: string) => {
      const restore = lineRoom(room);
      try {
        const { container, unmount } = render(<ExpandRow name="Ширины столбцов" second={runLine(solution, { lead: "—" })} detail={solution} search={{ tokens: [token], shown: ["Ширины столбцов"] }} />);
        const inside = container.querySelector("[data-slot=found-inside]") !== null;
        unmount();
        return inside;
      } finally {
        restore();
      }
    };
    expect(mark(640, "столбцами")).toBe(true);
    expect(mark(1200, "столбцами")).toBe(false);
    // the words the cut keeps are on the row at both widths
    expect(mark(640, "обычному")).toBe(false);
  });

  test("p3-assess-craft-conventions#craft-1: `openOnly` sets the rows a list has open at once", () => {
    const { result } = renderHook(() => useOpenRows("3"));
    act(() => result.current.openOnly(new Set(["1", "2", "3"])));
    expect([...result.current.opened]).toEqual(["1", "2", "3"]);
    act(() => result.current.openOnly(new Set()));
    expect([...result.current.opened]).toEqual([]);
  });
});

/** A source file of the package, its line ends normalised. */
const source = (path: string) => readFileSync(join(process.cwd(), "src", path), "utf8").replace(/\r\n/g, "\n");

describe("f2: the list idiom composed once", () => {
  test("p1-review-critic-code-2#code-4: the margin cell is one part of @/ui — the dot centred on the first line when there is a state — and every site that opens a row with it takes it", async () => {
    const { container } = render(
      <div>
        <MarginCell data-testid="waits" tone="warning" className="py-1" />
        <MarginCell data-testid="empty" />
      </div>,
    );
    const waits = screen.getByTestId("waits");
    expect(waits).toHaveAttribute("data-slot", "list-margin");
    expect(waits).toHaveClass("w-margin", "shrink-0", "border-r", "border-rule");
    expect(waits.querySelector("[data-slot=dot]")).toHaveAttribute("data-tone", "warning");
    expect(screen.getByTestId("empty").querySelector("[data-slot=dot]")).toBeNull();
    await applyStylesheet();
    expect(usedBlockSize(waits.firstElementChild as HTMLElement)).toBe(20);
    expect(container).toBeTruthy();
    for (const site of ["app/agent-settings.tsx", "env/tree.tsx", "views/reports/overview.tsx", "finding/expanding.tsx"]) {
      const text = source(site);
      expect(text, site).toMatch(/\bMarginCell\b/);
      expect(text, site).not.toMatch(/border-r border-rule/);
      expect(text, site).not.toContain("grid-cols-[1.5rem");
    }
  });

  test("p1-review-critic-code-2#code-31: the row's hairline is the list part's rule — drawn over the row's own foot, so the 32 / 44 / 60 px keep their lines whole; an open row gives it to its frame; no caller adds one", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <ListRow data-testid="one" name="Решения прохода 1" />
        <ListRow data-testid="two" name={OPEN.name} second={OPEN.second} />
        <ListRow data-testid="three" name={OPEN.name} second={OPEN.second} third={OPEN.third} />
        <ListRow data-testid="caller" name={OPEN.name} second={OPEN.second} className="border-b border-border" />
        <ExpandRow name="Статус — точка" second="Цвет состояния — точка рядом со словом" detail="Точка." />
      </div>,
    );
    await applyStylesheet();
    // a rule a caller outside the idiom still passes gives way: the row is never ruled twice
    expect(getComputedStyle(screen.getByTestId("caller")).borderBottomWidth).toBe("0px");
    expect(usedBlockSize(screen.getByTestId("caller"))).toBe(44);
    for (const [id, height] of [["one", 32], ["two", 44], ["three", 60]] as const) {
      const row = screen.getByTestId(id);
      expect(row, id).toHaveClass(...ROW_RULE.split(" "));
      // the rule takes no box: no border eats the row's 4 + 20 + 16 + 4
      expect(getComputedStyle(row).borderBottomWidth, id).toBe("0px");
      expect(usedBlockSize(row), id).toBe(height);
      expect(lines(row).map((l) => usedBlockSize(l)), id).toEqual([20, 16, 16].slice(0, lines(row).length));
    }
    expect(ROW_RULE).toMatch(/after:h-px/);
    expect(ROW_RULE).toMatch(/after:bg-border/);
    const expanding = screen.getByRole("button", { name: /^Статус — точка/ });
    expect(expanding).toHaveClass(...ROW_RULE.split(" "));
    await user.click(expanding);
    await act(settle);
    expect(expanding).not.toHaveClass("after:h-px");
    for (const site of ["views/journal/index.tsx", "views/conventions/index.tsx", "views/reports/rail.tsx", "views/reports/overview.tsx", "finding/expanding.tsx", "app/run-card.tsx"]) expect(source(site), site).not.toMatch(/\bborder-b\b/);
  });

  test("p1-review-critic-code-2#code-40: a heading whose count is unknown keeps the count's box, empty, with no title", async () => {
    const { container } = render(
      <div>
        <GroupHeading label="Проверка дизайна, проход 1" noun={NOUNS.convention} />
      </div>,
    );
    const count = container.querySelector("[data-slot=group-count]") as HTMLElement;
    expect(count).toHaveTextContent(/^$/);
    expect(count).not.toHaveAttribute("title");
    expect(count).toHaveClass("min-w-count", "shrink-0");
    await applyStylesheet();
    expect(usedBlockSize(container.querySelector("[data-slot=group-heading]") as HTMLElement)).toBe(GROUP_HEADING.height);
  });

  test("p1-review-critic-code-2#code-9: `useOpenRows(target)` — rows open as the operator leaves them, and a link opens its row once per address", () => {
    const { result, rerender } = renderHook(({ target }) => useOpenRows(target), { initialProps: { target: null as string | null } });
    expect([...result.current.opened]).toEqual([]);
    act(() => result.current.toggle("3", true));
    act(() => result.current.toggle("7", true));
    expect([...result.current.opened]).toEqual(["3", "7"]);
    act(() => result.current.toggle("3", false));
    expect([...result.current.opened]).toEqual(["7"]);
    // a link names row 12: it opens; the operator closes it, and the same address keeps it closed
    rerender({ target: "12" });
    expect(result.current.opened.has("12")).toBe(true);
    act(() => result.current.toggle("12", false));
    rerender({ target: "12" });
    expect(result.current.opened.has("12")).toBe(false);
    // another address opens its row; coming back to the first is a new address, and opens it again
    rerender({ target: "5" });
    expect(result.current.opened.has("5")).toBe(true);
    rerender({ target: "12" });
    expect(result.current.opened.has("12")).toBe(true);
    // the views take it with the open row's address (`useAddressedRows`), never a state of their own
    expect(source("app/addressed-rows.ts")).toMatch(/\buseOpenRows\(/);
    for (const site of ["views/journal/index.tsx", "views/conventions/index.tsx"]) {
      const text = source(site);
      expect(text, site).toMatch(/\buseAddressedRows\(/);
      expect(text, site).not.toMatch(/setOpened|setRevealed/);
    }
  });

  test("p1-review-critic-craft#craft-11: an ExpandRow is named by its label and described by its second line, so a screen reader hears the decision too", () => {
    render(<ExpandRow aria-label="Решение #40: какой мир выбрать?" name="какой мир выбрать?" second="«Поля»: тёмный лист и линия поля" detail="Потому что." />);
    const row = screen.getByRole("button", { name: "Решение #40: какой мир выбрать?" });
    expect(row).toHaveAccessibleDescription("«Поля»: тёмный лист и линия поля");
    render(<ExpandRow name="Подсказка" detail="Одна строка." />);
    expect(screen.getByRole("button", { name: /^Подсказка/ })).not.toHaveAttribute("aria-describedby");
  });

  test("p4-review-critic-craft-2#craft-12: what the row says of the search — «вне фильтра», «найдено поиском под строкой» — is in its description after the second line; its number, already in its name, is not; a row the filters hide says that alone", async () => {
    const user = userEvent.setup();
    const search = { tokens: ["механизм"], shown: ["какой мир выбрать?", "#40"] };
    const row = () => screen.getByRole("button", { name: "Решение #40: какой мир выбрать?" });
    const props = { "aria-label": "Решение #40: какой мир выбрать?", name: "какой мир выбрать?", second: "«Поля»", fact: "#40", detail: "Он из механизма продукта.", search };
    const { rerender } = render(<ExpandRow {...props} />);
    expect(row()).toHaveAccessibleDescription("«Поля» найдено поиском под строкой");
    rerender(<ExpandRow {...props} outside />);
    expect(row()).toHaveAccessibleDescription("«Поля» вне фильтра");
    expect(within(row()).getByText("вне фильтра")).toHaveAttribute("data-slot", "out-of-filter");
    // before the number, on the first line: no line is added
    expect(lines(row())).toHaveLength(2);
    expect(lines(row())[0]).toHaveTextContent(/вне фильтра\s*#40$/);
    // open with no second line, the row still says it is past the filter
    rerender(<ExpandRow {...props} second={undefined} outside />);
    await user.click(row());
    await act(settle);
    expect(row()).toHaveAccessibleDescription("вне фильтра");
    rerender(<ExpandRow {...props} search={undefined} />);
    expect(row()).toHaveAccessibleDescription("«Поля»");
  });

  test("p1-review-critic-craft#craft-10: a row the search keeps only for a hit in its closed detail says so at its fact; a hit on the row, an open row or no search says nothing", async () => {
    const user = userEvent.setup();
    const shown = ["Статус — точка", "Цвет состояния — точка рядом со словом", "4"];
    const { rerender } = render(<ExpandRow name={shown[0]} second={shown[1]} fact={shown[2]} detail="`StatusDot` в каждой ячейке" search={{ tokens: ["statusdot"], shown }} />);
    const row = screen.getByRole("button", { name: /^Статус — точка/ });
    expect(row.querySelector("[data-slot=found-inside]")).toHaveTextContent(FOUND_INSIDE);
    expect(FOUND_INSIDE).toBe("найдено поиском под строкой");
    expect(FOUND_INSIDE.split(" ")).toHaveLength(4);
    // it rides at L1's right, before the number, in the fact's own place: no line, no row is added
    expect(lines(row)).toHaveLength(2);
    expect(within(row).getByText("4").closest("[data-slot=list-line]")).toBe(lines(row)[0]);
    await user.click(row);
    await act(settle);
    expect(row.querySelector("[data-slot=found-inside]")).toBeNull();
    rerender(<ExpandRow name={shown[0]} second={shown[1]} fact={shown[2]} detail="Точка." search={{ tokens: ["точка"], shown }} />);
    await user.click(row);
    await act(settle);
    expect(row.querySelector("[data-slot=found-inside]")).toBeNull();
    rerender(<ExpandRow name={shown[0]} second={shown[1]} fact={shown[2]} detail="Точка." search={{ tokens: [], shown }} />);
    expect(row.querySelector("[data-slot=found-inside]")).toBeNull();
  });

  test("p1-review-critic-code-2#code-5: a row whose content is its own cells takes the chevron in its margin as the trigger — the chevron the list's item, the row's own links out of the Tab order, a click on its text toggling it", async () => {
    const user = userEvent.setup();
    const name = (open: boolean) => `${open ? "Свернуть" : "Развернуть"} находку craft-3`;
    render(
      <FlatList label="Находки отчёта">
        <ExpandRow
          {...flatItem("craft-3")}
          line={
            <span data-testid="cells">
              major <a href="#craft-3">craft-3</a> <span>Нет пустого состояния</span>
            </span>
          }
          toggle={name}
          detail="Пустой список показывает пустоту."
        />
      </FlatList>,
    );
    const chevron = screen.getByRole("button", { name: name(false) });
    expect(chevron.closest("[data-slot=list-margin]")).not.toBeNull();
    expect(chevron).toHaveAttribute("data-flat-item", "craft-3");
    expect(chevron.tabIndex).toBe(0);
    expect(screen.getByRole("link", { name: "craft-3" }).tabIndex).toBe(-1);
    await user.click(screen.getByText("Нет пустого состояния"));
    await act(settle);
    expect(chevron).toHaveAttribute("aria-expanded", "true");
    expect(chevron).toHaveAccessibleName(name(true));
    expect(document.querySelector("[data-slot=running-text]")).toHaveTextContent("Пустой список показывает пустоту.");
    await user.click(chevron);
    await act(settle);
    expect(chevron).toHaveAttribute("aria-expanded", "false");
  });

  test("p2-fix-critic-ui-sdk#code-18: the cells' controls are out of the Tab order by the flat list's one gate — also a link a cell adds on its own later, the list keeping its one stop", async () => {
    let addLink: () => void = () => {};
    function LateLink() {
      const [shown, setShown] = useState(false);
      addLink = () => setShown(true);
      return shown ? <a href="#u3">u3</a> : null;
    }
    const name = (open: boolean) => `${open ? "Свернуть" : "Развернуть"} находку craft-3`;
    render(
      <FlatList label="Находки отчёта">
        <ExpandRow
          {...flatItem("craft-3")}
          line={
            <span>
              major <a href="#craft-3">craft-3</a> <LateLink />
            </span>
          }
          toggle={name}
          detail="Пустой список показывает пустоту."
        />
      </FlatList>,
    );
    expect(screen.getByRole("link", { name: "craft-3" }).tabIndex).toBe(-1);
    act(() => addLink());
    await act(async () => {});
    expect(screen.getByRole("link", { name: "u3" }).tabIndex).toBe(-1);
    const list = screen.getByRole("group", { name: "Находки отчёта" });
    expect([...list.querySelectorAll<HTMLElement>("a, button")].filter((el) => el.tabIndex >= 0).map((el) => el.getAttribute("aria-label") ?? el.textContent)).toEqual([name(false)]);
    // one writer of the cells' tab order: the flat list's primitive, not a layout effect in the row
    expect(source("ui/list.tsx")).not.toMatch(/tabIndex = -1/);
  });

  test("p1-review-critic-code-2#code-17, #code-18: no hand-made key handling beside ui-sdk — the row dispatches no menu, the flat list roves on `createRovingFocus`", () => {
    const list = source("ui/list.tsx");
    const flat = source("ui/flat-list.tsx");
    for (const text of [list, flat, source("ui/index.ts")]) expect(text).not.toMatch(/openItemMenu|isMenuKey/);
    expect(list).not.toMatch(/onKeyDown/);
    expect(flat).toMatch(/createRovingFocus/);
    expect(flat).toMatch(/definePrimitive/);
    expect(flat).not.toMatch(/ArrowDown|ArrowUp|"Home"|"End"/);
    // the stale lines of the removed idiom: Enter opening an item's menu
    expect(flat).not.toMatch(/opens its menu/);
  });

  test("p1-review-critic-code-2#cand-20: a row's line from text written for running text is one function — «Соглашения» and «Журнал» both take it", () => {
    expect(rowLine("решает `confirmMode`:\n  - Разрушающее действие → `ConfirmDialog`.\n  - Внутри окна → взвод.")).toBe("решает confirmMode: Разрушающее действие → ConfirmDialog. Внутри окна → взвод.");
    expect(rowLine("Взять\n`ExpandRow`  в обоих видах")).toBe("Взять ExpandRow в обоих видах");
    // the design check of pass 3: the inline-code helper lives beside it, and neither view keeps a copy of either
    for (const site of ["views/journal/index.tsx", "views/conventions/index.tsx"]) {
      expect(source(site), site).toMatch(/\b(rowLine|codeLine)\(/);
      expect(source(site), site).not.toMatch(/const (oneLine|rowLine|codeLine) =|function (lineNodes|codeLine)\b/);
      // p3-review-critic-craft#craft-2: one cut for a row's running text, beside them — both views take it, neither
      // keeps a budget or a cut of its own
      expect(source(site), site).toMatch(/\brunLine\(/);
      expect(source(site), site).not.toMatch(/LINE_ROOM|firstClause|function (firstSentence|clauseEnd)\b/);
    }
  });

  test("p1-review-critic-code-2#cand-6: the sidebar's band and the environment's narrow tree open their list in one popover part, capped by a token", async () => {
    for (const site of ["app/sidebar.tsx", "env/index.tsx"]) {
      const text = source(site);
      expect(text, site).toMatch(/<ListPopover\b/);
      expect(text, site).not.toMatch(/max-h-\[|PopoverContent/);
    }
    const user = userEvent.setup();
    render(
      <>
        <h1 tabIndex={-1}>Прогон</h1>
        <ListPopover label="Прогоны" trigger={<button type="button">2 ждут вас</button>} focusOnPick={() => screen.getByRole("heading", { name: "Прогон" })}>
          {(pick) => (
            <button type="button" onClick={pick}>
              tga
            </button>
          )}
        </ListPopover>
      </>,
    );
    await user.click(screen.getByRole("button", { name: "2 ждут вас" }));
    await act(settle);
    const box = screen.getByRole("dialog", { name: "Прогоны" });
    expect(box).toHaveClass("max-h-popover", "overflow-hidden");
    await user.click(within(box).getByRole("button", { name: "tga" }));
    await act(settle);
    expect(screen.queryByRole("dialog", { name: "Прогоны" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Прогон" })).toHaveFocus();
  });

  test("p1-review-critic-code-2#cand-2, p1-verdict-critic-code-verdict#cand-1: src/ui stands under the table kit — none of its parts imports from src/table", () => {
    const parts = readdirSync(join(process.cwd(), "src", "ui")).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
    for (const f of parts) expect(source(`ui/${f}`), f).not.toMatch(/from ["'](@\/table|\.\.\/table)\b/);
  });
});
