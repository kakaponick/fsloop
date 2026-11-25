// @vitest-environment jsdom
import "./test-setup.ts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { flatItem, FlatList, focusListStop } from "./flat-list.tsx";

describe("FlatList", () => {
  test("p2-fix-critic-ui-sdk#code-17: focusListStop puts focus on the stop its roving group holds — the item focused last —, the outer list's where lists nest", async () => {
    const user = userEvent.setup({ delay: null });
    render(
      <section data-testid="box">
        <FlatList label="Решения">
          {["a", "b", "c"].map((key) => (
            <div key={key} {...flatItem(key)}>
              {key === "c" ? (
                <FlatList label="Находки">
                  <div {...flatItem("inner")}>inner</div>
                </FlatList>
              ) : (
                key
              )}
            </div>
          ))}
        </FlatList>
        <button type="button">Закрыть</button>
      </section>,
    );
    await user.tab();
    expect(screen.getByText("a")).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByText("b")).toHaveFocus();
    screen.getByRole("button", { name: "Закрыть" }).focus();
    focusListStop(screen.getByTestId("box"));
    expect(screen.getByText("b")).toHaveFocus();
  });
});
