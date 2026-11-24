// A menu of actions (ui → Row actions live in the context menu; table #4) on ui-sdk's menu: one item set, opened from
// a trigger (a dropdown) or by a right click, the menu key or Shift+F10 on its area (a context menu) — the one menu of
// the product, the table's row menu included. A header names what the menu acts on; items read «Открыть <объект>» and
// «Скопировать <что>» (the design check), a copy item through the copy helper; a shortcut shows as its key's cap; a
// choice of one value (the row menu's pin) is a submenu of radio items, the chosen one checked in pencil. Both kinds
// draw the same parts, so the item form is written once; the menu is raised like every overlay.
import { Menu as Root, MenuContent, MenuContextTrigger, MenuGroup, MenuItem as Item, MenuItemIndicator, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuSub, MenuSubContent, MenuSubTrigger, MenuTrigger } from "@ui-sdk/react/menu";
import { CheckIcon, ChevronRightIcon } from "lucide-react";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { keyLabel } from "./kbd.tsx";
import { LIST_ROW, OVERLAY, OVERLAY_MOTION } from "./overlay.ts";
import { copyText } from "./toast.tsx";

export interface MenuAction {
  /** Stable: tests and the row menu's pin find the item by it. */
  id?: string;
  label: string;
  onSelect: () => void;
  /** Why the item cannot run now; the item stays in the menu, disabled. */
  blocked?: string;
  /** A physical key code shown at the item's end. */
  shortcut?: string;
}

/** A choice of one value, in a submenu of radio items: «Действие по клику» → its actions. */
export interface MenuChoice {
  id?: string;
  label: string;
  value: string;
  choices: readonly { value: string; label: string }[];
  onChoose: (value: string) => void;
}

export type MenuItem = MenuAction | MenuChoice;

/** Groups of items, separated by a rule. */
export type MenuGroups = readonly (readonly MenuItem[])[];

/** What a place's copy names — a finding's place and a convention's example alike: «Скопировать место», «Скопировано:
 * место». One word for one concept (ux 1), written once here beside the builder. */
export const PLACE_WHAT = "место";

/** The one label of a copy: «Скопировать <что>». */
export const copyLabel = (what: string): string => `Скопировать ${what}`;

/** «Скопировать <что>»: copies through the helper, which raises «Скопировано: <что>»; a list is joined by newlines. */
export const copyItem = (what: string, value: string | readonly string[]): MenuAction => ({ label: copyLabel(what), onSelect: () => void copyText(value, what) });

export interface MenuHeader {
  /** What the menu acts on: a row's title, «12 находок». */
  text: string;
  /** The full text, when the header truncates or says less than it knows. */
  title?: string;
}

export interface MenuProps {
  /** The trigger: a button for a dropdown, the area itself for a context menu. */
  children: ReactNode;
  groups: MenuGroups;
  /** «dropdown» opens from the trigger, «context» by a right click, the menu key or Shift+F10 on the area. */
  kind?: "dropdown" | "context";
  label?: string;
  header?: MenuHeader | null;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

const CONTENT = cn(OVERLAY, OVERLAY_MOTION, "z-50 max-h-(--available-height) min-w-48 overflow-y-auto p-1 outline-none");

const isChoice = (item: MenuItem): item is MenuChoice => "choices" in item;

/** The trigger takes the menu's props on its own element: a lone element as it is, anything else in a span. */
const asElement = (node: ReactNode): ReactElement => (isValidElement(node) ? node : <span>{node}</span>);

// A context menu opens on an area that may be a table's body: its list goes to the page's end, never into the table.
const contextHost = () => (typeof document === "undefined" ? undefined : document.body);

export function Menu({ children, groups, kind = "dropdown", label, header, onOpenChange, className }: MenuProps) {
  const trigger = asElement(children);
  return (
    <Root onOpenChange={(open) => onOpenChange?.(open)}>
      {kind === "context" ? <MenuContextTrigger render={trigger} /> : <MenuTrigger render={trigger} />}
      <MenuContent aria-label={label} align="start" sideOffset={kind === "dropdown" ? 4 : 0} container={kind === "context" ? contextHost() : undefined} className={cn(CONTENT, className)}>
        {header && (
          <div data-slot="menu-header" className="truncate px-2 py-1.5 text-xs font-semibold text-ink-2" title={header.title}>
            {header.text}
          </div>
        )}
        {groups.map((group, g) => (
          <MenuGroup key={g}>
            {(g > 0 || header) && <MenuSeparator className="-mx-1 my-1 h-px bg-border" />}
            {group.map((item) =>
              isChoice(item) ? (
                <MenuSub key={item.id ?? item.label}>
                  <MenuSubTrigger data-action={item.id} className={cn(LIST_ROW, "data-[open]:bg-muted")}>
                    <span className="min-w-0 truncate">{item.label}</span>
                    <ChevronRightIcon aria-hidden="true" className="ml-auto size-3.5 text-muted-foreground" />
                  </MenuSubTrigger>
                  <MenuSubContent className={CONTENT}>
                    <MenuRadioGroup value={item.value} onValueChange={(v) => item.onChoose(v)}>
                      {item.choices.map((c) => (
                        <MenuRadioItem key={c.value} value={c.value} className={cn(LIST_ROW, "pl-7")}>
                          <MenuItemIndicator className="absolute left-2 flex size-4 items-center justify-center text-pencil">
                            <CheckIcon aria-hidden="true" className="size-3.5" />
                          </MenuItemIndicator>
                          {c.label}
                        </MenuRadioItem>
                      ))}
                    </MenuRadioGroup>
                  </MenuSubContent>
                </MenuSub>
              ) : (
                <Item key={item.id ?? item.label} data-action={item.id} disabled={Boolean(item.blocked)} title={item.blocked} onSelect={() => item.onSelect()} className={LIST_ROW}>
                  <span className="min-w-0 truncate">{item.label}</span>
                  {item.shortcut && (
                    <span data-slot="menu-shortcut" className="ml-auto pl-4 text-xs text-muted-foreground tabular-nums">
                      {keyLabel(item.shortcut)}
                    </span>
                  )}
                </Item>
              ),
            )}
          </MenuGroup>
        ))}
      </MenuContent>
    </Root>
  );
}
