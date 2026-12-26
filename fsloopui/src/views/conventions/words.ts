// «Соглашения»'s own words (common.md → Design conventions: where a view keeps its words). The stage words come from
// `shared/states.ts`; a convention's noun from `shared/text.ts`.
import { STAGE_WORDS } from "../../../shared/states.ts";
import type { Forms } from "../../../shared/text.ts";
import type { GlossaryEntry } from "@/ui";

/** A group's heading opens on what its rows are — the list the operator is on; on the first heading shown the word
 * carries the set's one glossary. */
export const GROUP_LEAD = "Соглашения";
/** What a convention is and who writes it (PRODUCT.md → Glossary «соглашение прогона»; conventions craft-2). */
export const CONVENTION_GLOSSARY: readonly GlossaryEntry[] = [
  { value: "соглашение", meaning: "решение по дизайну, принятое один раз для всех юнитов прогона" },
  { value: "проверка дизайна", meaning: "до начала работы агент сверяет задания юнитов друг с другом" },
];
/** The rows' noun for «Развернуть все …» and «Свернуть все …». */
export const ALL_ROWS = "соглашения";
/** Then where they come from: the design check, the link to its report (craft-3) — «проверки дизайна, проход 1». */
export const checkName = (pass: number | null): string => (pass === null ? "проверки дизайна" : `проверки дизайна, проход ${pass}`);
/** A check that recorded none: the fact, no cause the view cannot know (craft-8). */
export const NONE_WRITTEN = "Эта проверка дизайна соглашений не записала.";

/** The never form's noun: the run had no design check, so it has no conventions. */
export const DESIGN_CHECK_NOUN: Forms = ["проверка дизайна", "проверки дизайна", "проверки дизайна"];
export const NEVER_DESCRIPTION = `Проверку дизайна прогон запускает на этапе «${STAGE_WORDS.decompose}», когда интерфейс в одном проходе делают два юнита или больше.`;

/** The open row's labelled blocks, after the solution: the places the design check names, and the rule it serves. */
export const LABELS = { example: "Место в коде", rule: "Правило" } as const;
/** What failed, when the run folder cannot be read: «Список соглашений не прочитан: <причина>»; the list's name too. */
export const CONVENTIONS_PART = "Список соглашений";
/** What failed, when a design check's report cannot be read: «Отчёт p1-decompose-design-check.md не прочитан: …». */
export const reportPart = (file: string): string => `Отчёт ${file}`;

/** The search's placeholder, by the words the view shows: the row's text, «Место в коде» and «Правило» — one phrase
 * for one block (craft-5). */
export const SEARCH_PLACEHOLDER = "Текст соглашения, место в коде, правило";
/** The toolbar's name for a screen reader. */
export const TOOLBAR_LABEL = "Поиск по соглашениям";
/** How the copy's toast opens (ui/toast.tsx → copyText): the room a place has in its title is what is left after it. */
export const COPIED_LEAD = "Скопировано: ";

/** The fsloop law's rules a design check cites by code (`law/ux.md`, `law/table.md`), each by its name, so «Правило»
 * says which rule it is beside the code as written (map craft-2, ux 0: no internal term without its explanation). */
export const LAW_NAMES: Readonly<Record<string, string>> = {
  "ux goal": "Читаемо, компактно, понятно",
  "ux 0": "Без вопросов с первого взгляда",
  "ux 1": "Строка отвечает на вопросы читателя",
  "ux 2": "Каждый факт один раз",
  "ux 3": "Система заполняет сама",
  "ux 4": "Ошибки: предупредить и исправить",
  "ux 5": "Работа видна до результата",
  "ux 6": "Рассчитано на объём",
  "ux 7": "Одно модальное окно",
  "ux 8": "Цвет по делу",
  "ux 9": "Страница объекта отвечает пользователю",
  "table #1": "Страницы в строке состояния",
  "table #2": "Сортировка по заголовку",
  "table #3": "Видимость и порядок столбцов",
  "table #4": "Контекстное меню строки",
  "table #5": "Выбор нескольких строк",
  "table #6": "Плотность",
  "table #7": "Вид таблицы сохраняется",
  "table #8": "Строка состояния",
  "table #9": "Числа по правому краю",
  "table #10": "Ячейка в одну строку",
  "table #11": "Фильтры",
  "table #12": "Поиск с историей",
  "table #13": "Закреплённое действие строки",
  "table #14": "Тулбар в одну строку",
  "table #15": "Ширина столбцов меняется",
};
/** A law's code named: «Каждый факт один раз» in guillemets, after the code; null — not a code the law names. */
export const lawName = (code: string): string | null => (code in LAW_NAMES ? `«${LAW_NAMES[code]}»` : null);
