// The empty state (ui → Empty states; rules/ui → Conventions 15), one component in three forms (the design check's
// convention): not yet — what fills the view and at which stage, the stage word from the shared map, never a
// literal; never — the run is past that stage or closed, said as what its record shows, never «В этом прогоне не было
// …» (Run conventions «Empty state»); filtered to none — the active filters and one reset whose label names what it
// clears, picked by `resetLabel()` alone. An empty state is never a false one: a failed load is the part-failed message, not
// this. It sits in its list's own region at its final size and owns its spacing — no call site adds any (Strict 1) —
// its words starting on the list's content edge, after the margin.
import { STAGE_WORDS, stageOf, STEPS, type Step } from "../../shared/states.ts";
import { capital, count, type Forms } from "../../shared/text.ts";
import { cn } from "@/lib/utils";
import { Button } from "./button.tsx";
import { focusSearch } from "./flat-list.tsx";

export type EmptyStateProps = (
  | {
      form: "not-yet";
      /** The noun of what the view lists; its genitive plural opens the sentence: «Юнитов ещё нет». */
      noun: Forms;
      /** The stage that fills the view. */
      step: Step;
      /** A lead of the view's own, replacing «<Чего> ещё нет»: «Критики ещё не писали отчётов». */
      lead?: string;
      /** Who appears, when it is not «они»: «находки». */
      subject?: string;
    }
  | { form: "never"; noun: Forms; description?: string }
  | {
      form: "filtered";
      noun: Forms;
      filters: readonly string[];
      onReset: () => void;
      /** Only a search narrows the list — the sidebar, or a named view the search alone emptied: the reset reads
       * «Сбросить поиск». */
      onlySearch?: boolean;
      /** The named view («Вид») the list is in, when it is one with filters of its own (rules/ui → Conventions 16):
       * its label and what fills it — its states, from its own definition in the view's query — and, when the view
       * holds rows that the search alone hides, the search and how many it hid (craft-6). */
      view?: { label: string; fills: readonly string[]; hid?: { search: string; count: number } };
    }
) & { className?: string };

/** The words of each form; the component and the tests read the same function. */
export function emptyStateText(props: EmptyStateProps): { title: string; description?: string } {
  switch (props.form) {
    case "not-yet":
      return { title: `${props.lead ?? `${capital(props.noun[2])} ещё нет`} — ${props.subject ?? "они"} появятся на этапе «${STAGE_WORDS[props.step]}»` };
    case "never":
      // the run's record is its folder, the word the run page's «Папка прогона» uses (cold-read: «записи» had no referent)
      return { title: `В папке прогона нет ${props.noun[2]}`, description: props.description };
    case "filtered": {
      // a search alone narrows the list: the words name the search, never «фильтры» (cold-read)
      if (props.onlySearch && !props.view) return { title: `Нет ${props.noun[2]}, подходящих под поиск`, description: props.filters.length ? capital(props.filters.join(" · ")) : undefined };
      const filters = props.filters.length ? `Фильтры: ${props.filters.join(" · ")}` : null;
      if (!props.view) return { title: `Нет ${props.noun[2]}, подходящих под фильтры`, description: filters ?? undefined };
      const { label, fills, hid } = props.view;
      const holds = `В вид ${fills.length === 1 ? "входит" : "входят"}: ${fills.join(", ")}`;
      // the view holds rows and the search alone hid them: the search is the cause, named with what it hid (craft-6)
      if (hid) return { title: `Поиск «${hid.search}» скрыл ${count(hid.count, props.noun)} вида «${label}»`, description: holds };
      // a named view that holds none names itself and what fills it, then the search or filters beside it
      return { title: `В виде «${label}» нет ${props.noun[2]}`, description: [holds, filters].filter(Boolean).join(". ") };
    }
  }
}

export const RESET_FILTERS = "Сбросить фильтры";
export const RESET_SEARCH = "Сбросить поиск";

/** The reset's one label: what it clears — the search where only a search narrows the list, else the filters. */
export const resetLabel = ({ onlySearch }: { onlySearch: boolean }): string => (onlySearch ? RESET_SEARCH : RESET_FILTERS);

/** Why a list is empty before any filter: not yet (the stage that fills it, with a view's own lead) or never. */
export type EmptyWhen = { form: "not-yet"; step: Step; lead?: string; subject?: string } | { form: "never"; description?: string };

/** The one rule of an empty view (Conventions 15): a closed run or an init run never had it; otherwise it is still
 * to come, at the stage that fills it. A list its stage fills once a pass (`once`: the design check's conventions)
 * never comes either when the run is already past that stage. */
export function emptyWhen(run: { closed: boolean | null; mode: string | null; now?: { stage?: string | null } | null }, step: Step, { once = false } = {}): EmptyWhen {
  if (run.closed || run.mode === "init") return { form: "never" };
  const at = stageOf(run.now?.stage).step;
  return once && at !== null && STEPS.indexOf(at) > STEPS.indexOf(step) ? { form: "never" } : { form: "not-yet", step };
}

/** Where focus stops looking for a search: another region's search is no way on from this list. */
const REGION = "main, aside, [role=dialog]";

/** «Сбросить …» goes with the empty state it stands in, so its focus goes to the search of its view — the nearest one
 * round it —, never to the page's body (p4 craft-31). A view with no search leaves it. */
function focusViewSearch(reset: HTMLElement) {
  const before = document.activeElement;
  for (let at = reset.parentElement; at && document.activeElement === before; at = at.matches(REGION) ? null : at.parentElement) focusSearch(at);
}

export function EmptyState(props: EmptyStateProps) {
  const { title, description } = emptyStateText(props);
  return (
    <div data-slot="empty-state" data-form={props.form} className={cn("flex min-h-40 w-full flex-col items-start justify-center gap-3 py-8 pr-6 pl-8", props.className)}>
      <div className="flex max-w-measure flex-col gap-1">
        <p data-slot="empty-title" className="m-0 max-w-measure text-sm text-foreground">
          {title}
        </p>
        {description && (
          <p data-slot="empty-description" className="m-0 text-sm text-ink-2">
            {description}
          </p>
        )}
      </div>
      {props.form === "filtered" && (
        <Button
          variant="outline"
          size="sm"
          onClick={(e) => {
            focusViewSearch(e.currentTarget as HTMLElement);
            props.onReset();
          }}
        >
          {resetLabel({ onlySearch: props.onlySearch ?? false })}
        </Button>
      )}
    </div>
  );
}
