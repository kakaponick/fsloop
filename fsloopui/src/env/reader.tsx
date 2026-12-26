// The environment's reader (surfaces/env.md → BLOCKS → Reader): what the open address is, outcome first (`ux 9`). Its
// title in lg, then one fact list — for a dependency's copy what its state means with the step that clears it (the
// state word is the status row's; of a part that works but is «устарел» or «задвоен», the step alone), where a launch finds it, each
// place a link to its copy, the open copy's path its own copy control, and the checks that failed; then the path where
// no place says it, each link hop, the version where its status row no longer says it, what was masked; behind
// «Подробнее» impeccable's program, where the version is recorded, what the folder holds, when it changed, what was
// hidden — then the document: a folder's SKILL.md or README, an opened markdown file as running text, any other text as
// one mono block that scrolls sideways. A binary, a cut, a refused or a missing file says so in its place; one the disk
// did not give has «Повторить». The registry (`at=hooks`) lists every hook a settings file registers, grouped by that
// file, each script linked to its node in the tree, its path copied from the row's menu. A new read of the environment
// reads the open address again and changes its values where they stand: the rows are the ones the address opened with.
// What the address is — a folder or a file — comes from its folder's listing, which the page holds for the tree, so it
// is asked for once (p2-assess-craft-env#craft-6).
import { CopyIcon } from "lucide-react";
import { Fragment, memo, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type Ref } from "react";
import { Link } from "react-router-dom";
import { depLine, DEPS, ENV_STATE, GONE, TEXT_MAX, waits, type DepId, type EnvDep, type EnvDir, type EnvEntry, type EnvFile, type EnvHook, type EnvPlace, type EnvSnapshot, type EnvSource, type EnvState } from "../../shared/env.ts";
import type { Tone } from "../../shared/states.ts";
import { mskDateTime, mskTime } from "../../shared/text.ts";
import { useApi, type EnvRead } from "@/api";
import { cn } from "@/lib/utils";
import { ASK_LINE, AskAfter, Button, CONTROL_FOCUS, copyItem, copyLabel, copyText, Dash, Dot, FactList, flatItem, FlatList, GroupHeading, Hint, LINK_LOOK, ListRow, Loading, Menu, PartFailed, RunningText, ScrollBox, useFold, type Fact, type FactListProps } from "@/ui";
import { useNow } from "../app/clock.tsx";
import { envPath } from "../app/routes.ts";
import type { EnvFolders } from "./state.tsx";
import { opensAsDir } from "./tree.tsx";
import {
  addressOf,
  binaryText,
  bytes,
  contentsText,
  COPY,
  displayPath,
  EMPTY_FOLDER,
  FACT,
  hiddenText,
  HOOK_GONE,
  hookEvents,
  hops,
  HOOKS_CAPTION,
  HOOKS_TITLE,
  isPath,
  maskedText,
  NO_HOOKS,
  NOUN_HOOK,
  plainStep,
  PROGRAM_GLOSSARY,
  projectCopies,
  refusedText,
  SCRIPT_MISSING,
  splitAt,
  stateMeaning,
  truncatedText,
  unreadWhat,
} from "./words.ts";

export interface EnvReaderProps {
  at: string;
  snap: EnvSnapshot;
  /** The parts the page holds folded into «Установлены»: their status line says no version, so the reader does. */
  folded: readonly DepId[];
  /** Moves with every read of the environment: the open address is read again. */
  version: number;
  /** The page's folders: the open address's entry is read from its folder's listing there. */
  folders: EnvFolders;
  /** The title, where focus lands once a node is chosen in the narrow tree, or a link of the reader is followed. */
  titleRef?: Ref<HTMLHeadingElement>;
  /** Pressed in the reader: a link to another address, or, null, «Повторить» — a control that goes with its answer. */
  onLeave: (to: string | null) => void;
}

/** A link of the reader to another address; a press that opens it in another tab leaves the reader as it is. */
const linkTo = (to: string, onLeave: EnvReaderProps["onLeave"]) => ({
  to: envPath(to),
  onClick: (e: MouseEvent) => {
    if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) onLeave(to);
  },
});

/** A row the reader can draw. `holds` — it has something to say now, so a reader opened now draws it. */
interface ReaderRow extends Fact {
  key: string;
  holds: boolean;
}

/** The rows the reader opened with, whatever a new read of the environment makes of them: the document under them never
 * moves by a row that came or went (Strict 1; p3-assess-craft-env#craft-1). Their values are live. */
function useKept(rows: readonly ReaderRow[]): Fact[] {
  const [kept] = useState(() => new Set(rows.filter((r) => r.holds).map((r) => r.key)));
  return rows.filter((r) => kept.has(r.key));
}

const MAIN_DOCS = ["SKILL.md", "README.md"];

type Read =
  | { kind: "dir"; dir: EnvDir; entry: EnvEntry | null; doc: { name: string; read: EnvRead<EnvFile> } | null }
  | { kind: "file"; file: EnvFile; entry: EnvEntry | null }
  | { kind: "refused"; cause: string }
  | { kind: "missing"; error: string; cause: string | null }
  | { kind: "failed"; folder: boolean | null; cause: string };

export function EnvReader(props: EnvReaderProps) {
  return props.at === "hooks" ? <HooksRegistry snap={props.snap} titleRef={props.titleRef} onLeave={props.onLeave} /> : <NodeReader {...props} />;
}

/** The reader's fact list in a box that keeps the height it opened with, so a value that shortens under a new read of
 * the environment — a step cleared, a place gone — pulls nothing up (Strict 1). The operator's own «Подробнее» or a new
 * width measures it again; a new address opens a box of its own. */
function HeldFacts(props: FactListProps) {
  const box = useRef<HTMLDivElement>(null);
  const [open] = useFold(props.foldKey ?? "facts");
  useLayoutEffect(() => {
    const el = box.current;
    const list = el?.firstElementChild as HTMLElement | null | undefined;
    if (!el || !list) return;
    el.style.minHeight = "";
    let width = -1;
    // its first call comes before the paint, once the fold has settled
    const observer = new ResizeObserver(() => {
      if (list.clientWidth === width) return;
      width = list.clientWidth;
      el.style.minHeight = `${list.offsetHeight}px`;
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [open]);
  return (
    <div ref={box}>
      <FactList {...props} />
    </div>
  );
}

function Title({ text, titleRef }: { text: string; titleRef?: Ref<HTMLHeadingElement> }) {
  return (
    <h2 ref={titleRef} tabIndex={-1} data-slot="env-reader-title" title={text} className={cn("m-0 max-w-full self-start truncate rounded-sm title-lg text-foreground", CONTROL_FOCUS)}>
      {text}
    </h2>
  );
}

/** An item of a list led by its state's dot — a place a launch finds, a failed check: one dot slot on every item, the
 * first line's 20 px box with the dot centred in it, empty where the item has no state, so every item's text starts in
 * one column and the dot stands on its first line however many it wraps to (p1-assess-craft-env#craft-3). */
const MARKED = "flex min-w-0 items-start gap-1.5";
const marked = (tone: Tone | null, children: ReactNode, Text: "span" | "div" = "span") => (
  <>
    <span data-slot="dot-slot" className="flex h-5 w-dot shrink-0 items-center">
      {tone && <Dot tone={tone} />}
    </span>
    <Text className="min-w-0 break-words">{children}</Text>
  </>
);

/** A path that wraps only after a «/» (p1-assess-craft-env#craft-3): a break opportunity after each separator, and a
 * part longer than the line still breaks inside it as the last resort, never one cut mid-name for no need. */
function SlashPath({ path }: { path: string }) {
  const parts = path.split("/");
  return (
    <span data-slot="path" className="font-mono text-xs break-words">
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < parts.length - 1 && (
            <>
              /<wbr />
            </>
          )}
        </Fragment>
      ))}
    </span>
  );
}

/** A path or a command that copies itself: the text where it stands is the control, its glyph after the last character —
 * the idiom of «Соглашения»' places. */
function CopyText({ value, what, children }: { value: string; what: string; children: ReactNode }) {
  return (
    <Hint label={copyLabel(what)}>
      <Button
        size="none"
        aria-label={`${copyLabel(what)} ${value}`}
        className="inline max-w-full rounded-sm px-0 text-left align-baseline whitespace-normal text-foreground [&_svg]:ml-1 [&_svg]:inline [&_svg]:size-3 [&_svg]:align-[-0.0625em]"
        onClick={() => void copyText(value, what)}
      >
        {children}
        <CopyIcon aria-hidden="true" className="text-muted-foreground" />
      </Button>
    </Hint>
  );
}

/** The open address's own path, its copy control. */
const PathValue = ({ path }: { path: string }) => (
  <CopyText value={path} what={COPY.path}>
    <SlashPath path={path} />
  </CopyText>
);

/** The code of a step or of an empty state: a command copies itself, a path reads as one; neither breaks inside. */
const stepCode = (body: string) => {
  const code = <code className="font-mono text-xs whitespace-nowrap">{body}</code>;
  return isPath(body) ? (
    code
  ) : (
    <CopyText value={body} what={COPY.command}>
      {code}
    </CopyText>
  );
};

/** «Состояние»: the state's dot, what the state means and the step that clears it — its word is the status row's
 * above, or «Установлены»'s (p2-assess-craft-env#craft-5) —, as running text, so a command the step names reads in
 * mono (craft-3; common.md → «An error names what failed and its way out»). Of a part that works, the step alone: the
 * status row has said what is wrong with it (p4-review-critic-craft-2#craft-20). */
function StateValue({ dep, stepAlone }: { dep: EnvDep; stepAlone: boolean }) {
  const text = stepAlone ? dep.step : [stateMeaning(dep.state), dep.step].filter(Boolean).join(" · ");
  const said = <RunningText text={text ?? ""} measure={false} className="text-sm" renderCode={stepCode} />;
  return stepAlone ? said : <div className={MARKED}>{marked(ENV_STATE[dep.state].tone, said, "div")}</div>;
}

/** A fact of a place's line with the « · » before it, one run the line never splits: the line breaks before the
 * separator, so none ends on it (p3-review-critic-craft#craft-5, p3-verdict craft-verdict-2). */
const run = (slot: string, text: ReactNode, first = false) => (
  <>
    {" "}
    <span data-slot={slot} className="whitespace-nowrap">
      {!first && <span className="text-ink-2">· </span>}
      {text}
    </span>
  </>
);

/** What an open copy's places are read against: its address and path, and the state of the part it is of. */
interface PlaceContext {
  at: string;
  path: string | null;
  part: EnvState;
  sources: readonly EnvSource[];
  onLeave: EnvReaderProps["onLeave"];
}

/** A place a launch finds: whose it is, where, on which version, and its state in words where it is not the part's own —
 * the one it shares is the status row's, its dot here, its word for a screen reader (p4-review-critic-craft-2#craft-22).
 * Each project of a folded place opens its own copy, any other place the copy at its path; the open copy's path copies
 * itself, and no «Путь» repeats it (craft-21). */
function Place({ place: p, at, path, part, sources, onLeave }: PlaceContext & { place: EnvPlace }) {
  const copies = projectCopies(p, sources);
  const copy = p.path === null || copies.length ? null : addressOf(p.path, sources);
  const link = (to: string | null, children: ReactNode) =>
    to && to !== at ? (
      <Link {...linkTo(to, onLeave)} className={LINK_LOOK}>
        {children}
      </Link>
    ) : (
      children
    );
  const word = ENV_STATE[p.state].compact;
  return (
    <>
      {copies.length
        ? copies.map(({ name, at: to }, i) => (
            <Fragment key={name}>
              {i > 0 && ", "}
              {link(to, name)}
            </Fragment>
          ))
        : p.who}
      {" — "}
      {p.path === null ? word : p.path === path ? <PathValue path={p.path} /> : link(copy, <SlashPath path={p.path} />)}
      {p.version && <span className="text-ink-2">{run("place-version", p.version, true)}</span>}
      {p.path !== null && p.state !== part && run("place-state", word)}
      {p.path !== null && p.state === part && p.state !== "installed" && (
        <span data-slot="place-state" className="sr-only">
          {` · ${word}`}
        </span>
      )}
      {p.chain.length > 1 && <span className="text-muted-foreground">{run("place-hops", hops(p.chain.length))}</span>}
    </>
  );
}

/** The outcome rows of a dependency's copy, each fact once (`ux 2`): what its state means with the step that clears
 * it (its cause is the fact of the rows below) — a part in place has nothing to add to its status row —, where a launch
 * finds it, and the checks that failed and stand in no other row: a reader opened with none draws no such row. */
function outcomeRows(dep: EnvDep, context: PlaceContext): ReaderRow[] {
  const failed = dep.checks.filter((c) => !c.ok && !c.shownIn);
  // a failed check leads with the dot of what it holds up; on a copy still «установлен», the amber of «устарел»
  const tone = waits(dep.state) ? ENV_STATE[dep.state].tone : ENV_STATE.outdated.tone;
  // a part that works, though «устарел» or «задвоен»: its status row has said what is wrong
  const works = dep.state === "outdated" || dep.state === "doubled";
  const stepAlone = works && dep.step !== null;
  return [
    { key: "state", holds: stepAlone || (dep.state !== "installed" && !works), label: stepAlone ? FACT.step : FACT.state, outcome: true, value: <StateValue dep={dep} stepAlone={stepAlone} /> },
    {
      key: "places",
      holds: true,
      label: FACT.places,
      outcome: true,
      value: dep.places.length ? (
        <ul role="list" className="m-0 flex list-none flex-col p-0">
          {dep.places.map((p) => (
            <li key={`${p.who}|${p.path}`} className={MARKED}>
              {marked(p.state !== "installed" ? ENV_STATE[p.state].tone : null, <Place place={p} {...context} />)}
            </li>
          ))}
        </ul>
      ) : (
        <Dash />
      ),
    },
    {
      key: "checks",
      holds: failed.length > 0,
      label: FACT.checks,
      outcome: true,
      value: failed.length ? (
        <ul role="list" className="m-0 flex list-none flex-col p-0">
          {failed.map((c) => (
            <li key={c.name} className={MARKED}>
              {marked(
                tone,
                <>
                  {c.name}
                  {c.cause && <span className="text-ink-2"> — {c.cause}</span>}
                </>,
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Dash />
      ),
    },
  ];
}

/** The version of the program each place's copy runs: one where they agree, else each with whose it is. */
function Programs({ places }: { places: readonly EnvPlace[] }) {
  const held = places.filter((p) => p.program);
  if (!held.length) return <Dash />;
  if (new Set(held.map((p) => p.program)).size === 1) return held[0].program;
  return (
    <ul role="list" className="m-0 flex list-none flex-col p-0">
      {held.map((p) => (
        <li key={`${p.who}|${p.path}`}>
          {p.who} — {p.program}
        </li>
      ))}
    </ul>
  );
}

const time = (iso: string, now: number) => <span title={mskDateTime(iso)}>{mskTime(iso, now)}</span>;

/** The folder an address lies in, and its own name; a source's top folder has none above it in the tree. */
function placeOf(at: string): { parent: string | null; name: string } {
  const parsed = splitAt(at);
  return { parent: parsed && parsed.rel.length > 1 ? at.slice(0, at.lastIndexOf("/")) : null, name: parsed?.rel[parsed.rel.length - 1] ?? at };
}

/** An address's entry in its folder's last listing; one gone from it, as the tree's row still draws it. */
const entryIn = ({ latest, dirs }: EnvFolders, parent: string | null, name: string): EnvEntry | null =>
  parent === null ? null : (latest[parent]?.entries.find((e) => e.name === name) ?? dirs[parent]?.entries.find((e) => e.name === name) ?? null);

function NodeReader({ at, version, folders, ...page }: EnvReaderProps) {
  const api = useApi();
  const [read, setRead] = useState<{ at: string; read: Read } | null>(null);
  const [attempt, setAttempt] = useState(0);
  // the page's folders as they stand when a read starts, without starting one each time a folder arrives
  const held = useRef(folders);
  useEffect(() => {
    held.current = folders;
  });
  useEffect(() => {
    let live = true;
    const { parent, name } = placeOf(at);
    // whether the address is a folder, null while that is not known: what a read that fails says it could not read
    let folder: boolean | null = parent === null || null;
    // a read the disk refused may pass the next time: it has «Повторить»; an address with nothing behind it has none
    const unread = (r: { status: number; error: string; cause: string | null }, broken = false): Read =>
      r.status === 404 && r.cause !== null && r.cause !== GONE.dir && r.cause !== GONE.file && !broken ? { kind: "failed", folder, cause: r.cause } : { kind: "missing", error: r.error, cause: r.cause };
    (async (): Promise<Read> => {
      // its folder's listing — the tree reads it anyway, and a read in flight is shared — says what the address is
      const entry = entryIn(held.current, parent, name) ?? (parent && !(parent in held.current.dirs) ? ((await held.current.load(parent).catch(() => null))?.entries.find((e) => e.name === name) ?? null) : null);
      const asDir = parent === null || (entry ? opensAsDir(entry) : null);
      folder = asDir;
      let dirError: { status: number; error: string; cause: string | null } | null = null;
      if (asDir !== false) {
        const dir = await api.envDir(at);
        if (dir.ok) {
          const main = MAIN_DOCS.map((n) => dir.value.entries.find((e) => e.kind !== "dir" && !opensAsDir(e) && e.name === n && !e.refused)).find(Boolean);
          return { kind: "dir", dir: dir.value, entry, doc: main ? { name: main.name, read: await api.envFile(`${at}/${main.name}`) } : null };
        }
        if (dir.status === 403) return { kind: "refused", cause: dir.cause ?? dir.error };
        if (asDir) return unread(dir);
        // not in its folder's listing: a file, if it is anything
        dirError = dir;
      }
      const file = await api.envFile(at);
      if (file.ok) return { kind: "file", file: file.value, entry };
      if (file.status === 403) return { kind: "refused", cause: file.cause ?? file.error };
      return unread(file.status === 404 || !dirError ? file : { ...dirError, cause: dirError.cause ?? file.cause }, entry?.broken);
    })().then(
      (r) => live && setRead({ at, read: r }),
      (e) => live && setRead({ at, read: { kind: "failed", folder, cause: e instanceof Error ? e.message : String(e) } }),
    );
    return () => {
      live = false;
    };
  }, [api, at, version, attempt]);

  // a new address shows the spinner; a re-read of the same one keeps what it shows until the answer
  if (!read || read.at !== at) return <Loading className="min-h-40" />;
  const retry = () => {
    page.onLeave(null);
    setAttempt((n) => n + 1);
    // the tree's row of this folder reads «не прочитана» until its folder is read
    if (at in folders.failed) void folders.load(at).catch(() => {});
  };
  // keyed by what is open: a new address, or a folder that is a file now, opens with rows of its own
  return <Opened key={`${read.read.kind}|${at}`} at={at} r={read.read} folders={folders} onRetry={retry} {...page} />;
}

/** What the open address holds: its title, its rows — the ones it opened with (`useKept`) — and its document. */
function Opened({ at, r, snap, folded, folders, titleRef, onLeave, onRetry }: Omit<EnvReaderProps, "version"> & { r: Read; onRetry: () => void }) {
  const now = useNow();
  const { parent, name } = placeOf(at);
  // the part this copy is of, held as it opened: a copy a launch stops finding here still says so
  const [part] = useState(() => snap.deps.find((d) => d.at === at)?.id);
  const dep = snap.deps.find((d) => d.id === part);
  const path = displayPath(at, snap.sources);
  const file = r.kind === "file" ? r.file : null;
  const dir = r.kind === "dir" ? r.dir : null;
  // the listing the page holds now, where the folder was read again since
  const entry = r.kind === "dir" || r.kind === "file" ? (entryIn(folders, parent, name) ?? r.entry) : null;
  const doc = r.kind === "dir" && r.doc?.read.ok ? { name: r.doc.name, masked: r.doc.read.value.masked } : null;
  const masked = file?.masked ?? doc?.masked ?? 0;
  const mtime = file ? file.mtime : entry?.mtime;
  const inside = dir?.entries.filter(opensAsDir).length ?? 0;
  const facts = useKept([
    ...(dep ? outcomeRows(dep, { at, path, part: dep.state, sources: snap.sources, onLeave }) : []),
    { key: "path", holds: path !== null && !dep?.places.some((p) => p.path === path), label: FACT.path, value: path ? <PathValue path={path} /> : <Dash /> },
    {
      key: "link",
      holds: entry?.kind === "link",
      label: FACT.link,
      value: entry?.chain.length ? (
        <span className="flex min-w-0 flex-col">
          {entry.chain.map((hop, i) => (
            <span key={`${i}-${hop}`} className="font-mono text-xs">
              ⇢ <SlashPath path={hop} />
            </span>
          ))}
        </span>
      ) : (
        <Dash />
      ),
    },
    // a status row holds its version; a row folded into «Установлены» does not, so the reader says it (craft-2)
    { key: "version", holds: Boolean(dep?.version && folded.includes(dep.id)), label: FACT.version, value: dep?.version ?? <Dash /> },
    { key: "masked", holds: masked > 0, label: FACT.masked, value: masked ? maskedText(masked, doc?.name) : <Dash /> },
  ]);
  // the facts the operator decides by least, behind «Подробнее», so the document starts in the first viewport (craft-4)
  const more = useKept([
    { key: "program", holds: Boolean(dep?.places.some((p) => p.program)), label: FACT.program, glossary: PROGRAM_GLOSSARY, value: <Programs places={dep?.places ?? []} /> },
    { key: "recorded", holds: Boolean(dep?.recordedIn), label: FACT.recorded, value: dep?.recordedIn ? <SlashPath path={dep.recordedIn} /> : <Dash /> },
    { key: "contents", holds: dir !== null, label: FACT.contents, value: dir && contentsText(dir.entries.length - inside + dir.more, inside) },
    { key: "hidden", holds: Boolean(dir?.hiddenDot), label: FACT.hidden, value: dir?.hiddenDot ? hiddenText(dir.hiddenDot) : <Dash /> },
    { key: "size", holds: file !== null, label: FACT.size, value: file && bytes(file.size) },
    { key: "modified", holds: Boolean(mtime), label: FACT.modified, value: mtime ? time(mtime, now) : <Dash /> },
  ]);

  return (
    <article data-slot="env-reader" aria-label={name} className="flex min-w-0 flex-col gap-4 pt-4">
      <Title text={name} titleRef={titleRef} />
      {(r.kind === "dir" || r.kind === "file") && <HeldFacts facts={facts} more={more} foldKey="env" label={name} />}
      {r.kind === "dir" && (r.doc ? <Document name={r.doc.name} read={r.doc.read} /> : !r.dir.entries.length && <p className="m-0 text-sm text-ink-2">{EMPTY_FOLDER}</p>)}
      {r.kind === "file" && <FileText name={name} file={r.file} />}
      {r.kind === "refused" && (
        <>
          {dep && <HeldFacts facts={facts} label={name} />}
          <p data-slot="env-refused" className="m-0 max-w-measure text-sm text-foreground">
            {refusedText(name, r.cause)}
          </p>
        </>
      )}
      {r.kind === "missing" && (
        <p data-slot="env-missing" className="m-0 max-w-measure text-sm text-foreground">
          {r.error}
          {r.cause && <span className="text-ink-2"> — {r.cause}</span>}
        </p>
      )}
      {r.kind === "failed" && <PartFailed {...unreadWhat(r.folder, name)} cause={r.cause} onRetry={onRetry} />}
    </article>
  );
}

/** A folder's main document under its facts. */
function Document({ name, read }: { name: string; read: EnvRead<EnvFile> }) {
  if (!read.ok) return <p className="m-0 max-w-measure text-sm text-foreground">{read.status === 403 ? refusedText(name, read.cause ?? read.error) : read.error}</p>;
  return <FileText name={name} file={read.value} />;
}

/** Markdown with its frontmatter as a block of its own, so the head reads as data and the body as text. */
function markdown(text: string): string {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  return m ? `\`\`\`yaml\n${m[1]}\n\`\`\`\n\n${text.slice(m[0].length)}` : text;
}

/** A file's text, parsed again only when the file is another read: not on the clock, nor as the tree's folders arrive. */
const FileText = memo(function FileText({ name, file }: { name: string; file: EnvFile }) {
  if (file.binary) return <p className="m-0 text-sm text-ink-2">{binaryText(file.size)}</p>;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {file.truncated && <p className="m-0 text-xs text-muted-foreground">{truncatedText(TEXT_MAX, file.size)}</p>}
      {/\.md$/i.test(name) ? (
        <RunningText text={markdown(file.text ?? "")} />
      ) : (
        <ScrollBox tag="pre" slot="env-text" label={name} cue={["end"]} cueClassName="rounded-md" frameClassName="max-w-full" className="m-0 max-w-full overflow-x-auto rounded-md border border-border bg-code px-3 py-2 font-mono text-xs [scrollbar-gutter:stable]" inner={<code className="block w-max min-w-full" />}>
          {file.text}
        </ScrollBox>
      )}
    </div>
  );
});

interface HookRow extends Omit<EnvHook, "event"> {
  key: string;
  events: string[];
}

/** The registered hooks, one row per settings file, script and matcher, its events together. */
function hookRows(hooks: readonly EnvHook[]): Map<string, HookRow> {
  const rows = new Map<string, HookRow>();
  for (const { event, ...hook } of hooks) {
    const key = `${hook.settings}|${hook.script}|${hook.matcher}`;
    const row = rows.get(key);
    if (!row) rows.set(key, { ...hook, key, events: [event] });
    else if (!row.events.includes(event)) row.events.push(event);
  }
  return rows;
}

/** The hooks every settings file registers, grouped by the file: the rows it opened with, a hook taken out of its file
 * since saying so where it stood (craft-1). */
function HooksRegistry({ snap, titleRef, onLeave }: Pick<EnvReaderProps, "snap" | "titleRef" | "onLeave">) {
  const dep = snap.deps.find((d) => d.id === "hooks") ?? null;
  const facts = useKept(dep ? outcomeRows(dep, { at: "hooks", path: null, part: dep.state, sources: snap.sources, onLeave }).filter((f) => f.key !== "places") : []);
  // the script whose row the context menu opened on
  const [menuScript, setMenuScript] = useState<string | null>(null);
  const live = hookRows(snap.hooks);
  const [opened] = useState(live);
  // opened with none, it has no row to hold
  const rows = [...(opened.size ? opened : live).values()];
  // an empty list alone is no «нет хуков»: a settings file that was not read may register some, and a registered hook
  // may name no script file (p4-review-critic-runtime#runtime-1)
  const none = dep?.state === "noHooks" && rows.length === 0;
  return (
    <article data-slot="env-reader" aria-label={HOOKS_TITLE} className="flex min-w-0 flex-col gap-4 pt-4">
      <Title text={HOOKS_TITLE} titleRef={titleRef} />
      <p data-slot="env-hooks-caption" className="-mt-2 m-0 max-w-measure text-xs text-muted-foreground">
        {HOOKS_CAPTION}
      </p>
      {/* with no hook the empty state says what the state means and its step, once (`ux 2`) */}
      {facts.length > 0 && !none && <HeldFacts facts={facts} label={HOOKS_TITLE} />}
      {none && (
        <div data-slot="env-no-hooks">
          <RunningText text={NO_HOOKS} className="text-sm text-ink-2" renderCode={stepCode} />
        </div>
      )}
      {rows.length > 0 && (
        <Menu kind="context" groups={menuScript ? [[copyItem(COPY.path, menuScript)]] : []} label={menuScript ?? HOOKS_TITLE} header={menuScript ? { text: menuScript, title: menuScript } : null}>
          <div
            onContextMenuCapture={(e) => {
              const script = (e.target as HTMLElement).closest<HTMLElement>("[data-script]")?.dataset.script ?? null;
              // a settings file's heading has no menu of its own: the browser's stands there
              if (script === null) e.stopPropagation();
              else setMenuScript(script);
            }}
          >
            <FlatList label={HOOKS_TITLE}>
              {[...new Set(rows.map((row) => row.settings))].map((settings) => (
                <Fragment key={settings}>
                  <GroupHeading label={<span className="font-mono">{settings}</span>} count={rows.filter((row) => row.settings === settings && live.has(row.key)).length} noun={NOUN_HOOK} />
                  {rows.filter((row) => row.settings === settings).map((held) => {
                    const row = live.get(held.key);
                    const { key, script, matcher, events } = row ?? held;
                    const missing = row !== undefined && !row.exists;
                    // a script in its place says nothing: only what is not so stands at the row's right
                    const fact = !row ? HOOK_GONE : missing ? <span className="text-foreground">{SCRIPT_MISSING}</span> : undefined;
                    const name = { text: <span className="font-mono font-normal">{script}</span>, title: script };
                    return (
                      <ListRow
                        key={key}
                        {...flatItem(key)}
                        data-script={script}
                        name={name}
                        fact={fact}
                        second={hookEvents(events, matcher)}
                        tone={missing ? "warning" : undefined}
                        // a row that opens nothing takes no hover ground
                        className={row?.at ? undefined : "hover:bg-transparent"}
                        render={row?.at ? <Link {...linkTo(row.at, onLeave)} /> : undefined}
                      />
                    );
                  })}
                </Fragment>
              ))}
            </FlatList>
          </div>
        </Menu>
      )}
    </article>
  );
}

/** The status list's value of a row: «state · version · cause» as a link to its copy, one line, whole in its title —
 * its dot stands in the row's margin; ink-1 where it waits on the operator, ink-2 where it is in place (The Lead Rule).
 * A part with no copy has no reader to say what clears its state: the step stands after the line, at its own width
 * (p4-review-critic-craft-2#craft-2). */
export function DepValue({ dep, line }: { dep: EnvDep; line: string }) {
  const ink = waits(dep.state) ? "text-foreground" : "text-ink-2";
  if (!dep.at && dep.step) {
    const step = plainStep(dep.step);
    return (
      <span data-slot="env-dep" data-dep={dep.id} title={`${line} · ${step}`} className={cn(ASK_LINE, ink)}>
        <AskAfter cause={line} ask={step} />
      </span>
    );
  }
  return (
    <span data-slot="env-dep" data-dep={dep.id} className="flex min-w-0">
      {dep.at ? (
        <Link to={envPath(dep.at)} title={line} className={cn("min-w-0 truncate", LINK_LOOK, ink)}>
          {line}
        </Link>
      ) : (
        <span title={line} className={cn("min-w-0 truncate", ink)}>
          {line}
        </span>
      )}
    </span>
  );
}

/** The «Установлены» line's value (p1-assess-craft-env#cand-5): each folded row's name, a link to its copy in ink-2,
 * its whole «state · version · cause» in its title; one line, cut at its end. A part no longer «установлен» while the
 * line holds says its state beside its name, «ui-sdk — сломан» (design-2). */
export function FoldedDeps({ deps }: { deps: readonly EnvDep[] }) {
  return (
    <span className="block min-w-0 truncate text-ink-2">
      {deps.map((dep, i) => (
        <Fragment key={dep.id}>
          {i > 0 && " · "}
          <span data-slot="env-dep" data-dep={dep.id}>
            {dep.at ? (
              <Link to={envPath(dep.at)} title={depLine(dep)} className={cn(LINK_LOOK, "text-ink-2")}>
                {DEP_LABEL[dep.id]}
              </Link>
            ) : (
              <span title={depLine(dep)}>{DEP_LABEL[dep.id]}</span>
            )}
            {dep.state !== "installed" && <span className={cn(waits(dep.state) && "text-foreground")}> — {ENV_STATE[dep.state].compact}</span>}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

const DEP_LABEL = Object.fromEntries(DEPS.map((d) => [d.id, d.label])) as Record<EnvDep["id"], string>;
