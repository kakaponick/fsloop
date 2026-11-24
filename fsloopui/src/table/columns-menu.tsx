// The columns menu (table #3): the one shared menu of a table's columns — an icon-only trigger named by its label,
// a checkbox row per column that can hide, drag to reorder with a keyboard path (Alt + ↑/↓ on a row), the page split
// switch, and «Сбросить» only while something differs from the defaults. Placement is computed by columns.ts. A column
// the user keeps but the table's box is too narrow for (design-9) stays checked and says so: the box decides, not the
// user's choice. Built on ui-sdk's popover, checkbox, label, separator and switch.
import { Label } from "@ui-sdk/react/label";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@ui-sdk/react/popover";
import { Separator } from "@ui-sdk/react/separator";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { Columns3Icon, GripVerticalIcon } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS, Hint, Keys, OVERLAY, OVERLAY_MOTION } from "@/ui";
import { moveColumn, placeColumns, toggleColumn, type ColumnLayout, type ColumnsState } from "./columns.ts";
import { InToolbar, KitButton, KitCheckbox } from "./controls.tsx";

export const COLUMNS_LABEL = "Столбцы";
export const PAGED_LABEL = "Делить строки на страницы";
export const RESET_COLUMNS = "Сбросить столбцы и страницы";
export const ALWAYS_SHOWN = "всегда виден";
/** A column the user keeps that the table's box is too narrow for (design-9): what happened to it, and why. */
export const YIELDED = "скрыт по ширине окна";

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
  const [dragging, setDragging] = useState<string | null>(null);
  const placed = placeColumns(columns, state);

  const onRowKey = (event: KeyboardEvent<HTMLElement>, columnId: string) => {
    if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    event.preventDefault();
    onChange(moveColumn(columns, state, columnId, event.key === "ArrowUp" ? -1 : 1));
    // keep focus on the moved row's control after the list re-renders
    const target = event.currentTarget.querySelector<HTMLElement>("button, [tabindex]") ?? event.currentTarget;
    requestAnimationFrame(() => target.focus());
  };

  return (
    <Popover>
      <Hint label={COLUMNS_LABEL}>
        <KitButton variant="outline" size="icon-sm" aria-label={COLUMNS_LABEL} trigger={<PopoverTrigger />}>
          <Columns3Icon aria-hidden="true" />
        </KitButton>
      </Hint>
      <PopoverContent align="end" sideOffset={4} className={cn(OVERLAY, OVERLAY_MOTION, "flex w-64 flex-col gap-2 p-2 text-sm")}>
        <InToolbar.Provider value={false}>
        <PopoverTitle className="m-0 px-1 text-xs font-semibold text-ink-2">{COLUMNS_LABEL}</PopoverTitle>
        <ul role="list" aria-label={COLUMNS_LABEL} className="m-0 flex list-none flex-col p-0">
          {placed.map(({ column, visible }) => {
            const control = `${id}-col-${column.id}`;
            return (
              <li
                key={column.id}
                data-column={column.id}
                draggable
                onDragStart={(event) => {
                  setDragging(column.id);
                  event.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(event) => {
                  if (dragging && dragging !== column.id) event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragging && dragging !== column.id) onChange(moveColumn(columns, state, dragging, { before: column.id }));
                  setDragging(null);
                }}
                onDragEnd={() => setDragging(null)}
                onKeyDown={(event) => onRowKey(event, column.id)}
                className={cn("flex h-7 items-center gap-2 rounded-md px-1 hover:bg-muted", dragging === column.id && "bg-muted")}
              >
                <GripVerticalIcon aria-hidden="true" className="size-3.5 shrink-0 cursor-grab text-muted-foreground" />
                {column.primary ? (
                  <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
                    <span className={cn("truncate rounded-sm", CONTROL_FOCUS)} tabIndex={0} aria-label={`${column.label}: ${ALWAYS_SHOWN}`}>
                      {column.label}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">{ALWAYS_SHOWN}</span>
                  </span>
                ) : (
                  <>
                    <KitCheckbox id={control} checked={visible} onCheckedChange={(v) => onChange(toggleColumn(columns, state, column.id, v === true))} />
                    <Label htmlFor={control} className="min-w-0 flex-1 cursor-pointer truncate">
                      {column.label}
                    </Label>
                    {visible && yielded.includes(column.id) && <span className="shrink-0 text-xs text-muted-foreground">{YIELDED}</span>}
                  </>
                )}
              </li>
            );
          })}
        </ul>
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
