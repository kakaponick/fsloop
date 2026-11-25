// Choosing from a list (ui → Choosing from a list, Widths; table #11) on ui-sdk's select: a fixed set of at most 7
// options is a select, a longer set or one that grows with the data is the same select searched in its field, at
// most 10 rows in view. Both triggers show «Поле: значение» and nothing else — a select in each row of a list shows the
// value alone, named by its row; each option carries its count over the
// unfiltered set in a reserved tabular slot, a muted «0» — in the list only, never copied into the closed trigger
// (table #11). The chosen option is the operator's own: its check is pencil. The list is raised like every overlay.
// Inside a horizontal toolbar (`InToolbar`) a trigger joins the toolbar's one Tab stop through `ToolbarButton`; a select
// that cannot change now wears the blocked look — dimmed, focusable, inert — with its reason in its tooltip.
import { Select, SelectContent, SelectEmpty, SelectInput, SelectItem, SelectItemIndicator, SelectList, SelectTrigger, type ListFilter } from "@ui-sdk/react/select";
import { ToolbarButton } from "@ui-sdk/react/toolbar";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useContext, useId, type ComponentProps, type ReactNode } from "react";
import { num } from "../../shared/text.ts";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS } from "./button.tsx";
import { InToolbar } from "./in-toolbar.ts";
import { OVERLAY, OVERLAY_MOTION } from "./overlay.ts";
import { Hint } from "./tooltip.tsx";

export interface CountOption {
  value: string;
  label: string;
  /** Rows this option keeps, over the unfiltered set; absent where a count says nothing. */
  count?: number;
  /** What the closed trigger shows of this option, when its label carries more than the trigger should repeat — the
   * report picker's option names the stage and the state the reader shows under it, its trigger the report alone
   * (ux 2). The label by default. */
  short?: string;
  /** The option's muted second part, after its label in the open list only — a «Вид» preset's states: «В работе —
   * пишется, проверяется, отладка, вливается» (the design check's convention). Never part of `label`, so the closed
   * trigger and a box sized to the labels read the label alone; one line, cut at its cap, whole in its title. */
  detail?: string;
  /** Why the option cannot be chosen: listed, never chosen, the reason in its title (ui → Blocked action). */
  disabled?: string;
}

/** An option's label in ink, then its second part in muted ink, cut at its cap. */
function OptionText({ option }: { option: CountOption }) {
  return (
    <span className="flex min-w-0 items-baseline gap-1">
      {/* the label whole beside a second part, which is cut first; alone, a long one is cut, whole in its title */}
      <span className={option.detail ? "shrink-0" : "min-w-0 truncate"} title={option.detail ? undefined : option.label}>
        {option.label}
      </span>
      {option.detail && (
        <span data-slot="option-detail" title={option.detail} className="max-w-72 truncate text-muted-foreground">
          — {option.detail}
        </span>
      )}
    </span>
  );
}

/** An option's count in its reserved slot. */
export function OptionCount({ n }: { n: number | undefined }) {
  if (n === undefined) return null;
  return <span className={cn("ml-auto min-w-count shrink-0 text-right text-muted-foreground tabular-nums", n > 0 && "text-foreground")}>{num(n)}</span>;
}

/** A trigger: a 28 px outline field showing «Поле: значение», its chevron in ink-3; live, the pointer and the muted
 * ground on hover and while open; blocked, the product's blocked look — dimmed to half, the default cursor, no ground
 * (DESIGN.md → Controls; ui → Blocked action). */
const TRIGGER = cn("inline-flex h-7 w-fit max-w-full items-center gap-1.5 rounded-md border border-border px-2.5 text-sm text-foreground", CONTROL_FOCUS);
const LIVE = "cursor-pointer hover:bg-muted data-[open]:bg-muted";
const BLOCKED = "cursor-default opacity-50";

/** The trigger part, joined to the horizontal toolbar it stands in (`InToolbar`): one Tab stop for the toolbar, ←/→. */
function Trigger(props: ComponentProps<typeof SelectTrigger>) {
  return useContext(InToolbar) === "horizontal" ? <ToolbarButton render={<SelectTrigger />} {...(props as ComponentProps<typeof ToolbarButton>)} /> : <SelectTrigger {...props} />;
}

/** The open list: at most 10 rows of 28 px in view, scrolling inside; at least the trigger's width. */
const CONTENT = cn(OVERLAY, OVERLAY_MOTION, "z-50 max-w-(--available-width) min-w-(--anchor-width) overflow-hidden outline-none");
const LIST = "max-h-70 overflow-y-auto p-1";
/** An option: 28 px, 8 px before its row and 32 px after it, where the chosen one's check stands. */
const OPTION = "relative flex h-7 cursor-default items-center rounded-sm pr-8 pl-2 text-sm outline-none select-none data-[highlighted]:bg-muted data-[disabled]:text-muted-foreground";

function Option({ option, label }: { option: CountOption; label: string }) {
  return (
    <SelectItem value={option.value} label={label} disabled={option.disabled !== undefined} title={option.disabled} className={OPTION}>
      <span data-slot="option-row" className="flex min-w-0 flex-1 items-baseline gap-4">
        <OptionText option={option} />
        <OptionCount n={option.count} />
      </span>
      <SelectItemIndicator className="absolute right-2 flex size-4 items-center justify-center text-pencil">
        <CheckIcon aria-hidden="true" className="size-3.5" />
      </SelectItemIndicator>
    </SelectItem>
  );
}

const Chevron = () => <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />;

export const SELECT_MAX_OPTIONS = 7;

export interface CountSelectProps {
  /** The field's name, shown before the value: «Серьёзность». */
  label: string;
  /** The id of what names the field instead — a row's own word, where one select stands in each row of a list: the
   * trigger shows the value alone, named by the row and its value, never a «Поле:» repeated down the list (ux 2). */
  labelledBy?: string;
  /** What the closed trigger shows of the value, when it is more than the option's label (the operator's own mark). */
  display?: ReactNode;
  /** The id of what tells the value's consequence — a setting row's second line —, read after the name; a blocked
   * select is described by its reason instead. */
  describedBy?: string;
  /** Why the value cannot change now: the select stays focusable and read-only, the reason in its tooltip (ui → Blocked
   * action). */
  blocked?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly CountOption[];
  className?: string;
}

/** A select over at most 7 options; a longer set is a combobox (throws, so a test catches the wrong choice). */
export function CountSelect({ label, labelledBy, display, describedBy, blocked, value, onValueChange, options, className }: CountSelectProps) {
  const valueId = useId();
  if (options.length > SELECT_MAX_OPTIONS) throw new Error(`CountSelect «${label}»: ${options.length} options, a select holds at most ${SELECT_MAX_OPTIONS} — use CountCombobox`);
  const named = labelledBy ? { "aria-labelledby": `${labelledBy} ${valueId}` } : { "aria-label": label };
  const described = describedBy && blocked === undefined ? { "aria-describedby": describedBy } : {};
  const trigger = (
    <Trigger {...named} {...described} className={cn(TRIGGER, blocked === undefined ? LIVE : BLOCKED, className)}>
      <span className="flex min-w-0 items-center gap-1.5">
        {!labelledBy && <span className="text-muted-foreground">{label}:</span>}
        {/* the value's own label: the option's row would bring its count along */}
        <span id={valueId} className="truncate">
          {display ?? options.find((o) => o.value === value)?.label ?? value}
        </span>
      </span>
      <Chevron />
    </Trigger>
  );
  return (
    <Select value={value} readOnly={blocked !== undefined} onValueChange={(next: string | null) => next !== null && onValueChange(next)}>
      <Hint label={blocked ?? ""} disabled={blocked === undefined}>
        {trigger}
      </Hint>
      <SelectContent align="start" sideOffset={4} className={CONTENT}>
        <SelectList className={LIST}>
          {options.map((option) => (
            <Option key={option.value} option={option} label={option.label} />
          ))}
        </SelectList>
      </SelectContent>
    </Select>
  );
}

export interface CountComboboxProps {
  /** The field's name: «Юнит». */
  label: string;
  /** The chosen values; empty means every value. */
  value: readonly string[];
  onValueChange: (value: string[]) => void;
  options: readonly CountOption[];
  /** One value at a time; choosing replaces the choice and closes the list. */
  single?: boolean;
  /** The field's placeholder: «Найти юнит». */
  placeholder: string;
  /** The word for no choice: «все». */
  anyLabel?: string;
  className?: string;
}

/** «u3», «u3 и ещё 2» or «все»: the trigger's value — each option by its `short` form where it has one. */
export function comboboxValueText(value: readonly string[], options: readonly CountOption[], anyLabel = "все"): string {
  if (!value.length) return anyLabel;
  const option = options.find((o) => o.value === value[0]);
  const first = option?.short ?? option?.label ?? value[0];
  return value.length === 1 ? first : `${first} и ещё ${value.length - 1}`;
}

/** The search matches an option's words or its id, in any case: «u4» finds u4 and u40, «craft» a critic's report. */
export const matchOption: ListFilter<string> = (item, query) => {
  const q = query.trim().toLocaleLowerCase("ru");
  return !q || item.label.toLocaleLowerCase("ru").includes(q) || item.value.toLocaleLowerCase("ru").includes(q);
};

export function CountCombobox({ label, value, onValueChange, options, single = false, placeholder, anyLabel = "все", className }: CountComboboxProps) {
  const text = comboboxValueText(value, options, anyLabel);
  const parts = (
    <>
      <Trigger aria-label={`${label}: ${text}`} className={cn(TRIGGER, LIVE, className)}>
        <span className="text-muted-foreground">{label}:</span>
        <span className="truncate">{text}</span>
        <Chevron />
      </Trigger>
      <SelectContent align="start" sideOffset={4} className={cn(CONTENT, "min-w-56")}>
        <SelectInput placeholder={placeholder} aria-label={placeholder} className="h-8 w-full border-0 border-b border-border bg-transparent px-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground" />
        <SelectEmpty className="px-2.5 py-2 text-sm text-muted-foreground">Нет совпадений — измените запрос</SelectEmpty>
        <SelectList className={LIST}>
          {options.map((option) => (
            // the words the search reads: the label; the id is matched too (`matchOption`)
            <Option key={option.value} option={option} label={option.label} />
          ))}
        </SelectList>
      </SelectContent>
    </>
  );
  if (single)
    return (
      <Select value={value[0] ?? null} filter={matchOption} onValueChange={(next: string | null) => onValueChange(next === null ? [] : [next])}>
        {parts}
      </Select>
    );
  return (
    <Select multiple value={[...value]} filter={matchOption} onValueChange={(next: string[]) => onValueChange([...next])}>
      {parts}
    </Select>
  );
}
