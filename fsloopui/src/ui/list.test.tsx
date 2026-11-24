// @vitest-environment jsdom
import "./test-setup.ts";
import { settle } from "@ui-sdk/core/testing";
import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { applyStylesheet, usedBlockSize } from "../app/layout-testing.ts";
import { NOUNS } from "../../shared/text.ts";
import { flatItem, FlatList } from "./flat-list.tsx";
import { ExpandRow, GROUP_HEADING, GroupHeading, ListCaption, ListRow } from "./list.tsx";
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

  test("the address menu opens by a right click, the ContextMenu key and Shift+F10 (design-19's amendment of Object Address)", async () => {
    for (const open of [(el: HTMLElement) => fireEvent.contextMenu(el), (el: HTMLElement) => fireEvent.keyDown(el, { key: "ContextMenu" }), (el: HTMLElement) => fireEvent.keyDown(el, { key: "F10", shiftKey: true })]) {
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
      open(row);
      expect(await screen.findByRole("menu")).toHaveTextContent("Скопировать адрес соглашения");
      // the menu does not toggle the row
      expect(row).toHaveAttribute("aria-expanded", "false");
      unmount();
    }
  });

  test("OPEN_FRAME runs round the open row and its detail — in the rule's ink, pencil on a link's target; the open row shows its lines whole, with no title", async () => {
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
    expect(getComputedStyle(open).backgroundColor).toBe(LIGHT.muted);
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
