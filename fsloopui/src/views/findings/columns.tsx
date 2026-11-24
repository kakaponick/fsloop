// The findings table's columns in the shared idiom (surfaces/shell.md → VIEWS «Находки»; DESIGN.md → Finding Row): the
// checkbox margin, «Серьёзность», then «Находка» — the sentence, the content, the one width-free column — then the
// run-wide «ID», «Состояние» and «Оценка». Each fixed column clears its header, its sort icon and its widest ordinary
// value; the sentence's floor is what an ordinary opening needs, so the metadata yields to a narrow box before the
// sentence is cut (p1 craft-1; table #10, rules/ui → Layout 1): first a column the user showed, then «Оценка», then
// «Состояние». At 1440 the sentence keeps about 75 characters beside «ID» and «Состояние»; at 900 about 65 beside
// «ID»; from about 1550 every default column shows.
import type { Finding } from "../../../shared/model.ts";
import { FINDING_STATUS, SEVERITY, stageOf, VERDICT } from "../../../shared/states.ts";
import { Dash, glossaryFrom, NotRecorded, stateWord, type GlossaryEntry } from "@/ui";
import type { TableColumn } from "@/table";
// From the files, not the index: the index reaches the app's links, which reach this view (a cycle at load time).
import { FindingId, FrameCount, SeverityCell, severityState, StateCell, stateText, VerdictCell } from "@/finding/cells.tsx";
import { CAUSE, CONFIDENCE, enumGlossary, ID_GLOSSARY, reportWord } from "@/finding/words.ts";
import { confidenceRank, severityRank, stageRank, stateRank, verdictRank } from "./query.ts";

/** The state words a new reader cannot read alone, in the map's order (ui → Glossary: at most 8). */
const STATE_GLOSSARY = glossaryFrom(FINDING_STATUS, ["candidate", "queued", "blocked", "unresolved", "repeated", "open", "closed", "dropped"]);
const SEVERITY_GLOSSARY = glossaryFrom(SEVERITY, ["critical", "major", "minor"]);
/** The verdicts a new reader cannot read alone, and the «Оценка» filter's and «Вид»'s «с возражением», which names
 * no verdict of its own (cand-7; ux 0: which verdicts it takes). */
const OBJECTED_MEANING = "оценка «не согласен», «не та серьёзность» или «ложная находка»";
const VERDICT_GLOSSARY: readonly GlossaryEntry[] = [...glossaryFrom(VERDICT, ["wrong-severity", "false-positive"]), { value: "с возражением", meaning: OBJECTED_MEANING }];
// one source with the article's fact line (src/finding/words.ts), so a header's glossary and the detail agree
export const CONFIDENCE_GLOSSARY: readonly GlossaryEntry[] = enumGlossary(CONFIDENCE);
export const CAUSE_GLOSSARY: readonly GlossaryEntry[] = enumGlossary(CAUSE);

/** The sentence's floor: an ordinary opening, about 58 characters at the body face — above it the metadata yields. */
export const SENTENCE_MIN = 400;

export const COLUMNS: readonly TableColumn<Finding>[] = [
  {
    id: "severity",
    label: "Серьёзность",
    // its header with the sort icon (109 px) over «не записано» after its dot (108)
    width: 112,
    rank: severityRank,
    glossary: SEVERITY_GLOSSARY,
    cell: (f) => <SeverityCell finding={f} />,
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
    // the run's own id, report and local id together (p1 craft-2): 31 characters of mono whole by a measure that errs
    // wide — the median id of the 11 893 findings of this machine's 70 runs is 32; a longer report name truncates, the
    // local id keeps its width
    width: 240,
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
  // «не та серьёзность» after the 6 px square: 120 + 6 + 6 and the cell's padding
  { id: "verdict", label: "Оценка", width: 148, yields: 6, rank: verdictRank, glossary: VERDICT_GLOSSARY, cell: (f) => <VerdictCell finding={f} />, text: (f) => (f.verdict ? VERDICT[f.verdict.verdict].compact : undefined) },
  { id: "location", label: "Место", width: 220, resizable: true, min: 120, max: 480, hidden: true, yields: 1, rank: (f) => f.location, cell: (f, c) => (f.location ? <span className="font-mono text-xs">{c.hl(f.location)}</span> : <NotRecorded />), text: (f) => f.location },
  { id: "confidence", label: "Уверенность", width: 116, hidden: true, yields: 2, rank: confidenceRank, glossary: CONFIDENCE_GLOSSARY, cell: (f) => f.confidence ?? <Dash />, text: (f) => f.confidence },
  { id: "cause", label: "Охват", width: 108, hidden: true, yields: 3, rank: (f) => f.cause, glossary: CAUSE_GLOSSARY, cell: (f) => f.cause ?? <Dash />, text: (f) => f.cause },
  { id: "stage", label: "Этап", width: 200, hidden: true, yields: 4, rank: stageRank, cell: (f) => stageOf(f.stage).full, text: (f) => stageOf(f.stage).full },
];
