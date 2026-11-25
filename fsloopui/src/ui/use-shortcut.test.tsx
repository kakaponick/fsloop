// @vitest-environment jsdom
import "./test-setup.ts";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { AppDialog } from "./dialog.tsx";
import { useShortcut } from "./use-shortcut.ts";

function Probe({ code = "Slash", onKey, dialog = false }: { code?: string; onKey: () => void; dialog?: boolean }) {
  useShortcut(code, onKey);
  return (
    <>
      <input aria-label="Поиск" />
      <input aria-label="Отметка" type="checkbox" />
      <button type="button">Кнопка</button>
      <AppDialog open={dialog} onOpenChange={() => {}} title="Оценка для 2 находок">
        <p>Тело</p>
      </AppDialog>
    </>
  );
}

/** A verdict key and a step key on one page, as «Находки» and the report reader bind them. */
function Page({ dialog, rate, step }: { dialog: boolean; rate: () => void; step: () => void }) {
  useShortcut("Digit1", rate);
  useShortcut("KeyJ", step);
  return (
    <AppDialog open={dialog} onOpenChange={() => {}} title="Оценка для 2 находок">
      <p>Тело</p>
    </AppDialog>
  );
}

describe("shortcut hook", () => {
  test("p2-fix-critic-ui-sdk#code-1: with an AppDialog open, «1» sets no verdict and «J» moves nothing; closed, both work", async () => {
    const user = userEvent.setup({ delay: null });
    const rate = vi.fn();
    const step = vi.fn();
    const view = render(<Page dialog rate={rate} step={step} />);
    expect(screen.getByRole("dialog", { name: "Оценка для 2 находок" })).toBeInTheDocument();
    await user.keyboard("1");
    await user.keyboard("j");
    expect(rate).not.toHaveBeenCalled();
    expect(step).not.toHaveBeenCalled();

    view.rerender(<Page dialog={false} rate={rate} step={step} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.keyboard("1");
    await user.keyboard("j");
    expect(rate).toHaveBeenCalledOnce();
    expect(step).toHaveBeenCalledOnce();
  });

  test("binds by the physical key, so «/» works in the Russian layout, where the key types «.»", () => {
    const onKey = vi.fn();
    render(<Probe onKey={onKey} />);
    fireEvent.keyDown(document.body, { code: "Slash", key: "." });
    expect(onKey).toHaveBeenCalledOnce();
    fireEvent.keyDown(document.body, { code: "Period", key: "/" });
    fireEvent.keyDown(document.body, { code: "Period", key: "." });
    expect(onKey).toHaveBeenCalledOnce();
    fireEvent.keyDown(document.body, { code: "Slash", key: "/" });
    expect(onKey).toHaveBeenCalledTimes(2);
  });

  test("a letter binds by its physical key too: «J» in the Russian layout types «о»", () => {
    const onKey = vi.fn();
    render(<Probe code="KeyJ" onKey={onKey} />);
    fireEvent.keyDown(document.body, { code: "KeyJ", key: "о" });
    expect(onKey).toHaveBeenCalledOnce();
  });

  test("is off in a text field, not in a checkbox or a button", () => {
    const onKey = vi.fn();
    render(<Probe onKey={onKey} />);
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Поиск" }), { code: "Slash", key: "/" });
    expect(onKey).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole("checkbox", { name: "Отметка" }), { code: "Slash", key: "/" });
    fireEvent.keyDown(screen.getByRole("button", { name: "Кнопка" }), { code: "Slash", key: "/" });
    expect(onKey).toHaveBeenCalledTimes(2);
  });

  test("«/» in the Russian layout is off with an AppDialog open", () => {
    const onKey = vi.fn();
    render(<Probe onKey={onKey} dialog />);
    fireEvent.keyDown(document.body, { code: "Slash", key: "." });
    fireEvent.keyDown(document.body, { code: "Slash", key: "/" });
    expect(onKey).not.toHaveBeenCalled();
  });

  test("is off on a key repeat and with a modifier held", () => {
    const onKey = vi.fn();
    const onLetter = vi.fn();
    render(
      <>
        <Probe onKey={onKey} />
        <Probe code="KeyJ" onKey={onLetter} />
      </>,
    );
    for (const [code, key] of [
      ["Slash", "/"],
      ["Slash", "."],
      ["KeyJ", "j"],
    ]) {
      fireEvent.keyDown(document.body, { code, key, repeat: true });
      fireEvent.keyDown(document.body, { code, key, ctrlKey: true });
      fireEvent.keyDown(document.body, { code, key, metaKey: true });
      fireEvent.keyDown(document.body, { code, key, altKey: true });
    }
    expect(onKey).not.toHaveBeenCalled();
    expect(onLetter).not.toHaveBeenCalled();
  });
});
