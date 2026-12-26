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
import { settingsCauses, useSettingsSave } from "./agent-settings.tsx";
import { CRITICS_SETTINGS, MODELS_SETTINGS } from "./settings-words.ts";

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

describe("settingsCauses", () => {
  test("code-5: one order of causes for both dialogs — a closed run, then a file that cannot be read, then nothing to reset; each reason per cause (models craft-4)", () => {
    expect(settingsCauses({ closed: true, error: null }, MODELS_SETTINGS, 2)).toEqual({ description: "Прогон закрыт — модели больше не меняются", resetReason: "Прогон закрыт — модели больше не меняются" });
    // craft-29: the file comes first in the description — closed, the rows show the defaults, not what was chosen
    expect(settingsCauses({ closed: true, error: "Unexpected end of JSON input" }, MODELS_SETTINGS, 2)).toEqual({
      description: { lead: "models.json в папке прогона не прочитан — ваш выбор неизвестен", cause: "Unexpected end of JSON input", ask: "исправьте файл" },
      resetReason: "Прогон закрыт — модели больше не меняются",
    });
    expect(settingsCauses({ closed: true, error: "EACCES" }, CRITICS_SETTINGS, 0).description).toEqual({ lead: "critics.json в папке прогона не прочитан — ваш выбор неизвестен", cause: "EACCES", ask: "исправьте файл" });
    expect(settingsCauses({ closed: false, error: "Unexpected end of JSON input" }, MODELS_SETTINGS, 2)).toEqual({
      description: { lead: "models.json в папке прогона не прочитан — запуски идут на моделях по умолчанию", cause: "Unexpected end of JSON input", ask: "исправьте или удалите файл" },
      resetReason: "models.json не прочитан — исправьте или удалите его: без файла всё по умолчанию",
    });
    expect(settingsCauses({ closed: false, error: null }, MODELS_SETTINGS, 0).resetReason).toBe("Менять нечего — всё, что ещё можно изменить, по умолчанию");
    expect(settingsCauses({ closed: false, error: null }, MODELS_SETTINGS, 1)).toEqual({
      description: "Выбор сохраняется сразу и действует со следующего запуска роли",
      resetReason: null,
    });
    // the run not read yet: the dialog's own line, the reset by what it would change
    expect(settingsCauses(null, CRITICS_SETTINGS, 0)).toEqual({
      description: "Выбор сохраняется сразу и действует со следующего запуска критика",
      resetReason: "Менять нечего — всё, что ещё можно изменить, по умолчанию",
    });
    expect(settingsCauses({ closed: true, error: null }, CRITICS_SETTINGS, 3).resetReason).toBe("Прогон закрыт — критики больше не меняются");
    expect(settingsCauses({ closed: false, error: "EACCES" }, CRITICS_SETTINGS, 0).resetReason).toBe("critics.json не прочитан — исправьте или удалите его: без файла всё по умолчанию");
  });
});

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
