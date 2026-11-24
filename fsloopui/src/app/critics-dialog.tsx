// «Критики прогона» (surfaces/critics.md → CHOSEN O1): the sibling of «Модели агентов», built from the parts the two
// share (agent-settings.tsx). Every critic launch the run makes, by stage in the run's order — each with its default,
// the operator's own choice after the pencil square, «обязателен» where a gate needs it, «не запускается» where it never
// runs here — and last how the design critic runs its Assessments A and B. Nothing is folded (ui → Glossary: a setting
// stays in view); the stage headings stick in the dialog's scroller. A choice saves at once and says from which stage
// it acts; a closed run and a critics.json that cannot be read show the same rows read-only.
import { useId, useState, type ReactElement, type ReactNode } from "react";
import {
  A_REQUIRED,
  abChanged,
  ASSESSMENTS,
  LENSES,
  lockText,
  neverText,
  passOf,
  STAGES,
  stageOf,
  type AssessmentChoice,
  type AssessmentKey,
  type AssessmentRow,
  type LensChoice,
  type LensKey,
  type LensRow,
  type Mode,
} from "../../shared/critics.ts";
import type { ServedRun } from "../../shared/model.ts";
import { after, MODEL_WORDS, type ModelWord } from "../../shared/models.ts";
import { useApi, type CriticsBody } from "@/api";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS, CountSelect, GROUP_HEADING, GroupHeading, Hint, type CountOption } from "../ui/index.ts";
import { launchLine, Own, SettingList, SettingRow, SettingsDialog, settingsHeight, SettingsLoading, SettingValue, textLine, useSettingsSave, type Line } from "./agent-settings.tsx";
import {
  AB_GROUP,
  AB_PENDING,
  abMissed,
  abSpend,
  criticRunning,
  CRITICS_CLOSED,
  CRITICS_DESCRIPTION,
  CRITICS_SAVE_FAILED,
  CRITICS_TITLE,
  criticsFailedCause,
  criticsUnread,
  DEFAULT_MODEL,
  INLINE_HINT,
  INLINE_LINE,
  inlineModel,
  LENS_CONSEQUENCE,
  LENS_NEVER,
  LENS_OFF,
  LENS_RUN,
  lensLaunches,
  lockedLine,
  lockHint,
  MODE_LABEL,
  MODE_WORD,
  MODEL_LABEL,
  neverHint,
  offMissed,
  offSince,
  RESET_ALL_CRITICS_BLOCKED,
  sinceLaunch,
} from "./words.ts";

/** One width per control at its widest form, so a change moves nothing (Strict 1): a lens's «не запускается» and its
 * own «■ не запускать», the assessment's «Запуск: в контексте критика» and «Модель: модель критика · opus». */
const LENS_BOX = "w-36 justify-between";
const MODE_BOX = "w-60 justify-between";
const MODEL_BOX = "w-44 justify-between";
const DEFAULT = "default";

type Change = false | null | { mode: Mode | null; model: ModelWord | null };
type Choice = LensChoice | AssessmentChoice;
const isAssessment = (key: string): key is AssessmentKey => ASSESSMENTS.some((a) => a.key === key);

const text = textLine;
/** An assessment's value after its field's label: two selects share the row, so each keeps «Запуск:» / «Модель:» in
 * view, and its name is the row's word, then this (code-53). */
const labelled = (label: string, value: ReactNode) => (
  <>
    <span className="mr-1.5 text-muted-foreground">{label}:</span>
    {value}
  </>
);
/** The rows before the run is read: every lens, and the assessments with their line across, under the six stage
 * headings and the A/B heading with its fact, the list ruled below. */
const LOADING_HEIGHT = settingsHeight({ rows: LENSES.length, acrossRows: ASSESSMENTS.length, headings: STAGES.length, factHeadings: 1, borders: 1 });

/** A lens's second line: at rest its launches, or why it is fixed; after a change from which stage it acts, a critic
 * still running on the old setup; once applied the stage or the launch; the mismatch. */
function lensLine(row: LensRow, choice: LensChoice | null, local: boolean, run: ServedRun, now: number, onLeave: () => void): Line {
  const stage = stageOf(row.stage);
  const off = choice?.run === false;
  if (row.locked && !off) return text("rest", lockedLine(stage.every, row.launches));
  if (!choice || row.never) return text("rest", lensLaunches(row.launches));
  if (!local && off && row.missed) return launchLine("missed", run, row.missed, offMissed(passOf(row.missed.stage)), onLeave);
  if (!local && off && row.applied?.kind === "stage") return text("changed", offSince(stage.from, passOf(row.applied.stage), row.applied.at, now));
  if (!local && !off && row.applied?.kind === "launch") return launchLine("changed", run, row.applied, sinceLaunch(row.applied.startedAt, now), onLeave);
  const before = row.running.filter((r) => !after(r, choice.at)).length;
  return text("changed", [off ? `${stage.next} — ${LENS_CONSEQUENCE[row.key]}` : stage.next, before ? criticRunning(stage.word, row.word, before) : null].filter(Boolean).join(" · "));
}

function LensRowView({ row, choice, local, run, now, writable, onChoose, onLeave }: { row: LensRow; choice: LensChoice | null; local: boolean; run: ServedRun; now: number; writable: boolean; onChoose: (run: false | null) => void; onLeave: () => void }) {
  const wordId = useId();
  const off = choice?.run === false;
  const value = row.never ? LENS_NEVER : off ? <Own>{LENS_OFF}</Own> : LENS_RUN;
  const blocked = row.locked ? lockHint(lockText(row.locked)) : row.never ? neverHint(neverText(row.never, row.stage), row.never === "stage-passed") : undefined;
  const options: CountOption[] = [
    { value: DEFAULT, label: DEFAULT_MODEL, detail: LENS_RUN, count: row.launches },
    { value: "off", label: LENS_OFF, count: row.skipped },
  ];
  const line = lensLine(row, choice, local, run, now, onLeave);
  return (
    <SettingRow setting={row.key} word={row.word} wordId={wordId} id={row.lens} line={line.body} title={line.title} ink={line.ink} missed={line.ink === "missed"}>
      {writable ? (
        <CountSelect label={row.word} labelledBy={wordId} display={value} blocked={blocked} value={off ? "off" : DEFAULT} options={options} onValueChange={(next) => onChoose(next === "off" ? false : null)} className={LENS_BOX} />
      ) : (
        <SettingValue className={LENS_BOX}>{value}</SettingValue>
      )}
    </SettingRow>
  );
}

/** An assessment's second line: at rest what it is; in context, what that costs; after a change from which launch it
 * acts; the mismatch the recorded sub-agents show. */
function abLine(row: AssessmentRow, what: string, choice: AssessmentChoice | null, local: boolean, run: ServedRun, now: number, onLeave: () => void): Line {
  if (!choice || (!local && !abChanged(choice))) return text("rest", what);
  if (!local && row.missed) return launchLine("missed", run, row.missed, abMissed(row.missed), onLeave);
  if (choice.mode === "inline") return text("changed", INLINE_LINE);
  if (!local && row.applied) return launchLine("changed", run, row.applied, sinceLaunch(row.applied.startedAt, now), onLeave);
  return text("changed", AB_PENDING);
}

function AssessmentRowView({
  row,
  choice,
  local,
  run,
  now,
  writable,
  abDefault,
  criticModel,
  onChoose,
  onLeave,
}: {
  row: AssessmentRow;
  choice: AssessmentChoice | null;
  local: boolean;
  run: ServedRun;
  now: number;
  writable: boolean;
  abDefault: ModelWord | null;
  criticModel: ModelWord | null;
  onChoose: (change: { mode: Mode | null; model: ModelWord | null }) => void;
  onLeave: () => void;
}) {
  const wordId = useId();
  const { word, what } = ASSESSMENTS.find((a) => a.key === row.key) as (typeof ASSESSMENTS)[number];
  const mode = choice?.mode ?? null;
  const model = choice?.model ?? null;
  const modeValue = labelled(MODE_LABEL, mode ? <Own>{MODE_WORD[mode]}</Own> : MODE_WORD.isolated);
  const modeOptions: CountOption[] = [
    { value: DEFAULT, label: DEFAULT_MODEL, detail: MODE_WORD.isolated },
    { value: "inline", label: MODE_WORD.inline },
    { value: "off", label: LENS_OFF, ...(row.key === "A" ? { disabled: A_REQUIRED } : {}) },
  ];
  const modelOptions: CountOption[] = [{ value: DEFAULT, label: DEFAULT_MODEL, detail: abDefault ?? undefined }, ...MODEL_WORDS.map((w) => ({ value: w, label: w }))];
  const modelValue = labelled(MODEL_LABEL, model ? <Own>{model}</Own> : (abDefault ?? DEFAULT_MODEL));
  const line = abLine(row, what, choice, local, run, now, onLeave);

  let modelBox: ReactNode;
  if (mode === "inline")
    modelBox = (
      <SettingValue className={MODEL_BOX}>
        <Hint label={INLINE_HINT}>
          <span tabIndex={0} className={cn("truncate rounded-sm", CONTROL_FOCUS)}>
            {inlineModel(criticModel)}
          </span>
        </Hint>
      </SettingValue>
    );
  else if (mode === "off") modelBox = <SettingValue className={MODEL_BOX}>—</SettingValue>;
  else if (writable)
    modelBox = <CountSelect label={MODEL_LABEL} labelledBy={wordId} display={modelValue} value={model ?? DEFAULT} options={modelOptions} onValueChange={(next) => onChoose({ mode, model: next === DEFAULT ? null : (next as ModelWord) })} className={MODEL_BOX} />;
  else modelBox = <SettingValue className={MODEL_BOX}>{modelValue}</SettingValue>;

  return (
    // the word names the assessment, so line 2 takes no id; two selects leave it room only across the row (craft-7)
    <SettingRow setting={row.key} word={word} wordId={wordId} line={line.body} title={line.title} ink={line.ink} missed={line.ink === "missed"} across>
      {writable ? (
        <CountSelect label={MODE_LABEL} labelledBy={wordId} display={modeValue} value={mode ?? DEFAULT} options={modeOptions} onValueChange={(next) => onChoose({ mode: next === DEFAULT ? null : (next as Mode), model })} className={MODE_BOX} />
      ) : (
        <SettingValue className={MODE_BOX}>{modeValue}</SettingValue>
      )}
      {modelBox}
    </SettingRow>
  );
}

export interface CriticsDialogProps {
  /** The run as read; the rows wait for it, the trigger does not. */
  run: ServedRun | null;
  now: number;
  /** The row's «изменить» / «показать»: it opens the dialog and takes focus back on close. */
  trigger: ReactElement;
}

export function CriticsDialog({ run, now, trigger }: CriticsDialogProps) {
  const api = useApi();
  const [open, setOpen] = useState(false);
  const writable = Boolean(run && !run.closed && !run.critics.error);
  const critics = run?.critics;
  const { save, shown } = useSettingsSave<Change, Choice>({
    saved: Object.fromEntries([...(critics?.lenses ?? []), ...(critics?.assessments ?? [])].map((row) => [row.key, row.choice])),
    choiceOf: (key, change, at) => (isAssessment(key) ? { ...(change as { mode: Mode | null; model: ModelWord | null }), at } : { run: change as false | null, at }),
    write: async (changes) => {
      const body: CriticsBody = { run: run?.key ?? "" };
      for (const [key, change] of Object.entries(changes)) {
        if (isAssessment(key)) body.assessments = { ...body.assessments, [key]: change as { mode: Mode | null; model: ModelWord | null } };
        else body.lenses = { ...body.lenses, [key as LensKey]: change as false | null };
      }
      const saved = await api.critics(body);
      return { ...saved.critics.lenses, ...saved.critics.assessments } as Record<string, Choice>;
    },
    failed: { title: CRITICS_SAVE_FAILED, cause: criticsFailedCause },
  });

  const lenses = (critics?.lenses ?? []).map((row) => {
    const { choice, local } = shown(row.key);
    return { row, choice: choice as LensChoice | null, local };
  });
  const assessments = (critics?.assessments ?? []).map((row) => {
    const { choice, local } = shown(row.key);
    return { row, choice: choice as AssessmentChoice | null, local };
  });
  const changed: Record<string, Change> = {
    ...Object.fromEntries(lenses.filter(({ choice }) => choice?.run === false).map(({ row }) => [row.key, null])),
    ...Object.fromEntries(assessments.filter(({ choice }) => abChanged(choice)).map(({ row }) => [row.key, { mode: null, model: null }])),
  };
  const description = !run ? CRITICS_DESCRIPTION : run.closed ? CRITICS_CLOSED : run.critics.error ? criticsUnread(run.critics.error) : CRITICS_DESCRIPTION;
  const critic = run?.models.roles.find((r) => r.key === "fsloop-critic");
  const criticModel = critic ? (critic.choice?.model ?? critic.default) : null;
  const onLeave = () => setOpen(false);

  return (
    <SettingsDialog
      open={open}
      onOpenChange={setOpen}
      trigger={trigger}
      title={CRITICS_TITLE}
      description={description}
      writable={run ? writable : null}
      resetReason={!writable ? CRITICS_CLOSED : Object.keys(changed).length ? null : RESET_ALL_CRITICS_BLOCKED}
      onReset={() => save(changed)}
      // the A/B heading is the tallest that sticks: a row focused under any heading lands below it
      scrollPad={GROUP_HEADING.scrollPad.withFact}
      className="max-w-180"
    >
      {run && critics ? (
        <div data-slot="critics-body" className="border-b border-border">
          {STAGES.map((stage) => {
            const rows = lenses.filter(({ row }) => row.stage === stage.key);
            return (
              <section key={stage.key} aria-label={stage.word}>
                <GroupHeading label={stage.word} ground="raised" />
                <SettingList>
                  {rows.map(({ row, choice, local }) => (
                    <LensRowView key={row.key} row={row} choice={choice} local={local} run={run} now={now} writable={writable} onChoose={(next) => (choice?.run ?? null) !== next && save({ [row.key]: next })} onLeave={onLeave} />
                  ))}
                </SettingList>
              </section>
            );
          })}
          <section aria-label={AB_GROUP}>
            <GroupHeading label={AB_GROUP} fact={abSpend(critics.spend.assessments, critics.spend.tokens)} ground="raised" />
            <SettingList>
              {assessments.map(({ row, choice, local }) => (
                <AssessmentRowView
                  key={row.key}
                  row={row}
                  choice={choice}
                  local={local}
                  run={run}
                  now={now}
                  writable={writable}
                  abDefault={critics.abDefault}
                  criticModel={criticModel}
                  onChoose={(next) => (next.mode !== (choice?.mode ?? null) || next.model !== (choice?.model ?? null)) && save({ [row.key]: next })}
                  onLeave={onLeave}
                />
              ))}
            </SettingList>
          </section>
        </div>
      ) : (
        <SettingsLoading height={LOADING_HEIGHT} />
      )}
    </SettingsDialog>
  );
}
