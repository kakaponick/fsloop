// @vitest-environment jsdom
// The optimistic save the two settings dialogs share (useSettingsSave), at the hook's seam: a choice shows at once as
// the operator's own until the run reads it back, then the run's saved choice stands and the overlay entry is gone;
// a failed write takes its entry back — a later choice on the same key keeps its place — and raises the toast with
// «Повторить», which writes again; the optimistic `at` is the time the choice was made, read from the clock.
import "../ui/test-setup.ts";
import { act, renderHook, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { UiProvider } from "../ui/provider.tsx";
import { useSettingsSave } from "./agent-settings.tsx";

interface Choice {
  model: string | null;
  at: string;
}
type Saved = Record<string, Choice | null>;

/** 24.11.2026 12:00 МСК, then the server's own stamps a little later. */
const T = Date.parse("2026-11-24T09:00:00Z");
const iso = (seconds: number) => new Date(T + seconds * 1000).toISOString();

/** A write that waits for the test to answer it. */
function deferredWrite() {
  const calls: { changes: Partial<Record<string, string | null>>; resolve: (saved: Record<string, Choice>) => void; reject: (e: Error) => void }[] = [];
  const write = vi.fn(
    (changes: Partial<Record<string, string | null>>) =>
      new Promise<Record<string, Choice>>((resolve, reject) => {
        calls.push({ changes, resolve, reject });
      }),
  );
  return { write, calls };
}

function setup(saved: Saved) {
  const { write, calls } = deferredWrite();
  const wrapper = ({ children }: { children: ReactNode }) => <UiProvider>{children}</UiProvider>;
  const hook = renderHook(
    ({ saved: s }: { saved: Saved }) =>
      useSettingsSave<string | null, Choice>({
        saved: s,
        choiceOf: (_, model, at) => ({ model, at }),
        write,
        failed: { title: (keys) => `Модель не сохранилась: ${keys.join(", ")}`, cause: (m) => m },
      }),
    { initialProps: { saved }, wrapper },
  );
  return { hook, write, calls };
}

afterEach(() => vi.restoreAllMocks());

describe("useSettingsSave", () => {
  test("code-1: a choice is the operator's own until the run reads it back — then the saved choice stands, and the overlay entry is gone", async () => {
    vi.spyOn(Date, "now").mockReturnValue(T);
    const { hook, calls } = setup({ critic: null });
    act(() => hook.result.current.save({ critic: "sonnet" }));
    expect(hook.result.current.shown("critic")).toEqual({ choice: { model: "sonnet", at: iso(0) }, local: true });
    // the write answers with the server's stamp; the run is not re-read yet: still the operator's own
    await act(async () => calls[0].resolve({ critic: { model: "sonnet", at: iso(2) } }));
    expect(hook.result.current.shown("critic")).toEqual({ choice: { model: "sonnet", at: iso(2) }, local: true });
    // the run reads it back: the run's choice, no longer local
    const back = { model: "sonnet", at: iso(2) };
    hook.rerender({ saved: { critic: back } });
    expect(hook.result.current.shown("critic")).toEqual({ choice: back, local: false });
    // dropped, not shadowed: a run that later holds no choice for the key shows none
    hook.rerender({ saved: { critic: null } });
    expect(hook.result.current.shown("critic")).toEqual({ choice: null, local: false });
  });

  test("a failed write takes the choice back to the saved one and raises the toast, titled by the keys that did not save (models craft-2), with «Повторить», which writes again", async () => {
    vi.spyOn(Date, "now").mockReturnValue(T);
    const user = userEvent.setup();
    const saved = { model: "haiku", at: iso(-600) };
    const { hook, write, calls } = setup({ critic: saved });
    act(() => hook.result.current.save({ critic: "sonnet" }));
    await act(async () => calls[0].reject(new Error("Прогон закрыт — модели не меняются")));
    expect(hook.result.current.shown("critic")).toEqual({ choice: saved, local: false });
    const toast = (await screen.findByText("Модель не сохранилась: critic")).closest("[data-slot=toast]") as HTMLElement;
    expect(toast).toHaveTextContent("Прогон закрыт — модели не меняются");
    await user.click(within(toast).getByRole("button", { name: "Повторить" }));
    expect(write).toHaveBeenCalledTimes(2);
    expect(calls[1].changes).toEqual({ critic: "sonnet" });
    expect(hook.result.current.shown("critic")).toMatchObject({ choice: { model: "sonnet" }, local: true });
  });

  test("a later choice survives an earlier failure on the same key", async () => {
    vi.spyOn(Date, "now").mockReturnValue(T);
    const { hook, calls } = setup({ critic: null });
    act(() => hook.result.current.save({ critic: "sonnet" }));
    vi.spyOn(Date, "now").mockReturnValue(T + 5000);
    act(() => hook.result.current.save({ critic: "haiku" }));
    await act(async () => calls[0].reject(new Error("сервер не ответил")));
    expect(hook.result.current.shown("critic")).toEqual({ choice: { model: "haiku", at: iso(5) }, local: true });
  });

  test("code-57: the optimistic `at` is the moment of the choice, read from the clock — not the shared 15 s tick", () => {
    const spy = vi.spyOn(Date, "now").mockReturnValue(T);
    const { hook } = setup({ critic: null });
    // 14 s later, inside one tick of the shared clock
    spy.mockReturnValue(T + 14_000);
    act(() => hook.result.current.save({ critic: "sonnet" }));
    expect(hook.result.current.shown("critic").choice?.at).toBe(iso(14));
  });
});
