// @vitest-environment jsdom
import "./test-setup.ts";
import { settle } from "@ui-sdk/core/testing";
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@ui-sdk/react/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu";
import { Popover, PopoverClose, PopoverContent, PopoverTitle, PopoverTrigger } from "@ui-sdk/react/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";

// The ground every unit moving a part to ui-sdk stands on: its popups open and close in jsdom, and focus comes back.
// Placement, layout and the top layer are a real browser's to check (references/testing.md → A real browser).
describe("ui-sdk in jsdom", () => {
  test("a popover opens from its trigger and closes back to it", async () => {
    const user = userEvent.setup();
    render(
      <Popover>
        <PopoverTrigger>Поделиться</PopoverTrigger>
        <PopoverContent>
          <PopoverTitle>Ссылка на прогон</PopoverTitle>
          <PopoverClose>Готово</PopoverClose>
        </PopoverContent>
      </Popover>,
    );
    const trigger = screen.getByRole("button", { name: "Поделиться" });
    await user.click(trigger);
    await act(settle);
    expect(screen.getByRole("dialog", { name: "Ссылка на прогон" })).toBeVisible();
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByRole("button", { name: "Готово" }));
    await act(settle);
    expect(screen.queryByRole("dialog", { name: "Ссылка на прогон" })).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  test("a menu opens from its trigger, runs an item and closes back to it; Escape closes it too", async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(
      <Menu onAction={onAction}>
        <MenuTrigger>Действия</MenuTrigger>
        <MenuContent>
          <MenuItem value="copy">Скопировать путь</MenuItem>
          <MenuItem value="open">Открыть отчёт</MenuItem>
        </MenuContent>
      </Menu>,
    );
    const trigger = screen.getByRole("button", { name: "Действия" });
    await user.click(trigger);
    await act(settle);
    expect(screen.getByRole("menu")).toBeVisible();
    await user.click(screen.getByRole("menuitem", { name: "Открыть отчёт" }));
    await act(settle);
    expect(onAction).toHaveBeenCalledWith("open", expect.anything());
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    await act(settle);
    expect(screen.getByRole("menu")).toBeVisible();
    await user.keyboard("{Escape}");
    await act(settle);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  test("a tooltip opens on keyboard focus and Escape closes it with focus kept on its trigger", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip>
        <TooltipTrigger>Обновить</TooltipTrigger>
        <TooltipContent>Перечитать папку прогона</TooltipContent>
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "Обновить" });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    await user.tab();
    await act(settle);
    expect(trigger).toHaveFocus();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Перечитать папку прогона");

    await user.keyboard("{Escape}");
    await act(settle);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  test("a dialog opens from its trigger, takes focus, and Escape and its close button both return focus", async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger>Оценить</DialogTrigger>
        <DialogBackdrop />
        <DialogContent>
          <DialogTitle>Оценка прогона</DialogTitle>
          <DialogClose>Отмена</DialogClose>
        </DialogContent>
      </Dialog>,
    );
    const trigger = screen.getByRole("button", { name: "Оценить" });
    await user.click(trigger);
    await act(settle);
    const dialog = screen.getByRole("dialog", { name: "Оценка прогона" });
    expect(dialog).toBeVisible();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await user.keyboard("{Escape}");
    await act(settle);
    expect(screen.queryByRole("dialog", { name: "Оценка прогона" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    await act(settle);
    await user.click(screen.getByRole("button", { name: "Отмена" }));
    await act(settle);
    expect(screen.queryByRole("dialog", { name: "Оценка прогона" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
