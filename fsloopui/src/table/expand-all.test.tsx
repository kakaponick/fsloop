// @vitest-environment jsdom
// «Развернуть все <noun>» / «Свернуть все <noun>» over a flat list of rows that open in place (conventions craft-1):
// one press opens every row the list draws, one closes them all, and the row the operator was on keeps its place.
import "../ui/test-setup.ts";
import { settle } from "@ui-sdk/core/testing";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ExpandRow, flatItem, FlatList, useOpenRows } from "@/ui";
import { applyStylesheet } from "../app/layout-testing.ts";
import { renderUi } from "../ui/test-utils.tsx";
import { ExpandAll } from "./expand-all.tsx";
import { AdaptiveToolbar } from "./index.ts";

// The production shape: the real largest run's 15 conventions (tga/a098a7d4), the fixture's 26.
const KEYS = Array.from({ length: 26 }, (_, i) => String(i + 1));
const NAME = { expand: "Развернуть все соглашения", collapse: "Свернуть все соглашения" } as const;

function List({ rows = KEYS, target = null }: { rows?: readonly string[]; target?: string | null }) {
  const list = useRef<HTMLDivElement>(null);
  const { opened, toggle, openOnly } = useOpenRows(target);
  return (
    <>
      <AdaptiveToolbar label="Поиск" items={[{ id: "expand-all", kind: "pinned", end: true, node: <ExpandAll what="соглашения" rows={rows} opened={opened} onChange={openOnly} list={list} /> }]} />
      <div ref={list} data-testid="list">
        <FlatList label="Соглашения">
          {rows.map((n) => (
            <ExpandRow key={n} {...flatItem(n)} name={`Pattern ${n}`} detail={`Solution ${n}`} open={opened.has(n)} onOpenChange={(next) => toggle(n, next)} />
          ))}
        </FlatList>
      </div>
    </>
  );
}

const row = (n: number) => screen.getByRole("button", { name: `Pattern ${n}` });
const openRows = () => screen.queryAllByRole("button", { expanded: true, name: /^Pattern/ });

/** jsdom lays nothing out: the list's box is 400 px tall at 100 px down, a closed row 44 px, an open one 200 px more. */
function layOut() {
  const list = screen.getByTestId("list");
  const height = (item: Element) => 44 + (item.querySelector("[data-slot=running-text]") ? 200 : 0);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const box = (top: number, h: number) => ({ top, bottom: top + h, height: h, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) }) as DOMRect;
    if (this === list) return box(100, 400);
    const item = this.closest("[data-slot=collapsible]");
    if (!item || !list.contains(item)) return box(0, 0);
    let top = 100 - list.scrollTop;
    for (const other of list.querySelectorAll("[data-slot=collapsible]")) {
      if (other === item) break;
      top += height(other);
    }
    return box(top, this === item ? height(item) : 44);
  });
  return list;
}

afterEach(() => vi.restoreAllMocks());

describe("p3-assess-craft-conventions#craft-1: every row of an expanding list in one press", () => {
  test("from the closed list one press opens every row, one closes them all — by pointer and by keyboard; its name says what the next press does", async () => {
    const user = userEvent.setup({ delay: null });
    renderUi(<List />);
    await user.click(screen.getByRole("button", { name: NAME.expand }));
    await act(settle);
    expect(openRows()).toHaveLength(26);
    expect(screen.queryByRole("button", { name: NAME.expand })).toBeNull();
    const control = screen.getByRole("button", { name: NAME.collapse });
    control.focus();
    await user.keyboard("{Enter}");
    await act(settle);
    expect(openRows()).toHaveLength(0);
    // the keys stay on the control: the next press opens them again
    expect(screen.getByRole("button", { name: NAME.expand })).toHaveFocus();
    await user.keyboard(" ");
    await act(settle);
    expect(openRows()).toHaveLength(26);
    for (const name of Object.values(NAME)) expect(name.split(" ")).toHaveLength(3);
  });

  test("with any row open it closes them all, as the table's control does", async () => {
    const user = userEvent.setup({ delay: null });
    renderUi(<List />);
    await user.click(row(7));
    await act(settle);
    await user.click(screen.getByRole("button", { name: NAME.collapse }));
    await act(settle);
    expect(openRows()).toHaveLength(0);
  });

  test("the row the operator was on keeps its place on screen as the rows above it open, and as they close", async () => {
    const user = userEvent.setup({ delay: null });
    renderUi(<List />);
    const list = layOut();
    list.scrollTop = 400;
    act(() => row(14).focus({ preventScroll: true }));
    const at = row(14).getBoundingClientRect().top;
    expect(at).toBe(100 + 13 * 44 - 400);
    await user.click(screen.getByRole("button", { name: NAME.expand }));
    await act(settle);
    expect(row(14).getBoundingClientRect().top).toBe(at);
    await user.click(screen.getByRole("button", { name: NAME.collapse }));
    await act(settle);
    expect(row(14).getBoundingClientRect().top).toBe(at);
  });

  test("with that row out of view the first row in view keeps its place; read deep in an open row, it comes back to the heading's foot", async () => {
    const user = userEvent.setup({ delay: null });
    renderUi(<List />);
    const list = layOut();
    act(() => row(1).focus({ preventScroll: true }));
    // row 9 is the first below the 28 px sticky heading
    list.scrollTop = 8 * 44 - 28;
    await user.click(screen.getByRole("button", { name: NAME.expand }));
    await act(settle);
    expect(row(9).getBoundingClientRect().top).toBe(128);
    // 120 px into row 9's detail, its own line above the view
    list.scrollTop += 120;
    await user.click(screen.getByRole("button", { name: NAME.collapse }));
    await act(settle);
    expect(row(9).getBoundingClientRect().top).toBe(128);
  });

  test("Strict 1: its 28 px box stands whether it opens, closes or has no row to act on — a search that keeps none", async () => {
    const user = userEvent.setup({ delay: null });
    const { container, rerender } = renderUi(<List />);
    const size = async () => {
      await applyStylesheet();
      const s = getComputedStyle(container.querySelector("[data-slot=expand-all]")?.firstElementChild ?? (container.querySelector("[data-slot=expand-all]") as Element));
      return [s.width, s.height];
    };
    expect(await size()).toEqual(["28px", "28px"]);
    await user.click(screen.getByRole("button", { name: NAME.expand }));
    expect(await size()).toEqual(["28px", "28px"]);
    rerender(<List rows={[]} />);
    // nothing to open: no control that does nothing, its box kept
    expect(screen.queryByRole("button", { name: /все соглашения$/ })).toBeNull();
    expect(await size()).toEqual(["28px", "28px"]);
  });
});
