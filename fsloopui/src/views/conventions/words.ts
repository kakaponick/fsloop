// «Соглашения»'s own words (common.md → Design conventions: where a view keeps its words). The stage words come from
// `shared/states.ts`; a convention's noun from `shared/text.ts`.
import { STAGE_WORDS } from "../../../shared/states.ts";
import type { Forms } from "../../../shared/text.ts";

/** One line of xs ink-3 first in the list, whole at a 900 px viewport (ux 0, ux 1): what a row is — whose decision,
 * for whom — and what opening it shows, by the words of its blocks. */
export const CAPTION = "Решения проверки дизайна для всех юнитов прогона. Откройте строку — решение целиком, где оно в коде, его правило.";

export const DESIGN_CHECK = "Проверка дизайна";
/** A group's heading: the design check, by its pass when it has one — «Проверка дизайна, проход 1». */
export const groupTitle = (pass: number | null): string => (pass === null ? DESIGN_CHECK : `${DESIGN_CHECK}, проход ${pass}`);
/** Where a group's heading leads, in its link's title. */
export const GROUP_LINK_TITLE = "Открыть отчёт проверки дизайна";
export const NONE_WRITTEN = "Эта проверка дизайна соглашений не записала: юниты не решали одну задачу по-разному.";

/** The never form's noun: the run had no design check, so it has no conventions. */
export const DESIGN_CHECK_NOUN: Forms = ["проверка дизайна", "проверки дизайна", "проверки дизайна"];
export const NEVER_DESCRIPTION = `Проверку дизайна прогон запускает на этапе «${STAGE_WORDS.decompose}», когда интерфейс в этом проходе делают два юнита или больше.`;

/** The open row's labelled blocks, after the solution: the places the design check names, and the rule it serves. */
export const LABELS = { example: "Где в коде", rule: "Правило" } as const;
/** What failed, when the run folder cannot be read: «Список соглашений не прочитан: <причина>»; the list's name too. */
export const CONVENTIONS_PART = "Список соглашений";
/** What failed, when a design check's report cannot be read: «Отчёт p1-decompose-design-check.md не прочитан: …». */
export const reportPart = (file: string): string => `Отчёт ${file}`;

/** The search's placeholder, by the words the view shows: the row's text, «Где в коде» and «Правило». */
export const SEARCH_PLACEHOLDER = "Текст соглашения, место в коде, правило";
/** The toolbar's name for a screen reader. */
export const TOOLBAR_LABEL = "Поиск по соглашениям";
/** How the copy's toast opens (ui/toast.tsx → copyText): the room a place has in its title is what is left after it. */
export const COPIED_LEAD = "Скопировано: ";
