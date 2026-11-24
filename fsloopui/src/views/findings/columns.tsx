// The findings table's columns in the shared idiom (surfaces/shell.md → VIEWS «Находки»; DESIGN.md → Finding Row): the
// checkbox margin, «Серьёзность», then «Находка» — the sentence, the content, the one width-free column — then the
// compact «ID», «Состояние» and «Оценка». Each fixed column clears its header, its sort icon and its widest ordinary
// value. The operator's verdict and the run's decision stay on the row at the product's two widths (f5 craft-1): at 1440
// every default column shows and the sentence keeps 387 px, at least 51 characters of a sentence it cuts; at 900
// «Оценка» alone yields — the pencil square beside the severity keeps the verdict on the row — and the sentence keeps
// 319 px, at least 40. A column the user showed yields first, then «Оценка», then «Состояние» (table #10, rules/ui →
// Layout 1).
import type { Finding } from "../../../shared/model.ts";
import { FINDING_STATUS, SEVERITY, stageOf, VERDICT } from "../../../shared/states.ts";
import { Dash, glossaryFrom, NotRecorded, stateWord, type GlossaryEntry } from "@/ui";
import type { TableColumn } from "@/table";
// From the files, not the index: the index reaches the app's links, which reach this view (a cycle at load time).
import { FindingId, FrameCount, SeverityCell, severityState, StateCell, stateText, VerdictCell, VerdictMark } from "@/finding/cells.tsx";
import { CAUSE, CONFIDENCE, enumGlossary, ID_GLOSSARY, reportWord } from "@/finding/words.ts";
import { confidenceRank, severityRank, stageRank, stateRank, verdictRank } from "./query.ts";

/** The state words a new reader cannot read alone, in the map's order (ui → Glossary: at most 8). */
const STATE_GLOSSARY = glossaryFrom(FINDING_STATUS, ["candidate", "queued", "blocked", "unresolved", "repeated", "open", "closed", "dropped"]);
/** The severities, then the operator's square the cell carries after one (f5 craft-1; ux 0). */
const SEVERITY_GLOSSARY: readonly GlossaryEntry[] = [...glossaryFrom(SEVERITY, ["critical", "major", "minor"]), { value: "синий квадрат", meaning: "вы оценили эту находку" }];
/** The verdicts a new reader cannot read alone, and the «Оценка» filter's and «Вид»'s «с возражением», which names
 * no verdict of its own (cand-7; ux 0: which verdicts it takes). */
const OBJECTED_MEANING = "оценка «не согласен», «не та серьёзность» или «ложная находка»";
const VERDICT_GLOSSARY: readonly GlossaryEntry[] = [...glossaryFrom(VERDICT, ["wrong-severity", "false-positive"]), { value: "с возражением", meaning: OBJECTED_MEANING }];
// one source with the article's fact line (src/finding/words.ts), so a header's glossary and the detail agree
export const CONFIDENCE_GLOSSARY: readonly GlossaryEntry[] = enumGlossary(CONFIDENCE);
export const CAUSE_GLOSSARY: readonly GlossaryEntry[] = enumGlossary(CAUSE);

/** The sentence's floor: what it keeps at 900 beside «Серьёзность», «ID» and «Состояние» — below it «Состояние» yields. */
export const SENTENCE_MIN = 328;

export const COLUMNS: readonly TableColumn<Finding>[] = [
  {
    id: "severity",
    label: "Серьёзность",
    // its header with the sort icon (109 px) over «не записано» after its dot (108); the widest word, «critical», its
    // dot and the operator's square after it take 69 px of the cell's 96
    width: 112,
    rank: severityRank,
    glossary: SEVERITY_GLOSSARY,
    cell: (f) => (
      <span className="flex min-w-0 items-center gap-1.5">
        <SeverityCell finding={f} />
        <VerdictMark finding={f} />
      </span>
    ),
    text: (f) => stateWord(severityState(f)),
  },
  {
    id: "summary",
    label: "Находка",
    min: SENTENCE_MIN,
    cell: (f, c) =>
      f.frames.length ? (
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 truncate">{c.hl(f.summary)}</span>
          <FrameCount frames={f.frames.length} />
        </span>
      ) : (
        c.hl(f.summary)
      ),
    text: (f) => f.summary,
  },
  {
    id: "id",
    label: "ID",
    // the compact id (f5 craft-2): 26 characters of mono whole, the compact id of 96 % of the largest real run's findings
    // (tga/a098a7d4: 20 in the median, 31 at the widest); a longer report part truncates, the local id keeps its width
    width: 208,
    resizable: true,
    min: 160,
    max: 480,
    primary: true,
    // the run's reports in their order, each one's findings together as it lists them — the stable sort keeps it
    rank: stageRank,
    glossary: ID_GLOSSARY,
    cell: (f, c) => <FindingId id={f.id} hl={c.hl} />,
    text: (f) => f.id,
  },
  // the report's name is the id's first part (ux 2): in the columns menu, for its readable name
  { id: "report", label: "Отчёт", width: 200, resizable: true, min: 112, max: 320, hidden: true, yields: 5, rank: stageRank, cell: (f, c) => c.hl(reportWord(f)), text: (f) => (f.launch ? `${f.launchName} — ${f.launch}` : reportWord(f)) },
  { id: "state", label: "Состояние", width: 156, yields: 7, rank: stateRank, glossary: STATE_GLOSSARY, cell: (f) => <StateCell finding={f} />, text: stateText },
  // «не та серьёзность», 120 px, and the cell's padding: the word alone, its square beside the severity
  { id: "verdict", label: "Оценка", width: 136, yields: 6, rank: verdictRank, glossary: VERDICT_GLOSSARY, cell: (f) => <VerdictCell finding={f} />, text: (f) => (f.verdict ? VERDICT[f.verdict.verdict].compact : undefined) },
  { id: "location", label: "Место", width: 220, resizable: true, min: 120, max: 480, hidden: true, yields: 1, rank: (f) => f.location, cell: (f, c) => (f.location ? <span className="font-mono text-xs">{c.hl(f.location)}</span> : <NotRecorded />), text: (f) => f.location },
  { id: "confidence", label: "Уверенность", width: 116, hidden: true, yields: 2, rank: confidenceRank, glossary: CONFIDENCE_GLOSSARY, cell: (f) => f.confidence ?? <Dash />, text: (f) => f.confidence },
  { id: "cause", label: "Охват", width: 108, hidden: true, yields: 3, rank: (f) => f.cause, glossary: CAUSE_GLOSSARY, cell: (f) => f.cause ?? <Dash />, text: (f) => f.cause },
  { id: "stage", label: "Этап", width: 200, hidden: true, yields: 4, rank: stageRank, cell: (f) => stageOf(f.stage).full, text: (f) => stageOf(f.stage).full },
];
