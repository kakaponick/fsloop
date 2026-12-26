// The run page's fact list in `ux 9` order (rules/ui → Layout 3; surfaces/shell.md → LEADS): one lead row at the
// display step — «Ждёт вас» while something waits, else «Итог» for a closed run, else «Этап» — then the outcome rows
// the lead leaves (Этап, Активность, Юниты for an open run; nothing more for a closed one), then behind «Подробнее» the
// facts decided by least, the settings first. Every value is drawn from the card, so the rows stand before the run is
// read: no row of the header ever loads. A value a live change rewrites is one line, the whole of it in its title, so
// the header keeps its height (rules/ui → Strict 1). What waits holds one line under the lead — its first cause, then
// «ещё N · показать» — and opens on the operator's click into every cause whole, with links to its finding or unit.
// The words a new reader may not know are explained on the label that names them (ux 0; `ui` → Glossary): the
// liveness words on «Активность», the mode, «проход» and the mirror on «Настройки», the pass outcomes on «Проходы».
import { Fragment, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { LivenessValue } from "../../shared/liveness.ts";
import { countFindings, FIX_STATES, MAJOR_UP, type FindingFilter } from "../finding/facets.ts";
import { openFindings } from "../finding/open.ts";
import type { RunCard } from "../../shared/model.ts";
import { NOT_RECORDED } from "../../shared/states.ts";
import { duration, mskDateTime, mskTime } from "../../shared/text.ts";
import { ASK_LINE, Clamp, Dash, Dot, LinkButton, NotRecorded, RunningText, StatusDot, type Fact, type LeadFact } from "../ui/index.ts";
import { RING_ROOM } from "../ui/clamp.tsx";
import type { LoadedRun } from "../views/index.ts";
import { cn } from "@/lib/utils";
import { resolverFor, routerLink } from "./links.tsx";
import { AskInSession, InRunSession } from "./run-session.tsx";
import { SettingsParts } from "./settings.tsx";
import {
  commitsLine,
  dataFromText,
  launchesLine,
  leadText,
  LIVENESS_GLOSSARY,
  livenessShown,
  NO_COMMITS,
  PASSES_GLOSSARY,
  passesLine,
  runLead,
  settingsGlossary,
  settingsParts,
  SHOW,
  spendLine,
  stageLine,
  unitsLine,
  WAITS_ASK,
  WAITS_LABEL,
  waitsMoreText,
  type LeadRead,
  type RunLead,
  type SettingsKind,
  type WaitCause,
} from "./words.ts";

/** One line of a value, cut at the end, the whole of it in its title. `ring` — it holds a control, whose focus ring the
 * cut leaves whole. */
function One({ title, mono = false, ring = false, children }: { title?: string; mono?: boolean; ring?: boolean; children: ReactNode }) {
  return (
    <span title={title} className={cn("block truncate", mono && "font-mono text-xs", ring && RING_ROOM)}>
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

/** What waits under the lead, in Clamp's one-line form: the first cause leads the line, then what is asked and where
 * («решите в сессии прогона», the phrase copying the session's id: improve-6) at its own width, so a cut takes the
 * cause and never the ask (craft-1) — the whole in its title —, then «ещё N · показать» when more than one waits, so a cause that arrives live moves nothing (rules/ui
 * → Strict 1), or «показать» alone where the one cause is cut (p3 craft-1: Clamp notices the cut). The operator's
 * click or Enter opens every cause whole, as fsloop wrote it, its ids linked once the run is read, and the ask once
 * after them, in Clamp's capped region. The line says the first cause in its short form — a finding's id cut to its end,
 * or the why alone under a lead that names what it stopped —, and a cut id keeps «показать» (p3-assess craft-3). */
function Waits({ causes, asked, session, run }: { causes: WaitCause[]; asked: string; session: string | null; run: LoadedRun | null }) {
  // craft-1 · the first cause gives way and the ask keeps its width (`AskInSession`); every other cause is a line below
  // the clamp's one, until the operator opens it
  const resolve = run ? resolverFor(run) : undefined;
  const hidden = causes.length - 1;
  return (
    <Clamp lines={1} what={`«${WAITS_LABEL}»`} trigger={hidden > 0 ? waitsMoreText(hidden) : SHOW} hides={hidden > 0 || causes[0].opens}>
      {(open) => (
        <>
          <ul data-slot="waits" role="list" className={cn("m-0 list-none p-0", open && "flex flex-col gap-1")}>
            {causes.map((cause, i) => (
              <li
                key={`${cause.kind}-${i}`}
                data-slot="wait"
                data-kind={cause.kind}
                title={open ? undefined : i === 0 ? `${cause.text} · ${asked}` : cause.text}
                className={!open && i === 0 ? ASK_LINE : "break-words"}
              >
                {open ? <RunningText text={cause.text} measure={false} resolve={resolve} renderLink={routerLink} /> : i === 0 ? <AskInSession cause={cause.line ?? cause.text} ask={WAITS_ASK} session={session} /> : cause.text}
              </li>
            ))}
          </ul>
          {open && (
            <p data-slot="wait-ask" className="m-0 text-foreground">
              {WAITS_ASK}
              <InRunSession session={session} />
            </p>
          )}
        </>
      )}
    </Clamp>
  );
}

/** What a closed run left standing, as «Находки» filters it: major and above, still open or back again. */
const LEFT: FindingFilter = { severity: [MAJOR_UP], state: [...FIX_STATES, "open", "undecided"] };

/** What the run once read tells its lead: how many findings it left standing, and which that held its push are not
 * among them — closed since, of a lower severity, or no finding of the run (improve-1, design-4). */
function readForLead(run: LoadedRun, held: readonly string[]): LeadRead {
  const standing = (id: string) => run.findings.some((f) => f.id === id && countFindings([f], LEFT) > 0);
  return { left: countFindings(run.findings, LEFT), heldApart: held.filter((id) => !standing(id)) };
}

/** «осталось 14 находок major и выше»: opens «Находки» filtered to them, the count the view then shows (rules/ui →
 * Conventions 7). */
function LeftLink({ runKey, text }: { runKey: string; text: string }) {
  const navigate = useNavigate();
  return (
    <LinkButton className="text-sm" onClick={() => openFindings(runKey, LEFT, navigate)}>
      {text}
    </LinkButton>
  );
}

/** The lead's second line, one line cut at its end, the whole in its title: its parts joined by « · », an amber part
 * with its dot (verdict craft-2), what was left a link to it (shell craft-2), the settings that did not take a button to
 * their dialog (craft-21). */
function LeadLine({ lead, runKey, onSettings }: { lead: RunLead; runKey: string; onSettings?: (kind: SettingsKind) => void }) {
  return (
    <One ring title={lead.line.map((p) => p.title ?? p.text).join(" · ")}>
      {lead.line.map((p, i) => {
        const { opens } = p;
        return (
          <Fragment key={p.text}>
            {i > 0 && " · "}
            {p.left ? (
              <LeftLink runKey={runKey} text={p.text} />
            ) : p.tone ? (
              // inline, never a box of its own: a line too short cuts its words, not the whole part
              <span data-slot="lead-alert">
                <Dot tone={p.tone} className="mr-2" />
                {opens && onSettings ? (
                  <LinkButton className="text-sm" onClick={() => onSettings(opens)}>
                    {p.text}
                  </LinkButton>
                ) : (
                  p.text
                )}
              </span>
            ) : (
              p.text
            )}
          </Fragment>
        );
      })}
    </One>
  );
}

/** The settings the run page's «Настройки» row shows: the models the run's launches went on are said by «Модели
 * агентов» at the tab strip's end (`ux 2`); the sidebar row's title keeps them. */
const settingsOf = (card: RunCard): RunCard => ({ ...card, models: [] });

/** The settings in one muted row: «worktree · до 2 проходов · до 3 юнитов сразу». */
function Settings({ card }: { card: RunCard }) {
  const own = settingsOf(card);
  if (!settingsParts(own).length) return dash;
  return (
    <span data-slot="settings" className="block text-muted-foreground">
      <SettingsParts card={own} mono="font-mono text-xs" />
    </span>
  );
}

/** The settings' fact, its label explaining the words its row shows. */
function settingsFact(card: RunCard): Fact {
  const glossary = settingsGlossary(settingsOf(card));
  return { label: "Настройки", value: <Settings card={card} />, glossary: glossary.length ? glossary : undefined };
}

export interface RunFactsOptions {
  /** The run once read: its ids link, its launch count is the model's. */
  run?: LoadedRun | null;
  /** The connection is lost: `now` is the data's time. */
  lost?: boolean;
  /** Opens a settings dialog of the run; absent while the page shows neither. */
  onSettings?: (kind: SettingsKind) => void;
}

/** The run's lead, its outcome rows and the facts behind «Подробнее». «Подробнее» opens with the settings; the agents'
 * models and the run's critics are the page's own controls at the tab strip's end (run-page.tsx; craft-3), and a row
 * with no fact to show — no worktree, no session recorded — is left out (improve-7). */
export function runFacts(card: RunCard, now: number, { run = null, lost = false, onSettings }: RunFactsOptions = {}): { lead: LeadFact; facts: Fact[]; more: Fact[] } {
  const live = livenessShown(card, now, lost);
  const activity: Fact = { label: "Активность", outcome: true, glossary: LIVENESS_GLOSSARY, value: <Liveness live={live} lastWriteAt={card.lastWriteAt} now={now} /> };
  const folder: Fact = { label: "Папка прогона", value: <PathValue path={card.dir} /> };
  const l = runLead(card, now, run && card.closed ? readForLead(run, card.outcome?.held ?? []) : {});
  const lead: LeadFact = {
    label: l.label,
    // the value's words sit on its label's baseline, the dot centred beside them (`StatusDot`'s alignment)
    value: l.tone ? (
      <span className="inline-flex items-baseline gap-2">
        <Dot tone={l.tone} className="self-center" />
        {l.value}
      </span>
    ) : (
      l.value
    ),
    detail: l.causes ? <Waits causes={l.causes} asked={leadText(l)} session={card.sessions.at(-1) ?? null} run={run} /> : l.line.length ? <LeadLine lead={l} runKey={card.key} onSettings={onSettings} /> : null,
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
    // improve-7 · fixed when the run starts, so a row that comes only with its fact moves nothing live (Strict 1)
    ...(card.worktree ? [{ label: "Рабочая копия", value: text(card.worktree, true) }] : []),
    ...(card.sessions.length ? [{ label: "Сессии", value: text(card.sessions.join(", "), true) }] : []),
    folder,
  ];
  return { lead, facts, more };
}
