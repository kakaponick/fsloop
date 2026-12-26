// The columns menu (table #3): the one shared menu of a table's columns — an icon-only trigger named by its label,
// a checkbox row per column that can hide, drag to reorder with a keyboard path (Alt + ↑/↓ on a row), the page split
// switch, and «Сбросить» only while something differs from the defaults. Placement is computed by columns.ts. A column
// the user keeps but the table's box is too narrow for (design-9) stays checked and says so: the box decides, not the
// user's choice. Built on ui-sdk's popover, checkbox, label, separator and switch; the order on its reorder (code-7).
// core's behaviours ship from its root alone, no entry exports them (rules/ui → Components 1's exception, as
// ui/flat-list.tsx's)
import { announce, createChange, createReorder, definePrimitive, keepFocus, type PrimitiveContext, type ReorderDraft, type ReorderMessage } from "@ui-sdk/core";
import { Label } from "@ui-sdk/react/label";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@ui-sdk/react/popover";
import { usePart, usePrimitive } from "@ui-sdk/react/primitive";
import { Separator } from "@ui-sdk/react/separator";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { Columns3Icon, GripVerticalIcon } from "lucide-react";
import { useMemo, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS, Hint, Keys, OVERLAY, OVERLAY_MOTION } from "@/ui";
import { placeColumns, toggleColumn, type ColumnLayout, type ColumnsState } from "./columns.ts";
import { InToolbar, KitButton, KitCheckbox } from "./controls.tsx";

export const COLUMNS_LABEL = "Столбцы";
export const PAGED_LABEL = "Делить строки на страницы";
/** The columns, their widths, the sort and the page split together (p4 craft-21): the table as it comes. */
export const RESET_COLUMNS = "Сбросить настройки таблицы";
export const ALWAYS_SHOWN = "всегда виден";
/** A column the user keeps that the table's box is too narrow for (design-9): what happened to it, and why. */
export const YIELDED = "скрыт по ширине окна";

/** What a screen reader hears at each step of a column's move — the reorder's words in the product's language
 * (rules/ui → Copy 1): what happened to the column, and the place it holds now in the table's order. */
export function columnMoveText({ type, label, position, total }: ReorderMessage): string {
  const place = `${position} из ${total} в таблице`;
  switch (type) {
    case "grab":
      return `Столбец «${label}» перетаскивается, сейчас на месте ${place}`;
    case "move":
      return `Столбец «${label}» перемещён на место ${place}`;
    case "drop":
      return `Столбец «${label}» оставлен на месте ${place}`;
    case "cancel":
      return `Перенос отменён: столбец «${label}» снова на месте ${place}`;
  }
}

interface OrderOptions {
  /** The columns' ids in the order the table places them. */
  order?: string[];
  onOrderChange?: (order: string[]) => void;
  /** A column's name, for what a screen reader hears. */
  label?: (key: string) => string | undefined;
}

interface OrderState {
  order: string[];
  moving: ReorderDraft | null;
}

/** The menu's rows on ui-sdk's reorder (code-7): a row dragged to its place, the order read out at each step; Alt+↑/↓
 * on a row's box moves its column a place at once, says so and keeps focus on the box. */
const columnOrder = definePrimitive({
  name: "column-order",
  options: { order: "value", onOrderChange: "callback", label: "value" },
  controlled: ["order"],
  state: (options: OrderOptions): OrderState => ({ order: options.order ?? [], moving: null }),
  sync: (options) => (options.order === undefined ? {} : { order: options.order }),
  api: (context: PrimitiveContext<OrderOptions, OrderState, "root" | "item">) => {
    const change = createChange(context);
    const label = (key: string) => context.options().label?.(key);
    const reorder = createReorder<OrderState>(context, { slot: "item", key: "order", draft: "moving", set: (value, details) => change("order", value, details), label, message: columnMoveText });
    return {
      reorder,
      step(key: string, by: -1 | 1, focus: HTMLElement) {
        const order = reorder.order(context.store.get());
        const to = order.indexOf(key) + by;
        if (to < 0 || to >= order.length || !reorder.move(key, to)) return;
        announce(columnMoveText({ type: "move", key, label: label(key) ?? key, count: 1, position: to + 1, total: order.length }), { priority: "assertive" });
        keepFocus(() => focus);
      },
    };
  },
  slots: (slot) => ({
    root: slot<object, { order: string[] }>({ state: (state, { api }) => ({ order: api.reorder.order(state) }) }),
    item: slot<{ value: string }, { grabbed: boolean }>({
      props: { value: "key" },
      state: (state, { key, api }) => ({ grabbed: api.reorder.dragging(state, key) }),
      on: { pointerdown: (event, { api, key }) => api.reorder.pointerdown(event as PointerEvent, key) },
      bind: (el, part) => part.api.reorder.bind(el, part),
    }),
  }),
});

export interface ColumnsMenuProps {
  columns: readonly ColumnLayout[];
  state: ColumnsState | null;
  onChange: (state: ColumnsState) => void;
  /** The columns the table's box hides now, measured: shown checked, with «скрыт по ширине окна». */
  yielded?: readonly string[];
  /** The page split (table #1: switched off here, the counts strip takes its slot). */
  paged: boolean;
  onPagedChange: (paged: boolean) => void;
  /** Something differs from the defaults: columns, widths or the split. */
  changed: boolean;
  onReset: () => void;
  /** A table id, so two tables' rows never share an element id. */
  id: string;
}

export function ColumnsMenu({ columns, state, onChange, yielded = [], paged, onPagedChange, changed, onReset, id }: ColumnsMenuProps) {
  const placed = placeColumns(columns, state);
  const order = useMemo(() => placeColumns(columns, state).map((p) => p.column.id), [columns, state]);
  const rows = usePrimitive(columnOrder, {
    order,
    onOrderChange: (next: string[]) => onChange({ order: next, hidden: placed.filter((p) => !p.visible).map((p) => p.column.id) }),
    label: (key: string) => columns.find((c) => c.id === key)?.label,
  });
  const list = usePart(
    rows,
    "root",
    {},
    {
      role: "list",
      "aria-label": COLUMNS_LABEL,
      className: "m-0 flex list-none flex-col p-0",
      children: (shown) =>
        shown.order.map((key) => {
          const at = placed.find((p) => p.column.id === key);
          return at ? <ColumnRow key={key} column={at.column} visible={at.visible} yielded={yielded.includes(key)} control={`${id}-col-${key}`} onToggle={(v) => onChange(toggleColumn(columns, state, key, v))} onStep={(by, focus) => rows.api.step(key, by, focus)} /> : null;
        }),
    },
    "ul",
  );

  return (
    <Popover>
      <Hint label={COLUMNS_LABEL}>
        <KitButton size="icon-sm" aria-label={COLUMNS_LABEL} trigger={<PopoverTrigger />}>
          <Columns3Icon aria-hidden="true" />
        </KitButton>
      </Hint>
      <PopoverContent align="end" sideOffset={4} className={cn(OVERLAY, OVERLAY_MOTION, "flex w-64 flex-col gap-2 p-2 text-sm")}>
        <InToolbar.Provider value={false}>
        <PopoverTitle className="m-0 px-1 text-xs font-semibold text-ink-2">{COLUMNS_LABEL}</PopoverTitle>
        {list}
        <p className="m-0 flex items-center gap-1 px-1 text-xs text-muted-foreground">
          Порядок: перетащите строку или <Keys codes={["Alt", "ArrowUp"]} />
        </p>
        <Separator className="h-px bg-rule" />
        <div className="flex h-7 items-center justify-between gap-2 px-1">
          <Label htmlFor={`${id}-paged`} className="cursor-pointer">
            {PAGED_LABEL}
          </Label>
          <Switch
            id={`${id}-paged`}
            checked={paged}
            onCheckedChange={onPagedChange}
            className={cn("relative inline-flex h-4 w-7 shrink-0 cursor-pointer items-center rounded-sm border border-muted-foreground bg-transparent transition-colors duration-(--duration-fast) ease-(--ease) data-[checked]:border-pencil data-[checked]:bg-pencil motion-reduce:transition-none", CONTROL_FOCUS)}
          >
            <SwitchThumb className="block size-2.5 translate-x-0.5 rounded-sm bg-muted-foreground transition-transform duration-(--duration-fast) ease-(--ease) data-[checked]:translate-x-3.5 data-[checked]:bg-primary-foreground motion-reduce:transition-none" />
          </Switch>
        </div>
        {changed && (
          <KitButton className="justify-start" onClick={onReset}>
            {RESET_COLUMNS}
          </KitButton>
        )}
        </InToolbar.Provider>
      </PopoverContent>
    </Popover>
  );
}

interface ColumnRowProps {
  column: ColumnLayout;
  visible: boolean;
  yielded: boolean;
  control: string;
  onToggle: (visible: boolean) => void;
  onStep: (by: -1 | 1, focus: HTMLElement) => void;
}

/** One column's row: the grip and the whole row drag it (a press that does not move stays the box's click); Alt+↑/↓ on
 * its box move it. The column always shown has no box: its name is plain text, moved by the others around it. */
function ColumnRow({ column, visible, yielded, control, onToggle, onStep }: ColumnRowProps) {
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    event.preventDefault();
    onStep(event.key === "ArrowUp" ? -1 : 1, event.target as HTMLElement);
  };
  const named = { "data-column": column.id };
  return usePart(
    columnOrder,
    "item",
    { value: column.id },
    {
      ...named,
      onKeyDown,
      className: (row) => cn("flex h-7 items-center gap-2 rounded-md px-1 select-none hover:bg-muted", row.grabbed && "relative z-10 translate-x-(--drag-x) translate-y-(--drag-y) bg-muted"),
      children: (
        <>
          <GripVerticalIcon aria-hidden="true" className="size-3.5 shrink-0 cursor-grab text-muted-foreground" />
          {column.primary ? (
            <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
              <span className="truncate">{column.label}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{ALWAYS_SHOWN}</span>
            </span>
          ) : (
            <>
              <KitCheckbox id={control} checked={visible} onCheckedChange={(v) => onToggle(v === true)} />
              <Label htmlFor={control} className="min-w-0 flex-1 cursor-pointer truncate">
                {column.label}
              </Label>
              {visible && yielded && <span className="shrink-0 text-xs text-muted-foreground">{YIELDED}</span>}
            </>
          )}
        </>
      ),
    },
    "li",
  );
}
