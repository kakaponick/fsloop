// Search with history (table #12; rules/ui → Conventions 11): the shared search of every table and every list view —
// never a bare input. The placeholder names the fields searched; `/` outside a text field focuses it (the shortcut
// hook holds the conditions); a committed term — Enter, or leaving the field — joins the table's history, which ↓ or
// the clock button opens. The clear button and the key cap keep their box whether shown or not (Strict 1); a search
// `/` does not focus draws no cap (ux 0: an element says only what is true of it). It carries its floor — its chrome
// and its placeholder whole — for the adaptive toolbar to measure, so the toolbar folds before the placeholder is cut.
//
// On ui-sdk (code-6): the field is an Autocomplete — in the adaptive toolbar rendered as the toolbar's input, so it
// holds the toolbar's one Tab stop and ←/→ leave it at its ends —, the history its listbox (Recent Searches: the
// field stays a combobox, focus in it), the clear and history buttons its Clear and Trigger.
import { Autocomplete, AutocompleteClear, AutocompleteContent, AutocompleteEmpty, AutocompleteGroup, AutocompleteGroupLabel, AutocompleteInput, AutocompleteItem, AutocompleteList, AutocompleteTrigger, createAutocompleteController } from "@ui-sdk/react/autocomplete";
import { ToolbarInput } from "@ui-sdk/react/toolbar";
import { HistoryIcon, SearchIcon, XIcon } from "lucide-react";
import { Fragment, useContext, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { FIELD, FieldCap, Hint, InToolbar, LIST_ROW, OVERLAY, OVERLAY_MOTION, RESET_SEARCH } from "@/ui";
import { KitButton } from "./controls.tsx";
import { FOCUS_OUTLINE } from "@/ui/button.tsx";
import { hitRanges } from "@/ui/hits.ts";

export const SEARCH_LABEL = "Поиск";
export const HISTORY_LABEL = "Недавние запросы";
/** The clear button's word: the one verb for clearing a search, the empty state's and the sidebar's (code-43). */
export const CLEAR_LABEL = RESET_SEARCH;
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

/** The history as the Autocomplete's data: one group under its label. */
type HistoryGroup = { type: "group"; label: string; items: string[] };

export function SearchBox({ value, onChange, placeholder, history, onCommit, shortcut = true, className }: SearchBoxProps) {
  const own = useRef<HTMLInputElement | null>(null);
  const [search] = useState(createAutocompleteController);
  // the list stands under the whole field, its end at the history button's, as the menu it replaced
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const join = useContext(InToolbar);
  const field: ComponentProps<"input"> = {
    ref: own,
    type: "search",
    "aria-label": `${SEARCH_LABEL}: ${placeholder}`,
    placeholder,
    onBlur: () => {
      if (value.trim()) onCommit(value);
    },
    onKeyDown: (event) => {
      // Escape on a closed list clears the text, as the field always did; on an open one it is the list's, which
      // closes and keeps the text
      if (event.key !== "Escape" || search.isOpen() || !value) return;
      event.preventDefault();
      search.clear({ reason: "escape-key", event: event.nativeEvent });
    },
    className: cn("h-full min-w-0 flex-1 bg-transparent px-1.5 text-sm text-foreground placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden", FOCUS_OUTLINE),
  };
  return (
    <Autocomplete
      controller={search}
      value={value}
      onValueChange={(next, details) => {
        onChange(next);
        // a term chosen from the history is committed again, as Enter commits one typed
        if (details.reason === "item-press") onCommit(next);
      }}
      // typing narrows nothing and opens nothing: the history opens by ↓ or its button, whole
      onOpenChange={(open, details) => {
        if (open && details.reason === "input-change") details.cancel();
      }}
      items={[{ type: "group", label: HISTORY_LABEL, items: [...history] } satisfies HistoryGroup]}
      filter={false}
      onSubmit={(term) => onCommit(term)}
    >
    <div
      ref={setBox}
      data-slot="table-search"
      className={cn(FIELD.input, "relative w-full min-w-0 pr-0.5 pl-2", className)}
    >
      <SearchIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      {join ? <ToolbarInput {...field} data-flex-field="" render={<AutocompleteInput />} /> : <AutocompleteInput {...field} data-flex-field="" />}
      {/* the field's floor for the toolbar to measure: the placeholder at the field's padding and type, unseen, unread,
          out of the flow — so the toolbar folds its other items before the placeholder is cut (table #12) */}
      <span aria-hidden="true" data-flex-sizer="" data-text={placeholder} className="pointer-events-none invisible absolute top-0 left-0 px-1.5 text-sm whitespace-nowrap after:content-[attr(data-text)]" />
      <span className="flex shrink-0 items-center gap-0.5">
        <FieldCap field={own} code="Slash" filled={Boolean(value)} enabled={shortcut} />
        {/* the clear button keeps its box while there is nothing to clear: an empty, unread box of its size (Strict 1) */}
        {value ? (
          <Hint label={CLEAR_LABEL} keys={["Escape"]}>
            <KitButton size="icon-xs" aria-label={CLEAR_LABEL} trigger={<AutocompleteClear />}>
              <XIcon aria-hidden="true" />
            </KitButton>
          </Hint>
        ) : (
          <span aria-hidden="true" data-slot="search-clear-box" className="invisible size-6 shrink-0" />
        )}
        <Hint label={HISTORY_LABEL} keys={["ArrowDown"]}>
          <KitButton size="icon-xs" aria-label={HISTORY_LABEL} trigger={<AutocompleteTrigger />}>
            <HistoryIcon aria-hidden="true" />
          </KitButton>
        </Hint>
      </span>
    </div>
      <AutocompleteContent anchor={box} align="end" sideOffset={4} className={cn(OVERLAY, OVERLAY_MOTION, "max-w-80 min-w-56 p-1")}>
        <AutocompleteEmpty className="flex flex-col">
          <span className={HISTORY_HEAD}>{HISTORY_LABEL}</span>
          <span className={cn(LIST_ROW, "text-muted-foreground")}>{HISTORY_EMPTY}</span>
        </AutocompleteEmpty>
        <AutocompleteList>
          {(state) =>
            (state.items as HistoryGroup[]).map((group) => (
              <AutocompleteGroup key={group.label}>
                <AutocompleteGroupLabel className={HISTORY_HEAD}>{group.label}</AutocompleteGroupLabel>
                {group.items.map((term) => (
                  <AutocompleteItem key={term} value={term} className={LIST_ROW}>
                    <span className="truncate" title={term}>
                      {term}
                    </span>
                  </AutocompleteItem>
                ))}
              </AutocompleteGroup>
            ))
          }
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}

/** The history's label row, the menu's group label it replaces. */
const HISTORY_HEAD = "flex h-7 items-center px-2 text-xs font-semibold text-ink-2";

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
