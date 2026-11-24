// «Журнал»'s own words (common.md → Design conventions: where a view keeps its words). The state words — a stage,
// a pass — come from `shared/states.ts`; a decision's noun from `shared/text.ts`.
import { numberRange, numberText } from "@/ui";

/** What failed, when the journal cannot be read: «Журнал решений не прочитан: <причина>»; the list's name too. */
export const JOURNAL_PART = "Журнал решений";

/** The «Этап» filter: its name, and its search's placeholder. */
export const STAGE_FILTER = { label: "Этап", placeholder: "Найти этап" } as const;
/** The search's placeholder: every field it looks in, «id» for a decision's number and its refs' ids (cand-20). */
export const SEARCH_PLACEHOLDER = "Вопрос, решение, почему, этап, id";
/** The toolbar's name for a screen reader. */
export const TOOLBAR_LABEL = "Фильтры журнала";

/** The open row's blocks: why the run decided so, and the basis it names — its findings, units, reports, decisions. */
export const LABELS = { why: "Почему", refs: "Основание" } as const;

/** The language of text the run wrote, for a screen reader on this Russian page (craft-9): «en» when it holds Latin
 * letters and no Cyrillic; otherwise the page's own. */
export const writtenLang = (text: string): "en" | undefined => (/[а-яё]/i.test(text) || !/[a-z]/i.test(text) ? undefined : "en");

/** One line of xs ink-3 above the list, whole at a 900 px viewport beside the rail (ux 0, ux 1): what a row is, and
 * what opening it shows. */
export const CAPTION = "Что прогон решил без вас. Откройте решение — почему и на чём основано.";

/** The rail: the groups' index, by pass. */
export const RAIL_LABEL = "Этапы журнала";
/** The stages a run takes outside its passes — the project's setup, the integration, the finish. */
export const NO_PASS = "вне проходов";
/** The rail's heading of a pass: «проход 2»; null — the stages outside the passes. */
export const passHeading = (pass: number | null): string => (pass === null ? NO_PASS : `проход ${pass}`);

export const LATEST = "Последнее решение";
/** The jump field's visible words, which say where it leads while a number is typed; its placeholder, the numbers the
 * journal holds, completes them: «К решению #1–#57» (cold-read: «Перейти к» left «к чему?» once typing began). */
export const GOTO_TEXT = "К решению";
/** The field's name for a screen reader opens with the words it shows. */
export const GOTO_LABEL = `${GOTO_TEXT} по номеру`;

/** The answer under the jump field to a number the journal does not hold, and the numbers it does: «Решения #999 нет:
 * #1–#143» — one line in the rail, so the range is the numbers alone. */
export const gotoMissText = (n: string, range: readonly [string, string]): string => `Решения ${numberText("entry", n)} нет: ${numberRange("entry", range[0], range[1])}`;
