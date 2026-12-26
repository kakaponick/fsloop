// The adaptive toolbar (table #14; ui → Roles: adaptive toolbar): one line; what does not fit folds into «…», right to
// left — ordinary items first, sticky ones after them, pinned ones never. It measures its own box and its items (a
// container's width, never the viewport's: rules/ui → Layout 1) and asks the packing module which items fold; the
// change commits before the frame paints, so nothing shows unfolded and then jumps (Strict 1). A folded control that
// holds a non-default value marks the «…» trigger, so no one is filtered by a control they cannot see. The line is
// ui-sdk's toolbar: every control in it — «Вид», the search field, its history, the filters, «Свернуть все», the
// columns menu, «…» — is one Tab stop, walked by ←/→ (`InToolbar`). The folded rows in «…» are ui-sdk's vertical
// toolbar: a button row joins it and is walked by ↑/↓ and Home/End; a select row keeps those keys for its own list
// and its own Tab stop inside the popover (ui/in-toolbar.ts).
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { Toolbar } from "@ui-sdk/react/toolbar";
import { EllipsisIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";
import { Dot, Hint, InToolbar, OVERLAY, OVERLAY_MOTION } from "@/ui";
import { KitButton } from "./controls.tsx";
import { pack, type PackKind } from "@/ui/pack.ts";

export interface ToolbarItem {
  /** Required and stable: the packing remembers widths by it. */
  id: string;
  kind: PackKind;
  node: ReactNode;
  /** Flexible: grows into the room left, its floor counted (the search). */
  flex?: boolean;
  /** Holds a non-default value: marks «…» when folded. */
  active?: boolean;
  /** Starts the right cluster: pushed to the line's end. */
  end?: boolean;
  /** Only for a control whose value changes by itself when another control changes — «Вид», which turns «Свой
   * набор» when a filter is changed by hand and would push the filter clicked (rules/ui → Strict 1): the values it can
   * show, «<field>: <value>». Its box is the widest of them, measured by the browser, and the trigger fills it. A
   * filter passes none: its trigger hugs the value the user picked (table #11, ui → Widths). */
  values?: readonly string[];
}

/** One value's room in a select trigger's chrome (u2's `CountSelect`: a 1 px border, 10 px before and 8 px after,
 * «<field>:» and the value 6 px apart, a 16 px chevron) — invisible, drawn as generated content, so it takes the
 * value's measured width and is no text anyone reads. */
function Sizer({ text }: { text: string }) {
  const at = text.indexOf(": ");
  const field = at < 0 ? "" : `${text.slice(0, at)}:`;
  const value = at < 0 ? text : text.slice(at + 2);
  return (
    <span aria-hidden="true" data-slot="toolbar-sizer" data-field={field} data-value={value} className="invisible flex h-7 items-center gap-1.5 border border-transparent pr-2 pl-2.5 text-sm whitespace-nowrap">
      <span className="flex items-center gap-1.5">
        {field && <span data-text={field} className="after:content-[attr(data-text)]" />}
        <span data-text={value} className="after:content-[attr(data-text)]" />
      </span>
      <span className="size-4 shrink-0" />
    </span>
  );
}

export const GAP = 8;
/** The search's least floor and its cap (ui → Widths: a toolbar search is flexible with a cap): `max-w-80`, raised to
 * the item's floor where its placeholder needs more (`flexFloor`). */
export const FLEX_FLOOR = 192;
export const FLEX_CAP = 320;

/** A flexible item's floor (table #12, #14): its chrome — the item less its field — and the text its field must show
 * whole, measured on its sizer (the search's placeholder, `data-flex-sizer`, at the field's padding); never under
 * `FLEX_FLOOR`. A floor past `FLEX_CAP` raises the item's cap to it, so a long placeholder is never cut (p2 craft-2:
 * «Соглашения»' placeholder, «Текст соглашения, пример, правило», is wider than the 20 rem cap and read «…правилс» under
 * it). An item without a field counts at
 * `FLEX_FLOOR`. */
export function flexFloor(node: HTMLElement): number {
  const field = node.querySelector<HTMLElement>("[data-flex-field]");
  const sizer = node.querySelector<HTMLElement>("[data-flex-sizer]");
  if (!field || !sizer) return FLEX_FLOOR;
  const chrome = node.getBoundingClientRect().width - field.getBoundingClientRect().width;
  return Math.max(FLEX_FLOOR, Math.ceil(chrome + sizer.getBoundingClientRect().width));
}
export const OVERFLOW_WIDTH = 28;
export const MORE_LABEL = "Ещё фильтры";

export interface AdaptiveToolbarProps {
  items: readonly ToolbarItem[];
  /** The toolbar's accessible name: «Фильтры находок». */
  label: string;
  className?: string;
}

export function AdaptiveToolbar({ items, label, className }: AdaptiveToolbarProps) {
  // the line itself: its width is the room the items have, the box round it is wider by the ring's room and the gutter
  const line = useRef<HTMLDivElement | null>(null);
  const widths = useRef(new Map<string, number>());
  const [folded, setFolded] = useState<readonly string[]>([]);
  // a flexible item's cap where its floor is past `FLEX_CAP`
  const [caps, setCaps] = useState<Readonly<Record<string, number>>>({});
  const ids = items.map((i) => `${i.id}:${i.kind}`).join("|");

  useLayoutEffect(() => {
    const el = line.current;
    if (!el) return;
    const measure = () => {
      const available = el.getBoundingClientRect().width;
      if (available <= 0) return; // not laid out (hidden, or a test without layout): fold nothing
      const raised: Record<string, number> = {};
      for (const node of el.querySelectorAll<HTMLElement>("[data-toolbar-item]")) {
        const id = node.dataset.toolbarItem as string;
        const w = node.dataset.flex === "" ? flexFloor(node) : node.getBoundingClientRect().width;
        if (w > 0) widths.current.set(id, w);
        if (node.dataset.flex === "" && w > FLEX_CAP) raised[id] = w;
      }
      const next = pack(
        items.map((i) => ({ id: i.id, kind: i.kind, width: widths.current.get(i.id) ?? 0 })),
        available,
        { gap: GAP, overflow: OVERFLOW_WIDTH },
      );
      // commit before paint: the line never shows unfolded and then jumps
      flushSync(() => {
        setFolded((prev) => (prev.join("|") === next.join("|") ? prev : next));
        setCaps((prev) => (JSON.stringify(prev) === JSON.stringify(raised) ? prev : raised));
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const node of el.querySelectorAll<HTMLElement>("[data-toolbar-item]")) observer.observe(node);
    return () => observer.disconnect();
    // the item set, not each render's node objects, decides what is observed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, folded]);

  const hidden = new Set(folded);
  const lastFoldable = items.reduce((at, item, i) => (item.kind === "pinned" ? at : i), -1);
  const foldedItems = items.filter((i) => hidden.has(i.id));
  const marked = foldedItems.some((i) => i.active);

  const overflow = (
    <span key="…" data-slot="toolbar-overflow" className="flex shrink-0">
      <Popover>
        <Hint label={MORE_LABEL}>
          {/* ghost like the line's other icon-only controls: its state is the dot, never a frame (distill) */}
          <KitButton size="icon-sm" aria-label={marked ? `${MORE_LABEL}: есть выбранные` : MORE_LABEL} trigger={<PopoverTrigger />} className="relative">
            <EllipsisIcon aria-hidden="true" />
            {marked && <Dot tone="neutral" className="absolute top-1 right-1" />}
          </KitButton>
        </Hint>
        <PopoverContent align="start" sideOffset={4} className={cn(OVERLAY, OVERLAY_MOTION, "w-64 p-1")}>
          <InToolbar.Provider value="vertical">
            <Toolbar orientation="vertical" aria-label={MORE_LABEL} className="flex flex-col gap-1">
              {foldedItems.map((item) => (
                <div key={item.id} data-overflow-row={item.id} className="flex w-full [&>*]:w-full [&>*]:justify-between">
                  {item.node}
                </div>
              ))}
            </Toolbar>
          </InToolbar.Provider>
        </PopoverContent>
      </Popover>
    </span>
  );

  return (
    // The box clips what does not fit, but not the 2 px focus ring of its 28 px controls: padding makes the ring's room
    // and the same margin takes it back, so the line keeps its place (p4 craft-10). It clips by `hidden`, never `clip`:
    // a view whose list keeps a scrollbar gutter gives the line the same one, and a gutter stands only on a scroll box.
    <div data-slot="adaptive-toolbar" className={cn("-m-0.5 box-content flex h-7 min-w-0 shrink-0 overflow-hidden p-0.5", className)}>
      <Toolbar ref={line} aria-label={label} className="flex min-w-0 flex-1 items-center gap-2">
        <InToolbar.Provider value="horizontal">
          {items.map((item, i) => (
            <ItemSlot key={item.id} item={item} hidden={hidden.has(item.id)} cap={caps[item.id]} after={i === lastFoldable && folded.length > 0 ? overflow : null} />
          ))}
        </InToolbar.Provider>
      </Toolbar>
    </div>
  );
}

function ItemSlot({ item, hidden, cap, after }: { item: ToolbarItem; hidden: boolean; cap: number | undefined; after: ReactNode }) {
  return (
    <>
      {!hidden && (
        <div
          data-toolbar-item={item.id}
          data-flex={item.flex ? "" : undefined}
          style={cap === undefined ? undefined : { maxWidth: cap }}
          className={cn("flex shrink-0 items-center", item.values && "grid [&>*]:[grid-area:1/1] [&>*]:w-full", item.flex && "max-w-80 min-w-48 flex-1 shrink", item.end && "ml-auto")}
        >
          {item.node}
          {item.values?.map((v) => (
            <Sizer key={v} text={v} />
          ))}
        </div>
      )}
      {after}
    </>
  );
}
