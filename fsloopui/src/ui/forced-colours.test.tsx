// @vitest-environment jsdom
// Focus in forced colours (p4-review-critic-craft#craft-30, the parts f47 left): Windows' high contrast paints no
// shadow and no ground of the product's own, so a part whose focus is a ring, a border or a muted row keeps an outline
// there, which the system colours — and draws none outside it. The search and the table's resize handle are held in
// src/table's own tests.
import "./test-setup.ts";
import { settle } from "@ui-sdk/core/testing";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { NOUNS } from "../../shared/text.ts";
import { applyStylesheet } from "../app/layout-testing.ts";
import { Button } from "./button.tsx";
import { Clamp } from "./clamp.tsx";
import { CountTabs } from "./count-tabs.tsx";
import { FIELD } from "./field.tsx";
import { forceColours } from "./forced-colours-testing.ts";
import { FrameStrip } from "./frames.tsx";
import { HeldStrip } from "./held-strip.tsx";
import { Menu } from "./menu.tsx";
import { CountCombobox } from "./select.tsx";
import { renderUi } from "./test-utils.tsx";

afterEach(() => vi.restoreAllMocks());

/** The outline the part draws, in the product's own colours and in forced ones. */
async function outlines(el: HTMLElement) {
  await applyStylesheet();
  const own = getComputedStyle(el).outlineStyle;
  forceColours();
  const s = getComputedStyle(el);
  return { own, forced: s.outlineStyle, width: s.outlineWidth, offset: s.outlineOffset };
}

describe("p4-review-critic-craft#craft-30: focus stays seen in forced colours", () => {
  test("the held strip and a tab, whose ring lies inside their box: the outline lies inside it too, so the strip's edge cuts none of it", async () => {
    renderUi(
      <>
        <HeldStrip counts={{ fresh: 1, moved: 0, left: 0 }} noun={{ forms: NOUNS.run, gender: "m" }} onApply={() => {}} />
        <CountTabs value="units" onValueChange={() => {}} tabs={[{ value: "units", label: "Юниты", count: 42 }]} label="Разделы прогона" />
      </>,
    );
    for (const part of [screen.getByRole("button", { name: "1 новый прогон · показать" }), screen.getByRole("tab", { name: /Юниты/ })]) {
      act(() => part.focus());
      expect(await outlines(part), part.textContent ?? "").toEqual({ own: "none", forced: "solid", width: "2px", offset: "-2px" });
      act(() => part.blur());
      expect(getComputedStyle(part).outlineStyle).not.toBe("solid");
    }
  });

  test("a textarea of the field look", async () => {
    renderUi(<textarea aria-label="Заметка" className={FIELD.textarea} />);
    const field = screen.getByRole("textbox", { name: "Заметка" });
    act(() => field.focus());
    expect(await outlines(field)).toMatchObject({ own: "none", forced: "solid", width: "2px" });
  });

  test("the region an opened clamp scrolls in", async () => {
    const user = userEvent.setup({ delay: null });
    renderUi(
      <Clamp what="цель прогона" hides>
        Bring the «roles» and «users» pages to the law.
      </Clamp>,
    );
    await user.click(screen.getByRole("button", { name: "Развернуть цель прогона" }));
    const region = document.querySelector("[data-slot=clamp] .max-h-text-cap") as HTMLElement;
    region.tabIndex = 0;
    act(() => region.focus());
    expect(await outlines(region)).toMatchObject({ own: "none", forced: "solid", width: "2px" });
  });

  test("the frame viewer's stage, where focus lands as it opens", async () => {
    const user = userEvent.setup({ delay: null });
    renderUi(<FrameStrip frames={[{ src: "/api/frame/p1-final-1.png", name: "p1-final-1.png" }]} />);
    await user.tab();
    await user.keyboard("{Enter}");
    const stage = document.querySelector("[data-slot=frame-stage]") as HTMLElement;
    await waitFor(() => expect(stage).toHaveFocus());
    expect(await outlines(stage)).toMatchObject({ own: "none", forced: "solid", width: "2px" });
  });

  test("a menu's highlighted row, and no other", async () => {
    const user = userEvent.setup({ delay: null });
    renderUi(
      <Menu
        label="Действия"
        groups={[
          [
            { label: "Открыть отчёт", onSelect: () => {} },
            { label: "Скопировать id", onSelect: () => {} },
          ],
        ]}
      >
        <Button>Действия</Button>
      </Menu>,
    );
    await user.tab();
    await user.keyboard("{Enter}");
    await act(settle);
    await user.keyboard("{ArrowDown}");
    const on = document.querySelector("[role=menuitem][data-highlighted]") as HTMLElement;
    expect(await outlines(on)).toEqual({ own: "none", forced: "solid", width: "2px", offset: "-2px" });
    const off = screen.getAllByRole("menuitem").find((row) => row !== on) as HTMLElement;
    expect(getComputedStyle(off).outlineStyle).not.toBe("solid");
  });

  test("an open list: its search field, and the option the arrows stand on while focus stays in that field", async () => {
    const user = userEvent.setup({ delay: null });
    renderUi(
      <CountCombobox
        label="Юнит"
        value={[]}
        onValueChange={() => {}}
        placeholder="Найти юнит"
        options={[
          { value: "u1", label: "u1" },
          { value: "u2", label: "u2" },
        ]}
      />,
    );
    await user.tab();
    await user.keyboard("{Enter}");
    await act(settle);
    await user.keyboard("{ArrowDown}");
    const field = screen.getByPlaceholderText("Найти юнит");
    expect(field).toHaveFocus();
    const option = document.querySelector("[data-slot=select-item][data-highlighted]") as HTMLElement;
    expect(await outlines(option)).toEqual({ own: "none", forced: "solid", width: "2px", offset: "-2px" });
    expect(await outlines(field)).toEqual({ own: "none", forced: "solid", width: "2px", offset: "-2px" });
    const other = [...document.querySelectorAll<HTMLElement>("[data-slot=select-item]")].find((o) => o !== option) as HTMLElement;
    expect(getComputedStyle(other).outlineStyle).not.toBe("solid");
  });
});
