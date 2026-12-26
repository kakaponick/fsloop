// @vitest-environment jsdom
import "./test-setup.ts";
import { settle } from "@ui-sdk/core/testing";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, test, vi } from "vitest";
import { NOUNS } from "../../shared/text.ts";
import { CountLink } from "./count-link.tsx";
import { CountTabs, moreTabsName } from "./count-tabs.tsx";
import { applyStylesheet, stripLayout, tabWidth, usedBlockSize } from "../app/layout-testing.ts";
import { FactList, Fold, useFold } from "./fact-list.tsx";
import { flatItem, FlatList } from "./flat-list.tsx";
import { HeldStrip, heldStripText } from "./held-strip.tsx";
import { ExpandRow, GroupHeading, ListRow } from "./list.tsx";
import { ScrollBox } from "./overflow-cue.tsx";
import { resetPrefsMemory } from "./storage.ts";
import { renderUi } from "./test-utils.tsx";

describe("fact list", () => {
  const facts = [
    { label: "Режим", value: "worktree" },
    { label: "Этап", value: "проход 1 · юниты в работе", outcome: true },
    { label: "Модели", value: "claude-opus-5-5" },
    { label: "Активность", value: "работает", outcome: true },
  ];
  const more = [
    { label: "Рабочая копия", value: "C:/dev/fsl/00558d48" },
    { label: "Версия", value: "4" },
  ];

  test("outcome rows open the list, then the facts, one label and one value per row", () => {
    const { container } = render(<FactList facts={facts} label="Прогон" />);
    expect([...container.querySelectorAll("dt")].map((dt) => dt.textContent)).toEqual(["Этап", "Активность", "Режим", "Модели"]);
    expect(container.querySelectorAll("dd")).toHaveLength(4);
    expect(container.querySelectorAll("[data-outcome]")).toHaveLength(2);
  });

  test("p1-assess-craft-shell#craft-8: the list takes its name as a named group, with a fold or without", () => {
    render(
      <>
        <FactList facts={facts} label="Прогон" />
        <FactList facts={facts} more={more} label="Запуск агента" />
      </>,
    );
    for (const name of ["Прогон", "Запуск агента"]) expect(screen.getByRole("group", { name }).tagName).toBe("DL");
  });

  test("p1-verdict-critic-craft-verdict-2#cand-1: `margin` opens every row with the list's margin cell, a fact's tone its dot there — the environment's status rows", () => {
    const status = [
      { key: "fsloop", label: "fsloop", value: "C:/dev/fsloop · 9ac1e69", tone: "success" as const },
      { key: "ui-sdk", label: "ui-sdk", value: "не найден", tone: "warning" as const },
      { key: "hooks", label: "Хуки", value: "4 из 4" },
    ];
    const { container } = render(<FactList facts={status} label="Состояние" margin />);
    const margins = [...container.querySelectorAll("dt")].map((dt) => dt.querySelector<HTMLElement>("[data-slot=list-margin]"));
    expect(margins.every((m) => m !== null)).toBe(true);
    expect(margins.map((m) => m?.querySelector("[data-slot=dot]")?.getAttribute("data-tone") ?? null)).toEqual(["success", "warning", null]);
    expect([...container.querySelectorAll("dt")].map((dt) => dt.textContent)).toEqual(["fsloop", "ui-sdk", "Хуки"]);
    // without `margin` no row draws one
    const plain = render(<FactList facts={facts} label="Прогон" />);
    expect(plain.container.querySelector("[data-slot=list-margin]")).toBeNull();
  });

  test("«Подробнее» folds the rest at the end and keeps its state in the browser", async () => {
    const user = userEvent.setup();
    const first = render(<FactList facts={facts} more={more} foldKey="run" />);
    expect(screen.queryByText("Рабочая копия")).toBeNull();
    const fold = screen.getByRole("button", { name: "Подробнее" });
    expect(fold).toHaveAttribute("aria-expanded", "false");
    fold.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByText("Рабочая копия")).toBeInTheDocument();
    expect(window.localStorage.getItem("fsloopui:fold:run")).toBe("true");
    first.unmount();
    resetPrefsMemory();
    render(<FactList facts={facts} more={more} foldKey="run" />);
    expect(screen.getByRole("button", { name: "Подробнее" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Версия")).toBeInTheDocument();
  });

  test("craft-8: a label may carry its glossary — the term dotted on the label, the value plain", () => {
    const { container } = renderUi(
      <FactList
        facts={[
          { label: "Активность", glossary: [{ value: "работает", meaning: "в папке прогона была запись за последние 5 минут" }], value: "работает", outcome: true },
          { label: "Режим", value: "worktree" },
        ]}
      />,
    );
    const [first, second] = [...container.querySelectorAll<HTMLElement>("dt")];
    expect(within(first).getByRole("button", { name: "Активность" })).toHaveAttribute("data-slot", "glossary-term");
    expect(second.querySelector("[data-slot=glossary-term]")).toBeNull();
    expect(container.querySelector("dd [data-slot=glossary-term]")).toBeNull();
    expect([...container.querySelectorAll("dt")].map((dt) => dt.textContent)).toEqual(["Активность", "Режим"]);
  });

  test("cand-9: the label column is as wide as every label, the folded ones included — opening «Подробнее» moves no value", async () => {
    const { container } = render(<FactList facts={facts} more={more} foldKey="columns" />);
    const sizers = () => [...container.querySelectorAll<HTMLElement>("[data-slot=label-sizer]")];
    // the folded labels hold their room in the first label's cell, drawn as generated content: no text anyone reads
    expect(sizers().map((s) => s.dataset.text)).toEqual(["Рабочая копия", "Версия"]);
    for (const s of sizers()) {
      expect(s).toHaveClass("invisible", "h-0");
      expect(s).toHaveAttribute("aria-hidden", "true");
      expect(s.textContent).toBe("");
      expect(s.closest("dt")).toBe(container.querySelector("dt"));
    }
    await userEvent.setup().click(screen.getByRole("button", { name: "Подробнее" }));
    expect(sizers()).toHaveLength(2);
    expect([...container.querySelectorAll("dt")].map((dt) => dt.textContent)).toEqual(["Этап", "Активность", "Режим", "Модели", "Рабочая копия", "Версия"]);
  });
});

describe("p3-decompose-design-check#design-5: the fold behind «Подробнее» — one part, FactList's and a page section's", () => {
  test("sections fold behind the same trigger FactList draws; open or closed as last left (fold:<key>)", async () => {
    const user = userEvent.setup();
    const first = render(
      <>
        <FactList facts={[{ label: "Режим", value: "worktree" }]} more={[{ label: "Версия", value: "4" }]} foldKey="facts-a" />
        <Fold foldKey="sections-a" label="Запуски и проверки">
          <section aria-label="Запуски агентов">запуски</section>
        </Fold>
      </>,
    );
    const triggers = screen.getAllByRole("button", { name: "Подробнее" });
    expect(triggers).toHaveLength(2);
    // one part: the same markup and look in both hosts
    expect(triggers[0].outerHTML.replace(/ (id|aria-controls)="[^"]*"/g, "")).toBe(triggers[1].outerHTML.replace(/ (id|aria-controls)="[^"]*"/g, ""));
    expect(screen.queryByText("запуски")).toBeNull();
    await user.click(triggers[1]);
    expect(screen.getByText("запуски")).toBeInTheDocument();
    expect(window.localStorage.getItem("fsloopui:fold:sections-a")).toBe("true");
    first.unmount();
    resetPrefsMemory();
    render(
      <Fold foldKey="sections-a" label="Запуски и проверки">
        <p>запуски</p>
      </Fold>,
    );
    expect(screen.getByRole("button", { name: "Подробнее" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("запуски")).toBeInTheDocument();
  });

  test("p3-review-critic-code#code-14 · one fold state rule: `useFold(key)` reads and sets what FactList's and Fold's «Подробнее» keep under fold:<key>, closed unless the caller's default says open", async () => {
    const user = userEvent.setup();
    function Probe({ k, initial }: { k: string; initial?: boolean }) {
      const [open, setOpen] = useFold(k, initial);
      return (
        <button type="button" data-probe={k} onClick={() => setOpen(!open)}>
          {open ? "открыт" : "закрыт"}
        </button>
      );
    }
    const { container } = render(
      <>
        <FactList facts={[{ label: "Режим", value: "worktree" }]} more={[{ label: "Версия", value: "4" }]} foldKey="code14-a" />
        <Fold foldKey="code14-b" label="Секции">
          <p>секции</p>
        </Fold>
        <Probe k="code14-a" />
        <Probe k="code14-b" />
        <Probe k="code14-c" initial />
      </>,
    );
    const probe = (k: string) => container.querySelector(`[data-probe=${k}]`) as HTMLElement;
    expect([probe("code14-a"), probe("code14-b"), probe("code14-c")].map((p) => p.textContent)).toEqual(["закрыт", "закрыт", "открыт"]);
    const [facts, sections] = screen.getAllByRole("button", { name: "Подробнее" });
    await user.click(facts);
    expect(probe("code14-a")).toHaveTextContent("открыт");
    expect(probe("code14-b")).toHaveTextContent("закрыт");
    await user.click(probe("code14-b"));
    expect(sections).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("секции")).toBeInTheDocument();
    expect(window.localStorage.getItem("fsloopui:fold:code14-b")).toBe("true");
  });

  test("Strict 1: the trigger stands on its own reserved 28 px line above what it opens — opening moves nothing above it, nor the trigger", async () => {
    const { container } = render(
      <Fold foldKey="sections-b" label="Запуски и проверки">
        <p>запуски</p>
      </Fold>,
    );
    const fold = container.querySelector("[data-slot=fold]") as HTMLElement;
    const line = screen.getByRole("button", { name: "Подробнее" }).parentElement as HTMLElement;
    expect(line.parentElement).toBe(fold);
    expect(fold.firstElementChild).toBe(line);
    await applyStylesheet();
    expect(usedBlockSize(line)).toBe(28);
    await userEvent.setup().click(screen.getByRole("button", { name: "Подробнее" }));
    await applyStylesheet();
    // what opened follows the trigger's line; the line keeps its box
    expect(fold.firstElementChild).toBe(line);
    expect(line.nextElementSibling).toHaveTextContent("запуски");
    expect(usedBlockSize(line)).toBe(28);
    expect(fold).toHaveAttribute("aria-label", "Запуски и проверки");
  });
});

describe("the cue of rows past a list's edge", () => {
  test("p4-review-critic-craft-2#craft-16: it is drawn over the group's sticky heading, so a heading at the box's foot leaves the edge whole", async () => {
    const { container } = render(
      <ScrollBox cue={["bottom"]}>
        <GroupHeading label="проход 1 · разведка" />
      </ScrollBox>,
    );
    await applyStylesheet();
    const layer = (slot: string) => {
      const s = getComputedStyle(container.querySelector(`[data-slot=${slot}]`) as HTMLElement);
      return [s.position, Number(s.zIndex)] as const;
    };
    const [cue, heading] = [layer("overflow-cue"), layer("group-heading")];
    expect(cue[0]).toBe("absolute");
    expect(heading).toEqual(["sticky", 10]);
    expect(cue[1]).toBeGreaterThan(heading[1]);
    // still under every overlay
    expect(cue[1]).toBeLessThan(50);
  });
});

describe("held-order strip", () => {
  const run = { forms: NOUNS.run, gender: "m" } as const;
  const finding = { forms: NOUNS.finding, gender: "f" } as const;

  test("the verb names what the click does", () => {
    expect(heldStripText({ fresh: 2, moved: 1, left: 0 }, run)).toBe("2 новых прогона · 1 прогон сместился · показать");
    expect(heldStripText({ fresh: 12, moved: 0, left: 0 }, finding)).toBe("12 новых находок · показать");
    expect(heldStripText({ fresh: 0, moved: 0, left: 3 }, finding)).toBe("3 находки вне фильтра · убрать");
    expect(heldStripText({ fresh: 1, moved: 0, left: 1 }, finding)).toBe("1 новая находка · 1 находка вне фильтра · обновить список");
    expect(heldStripText({ fresh: 0, moved: 21, left: 0 }, run)).toBe("21 прогон сместился · показать");
    expect(heldStripText({ fresh: 0, moved: 0, left: 0 }, run)).toBeNull();
  });

  test("the compact form drops the noun for a narrow host and keeps the agreement", () => {
    expect(heldStripText({ fresh: 12, moved: 12, left: 0 }, run, { compact: true })).toBe("12 новых · 12 сместились · показать");
    expect(heldStripText({ fresh: 1, moved: 1, left: 0 }, finding, { compact: true })).toBe("1 новая · 1 сместилась · показать");
  });

  test("its line is reserved whether or not something waits; a click places the rows", async () => {
    const onApply = vi.fn();
    const user = userEvent.setup();
    const { container, rerender } = render(<HeldStrip counts={{ fresh: 0, moved: 0, left: 0 }} noun={run} onApply={onApply} />);
    const strip = container.querySelector('[data-slot="held-strip"]')!;
    expect(strip).toHaveClass("h-strip", "shrink-0");
    // p2-fix-critic-ui-sdk#code-12: its words reach a screen reader through ui-sdk's announcer (held-strip.test.tsx)
    expect(strip).not.toHaveAttribute("aria-live");
    expect(within(strip as HTMLElement).queryByRole("button")).toBeNull();
    rerender(<HeldStrip counts={{ fresh: 2, moved: 1, left: 0 }} noun={run} onApply={onApply} />);
    expect(container.querySelector('[data-slot="held-strip"]')).toBe(strip);
    expect(strip).toHaveClass("h-strip");
    await user.click(screen.getByRole("button", { name: "2 новых прогона · 1 прогон сместился · показать" }));
    expect(onApply).toHaveBeenCalledOnce();
  });

  test("p1-assess-craft-shell#craft-3, p1-assess-craft-journal#craft-5: with nothing held the strip draws no rule and keeps its 28 px box; holding rows, it draws its rule", async () => {
    const { container, rerender } = render(<HeldStrip counts={{ fresh: 0, moved: 0, left: 0 }} noun={run} onApply={() => {}} />);
    const strip = container.querySelector('[data-slot="held-strip"]') as HTMLElement;
    await applyStylesheet();
    expect(getComputedStyle(strip).borderTopWidth).toBe("0px");
    expect(usedBlockSize(strip)).toBe(28);
    rerender(<HeldStrip counts={{ fresh: 2, moved: 0, left: 0 }} noun={run} onApply={() => {}} />);
    await applyStylesheet();
    expect(getComputedStyle(strip).borderTopWidth).toBe("1px");
    expect(usedBlockSize(strip)).toBe(28);
  });

  test("craft-6: the host names what became of a row that left — a list with no filter says «пропал», agreed; «вне фильтра» by default", () => {
    const gone = heldStripText({ fresh: 0, moved: 0, left: 1 }, run, { leftKind: "gone" });
    expect(gone).toBe("1 прогон пропал · убрать");
    expect(gone?.split(" ")).toHaveLength(5);
    expect(heldStripText({ fresh: 0, moved: 0, left: 3 }, run, { leftKind: "gone" })).toBe("3 прогона пропали · убрать");
    expect(heldStripText({ fresh: 0, moved: 0, left: 21 }, run, { leftKind: "gone" })).toBe("21 прогон пропал · убрать");
    expect(heldStripText({ fresh: 1, moved: 0, left: 1 }, finding, { leftKind: "gone" })).toBe("1 новая находка · 1 находка пропала · обновить список");
    expect(heldStripText({ fresh: 0, moved: 0, left: 12 }, run, { leftKind: "gone", compact: true })).toBe("12 пропали · убрать");
    expect(heldStripText({ fresh: 0, moved: 0, left: 1 }, run)).toBe("1 прогон вне фильтра · убрать");
    renderUi(<HeldStrip counts={{ fresh: 0, moved: 0, left: 1 }} noun={run} leftKind="gone" onApply={() => {}} />);
    expect(screen.getByRole("button", { name: "1 прогон пропал · убрать" })).toBeInTheDocument();
  });
});

describe("flat list", () => {
  // The production shape: 63 run cards in the sidebar.
  const keys = Array.from({ length: 63 }, (_, i) => `tga/${String(i).padStart(8, "0")}`);
  const Cards = ({ current }: { current: string }) => (
    <>
      <button type="button">до списка</button>
      <FlatList label="Прогоны">
        <h3>Идут</h3>
        {keys.map((key) => (
          <a key={key} href={`/r/${key}`} aria-current={key === current ? "page" : undefined} {...flatItem(key)}>
            {key}
          </a>
        ))}
      </FlatList>
      <button type="button">после списка</button>
    </>
  );

  test("one Tab stop — the open item — and Tab leaves the list", async () => {
    const user = userEvent.setup();
    render(<Cards current={keys[5]} />);
    const links = screen.getAllByRole("link");
    expect(links.filter((a) => a.tabIndex === 0)).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "до списка" }));
    await user.tab();
    expect(links[5]).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "после списка" })).toHaveFocus();
  });

  test("↑/↓ move, Home/End jump, the heading is not a stop", async () => {
    const user = userEvent.setup();
    render(<Cards current={keys[0]} />);
    const links = screen.getAllByRole("link");
    links[0].focus();
    await user.keyboard("{ArrowUp}");
    expect(links[0]).toHaveFocus();
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(links[2]).toHaveFocus();
    expect(links.filter((a) => a.tabIndex === 0)).toEqual([links[2]]);
    await user.keyboard("{End}");
    expect(links[62]).toHaveFocus();
    await user.keyboard("{Home}");
    expect(links[0]).toHaveFocus();
  });

  test("Enter on an item that is not a link opens it by its key", async () => {
    const onOpen = vi.fn();
    const user = userEvent.setup();
    render(
      <FlatList label="Отчёты" onOpen={onOpen}>
        <div role="button" {...flatItem("p1-map-map")}>
          карта
        </div>
        <div role="button" {...flatItem("p1-review-craft")}>
          craft
        </div>
      </FlatList>,
    );
    screen.getByText("карта").focus();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onOpen).toHaveBeenCalledWith("p1-review-craft");
  });

  test("p2-verdict-critic-craft-verdict-3#craft-3: `gate` — an item's own links and buttons take Tab only while focus is inside the item", async () => {
    const user = userEvent.setup();
    render(
      <>
        <FlatList label="Соглашения" gate>
          <article tabIndex={-1} {...flatItem("1")}>
            <a href="#c1">1</a> <button type="button">место 1</button>
          </article>
          <article tabIndex={-1} {...flatItem("2")}>
            <a href="#c2">2</a>
          </article>
        </FlatList>
        <button type="button">после списка</button>
      </>,
    );
    const [first, second] = [...document.querySelectorAll<HTMLElement>("article")];
    const stops = () => [...document.querySelectorAll<HTMLElement>("article, article a, article button")].filter((el) => el.tabIndex >= 0);
    expect(stops()).toEqual([first]);
    first.focus();
    expect(stops()).toEqual([first, within(first).getByRole("link"), within(first).getByRole("button")]);
    await user.tab();
    expect(within(first).getByRole("link")).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(second).toHaveFocus();
    expect(stops()).toEqual([second, within(second).getByRole("link")]);
    await user.click(screen.getByRole("button", { name: "после списка" }));
    expect(stops()).toEqual([second]);
  });

  test("gap 10 (f16): Enter on a link or a button inside an item that is not a link is theirs — the item does not take it", async () => {
    const onOpen = vi.fn();
    const onCopy = vi.fn();
    const user = userEvent.setup();
    render(
      <FlatList label="Журнал решений" onOpen={onOpen}>
        <article tabIndex={0} {...flatItem("12")}>
          #12 <button type="button" onClick={onCopy}>скопировать</button> <a href="#u3">u3</a>
        </article>
      </FlatList>,
    );
    screen.getByRole("button", { name: "скопировать" }).focus();
    await user.keyboard("{Enter}");
    expect(onCopy).toHaveBeenCalledOnce();
    expect(onOpen).not.toHaveBeenCalled();
    // Enter on the item itself still opens it
    (document.querySelector("article") as HTMLElement).focus();
    await user.keyboard("{Enter}");
    expect(onOpen).toHaveBeenCalledWith("12");
  });

  test("p1-decompose-design-check#design-1: it composes ListRow and ExpandRow — one Tab stop, ↑/↓ between the rows, Enter toggles the expand row it is on", async () => {
    const onOpen = vi.fn();
    const user = userEvent.setup();
    // the journal's shape: decisions grouped under a sticky heading, each a question that expands into its why
    const decisions = Array.from({ length: 12 }, (_, i) => ({ id: String(i + 1), question: `Решение #${i + 1}: какой мир выбрать?`, why: `Потому что ${i + 1}.` }));
    render(
      <>
        <button type="button">до списка</button>
        <FlatList label="Журнал решений" onOpen={onOpen}>
          <GroupHeading label="проход 1 · декомпозиция" count={decisions.length} />
          {decisions.map((d) => (
            <ExpandRow key={d.id} {...flatItem(d.id)} name={d.question} second="ответ в одну строку" detail={d.why} />
          ))}
          <ListRow name="Отчёт карты" {...flatItem("map")} render={<a href="#map" />} />
        </FlatList>
        <button type="button">после списка</button>
      </>,
    );
    const rows = screen.getAllByRole("button", { name: /^Решение #/ });
    expect([...rows, screen.getByRole("link")].filter((el) => el.tabIndex === 0)).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "до списка" }));
    await user.tab();
    expect(rows[0]).toHaveFocus();
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await act(settle);
    expect(rows[2]).toHaveAttribute("aria-expanded", "true");
    expect(onOpen).not.toHaveBeenCalled();
    // ↓ from an open row goes to the next row, not into its detail
    await user.keyboard("{ArrowDown}");
    expect(rows[3]).toHaveFocus();
    await user.keyboard("{ArrowUp}{Enter}");
    await act(settle);
    expect(rows[2]).toHaveAttribute("aria-expanded", "false");
    await user.keyboard("{End}");
    expect(screen.getByRole("link")).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "после списка" })).toHaveFocus();
  });
});

describe("tabs with counts", () => {
  const tabs = [
    { value: "findings", label: "Находки", count: 723 },
    { value: "units", label: "Юниты", count: 42 },
    { value: "reports", label: "Отчёты", count: 97 },
    { value: "conventions", label: "Соглашения", count: 0 },
    { value: "journal", label: "Журнал", count: null },
  ];

  test("each tab carries its count in a reserved box; improve-5 (1) · a tab with a count of zero is muted whole — its label with its «0», quieter than a tab that holds something; chosen, it takes the chosen tab's ink", async () => {
    const { rerender } = render(<CountTabs value="findings" onValueChange={() => {}} tabs={tabs} label="Разделы прогона" />);
    const list = screen.getByRole("tablist", { name: "Разделы прогона" });
    const triggers = within(list).getAllByRole("tab");
    expect(triggers.map((t) => t.textContent)).toEqual(["Находки723", "Юниты42", "Отчёты97", "Соглашения0", "Журнал"]);
    for (const t of triggers) expect(t.querySelector('[data-slot="tab-count"]')).toHaveClass("min-w-[calc(var(--spacing-count)*4/3)]", "tabular-nums");
    expect(triggers[0]).toHaveAttribute("aria-selected", "true");
    await applyStylesheet();
    const ink = (el: Element) => getComputedStyle(el).color;
    const countOf = (t: Element) => t.querySelector('[data-slot="tab-count"]') as HTMLElement;
    expect(ink(countOf(triggers[3]))).toBe(ink(triggers[3]));
    expect(ink(triggers[3])).not.toBe(ink(triggers[1]));
    // every count is ink-3 (surfaces/shell.md → WORLD tabs): beside a tab that holds something too, quieter than its label
    expect(ink(countOf(triggers[1]))).toBe(ink(triggers[3]));
    expect(ink(countOf(triggers[1]))).not.toBe(ink(triggers[1]));
    // the weight stays: a count that turns from zero live changes no tab's width (Strict 1)
    expect(getComputedStyle(triggers[3]).fontWeight).toBe(getComputedStyle(triggers[1]).fontWeight);
    const chosen = ink(triggers[0]);
    rerender(<CountTabs value="conventions" onValueChange={() => {}} tabs={tabs} label="Разделы прогона" />);
    expect(ink(within(list).getAllByRole("tab")[3])).toBe(chosen);
  });

  test("←/→ move between tabs and choose them", async () => {
    const onValueChange = vi.fn();
    const user = userEvent.setup();
    function Strip() {
      const [value, setValue] = useState("units");
      return (
        <CountTabs
          value={value}
          onValueChange={(v) => {
            onValueChange(v);
            setValue(v);
          }}
          tabs={tabs}
          label="Разделы прогона"
        />
      );
    }
    render(<Strip />);
    screen.getByRole("tab", { name: /Юниты/ }).focus();
    await user.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenLastCalledWith("reports");
    await user.keyboard("{ArrowLeft}");
    expect(onValueChange).toHaveBeenLastCalledWith("units");
  });

  test("verdict-4: the sticky strip is the tabs' own form — on the page's ground, at the top of what scrolls, its height reserved, sideways when narrow", () => {
    const { container } = render(<CountTabs sticky value="findings" onValueChange={() => {}} tabs={tabs} label="Разделы прогона" className="px-5" />);
    const list = screen.getByRole("tablist", { name: "Разделы прогона" });
    expect(list).toHaveAttribute("data-sticky", "");
    expect(list).toHaveClass("sticky", "top-0", "z-10", "w-full", "shrink-0", "border-b", "bg-background", "overflow-x-auto", "overflow-y-hidden", "h-10", "px-5");
    // the root draws no box: the strip sticks within the region that scrolls its panels, or the page's
    expect(container.querySelector("[data-slot=tabs]")).toHaveClass("contents");
    render(<CountTabs value="findings" onValueChange={() => {}} tabs={tabs} label="Разделы отчёта" />);
    expect(screen.getByRole("tablist", { name: "Разделы отчёта" })).not.toHaveAttribute("data-sticky");
    expect(screen.getByRole("tablist", { name: "Разделы отчёта" })).not.toHaveClass("sticky");
  });

  describe("gap 4 (f14): a strip narrower than its tabs folds them from the right into «Ещё N»", () => {
    // 17 parts of a shape critic's report; a tab's box is 47 px of padding, gap and count plus 7.3 px a letter
    const parts = ["Находки", "Не проверено", "Идеи", "План правок", "Допущения", "Решённые вопросы", "Форма раздела", "ANSWERS", "WALK", "RANGES", "LEADS", "ACTIONS", "ENTRY", "OPTIONS", "BLOCKS", "CHOSEN", "Файл отчёта"];
    const wide = parts.map((label, i) => ({ value: `t${i}`, label, count: label === "Файл отчёта" ? null : i }));
    const Strip = ({ initial = "t0" }: { initial?: string }) => {
      const [value, setValue] = useState(initial);
      return <CountTabs sticky value={value} onValueChange={setValue} tabs={wide} label="Части отчёта" overflow={{ label: "Другие части отчёта", keep: ["t16"], noun: NOUNS.reportPart }} />;
    };
    // by the DOM, not the accessibility tree: an open menu hides the rest of the page from it
    const shown = () => [...document.querySelectorAll('[role=tablist][aria-label="Части отчёта"] [role=tab]')].map((t) => (t.textContent ?? "").replace(/\d+$/, ""));

    test("the open tab and the kept one stay; the strip's labels fit whole beside a 64 px «Ещё N»; a folded part opens from its menu, selected", async () => {
      const spy = stripLayout(790);
      try {
        const user = userEvent.setup({ delay: null });
        render(<Strip />);
        expect(shown()[0]).toBe("Находки");
        expect(shown().at(-1)).toBe("Файл отчёта");
        const more = screen.getByRole("button", { name: /^Ещё \d+ / });
        expect(more).toHaveTextContent(/^Ещё \d+$/);
        expect(more.parentElement).toHaveAttribute("data-slot", "tabs-more");
        expect(more.parentElement).toHaveClass("w-16", "shrink-0", "sticky", "top-0", "h-10", "border-b", "bg-background");
        expect(shown().reduce((s, t) => s + tabWidth(t) + 4, 6) + 64).toBeLessThanOrEqual(790);
        await user.click(more);
        const menu = await screen.findByRole("menu");
        expect(menu).toHaveAttribute("aria-label", "Другие части отчёта");
        const folded = within(menu).getAllByRole("menuitem").map((m) => m.textContent ?? "");
        // improve-5 (2) · the trigger names what it folds: «Ещё 9 частей отчёта» (5 to 20 take «частей»)
        expect(folded.length).toBeGreaterThanOrEqual(5);
        expect(folded.length).toBeLessThanOrEqual(20);
        expect(more).toHaveAccessibleName(`Ещё ${folded.length} частей отчёта`);
        // in order, each with its count; together with the strip, every part once
        expect([...shown().slice(0, -1), ...folded.map((f) => f.replace(/\s\d+$/, "")), shown().at(-1)]).toEqual(parts);
        expect(folded.at(-1)).toBe("CHOSEN 15");
        await user.click(within(menu).getByRole("menuitem", { name: "CHOSEN 15" }));
        expect([...document.querySelectorAll("[role=tab]")].find((t) => t.textContent?.startsWith("CHOSEN"))).toHaveAttribute("aria-selected", "true");
        expect(shown().reduce((s, t) => s + tabWidth(t) + 4, 6) + 64).toBeLessThanOrEqual(790);
      } finally {
        spy.mockRestore();
      }
    });

    test("improve-5 (2), p3-review-critic-code#code-21 · «Ещё N»'s name says what it folds in the noun its caller passes — a report's parts are a word of shared/text.ts NOUNS: «Ещё 9 частей отчёта»", () => {
      expect(NOUNS.reportPart).toEqual(["часть отчёта", "части отчёта", "частей отчёта"]);
      const name = moreTabsName(9, NOUNS.reportPart);
      expect(name).toBe("Ещё 9 частей отчёта");
      expect(name.split(" ")).toHaveLength(4);
      expect(moreTabsName(2, NOUNS.reportPart)).toBe("Ещё 2 части отчёта");
      expect(moreTabsName(21, NOUNS.reportPart)).toBe("Ещё 21 часть отчёта");
      expect(moreTabsName(3, ["раздел", "раздела", "разделов"])).toBe("Ещё 3 раздела");
    });

    test("with room for every tab nothing folds and «Ещё» is not drawn; without `overflow` the strip never folds", () => {
      const spy = stripLayout(2400);
      try {
        const { unmount } = render(<Strip />);
        expect(shown()).toEqual(parts);
        expect(screen.queryByRole("button", { name: /^Ещё/ })).toBeNull();
        unmount();
        spy.mockRestore();
        stripLayout(400);
        render(<CountTabs sticky value="t0" onValueChange={() => {}} tabs={wide} label="Части отчёта" />);
        expect(shown()).toEqual(parts);
      } finally {
        vi.restoreAllMocks();
      }
    });
  });
});

describe("count link", () => {
  test("a count above 0 that the list would show links, and opens through the caller", async () => {
    const onOpen = vi.fn();
    const user = userEvent.setup();
    render(<CountLink count={205} tone="warning" suffix="major" href="?view=findings" onOpen={onOpen} />);
    const link = screen.getByRole("link", { name: "205 major" });
    expect(link).toHaveAttribute("href", "?view=findings");
    expect(link.querySelector('[data-slot="dot"]')).toHaveAttribute("data-tone", "warning");
    await user.click(link);
    expect(onOpen).toHaveBeenCalledOnce();
  });

  test("a zero is a muted «0» beside a neutral dot, never a link", () => {
    const { container } = render(<CountLink count={0} tone="danger" suffix="critical" href="?view=findings" />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.firstChild).toHaveClass("text-muted-foreground");
    expect(container.firstChild).toHaveTextContent("0 critical");
    expect(container.querySelector('[data-slot="dot"]')).toHaveAttribute("data-tone", "neutral");
  });

  test("a count the list would not show the same is plain text; the noun agrees with the number", () => {
    render(<CountLink count={3} noun={NOUNS.finding} href="?view=findings" linkable={false} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("3 находки")).toBeInTheDocument();
  });
});
