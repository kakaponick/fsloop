// Search with history (table #12; rules/ui → Conventions 11): the shared search of every table and every list view —
// never a bare input. The placeholder names the fields searched; `/` outside a text field focuses it (the shortcut
// hook holds the conditions); a committed term — Enter, or leaving the field — joins the table's history, which ↓ or
// the clock button opens. The clear button and the key cap keep their box whether shown or not (Strict 1); a search
// `/` does not focus draws no cap (ux 0: an element says only what is true of it). It carries its floor — its chrome
// and its placeholder whole — for the adaptive toolbar to measure, so the toolbar folds before the placeholder is cut.
//
// On ui-sdk: the field is its input — in the adaptive toolbar the toolbar's input, so the field holds the toolbar's
// one Tab stop and ←/→ leave it at its ends —, the history its menu, the buttons its buttons.
import { Input } from "@ui-sdk/react/input";
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuTrigger } from "@ui-sdk/react/menu";
import { ToolbarInput } from "@ui-sdk/react/toolbar";
import { HistoryIcon, SearchIcon, XIcon } from "lucide-react";
import { Fragment, useContext, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { FieldCap, Hint, LIST_ROW, OVERLAY, OVERLAY_MOTION } from "@/ui";
import { InToolbar, KitButton } from "./controls.tsx";
import { hitRanges } from "./query.ts";

export const SEARCH_LABEL = "Поиск";
export const HISTORY_LABEL = "Недавние запросы";
export const CLEAR_LABEL = "Очистить поиск";
export const HISTORY_EMPTY = "Запросов ещё нет — Enter в поле поиска сохраняет запрос";

export interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  /** Names the fields searched: «Текст, файл, id, юнит». */
  placeholder: string;
  history: readonly string[];
  /** A term the user committed: Enter, or leaving the field with text in it. */
  onCommit: (term: string) => void;
  /** Binds `/` to focus this field; one search per view binds it. */
  shortcut?: boolean;
  className?: string;
}

export function SearchBox({ value, onChange, placeholder, history, onCommit, shortcut = true, className }: SearchBoxProps) {
  const own = useRef<HTMLInputElement | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const join = useContext(InToolbar);
  const choose = (term: string) => {
    onChange(term);
    onCommit(term);
    own.current?.focus();
  };
  const field: Omit<ComponentProps<"input">, "value" | "defaultValue"> & { value: string } = {
    ref: own,
    type: "search",
    "aria-label": `${SEARCH_LABEL}: ${placeholder}`,
    placeholder,
    value,
    onChange: (event) => onChange(event.target.value),
    onBlur: () => {
      if (value.trim()) onCommit(value);
    },
    onKeyDown: (event) => {
      if (event.key === "Enter") onCommit(value);
      else if (event.key === "Escape" && value) {
        event.preventDefault();
        onChange("");
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setHistoryOpen(true);
      }
    },
    className: "h-full min-w-0 flex-1 bg-transparent px-1.5 text-sm text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden",
  };
  return (
    <div
      data-slot="table-search"
      className={cn(
        "relative flex h-7 w-full min-w-0 items-center rounded-md border border-border pr-0.5 pl-2 transition-colors duration-(--duration-fast) ease-(--ease) has-[input:focus-visible]:border-pencil has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring/40 motion-reduce:transition-none",
        className,
      )}
    >
      <SearchIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      {join ? <ToolbarInput {...field} data-flex-field="" /> : <Input {...field} data-flex-field="" />}
      {/* the field's floor for the toolbar to measure: the placeholder at the field's padding and type, unseen, unread,
          out of the flow — so the toolbar folds its other items before the placeholder is cut (table #12) */}
      <span aria-hidden="true" data-flex-sizer="" data-text={placeholder} className="pointer-events-none invisible absolute top-0 left-0 px-1.5 text-sm whitespace-nowrap after:content-[attr(data-text)]" />
      <span className="flex shrink-0 items-center gap-0.5">
        <FieldCap field={own} code="Slash" filled={Boolean(value)} enabled={shortcut} />
        {/* the clear button keeps its box while there is nothing to clear: an empty, unread box of its size (Strict 1) */}
        {value ? (
          <Hint label={CLEAR_LABEL} keys={["Escape"]}>
            <KitButton size="icon-xs" aria-label={CLEAR_LABEL} onClick={() => choose("")}>
              <XIcon aria-hidden="true" />
            </KitButton>
          </Hint>
        ) : (
          <span aria-hidden="true" data-slot="search-clear-box" className="invisible size-6 shrink-0" />
        )}
        <Menu open={historyOpen} onOpenChange={setHistoryOpen}>
          <Hint label={HISTORY_LABEL} keys={["ArrowDown"]}>
            <KitButton size="icon-xs" aria-label={HISTORY_LABEL} trigger={<MenuTrigger />}>
              <HistoryIcon aria-hidden="true" />
            </KitButton>
          </Hint>
          <MenuContent align="end" sideOffset={4} className={cn(OVERLAY, OVERLAY_MOTION, "max-w-80 min-w-56 p-1")}>
            <MenuGroup>
              <MenuGroupLabel className="flex h-7 items-center px-2 text-xs font-semibold text-ink-2">{HISTORY_LABEL}</MenuGroupLabel>
              {!history.length && (
                <MenuItem disabled className={LIST_ROW}>
                  {HISTORY_EMPTY}
                </MenuItem>
              )}
              {history.map((term) => (
                <MenuItem key={term} value={term} onSelect={() => choose(term)} className={LIST_ROW}>
                  <span className="truncate" title={term}>
                    {term}
                  </span>
                </MenuItem>
              ))}
            </MenuGroup>
          </MenuContent>
        </Menu>
      </span>
    </div>
  );
}

/** A text with the search's hits marked (table #12: hits are highlighted). */
export function Highlight({ text, tokens }: { text: string; tokens: readonly string[] }): ReactNode {
  const ranges = hitRanges(text, tokens);
  if (!ranges.length) return text;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start > at) parts.push(<Fragment key={`t${at}`}>{text.slice(at, start)}</Fragment>);
    parts.push(
      <mark key={`m${start}`} data-slot="hit" className="rounded-sm bg-muted text-foreground underline decoration-muted-foreground underline-offset-2">
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  }
  if (at < text.length) parts.push(<Fragment key={`t${at}`}>{text.slice(at)}</Fragment>);
  return parts;
}
