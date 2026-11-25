// The environment's reader (surfaces/env.md → BLOCKS → Reader): what the open address is, outcome first (`ux 9`). Its
// title in lg, then one fact list — for a dependency's copy what its state means with the step that clears it (the
// state word is the status row's), where a launch finds it and its checks, then
// the path, each link hop, the version where its status row no longer says it, what was masked; behind «Подробнее»
// where the version is recorded, what the folder holds, when it changed, what was hidden — then the document: a folder's SKILL.md or README, an opened markdown file as running text, any other text
// as one mono block that scrolls sideways. A binary, a cut, a refused or a missing file says so in its place. The
// registry (`at=hooks`) lists every hook a settings file registers, grouped by that file, each script linked to its
// node in the tree. A new read of the environment reads the open address again and replaces it where it stands. What
// the address is — a folder or a file — comes from its folder's listing, which the page holds for the tree, so it is
// asked for once (p2-assess-craft-env#craft-6).
import { CopyIcon } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { Link } from "react-router-dom";
import { depLine, DEPS, ENV_STATE, statusFold, TEXT_MAX, waits, type EnvDep, type EnvDir, type EnvEntry, type EnvFile, type EnvSnapshot } from "../../shared/env.ts";
import type { Tone } from "../../shared/states.ts";
import { mskDateTime, mskTime } from "../../shared/text.ts";
import { useApi, type EnvRead } from "@/api";
import { cn } from "@/lib/utils";
import { Button, copyLabel, copyText, Dash, Dot, FactList, flatItem, FlatList, GroupHeading, Hint, LINK_LOOK, ListRow, Loading, PartFailed, RunningText, ScrollBox, type Fact } from "@/ui";
import { envPath } from "../app/routes.ts";
import type { EnvFolders } from "./state.tsx";
import { opensAsDir } from "./tree.tsx";
import {
  binaryText,
  bytes,
  checksPassed,
  contentsText,
  COPY,
  displayPath,
  EMPTY_FOLDER,
  FACT,
  hiddenText,
  hookEvents,
  hops,
  HOOKS_CAPTION,
  HOOKS_TITLE,
  maskedText,
  NO_HOOKS,
  NOUN_HOOK,
  PROGRAM_GLOSSARY,
  refusedText,
  SCRIPT_FOUND,
  SCRIPT_MISSING,
  splitAt,
  stateMeaning,
  truncatedText,
} from "./words.ts";

export interface EnvReaderProps {
  at: string;
  snap: EnvSnapshot;
  /** Moves with every read of the environment: the open address is read again. */
  version: number;
  /** The page's folders: the open address's entry is read from its folder's listing there. */
  folders: EnvFolders;
  now: number;
  /** The title, where focus lands once a node is chosen in the narrow tree. */
  titleRef?: Ref<HTMLHeadingElement>;
}

const MAIN_DOCS = ["SKILL.md", "README.md"];

type Read =
  | { kind: "dir"; dir: EnvDir; entry: EnvEntry | null; doc: { name: string; read: EnvRead<EnvFile> } | null }
  | { kind: "file"; file: EnvFile; entry: EnvEntry | null }
  | { kind: "refused"; cause: string }
  | { kind: "missing"; error: string; cause: string | null }
  | { kind: "failed"; cause: string };

export function EnvReader({ at, snap, version, folders, now, titleRef }: EnvReaderProps) {
  if (at === "hooks") return <HooksRegistry snap={snap} titleRef={titleRef} />;
  return <NodeReader at={at} snap={snap} version={version} folders={folders} now={now} titleRef={titleRef} />;
}

function Title({ text, titleRef }: { text: string; titleRef?: Ref<HTMLHeadingElement> }) {
  return (
    <h2 ref={titleRef} tabIndex={-1} data-slot="env-reader-title" title={text} className="m-0 truncate title-lg text-foreground outline-none">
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

/** «Состояние»: the state's dot, what the state means and the step that clears it — its word is the status row's
 * above, or «Установлены»'s (p2-assess-craft-env#craft-5) —, as running text, so a command the step names reads in
 * mono (craft-3; common.md → «An error names what failed and its way out»). */
function StateValue({ dep }: { dep: EnvDep }) {
  return (
    <div className={MARKED}>
      {marked(
        ENV_STATE[dep.state].tone,
        <RunningText text={[stateMeaning(dep.state), dep.step].filter(Boolean).join(" · ")} measure={false} className="text-sm" renderCode={(body) => <code className="font-mono text-xs whitespace-nowrap">{body}</code>} />,
        "div",
      )}
    </div>
  );
}

/** A place's «навык 4.7.0 · программа 0.1.16»: each scale with its version one run the line never splits, the line
 * breaking only at « · » between them (p3-review-critic-craft#craft-5). */
const versionRuns = (version: string) =>
  version.split(" · ").map((part, i) => (
    <Fragment key={part}>
      {i > 0 && " · "}
      <span data-slot="place-version" className="whitespace-nowrap">
        {part}
      </span>
    </Fragment>
  ));

/** The outcome rows of a dependency's copy, each fact once (`ux 2`): what its state means with the step that clears
 * it (its cause is the fact of the rows below), where a launch finds it, and the checks whose fact no other row shows
 * — none at all when every failed check stands in another row, where a count would only ask «which?» (craft-6). */
function outcomeFacts(dep: EnvDep): Fact[] {
  const failed = dep.checks.filter((c) => !c.ok && !c.shownIn);
  const shownElsewhere = dep.checks.some((c) => !c.ok && c.shownIn);
  const passed = dep.checks.filter((c) => c.ok).length;
  // a failed check leads with the dot of what it holds up; on a copy still «установлен», the amber of «устарел»
  const tone = waits(dep.state) ? ENV_STATE[dep.state].tone : ENV_STATE.outdated.tone;
  const facts: Fact[] = [
    { key: "state", label: FACT.state, outcome: true, value: <StateValue dep={dep} /> },
    {
      key: "places",
      label: FACT.places,
      // impeccable's places say its program's version beside the skill's: the label says what «программа» is (craft-1)
      glossary: dep.id === "impeccable" ? PROGRAM_GLOSSARY : undefined,
      outcome: true,
      value: dep.places.length ? (
        <ul role="list" className="m-0 flex list-none flex-col p-0">
          {dep.places.map((p) => (
            <li key={`${p.who}|${p.path}`} className={MARKED}>
              {marked(
                p.state !== "installed" ? ENV_STATE[p.state].tone : null,
                <>
                  {p.who} — {p.path ? <SlashPath path={p.path} /> : ENV_STATE[p.state].compact}
                  {p.version && <span className="text-ink-2"> {versionRuns(p.version)}</span>}
                  {p.path && p.state !== "installed" && (
                    <>
                      <span className="text-ink-2"> · </span>
                      <span data-slot="place-state" className="whitespace-nowrap">
                        {ENV_STATE[p.state].compact}
                      </span>
                    </>
                  )}
                  {p.chain.length > 1 && <span className="text-muted-foreground"> · {hops(p.chain.length)}</span>}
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
  if (failed.length || !shownElsewhere)
    facts.push({
      key: "checks",
      label: FACT.checks,
      outcome: true,
      value: !dep.checks.length ? (
        <Dash />
      ) : failed.length ? (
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
        <span className="text-ink-2">{checksPassed(passed, dep.checks.length)}</span>
      ),
    });
  return facts;
}

function PathValue({ path }: { path: string }) {
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1">
      <span className="min-w-0">
        <SlashPath path={path} />
      </span>
      <Hint label={copyLabel(COPY.path)}>
        <Button size="icon-xs" aria-label={copyLabel(COPY.path)} onClick={() => void copyText(path, COPY.path)}>
          <CopyIcon />
        </Button>
      </Hint>
    </span>
  );
}

const time = (iso: string, now: number) => <span title={mskDateTime(iso)}>{mskTime(iso, now)}</span>;

/** The folder an address lies in, and its own name; a source's top folder has none above it in the tree. */
function placeOf(at: string): { parent: string | null; name: string } {
  const parsed = splitAt(at);
  return { parent: parsed && parsed.rel.length > 1 ? at.slice(0, at.lastIndexOf("/")) : null, name: parsed?.rel[parsed.rel.length - 1] ?? at };
}

function NodeReader({ at, snap, version, folders, now, titleRef }: Omit<EnvReaderProps, "at"> & { at: string }) {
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
    (async (): Promise<Read> => {
      // its folder's listing — the tree reads it anyway, and a read in flight is shared — says what the address is
      const up = parent ? (held.current.dirs[parent] ?? (await held.current.load(parent).catch(() => null))) : null;
      const entry = up?.entries.find((e) => e.name === name) ?? null;
      const asDir = parent === null || (entry ? opensAsDir(entry) : null);
      let dirError: { error: string; cause: string | null } | null = null;
      if (asDir !== false) {
        const dir = await api.envDir(at);
        if (dir.ok) {
          const main = MAIN_DOCS.map((n) => dir.value.entries.find((e) => e.kind !== "dir" && !opensAsDir(e) && e.name === n && !e.refused)).find(Boolean);
          return { kind: "dir", dir: dir.value, entry, doc: main ? { name: main.name, read: await api.envFile(`${at}/${main.name}`) } : null };
        }
        if (dir.status === 403) return { kind: "refused", cause: dir.cause ?? dir.error };
        if (asDir) return { kind: "missing", error: dir.error, cause: dir.cause };
        // not in its folder's listing: a file, if it is anything
        dirError = { error: dir.error, cause: dir.cause };
      }
      const file = await api.envFile(at);
      if (file.ok) return { kind: "file", file: file.value, entry };
      if (file.status === 403) return { kind: "refused", cause: file.cause ?? file.error };
      return { kind: "missing", error: file.status === 404 || !dirError ? file.error : dirError.error, cause: file.status === 404 || !dirError ? file.cause : (dirError.cause ?? file.cause) };
    })().then(
      (r) => live && setRead({ at, read: r }),
      (e) => live && setRead({ at, read: { kind: "failed", cause: e instanceof Error ? e.message : String(e) } }),
    );
    return () => {
      live = false;
    };
  }, [api, at, version, attempt]);

  const { parent, name } = placeOf(at);
  // a new address shows the spinner; a re-read of the same one keeps what it shows until the answer
  if (!read || read.at !== at) return <Loading className="min-h-40" />;
  const r = read.read;
  const dep = snap.deps.find((d) => d.at === at) ?? null;
  const path = displayPath(at, snap.sources);
  // the listing the page holds now, where the folder was read again since
  const entry = r.kind === "dir" || r.kind === "file" ? ((parent ? folders.dirs[parent]?.entries.find((e) => e.name === name) : undefined) ?? r.entry) : null;
  const facts: Fact[] = [...(dep ? outcomeFacts(dep) : [])];
  // the facts the operator decides by least, behind «Подробнее», so the document starts in the first viewport (craft-4)
  const more: Fact[] = [];
  if (path) facts.push({ key: "path", label: FACT.path, value: <PathValue path={path} /> });
  if (entry?.kind === "link")
    facts.push({
      key: "link",
      label: FACT.link,
      value: (
        <span className="flex min-w-0 flex-col">
          {entry.chain.map((hop, i) => (
            <span key={`${i}-${hop}`} className="font-mono text-xs">
              ⇢ <SlashPath path={hop} />
            </span>
          ))}
        </span>
      ),
    });
  // a status row holds its version; a row folded into «Установлены» does not, so the reader says it (craft-2)
  if (dep?.version && statusFold(snap.deps).includes(dep.id)) facts.push({ key: "version", label: FACT.version, value: dep.version });
  if (dep?.recordedIn) more.push({ key: "recorded", label: FACT.recorded, value: <SlashPath path={dep.recordedIn} /> });
  if (r.kind === "dir") {
    const folders = r.dir.entries.filter(opensAsDir).length;
    more.push({ key: "contents", label: FACT.contents, value: contentsText(r.dir.entries.length - folders + r.dir.more, folders) });
    if (r.dir.hiddenDot) more.push({ key: "hidden", label: FACT.hidden, value: hiddenText(r.dir.hiddenDot) });
  }
  if (r.kind === "file") more.push({ key: "size", label: FACT.size, value: bytes(r.file.size) });
  const mtime = r.kind === "file" ? r.file.mtime : entry?.mtime;
  if (mtime) more.push({ key: "modified", label: FACT.modified, value: time(mtime, now) });
  if (r.kind === "file" && r.file.masked) facts.push({ key: "masked", label: FACT.masked, value: maskedText(r.file.masked) });
  if (r.kind === "dir" && r.doc?.read.ok && r.doc.read.value.masked) facts.push({ key: "masked", label: FACT.masked, value: maskedText(r.doc.read.value.masked, r.doc.name) });

  return (
    <article data-slot="env-reader" aria-label={name} className="flex min-w-0 flex-col gap-4 pt-4">
      <Title text={name} titleRef={titleRef} />
      {(r.kind === "dir" || r.kind === "file") && <FactList facts={facts} more={more} foldKey="env" label={name} />}
      {r.kind === "dir" && (r.doc ? <Document name={r.doc.name} read={r.doc.read} /> : !r.dir.entries.length && <p className="m-0 text-sm text-ink-2">{EMPTY_FOLDER}</p>)}
      {r.kind === "file" && <FileText name={name} file={r.file} />}
      {r.kind === "refused" && (
        <>
          {dep && <FactList facts={facts} label={name} />}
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
      {r.kind === "failed" && <PartFailed what={name} cause={r.cause} onRetry={() => setAttempt((n) => n + 1)} />}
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

function FileText({ name, file }: { name: string; file: EnvFile }) {
  if (file.binary) return <p className="m-0 text-sm text-ink-2">{binaryText(file.size)}</p>;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {file.truncated && <p className="m-0 text-xs text-muted-foreground">{truncatedText(TEXT_MAX, file.size)}</p>}
      {/\.md$/i.test(name) ? (
        <RunningText text={markdown(file.text ?? "")} />
      ) : (
        <ScrollBox tag="pre" slot="env-text" frameClassName="max-w-full" className="m-0 max-w-full overflow-x-auto rounded-md border border-border bg-code px-3 py-2 font-mono text-xs [scrollbar-gutter:stable]" inner={<code className="block w-max min-w-full" />}>
          {file.text}
        </ScrollBox>
      )}
    </div>
  );
}

/** The hooks every settings file registers, one row per script and matcher, grouped by the file. */
function HooksRegistry({ snap, titleRef }: { snap: EnvSnapshot; titleRef?: Ref<HTMLHeadingElement> }) {
  const dep = snap.deps.find((d) => d.id === "hooks") ?? null;
  const groups = new Map<string, { script: string; matcher: string | null; events: string[]; exists: boolean; at: string | null }[]>();
  for (const h of snap.hooks) {
    let rows = groups.get(h.settings);
    if (!rows) groups.set(h.settings, (rows = []));
    const row = rows.find((r) => r.script === h.script && r.matcher === h.matcher);
    if (row) {
      if (!row.events.includes(h.event)) row.events.push(h.event);
    } else rows.push({ script: h.script, matcher: h.matcher, events: [h.event], exists: h.exists, at: h.at });
  }
  return (
    <article data-slot="env-reader" aria-label={HOOKS_TITLE} className="flex min-w-0 flex-col gap-4 pt-4">
      <Title text={HOOKS_TITLE} titleRef={titleRef} />
      <p data-slot="env-hooks-caption" className="-mt-2 m-0 max-w-measure text-xs text-muted-foreground">
        {HOOKS_CAPTION}
      </p>
      {dep && <FactList facts={outcomeFacts(dep).filter((f) => f.key !== "places")} label={HOOKS_TITLE} />}
      {groups.size === 0 ? (
        <p className="m-0 text-sm text-ink-2">{NO_HOOKS}</p>
      ) : (
        <FlatList label={HOOKS_TITLE}>
          {[...groups].map(([settings, rows]) => (
            <Fragment key={settings}>
              <GroupHeading label={<span className="font-mono">{settings}</span>} count={rows.length} noun={NOUN_HOOK} />
              {rows.map((row) => {
                const fact = row.exists ? SCRIPT_FOUND : SCRIPT_MISSING;
                const name = { text: <span className="font-mono font-normal">{row.script}</span>, title: row.script };
                const second = hookEvents(row.events, row.matcher);
                const key = `${settings}|${row.script}|${row.matcher}`;
                return row.at ? (
                  <ListRow key={key} {...flatItem(key)} name={name} fact={fact} second={second} render={<Link to={envPath(row.at)} />} />
                ) : (
                  <ListRow key={key} {...flatItem(key)} name={name} fact={<span className={cn(!row.exists && "text-foreground")}>{fact}</span>} second={second} tone={row.exists ? undefined : "warning"} />
                );
              })}
            </Fragment>
          ))}
        </FlatList>
      )}
    </article>
  );
}

/** The status list's value of a row: «state · version · cause» as a link to its copy, one line, whole in its title —
 * its dot stands in the row's margin; ink-1 where it waits on the operator, ink-2 where it is in place (The Lead Rule). */
export function DepValue({ dep, line }: { dep: EnvDep; line: string }) {
  const ink = waits(dep.state) ? "text-foreground" : "text-ink-2";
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
 * its whole «state · version · cause» in its title; one line, cut at its end. */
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
          </span>
        </Fragment>
      ))}
    </span>
  );
}

const DEP_LABEL = Object.fromEntries(DEPS.map((d) => [d.id, d.label])) as Record<EnvDep["id"], string>;
