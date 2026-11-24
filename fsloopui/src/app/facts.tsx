// The run page's fact list in `ux 9` order (rules/ui → Layout 3; surfaces/shell.md → LEADS): one lead row at the
// display step — «Ждёт вас» while something waits, else «Итог» for a closed run, else «Этап» — then the outcome rows
// the lead leaves (Этап, Активность, Юниты for an open run; nothing more for a closed one), then behind «Подробнее» the
// facts decided by least, the settings first. Every value is drawn from the card, so the rows stand before the run is
// read: no row of the header ever loads. A value a live change rewrites is one line, the whole of it in its title, so
// the header keeps its height (rules/ui → Strict 1). What waits holds one line under the lead — its first cause, then
// «ещё N · показать» — and opens on the operator's click into every cause whole, with links to its finding or unit.
// The words a new reader may not know are explained on the label that names them (ux 0; `ui` → Glossary): the
// liveness words on «Активность», the mode, «проход» and the mirror on «Настройки», the pass outcomes on «Проходы».
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { LIVENESS, type LivenessValue } from "../../shared/liveness.ts";
import type { RunCard } from "../../shared/model.ts";
import { NOT_RECORDED } from "../../shared/states.ts";
import { duration, mskDateTime, mskTime } from "../../shared/text.ts";
import { COLLAPSE, CONTROL_FOCUS, Dash, Dot, glossaryFrom, LinkButton, NotRecorded, RunningText, StatusDot, type Fact, type LeadFact } from "../ui/index.ts";
import type { LoadedRun } from "../views/index.ts";
import { cn } from "@/lib/utils";
import { resolverFor, routerLink } from "./links.tsx";
import { SettingsFact } from "./agent-settings.tsx";
import { CriticsDialog } from "./critics-dialog.tsx";
import { ModelsDialog } from "./models-dialog.tsx";
import { SettingsParts } from "./settings.tsx";
import {
  commitsLine,
  dataFromText,
  CRITICS_LABEL,
  criticsRow,
  launchesLine,
  LIVENESS_TERMS,
  livenessShown,
  MODELS_EDIT,
  MODELS_LABEL,
  MODELS_SHOW,
  modelsRow,
  NO_COMMITS,
  PASSES_GLOSSARY,
  passesLine,
  runLead,
  settingsGlossary,
  settingsParts,
  spendLine,
  stageLine,
  unitsLine,
  waitsMoreText,
  type WaitCause,
} from "./words.ts";

/** One line of a value, cut at the end, the whole of it in its title. */
function One({ title, mono = false, children }: { title?: string; mono?: boolean; children: ReactNode }) {
  return (
    <span title={title} className={cn("block truncate", mono && "font-mono text-xs")}>
      {children}
    </span>
  );
}

const text = (s: string, mono = false, title = s) => (
  <One title={title} mono={mono}>
    {s}
  </One>
);
/** A path's two ends: its last two parts with the separator before them — a run folder's `\runs\<id>`, the part that
 * names it — and what comes before; either separator. A path of one part is all end. */
export function pathEnds(path: string): [head: string, tail: string] {
  const last = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  const cut = Math.max(path.lastIndexOf("/", last - 1), path.lastIndexOf("\\", last - 1));
  return cut > 0 ? [path.slice(0, cut), path.slice(cut)] : ["", path];
}

/** A path on one line, cut in its middle (p3-verdict craft-5; `ux 2`): its end stands whole, what comes before gives
 * way with «…», the whole path in its title. */
function PathValue({ path }: { path: string }) {
  const [head, tail] = pathEnds(path);
  return (
    <One title={path} mono>
      <span data-slot="path" className="flex min-w-0">
        <span className="min-w-0 truncate">{head}</span>
        <span className="shrink-0 whitespace-nowrap">{tail}</span>
      </span>
    </One>
  );
}

const notRecorded = (
  <One>
    <NotRecorded />
  </One>
);
const dash = (
  <One>
    <Dash />
  </One>
);

const LIVENESS_GLOSSARY = glossaryFrom(LIVENESS, LIVENESS_TERMS);

/** «работает · последняя запись 19:40 МСК»; while the connection is lost, «данные от 19:41 МСК» on a neutral dot —
 * nothing past the data's time is claimed. */
function Liveness({ live, lastWriteAt, now }: { live: LivenessValue & { lost: boolean }; lastWriteAt: string | null; now: number }) {
  const lastWrite = lastWriteAt ? `последняя запись ${mskTime(lastWriteAt, now)}` : null;
  const word = live.lost ? dataFromText(now, now) : live.label;
  return (
    <One title={[word, lastWrite].filter(Boolean).join(" · ")}>
      <StatusDot state={{ tone: live.tone, label: word }} detail={[lastWrite]} truncate />
    </One>
  );
}

/** What waits under the lead: one fixed 20 px line — the first cause, cut at its end and whole in its title, then
 * «ещё N · показать» (or «показать» when that one cause is cut) — so a cause that arrives live moves nothing (rules/ui
 * → Strict 1). The operator's click opens every cause whole, as fsloop wrote it, its ids linked once the run is read,
 * in a box of at most six lines that scrolls inside, focus on it; «свернуть» folds it back, focus on the count. */
function Waits({ causes, run }: { causes: WaitCause[]; run: LoadedRun | null }) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const first = useRef<HTMLSpanElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const toggled = useRef(false);

  useLayoutEffect(() => {
    const el = first.current;
    if (!el || open) return;
    const measure = () => setCut(el.scrollWidth > el.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, causes]);

  useEffect(() => {
    if (!toggled.current) return;
    (open ? list : more).current?.focus({ preventScroll: true });
  }, [open]);

  const toggle = (next: boolean) => {
    toggled.current = true;
    setOpen(next);
  };
  const resolve = run ? resolverFor(run) : undefined;
  const hidden = causes.length - 1;

  if (!open)
    return (
      <div data-slot="waits-box" className="flex h-5 min-w-0 items-baseline gap-2">
        <span ref={first} data-slot="wait" title={causes[0].text} className="min-w-0 truncate">
          {causes[0].text}
        </span>
        {(hidden > 0 || cut) && (
          <LinkButton ref={more} className="shrink-0 text-sm text-ink-2" aria-expanded="false" onClick={() => toggle(true)}>
            {hidden > 0 ? waitsMoreText(hidden) : SHOW}
          </LinkButton>
        )}
      </div>
    );
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <ul ref={list} data-slot="waits" role="list" tabIndex={-1} className={cn("m-0 flex max-h-[6lh] w-full list-none flex-col gap-1 overflow-y-auto rounded-sm p-0 [scrollbar-gutter:stable]", CONTROL_FOCUS)}>
        {causes.map((cause, i) => (
          <li key={`${cause.kind}-${i}`} data-slot="wait" data-kind={cause.kind}>
            <RunningText text={cause.text} measure={false} resolve={resolve} renderLink={routerLink} className="text-sm" />
          </li>
        ))}
      </ul>
      <LinkButton className="text-sm text-ink-2" aria-expanded="true" aria-label="Свернуть «Ждёт вас»" onClick={() => toggle(false)}>
        {COLLAPSE}
      </LinkButton>
    </div>
  );
}

const SHOW = "показать";

/** The settings in one muted row: «worktree · до 2 проходов · до 3 юнитов сразу». The models the run's launches went on
 * are the next row's, «Модели агентов» (`ux 2`); the sidebar's row keeps them. */
function Settings({ card }: { card: RunCard }) {
  const own = { ...card, models: [] };
  if (!settingsParts(own).length) return dash;
  return (
    <span data-slot="settings" className="block text-muted-foreground">
      <SettingsParts card={own} mono="font-mono text-xs" />
    </span>
  );
}

/** «Модели агентов» (surfaces/models.md → BLOCKS «Header row»): what the run's roles are on — «все по умолчанию», the
 * roles chosen off their default, or the amber roles not on their choice; a models.json that cannot be read fails in
 * its place — then « · » and the dialog's own control: «изменить» on an open run, «показать» where nothing changes.
 * One line from the card, so it stands before the run is read; the control keeps its place at the line's end. */
function Models({ card, run, now }: { card: RunCard; run: LoadedRun | null; now: number }) {
  const fact = card.agentModels;
  const writable = !card.closed && !fact.error;
  return <SettingsFact slot="models-fact" file="models.json" error={fact.error} summary={modelsRow(fact)} dialog={<ModelsDialog run={run} now={now} trigger={<LinkButton className="shrink-0 text-sm">{writable ? MODELS_EDIT : MODELS_SHOW}</LinkButton>} />} />;
}

/** «Критики» (surfaces/critics.md → ENTRY, LEADS): the sibling row of «Модели агентов» — «все по умолчанию», the
 * settings off their default, or the amber ones a launch contradicted; a critics.json that cannot be read fails in its
 * place — then the dialog's own control. */
function Critics({ card, run, now }: { card: RunCard; run: LoadedRun | null; now: number }) {
  const fact = card.critics;
  const writable = !card.closed && !fact.error;
  return <SettingsFact slot="critics-fact" file="critics.json" error={fact.error} summary={criticsRow(fact)} dialog={<CriticsDialog run={run} now={now} trigger={<LinkButton className="shrink-0 text-sm">{writable ? MODELS_EDIT : MODELS_SHOW}</LinkButton>} />} />;
}

/** The settings' fact, its label explaining the words its row shows. */
function settingsFact(card: RunCard): Fact {
  const glossary = settingsGlossary({ ...card, models: [] });
  return { label: "Настройки", value: <Settings card={card} />, glossary: glossary.length ? glossary : undefined };
}

export interface RunFactsOptions {
  /** The run once read: its ids link, its launch count is the model's. */
  run?: LoadedRun | null;
  /** The connection is lost: `now` is the data's time. */
  lost?: boolean;
}

/** The run's lead, its outcome rows and the facts behind «Подробнее». «Подробнее» opens with the settings, and right
 * after them the agents' models and the run's critics. */
export function runFacts(card: RunCard, now: number, { run = null, lost = false }: RunFactsOptions = {}): { lead: LeadFact; facts: Fact[]; more: Fact[] } {
  const live = livenessShown(card, now, lost);
  const activity: Fact = { label: "Активность", outcome: true, glossary: LIVENESS_GLOSSARY, value: <Liveness live={live} lastWriteAt={card.lastWriteAt} now={now} /> };
  const folder: Fact = { label: "Папка прогона", value: <PathValue path={card.dir} /> };
  const l = runLead(card, now);
  const lead: LeadFact = {
    label: l.label,
    value: l.tone ? (
      <span className="inline-flex items-center gap-2">
        <Dot tone={l.tone} />
        {l.value}
      </span>
    ) : (
      l.value
    ),
    detail: l.causes ? <Waits causes={l.causes} run={run} /> : l.detail && <One title={l.detail}>{l.detail}</One>,
  };

  if (!card.recorded) return { lead, facts: [activity], more: [...(card.mode ? [settingsFact(card)] : []), folder] };

  const units: Fact = { label: "Юниты", outcome: true, value: text(unitsLine(card.units, card.unitsTotal)) };
  const facts: Fact[] = card.closed ? [] : [...(l.causes ? [{ label: "Этап", outcome: true, value: text(stageLine(card, now)) }] : []), activity, units];
  const end = card.closed ? card.updatedAt : null;
  const spend = spendLine(card.spend);
  // The card carries the finished passes, so the row never waits for the run (p2-verdict craft-7).
  const passes = passesLine(card.passes);
  const commits = commitsLine(card);
  const more: Fact[] = [
    settingsFact(card),
    { label: MODELS_LABEL, value: <Models card={card} run={run} now={now} /> },
    { label: CRITICS_LABEL, value: <Critics card={card} run={run} now={now} /> },
    {
      label: "Начат",
      value: card.startedAt ? (
        <One title={mskDateTime(card.startedAt)}>
          <span className="tabular-nums">{mskTime(card.startedAt, now)}</span>
        </One>
      ) : (
        notRecorded
      ),
    },
    { label: "Длительность", value: card.startedAt ? text(duration((end ? Date.parse(end) : now) - Date.parse(card.startedAt))) : notRecorded },
    { label: "Запуски агентов", value: text(launchesLine(run?.launchCount ?? card.launchCount, card.running)) },
    // p1-decompose-u3-shape cand-2 · what the run spent, agents and orchestrator together, the split in the title.
    { label: "Токены", value: spend ? text(spend.text, false, spend.title) : notRecorded },
    // p1-decompose-design-check cand-1 · the finished passes, a row only where the run has passes (N), from the card.
    ...(card.N ? [{ label: "Проходы", glossary: PASSES_GLOSSARY, value: text(passes.text, false, passes.title) }] : []),
    // improve-11 (1), design-7 · never «0 коммитов» beside committed units: the record lacks them, and says so.
    {
      label: "Коммиты",
      value: commits.recorded ? (
        text(commits.text)
      ) : (
        <One title={commits.text}>
          <NotRecorded cause={commits.text === NOT_RECORDED ? undefined : NO_COMMITS} />
        </One>
      ),
    },
    { label: "Зеркало .spike", value: card.mirror === null ? notRecorded : text(card.mirror ? "да" : "нет") },
    { label: "Рабочая копия", value: card.worktree ? text(card.worktree, true) : dash },
    { label: "Сессии", value: card.sessions.length ? text(card.sessions.join(", "), true) : dash },
    folder,
    { label: "Версия run.json", value: card.version === null ? notRecorded : text(String(card.version)) },
  ];
  return { lead, facts, more };
}
