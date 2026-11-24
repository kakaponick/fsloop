// An object's own address on the list that holds it (rules/ui → Layout 2; the design check: an object's address is a
// query key): a journal's decision, a run's convention. One form on every such list (f22, craft-4): the object's
// number is plain text in its row, and a right click on the object opens its menu, «Скопировать адрес <чего>», which
// copies the whole address to paste elsewhere.
import type { ReactElement } from "react";
import { capital } from "../../shared/text.ts";
import { NUMBERED, numberText, OBJECT_WORDS, type NumberedKind } from "./absent.tsx";
import { copyItem, Menu, type MenuHeader } from "./menu.tsx";

/** What the copy names: «адрес решения», «адрес соглашения» — the menu's item and its toast alike. */
export const addressWhat = (kind: NumberedKind): string => `адрес ${NUMBERED[kind].of}`;

/** The item's own name for a screen reader, one form on every list that numbers its items: its number, then its lead —
 * «Решение #40: <вопрос>», «Соглашение 12: <образец>» — so ↑/↓ announce which item and what it holds (craft-5). */
export const itemName = (kind: NumberedKind, id: string, lead: string): string => {
  const { word } = OBJECT_WORDS[kind];
  return `${capital(word)} ${numberText(kind, id)}: ${lead}`;
};

/** The object's menu, opened by a right click or the menu key on it: «Скопировать адрес <чего>» — the whole URL. */
export function AddressMenu({ kind, href, header, children }: { kind: NumberedKind; href: string; header: MenuHeader; children: ReactElement }) {
  const address = new URL(href, window.location.origin).href;
  return (
    <Menu kind="context" groups={[[copyItem(addressWhat(kind), address)]]} header={header} label={header.text}>
      {children}
    </Menu>
  );
}
