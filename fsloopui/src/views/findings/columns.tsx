// The findings table's columns in the shared idiom (surfaces/shell.md → VIEWS «Находки»; DESIGN.md → Finding Row): the
// checkbox margin, «Серьёзность», then «Находка» — the sentence, the content, the one width-free column — then the
// compact «ID» at its local part's width and «Состояние». Each fixed column clears its header, its sort icon and its
// widest ordinary value. The operator's verdict is the pencil square beside the severity, on every row at every width;
// «Оценка», its word, waits in the columns menu (craft-1, verdict-3 craft-2; ux 2). At 1440 the sentence keeps 627 px,
// at least 88 characters of a sentence it cuts; at 900 423 px, at least 57, the run's decision still on the row. A
// column the user showed yields first, then «Оценка», then «Состояние» (table #10, rules/ui → Layout 1).
import type { Finding } from "../../../shared/model.ts";
import { FINDING_STATUS, SEVERITY, stageOf, VERDICT } from "../../../shared/states.ts";
import { codeLine, Dash, glossaryFrom, NotRecorded, rowLine, stateWord, type GlossaryEntry } from "@/ui";
import type { TableColumn } from "@/table";
// From the files, not the index: the index reaches the app's links, which reach this view (a cycle at load time).
import { FindingId, FrameCount, SeverityCell, severityState, StateCell, stateText, VerdictCell, VerdictMark } from "@/finding/cells.tsx";
import { CAUSE, CONFIDENCE, enumFact, enumGlossary, FACT, ID_GLOSSARY, reportWord } from "@/finding/words.ts";
import { confidenceRank, idRank, severityRank, stageRank, stateRank, verdictRank } from "./query.ts";

function CauseCell({ cause }: { cause: string }) {
  const fact = enumFact(CAUSE, FACT.cause, cause);
  return (
    <span className="block truncate" title={fact.title}>
      {fact.text}
    </span>
  );
}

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
    // «не записано» after its dot and the operator's square 6 px after it (104 px of text, cand-4), over its header with
    // the sort icon (109)
    width: 120,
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
    // the critic's inline code in mono, as the open article draws it; the title the plain text (craft-4)
    cell: (f, c) =>
      f.frames.length ? (
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 truncate">{codeLine(f.summary, c.hl).text}</span>
          <FrameCount frames={f.frames.length} />
        </span>
      ) : (
        codeLine(f.summary, c.hl).text
      ),
    text: (f) => rowLine(f.summary),
  },
  {
    id: "id",
    label: "ID",
    // the compact id at its local part's width (craft-1, design-6): «#design-12», 10 mono characters, the widest local id
    // of the largest real run (tga/a098a7d4, 1054 findings), and one glyph of the report part's ellipsis — the report
    // part truncates, whole in the title; the sentence takes the 104 px it had. Wider by the handle, for the report part
    width: 96,
    resizable: true,
    min: 88,
    max: 480,
    primary: true,
    rank: idRank,
    glossary: ID_GLOSSARY,
    cell: (f, c) => <FindingId id={f.id} hl={c.hl} />,
    text: (f) => f.id,
  },
  // the report's name is the id's first part (ux 2): in the columns menu, for its readable name
  { id: "report", label: "Отчёт", width: 200, resizable: true, min: 112, max: 320, hidden: true, yields: 5, rank: stageRank, cell: (f, c) => c.hl(reportWord(f)), text: (f) => (f.launch ? `${f.launchName} — ${f.launch}` : reportWord(f)) },
  { id: "state", label: "Состояние", width: 156, yields: 7, rank: stateRank, glossary: STATE_GLOSSARY, cell: (f) => <StateCell finding={f} />, text: stateText },
  // the square beside the severity is the verdict on every row (ux 2): its word waits in the columns menu (craft-1);
  // shown, «не та серьёзность», 120 px, and the cell's padding
  { id: "verdict", label: "Оценка", width: 136, hidden: true, yields: 6, rank: verdictRank, glossary: VERDICT_GLOSSARY, cell: (f) => <VerdictCell finding={f} />, text: (f) => (f.verdict ? VERDICT[f.verdict.verdict].compact : undefined) },
  { id: "location", label: "Место", width: 220, resizable: true, min: 120, max: 480, hidden: true, yields: 1, rank: (f) => f.location, cell: (f, c) => (f.location ? <span className="font-mono text-xs">{c.hl(f.location)}</span> : <NotRecorded />), text: (f) => f.location },
  { id: "confidence", label: "Уверенность", width: 116, hidden: true, yields: 2, rank: confidenceRank, glossary: CONFIDENCE_GLOSSARY, cell: (f) => f.confidence ?? <Dash />, text: (f) => f.confidence },
  // the words the detail's fact line reads, the raw value in the title (verdict-3 cand-1; ux 1): «правка в общем
  // компоненте», 187 px, and the cell's padding; its one label names whose reach it is, header and columns menu alike
  // (craft-2: no ownerless «Охват»)
  { id: "cause", label: "Охват правки", width: 204, hidden: true, yields: 3, rank: (f) => f.cause, glossary: CAUSE_GLOSSARY, cell: (f) => (f.cause ? <CauseCell cause={f.cause} /> : <Dash />), text: (f) => (f.cause ? enumFact(CAUSE, FACT.cause, f.cause).text : undefined) },
  { id: "stage", label: "Этап", width: 200, hidden: true, yields: 4, rank: stageRank, cell: (f) => stageOf(f.stage).full, text: (f) => stageOf(f.stage).full },
];
