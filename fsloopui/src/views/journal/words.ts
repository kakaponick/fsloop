// «Журнал»'s own words (common.md → Design conventions: where a view keeps its words). The state words — a stage,
// a pass — come from `shared/states.ts`; a decision's noun from `shared/text.ts`.
import { GLOSSED_STEPS, STAGE, type GlossedStep } from "../../../shared/states.ts";
import { glossaryFrom, type GlossaryEntry } from "@/ui";

/** What failed, when the journal cannot be read: «Журнал решений не прочитан: <причина>»; the list's name too. */
export const JOURNAL_PART = "Журнал решений";

/** The search's placeholder, by the words the view shows: a row's number as it prints it, the decision — its question,
 * answer and why —, «Основание», and the headings' stage (cand-20, craft-6). */
export const SEARCH_PLACEHOLDER = "#12, решение, основание, этап";
/** The rows' noun for «Развернуть все …» and «Свернуть все …». */
export const ALL_ROWS = "решения";
/** The toolbar's name for a screen reader: all it holds — the search, the view's one narrowing (improve-9). */
export const TOOLBAR_LABEL = "Поиск по журналу решений";

/** The open row's blocks: why the run decided so, and the basis it names — its findings, units, reports, decisions. */
export const LABELS = { why: "Почему", refs: "Основание" } as const;

/** The language of text the run wrote, for a screen reader on this Russian page (craft-9): «en» when it holds Latin
 * letters and no Cyrillic; otherwise the page's own. */
export const writtenLang = (text: string): "en" | undefined => (/[а-яё]/i.test(text) || !/[a-z]/i.test(text) ? undefined : "en");

/** One line of xs ink-3 above the list (ux 0, ux 1): what the list is, by stage — the one place the journal names the
 * whole set of stages, so the stage glossary stands on its word (journal craft-1, design-3). That a row opens is its
 * chevron's, and what it opens into its own labels' «Почему», «Основание» (p1-assess craft-4). */
export const CAPTION = { lead: "Что прогон решил без вас, по ", term: "этапам", end: "." } as const;
/** The caption whole, its title. */
export const CAPTION_TEXT = `${CAPTION.lead}${CAPTION.term}${CAPTION.end}`;

/** The stage words a new reader cannot read alone, with their meanings, read from the stage map as every state's
 * glossary is (ui → Glossary; code-8), then the pass the headings pair each stage with («проход 2 · карта»;
 * PRODUCT.md → Glossary «проход»). */
export const STAGE_GLOSSARY: readonly GlossaryEntry[] = [
  ...glossaryFrom<GlossedStep>(STAGE, GLOSSED_STEPS),
  { value: "проход", meaning: "один круг этапов; прогон повторяет его, пока есть что исправлять" },
];
