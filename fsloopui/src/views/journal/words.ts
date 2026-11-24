// «Журнал»'s own words (common.md → Design conventions: where a view keeps its words). The state words — a stage,
// a pass — come from `shared/states.ts`; a decision's noun from `shared/text.ts`.

/** What failed, when the journal cannot be read: «Журнал решений не прочитан: <причина>»; the list's name too. */
export const JOURNAL_PART = "Журнал решений";

/** The «Этап» filter: its name, and its search's placeholder. */
export const STAGE_FILTER = { label: "Этап", placeholder: "Найти этап" } as const;
/** The search's placeholder: every field it looks in, «id» for a decision's number and its refs' ids (cand-20). */
export const SEARCH_PLACEHOLDER = "Вопрос, решение, почему, этап, id";
/** The toolbar's name for a screen reader: all it holds — the search and «Этап». */
export const TOOLBAR_LABEL = "Поиск и фильтр журнала решений";

/** The open row's blocks: why the run decided so, and the basis it names — its findings, units, reports, decisions. */
export const LABELS = { why: "Почему", refs: "Основание" } as const;

/** The language of text the run wrote, for a screen reader on this Russian page (craft-9): «en» when it holds Latin
 * letters and no Cyrillic; otherwise the page's own. */
export const writtenLang = (text: string): "en" | undefined => (/[а-яё]/i.test(text) || !/[a-z]/i.test(text) ? undefined : "en");

/** One line of xs ink-3 above the list (ux 0, ux 1): what the list is. That a row opens is its chevron's, and what it
 * opens into its own labels' «Почему», «Основание» (p1-assess craft-4). */
export const CAPTION = "Что прогон решил без вас.";
