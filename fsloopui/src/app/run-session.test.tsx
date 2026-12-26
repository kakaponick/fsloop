// @vitest-environment jsdom
// The one phrase for where the operator acts on what a run asks (improve-6): it says which session — the id in its
// title — and copies that id on a click, in the run page's lead and in the settings dialogs alike.
import "../ui/test-setup.ts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { UiProvider } from "../ui/provider.tsx";
import { runFacts } from "./facts.tsx";
import { AskInSession, InRunSession } from "./run-session.tsx";
import { makeCard, NOW } from "./testing.tsx";
import { MemoryRouter } from "react-router-dom";

/** The two sessions a run records after a resume, oldest first, as common.md lists them. */
const FIRST = "a2f12c17-6714-4451-a28a-9093dfa5578f";
const LAST = "f2973ade-ab5e-4f9a-8c1f-c71ab1e2cdb5";
const NAME = "в сессии прогона: скопировать её id";

/** user-event installs a clipboard of its own, so the test's goes in after its setup. */
function setup() {
  const user = userEvent.setup();
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  return { user, writeText };
}

afterEach(() => vi.restoreAllMocks());

describe("«в сессии прогона»", () => {
  test("improve-6 · the phrase is one control: its name says what a click does, its title which session; a click puts the id on the clipboard and says so once", async () => {
    const { user, writeText } = setup();
    render(
      <UiProvider>
        <InRunSession session={LAST} />
      </UiProvider>,
    );
    const control = screen.getByRole("button", { name: NAME });
    expect(control).toHaveTextContent(/^в сессии прогона$/);
    expect(control).toHaveAttribute("title", `Скопировать id сессии прогона: ${LAST}`);
    await user.click(control);
    expect(writeText.mock.calls).toEqual([[LAST]]);
    expect(await screen.findAllByText("Скопировано: id сессии прогона")).toHaveLength(1);
  });

  test("a run that recorded no session shows the plain words and no control", () => {
    const view = render(<InRunSession session={null} />);
    expect(view.container).toHaveTextContent(/^в сессии прогона$/);
    expect(screen.queryByRole("button")).toBeNull();
    expect(view.container.querySelector("[title]")).toBeNull();
  });

  test("design-12 · in a line the cause gives way, then the verb and the phrase after it keep their widths", () => {
    const view = render(<AskInSession cause="p2-assess-critic-code#code-2 has no decision row" ask="решите" session={LAST} />);
    const [cause, ask, phrase] = [...view.container.children];
    expect(cause).toHaveClass("min-w-0", "truncate");
    expect(ask).toHaveClass("shrink-0");
    expect(phrase).toHaveClass("shrink-0");
    expect(view.container.textContent).toBe("p2-assess-critic-code#code-2 has no decision row · решите в сессии прогона");
  });

  test("the lead of a run that waits points to the last session it recorded; a run that waits on nothing and a closed one ask nothing", () => {
    const detailOf = (over: Parameters<typeof makeCard>[0]) => (
      <UiProvider>
        <MemoryRouter>{runFacts(makeCard({ sessions: [FIRST, LAST], ...over }), NOW).lead.detail}</MemoryRouter>
      </UiProvider>
    );
    const blocked = [{ id: "u7", why: "waits for the user" }];
    const view = render(detailOf({ blocked }));
    expect(screen.getByRole("button", { name: NAME })).toHaveAttribute("title", `Скопировать id сессии прогона: ${LAST}`);
    view.rerender(detailOf({ blocked, sessions: [] }));
    expect(view.container.querySelector("[data-slot=wait]")).toHaveTextContent(/^юнит u7 заблокирован: waits for the user · решите в сессии прогона$/);
    expect(screen.queryByRole("button", { name: NAME })).toBeNull();
    for (const over of [{ since: "2026-11-15T18:41:00Z" }, { closed: true, blocked, outcome: { pushed: false, goalMet: false, held: [] }, updatedAt: "2026-11-14T16:41:00Z" }]) {
      view.rerender(detailOf(over));
      expect(view.container).not.toHaveTextContent("в сессии прогона");
      expect(screen.queryByRole("button", { name: NAME })).toBeNull();
    }
  });
});
