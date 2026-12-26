// The run model the server builds once from a run folder and the client shows (rules/ui → Conventions 3).
// A field the folder lacks is absent, never guessed (Conventions 4); raw ISO times travel here, formatting is
// shared/text.ts's.
import type { CriticsFact, RunCritics } from "./critics.ts";
import type { ModelsFact, RunModels } from "./models.ts";
import type { Decision, FindingStatus, Severity, UnitState, Verdict } from "./states.ts";
import type { Spend, SpendRow } from "./text.ts";

/** A file of the run folder that could not be read: it fails in its own place, the rest is served. */
export interface FileError {
  file: string;
  cause: string;
}

/** The `file` of the run folder's own failure — the live parse threw and no run.json stood behind it. The server
 * names it, the reading views look for it: one name on both sides (rules/ui → Conventions 3). */
export const RUN_FOLDER = "папка прогона";

/** The run's own final report, at the run folder's root: Finish writes it, no launch does. Its file name is its address
 * too — in `/api/report` and in «Отчёты». */
export const FINAL_REPORT = "report.md";

/** The run's tokens as summary.json counts them (fsl.mjs → summarize): its launches with the launches they started,
 * their first requests and continuations; the orchestrator's own, null when no transcript of it was found. */
export interface RunSpend {
  launches: Spend & { boot: number; continuations: number };
  orchestrator: Spend | null;
}

/** The tokens of the recorded launches with their children, by stage («p1-review») and by agent kind («критик»). */
export interface RunTokens {
  stage: SpendRow[];
  kind: SpendRow[];
}

/** A row of passes.md as fsl.mjs reads it: the findings the pass took into the next one, its outcome and why. */
export interface Pass {
  pass: number;
  taken: number;
  /** As written: «next», «converged», «cap» (shared/states.ts → PASS_OUTCOME). */
  outcome: string;
  why: string;
}

export interface UserVerdict {
  verdict: Verdict;
  note: string | null;
  at: string | null;
}

/** A line as written to human.jsonl: a verdict, or `verdict: null` — the cleared form, which ends the verdict before
 * it with no note (rules/ui → Conventions 6: pressing the pressed verdict clears it). The server writes it, the client
 * reads it back (code-3). */
export type WrittenVerdict = Omit<UserVerdict, "verdict"> & { verdict: Verdict | null };

/** A finding's text, split once: the rule it cites, what the critic saw, the fix with its command, the
 * operator's question it closes. A line with no split keeps its whole text in `observation`; `rule` and
 * `observation` are never the same string. */
export interface FindingText {
  rule: string | null;
  observation: string | null;
  /** The verb after `/impeccable`, when the fix names one. */
  fixCommand: string | null;
  fix: string | null;
  question: string | null;
  /** The first whole sentence, for a row. */
  summary: string;
}

export type FindingSource = "critic" | "candidate" | "open" | "own";

export interface Finding extends FindingText {
  id: string;
  local: string;
  launch: string | null;
  /** The compact launch name: «craft · notifications», «u2 · исполнитель», «прогон». */
  launchName: string;
  stage: string;
  pass: number | null;
  source: FindingSource;
  lens: string | null;
  severity: Exclude<Severity, "none"> | null;
  confidence: string | null;
  cause: string | null;
  location: string | null;
  /** The line as the report wrote it. */
  raw: string | null;
  evidence: string | null;
  surface: string | null;
  decision: Exclude<Decision, "none"> | null;
  ref: string | null;
  refKind: string | null;
  why: string | null;
  status: FindingStatus;
  effectiveStatus: FindingStatus;
  /** The unit that fixes it, by fsl.mjs's status. */
  unit: string | null;
  /** Every unit whose brief closes it, plus the decision's unit ref. */
  units: string[];
  /** File names under shots/ the finding cites, every pass. */
  frames: string[];
  /** The user's latest verdict; its history in `verdicts`. */
  verdict: UserVerdict | null;
  verdicts: UserVerdict[];
  journal: string[];
  duplicateOf: string | null;
  repeatedBy: string | null;
}

export interface Unit {
  id: string;
  pass: number;
  state: UnitState;
  /** The state as units.md wrote it, when it is not one fsloopUI knows. */
  stateText: string | null;
  sha: string | null;
  commits: string[];
  blockedWhy: string | null;
  tree: string | null;
  title: string;
  brief: string | null;
  kind: string | null;
  blockedBy: string[];
  closes: string[];
  launches: string[];
  /** The running launch's start, else the last check's end; absent when neither is recorded. */
  since?: string;
  /** Every line of the unit's check logs (units/<id>/*.log.lines — verify, land, debug), by log, in order. */
  checks?: UnitCheck[];
}

/** One line of a unit's check log, as fsl.mjs reads it; a line it cannot read keeps only `file` and `line`. */
export interface UnitCheck {
  /** The log's file under the unit's folder: «verify.log.lines». */
  file: string;
  n: number | null;
  label: string | null;
  exit: number | null;
  /** What the line says after its exit code: «31 s — 2 failed». */
  line: string | null;
  seconds?: number | null;
  startedAt?: string | null;
  endedAt?: string | null;
}

/** The launches an agent started itself, and their tokens. */
export interface ChildLaunches {
  launches: number;
  input: number;
  output: number;
  cacheWrite: number;
  cacheRead: number;
  /** Each one's model, in the order they started; absent when launches.md has no `children models` column. */
  models?: string[];
}

export interface ReportSection {
  value: string;
  items: string[];
}

export interface UnparsedLine {
  id: string;
  section: string;
  line: number;
  text: string;
}

export interface Launch {
  id: string;
  stage: string;
  agent: string | null;
  description: string | null;
  name: string;
  kind: string;
  model: string | null;
  unit: string | null;
  startedAt: string | null;
  endedAt: string | null;
  seconds: number | null;
  spend: Spend | null;
  /** The tokens of the launch's first request; absent when launches.md has no boot column. */
  boot?: number;
  /** The launches it started itself; absent when launches.md has no children columns. */
  children?: ChildLaunches;
  /** The agent's id; absent when the row names none. */
  agentId?: string;
  transcript: string | null;
  report: string | null;
  reportMissing: boolean;
  /** The report's sections but FINDINGS (and an implementer's OPEN): LENS, AUDIT, CONVENTIONS, UNVERIFIED … */
  sections: Record<string, ReportSection>;
  unparsed: UnparsedLine[];
  /** Its VERDICT lines as fsl.mjs's own grammar reads them (`parseVerdict`); a line it cannot read is in `unparsed`. */
  verdicts: LaunchVerdict[];
  findings: string[];
}

/** A verdict critic's line on one finding: «<id> resolved — …». */
export interface LaunchVerdict {
  id: string;
  result: VerdictResult;
}

export type VerdictResult = "resolved" | "partial" | "unresolved";

export interface RunningLaunch {
  agentId: string;
  description: string | null;
  agent: string | null;
  name: string;
  startedAt: string | null;
  lastAt: string | null;
}

export interface SurfaceScore {
  stage: string;
  launch: string;
  audit: number | null;
  auditMax: number | null;
  critique: number | null;
  critiqueMax: number | null;
}

/** A scale's floor the run set itself: «audit ≥ 18/20» → { min: 18, max: 20 }. */
export interface BarScale {
  min: number;
  max: number;
}

/** The craft bar the run records on common.md's `Bar:` line, both scales read; null when it records none. */
export interface RunBar {
  audit: BarScale;
  critique: BarScale;
}

export interface Surface {
  key: string;
  label: string;
  scores: SurfaceScore[];
  frames: string[];
  findings: number;
}

export interface Convention {
  n: number;
  text: string;
  pattern: string | null;
  solution: string | null;
  example: string | null;
  rule: string | null;
  launch: string;
  stage: string;
}

export interface JournalRef {
  id: string;
  kind: string | null;
  /** False when the id names something the run folder does not hold («не найден»). */
  found: boolean;
}

export interface JournalEntry {
  n: string;
  stage: string;
  question: string;
  decision: string;
  why: string;
  refs: JournalRef[];
}

export interface Gate {
  at: string;
  problems: string[];
}

export interface Now {
  stage: string | null;
  step: string | null;
  since: string | null;
  running: number;
  redGate: Gate | null;
}

export interface Outcome {
  pushed: boolean;
  goalMet: boolean | null;
  held: string[];
  /** Why a goal was not met, in the run's own words (outcome.goal.line), present only when the record says it. */
  why?: string;
  /** The production check after the push, present only when the record holds one: its verdict as fsl.mjs records it —
   * ok, degraded or failed — and its one line as written, null when the check gave none. */
  deploy?: { verdict: string; line: string | null };
}

export interface Stage {
  stage: string;
  green: boolean | null;
  at: string | null;
  startedAt: string | null;
  problems: string[];
}

export interface Session {
  id: string;
  transcript: string | null;
}

export interface Run {
  id: string;
  dir: string;
  /** Whether fsl.mjs has written run.json: without it nothing about the run's state is shown. */
  recorded: boolean;
  /** Where the model came from: a live parse of the folder, or run.json when the live parse failed or the run is closed. */
  source: "live" | "record";
  /** run.json's own `version` (its format), as fsl.mjs wrote it; null without a record. */
  recordVersion: number | null;
  goal: string | null;
  mode: string | null;
  N: number | null;
  K: number | null;
  mirror: boolean | null;
  start: string | null;
  worktree: string | null;
  sessions: Session[];
  startedAt: string | null;
  updatedAt: string | null;
  closed: boolean | null;
  now: Now | null;
  outcome: Outcome | null;
  stages: Stage[];
  units: Unit[];
  launches: Launch[];
  running: RunningLaunch[];
  /** Every launch of the run — the recorded and the running — counted once here (rules/ui → Conventions 3): the
   * «Отчёты» tab, its «Агент» filter and its status bar list this many. */
  launchCount: number;
  /** When the run's final report (`FINAL_REPORT`) was last written; absent while the folder holds none. It is no launch:
   * `launchCount` leaves it out. */
  finalReport?: string;
  /** Null when the record holds no spend to count. */
  spend: RunSpend | null;
  tokens: RunTokens;
  passes: Pass[];
  commits: number | null;
  findings: Finding[];
  surfaces: Surface[];
  /** The craft bar the run set itself: its scores are judged against it, or against impeccable's band without one. */
  bar: RunBar | null;
  conventions: Convention[];
  journal: JournalEntry[];
  frames: string[];
  errors: FileError[];
  /** Each agent role's model in this run: the operator's choice from models.json, the default, the launches by model
   * (surfaces/models.md → CONTRACT). */
  models: RunModels;
  /** Each critic launch of the run by stage, and the craft critic's Assessments A and B: the operator's choice from
   * critics.json, the locks from run.json, the launches so far (surfaces/critics.md → CONTRACT). */
  critics: RunCritics;
}

/** A run as the server serves it: the model, its key, its project and the store's version of it — a counter that
 * rises with each re-read, not run.json's `recordVersion`. */
export type ServedRun = Run & { key: string; project: string; version: number };

/** A run as the server lists it: the run's key and project, its model, its last write. */
export interface RunCard {
  key: string;
  project: string;
  id: string;
  recorded: boolean;
  /** The goal's first lines, at most 300 characters, its line breaks kept; the whole goal is in the run model. */
  goal: string | null;
  /** The whole goal for the sidebar's search alone, where `goal` is cut: its words, each once, in lower case; null
   * where `goal` holds it whole. */
  goalWords?: string | null;
  mode: string | null;
  N: number | null;
  K: number | null;
  models: string[];
  mirror: boolean | null;
  sessions: string[];
  stage: string | null;
  /** The stage's full words; «прогон закрыт» for a closed run, «не записано» without a record. */
  stageLabel: string;
  step: string | null;
  since: string | null;
  closed: boolean | null;
  outcome: Outcome | null;
  /** A closed run whose goal was not met: why, in the run's own words (run.json → outcome.goal.line); absent or null
   * when the record does not say (shell craft-2). */
  goalWhy?: string | null;
  /** A closed run: how many findings it left standing, critical and major, as «Находки» filters them
   * (shared/left.ts) — so the run page's lead is whole before the run is read (craft-3); null for any other run. */
  left?: number | null;
  /** The findings that held a closed run's push and are not among those left; null for any other run. */
  heldApart?: string[] | null;
  units: Partial<Record<UnitState, number>>;
  unitsTotal: number;
  blocked: { id: string; why: string | null }[];
  launches: number;
  running: number;
  /** Each running launch's last write — its transcript's time — by agent id, as the last tick saw it. It moves with
   * every write of the launch, so it travels here and the model's `running[].lastAt` is read from it (improve-17). */
  runningLastAt: Record<string, string | null>;
  /** The run model's `launchCount`: the recorded and the running, counted once (rules/ui → Conventions 3). */
  launchCount: number;
  /** The run's tokens, for «Подробнее» before the run is read. */
  spend: RunSpend | null;
  /** The finished passes, the run model's own (`Run.passes`): «Подробнее» → «Проходы» stands before the run is read. */
  passes: Pass[];
  commits: number | null;
  redGate: Gate | null;
  startedAt: string | null;
  updatedAt: string | null;
  lastWriteAt: string | null;
  errors: number;
  /** The run page's «Модели агентов» row: the roles chosen off their default, the roles not on their choice, a
   * models.json that cannot be read — so the row stands before the run is read. */
  agentModels: ModelsFact;
  /** The run page's «Критики» row: the settings off their default, those a launch contradicted, a critics.json that
   * cannot be read — so the row stands before the run is read. */
  critics: CriticsFact;
  /** The run folder, the worktree and run.json's version: the run page's «Подробнее», drawn before the run is read. */
  dir: string;
  worktree: string | null;
  version: number | null;
}
