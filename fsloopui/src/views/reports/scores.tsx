// A surface's craft scores across the stages that judged it (surfaces/reading.md → BLOCKS 3, 7): «аудит 16 → 17 →
// 16 из 20, планка 18 · критика 27 → 27 → 29 из 40, планка 36», every number a link to the report of its stage; the
// number of the report being read is plain and marked as the current one. The reader's «Оценки раздела» row reads
// them against the bar — the run's own, else impeccable's band (code-48); the overview reads each surface's latest in
// its own columns. The words live in sections.ts.
import { Fragment } from "react";
import { Link } from "react-router-dom";
import type { RunBar, SurfaceScore } from "../../../shared/model.ts";
import { stageOf } from "../../../shared/states.ts";
import { num } from "../../../shared/text.ts";
import { LINK_CLASS } from "../../app/links.tsx";
import { series } from "./model.ts";
import { BAR_WORD, SCORE_WORDS, scoreBar } from "./sections.ts";

/** «аудит 16 → 17 → 16 из 20» in words, for a title and the tests. */
export function seriesText(scores: readonly SurfaceScore[], which: "audit" | "critique"): string {
  const s = series(scores, which);
  if (!s.points.length) return `${SCORE_WORDS[which]} —`;
  return `${SCORE_WORDS[which]} ${s.points.map((p) => num(p.value)).join(" → ")}${s.max === null ? "" : ` из ${num(s.max)}`}`;
}

interface SeriesProps {
  scores: readonly SurfaceScore[];
  hrefOf: (launch: string) => string | null;
  current?: string | null;
  /** The run's bar: each series names its floor after the scale; absent — no floor is named. */
  bar?: { of: RunBar | null };
}

export function ScoreSeries({ scores, which, hrefOf, current, bar }: SeriesProps & { which: "audit" | "critique" }) {
  const s = series(scores, which);
  return (
    <span data-slot={`score-${which}`} title={seriesText(scores, which)} className="whitespace-nowrap tabular-nums">
      <span className="text-muted-foreground">{SCORE_WORDS[which]}</span>{" "}
      {s.points.length === 0 && <span className="text-muted-foreground">—</span>}
      {s.points.map((p, i) => {
        const href = hrefOf(p.launch);
        const label = `${SCORE_WORDS[which]} ${p.value} — ${stageOf(p.stage).full}`;
        return (
          <Fragment key={`${p.launch}-${i}`}>
            {i > 0 && <span className="text-muted-foreground"> → </span>}
            {p.launch === current || !href ? (
              <span aria-current={p.launch === current ? "true" : undefined} title={label} className={p.launch === current ? "underline decoration-2 underline-offset-2" : undefined}>
                {num(p.value)}
              </span>
            ) : (
              <Link to={href} title={label} aria-label={label} className={LINK_CLASS}>
                {num(p.value)}
              </Link>
            )}
          </Fragment>
        );
      })}
      {s.max !== null && <span className="text-muted-foreground"> из {num(s.max)}</span>}
      {bar && s.max !== null && (
        <span data-slot="score-bar" className="text-muted-foreground">
          , {BAR_WORD} {num(scoreBar(bar.of, which, s.max))}
        </span>
      )}
    </span>
  );
}

/** Both series of one surface: «аудит … · критика …»; `bar` — each against the run's bar. */
export function SurfaceScores({ scores, hrefOf, current, bar }: SeriesProps) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <ScoreSeries scores={scores} which="audit" hrefOf={hrefOf} current={current} bar={bar} />
      <span aria-hidden="true" className="text-muted-foreground">
        ·
      </span>
      <ScoreSeries scores={scores} which="critique" hrefOf={hrefOf} current={current} bar={bar} />
    </span>
  );
}
