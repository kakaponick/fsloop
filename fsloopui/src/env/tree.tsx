// `EnvTree` (surfaces/env.md → BLOCKS → Tree): the sources as they lie on disk, on ui-sdk's tree — each source a root,
// its folders under it, every folder's entries loaded when it first opens. A row is 32 px and opens with the 24 px
// margin and its rule, a dot there only where the node has a state (a link to nothing, a folder that did not load);
// then 16 px per level and a chevron on a branch — no file or folder icons, the chevron already tells a branch. Names
// are mono; a link reads «name ⇢», its target whole in the row's title and in the reader's «Ссылка ведёт в» — cut to
// the row, it told nothing the name did not (p2-verdict-critic-craft-verdict#craft-1). Each root names its kind in one
// word (p2-assess-craft-env#craft-2). A folder that did not read says «не прочитана» after its name, its cause whole in
// its title; the reader the same press opens holds the cause and «Повторить». A link the viewer does not follow is a
// leaf that says why in its title. The open address wears the current mark, its row brought into view when it was not
// pressed here; the open folders are kept as last left. A press on a row opens it in the reader, except one that folds
// a folder the open address lies in (craft-4).
import { Tree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from "@ui-sdk/react/tree";
import { ChevronRightIcon, LoaderCircleIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { EnvEntry, EnvSource } from "../../shared/env.ts";
import { cn } from "@/lib/utils";
import { copyItem, Dot, Loading, MarginCell, Menu, revealIn, TARGET_MARK, usePref, type MenuGroups } from "@/ui";
import { FOCUS_TREE_ROW } from "@/ui/marks.tsx";
import { envPath } from "../app/routes.ts";
import type { EnvFolders } from "./state.tsx";
import { COPY, displayPath, folderFailed, LINK_BROKEN, LINK_OUTSIDE, moreEntries, NO_FOLDERS, rootKinds, sourceTitle, splitAt, TREE_LABEL, TREE_SCROLL, treeAnnouncement, UNREAD } from "./words.ts";

/** The open folders, kept in the browser as last left (`ui` → Persisted preferences). */
export const TREE_OPEN = "env:tree-open";
const rootOf = (id: string) => `source:${id}`;

/** A row that is no node — a folder's «и ещё N» or a source with no folders — keyed under a prefix no address has, so
 * a file named «x#more» stays a node (p1-review-critic-code-2#cand-22). */
export const placeholder = (kind: "more" | "none", at: string) => `${kind}:${at}`;
export const isPlaceholder = (value: string) => value.startsWith("more:") || value.startsWith("none:");

/** A folder's read as one tree waits for it: the read itself is the page's, shared by every tree, and runs on; this
 * tree stops waiting when ui-sdk aborts — its branch expanded again while it loads (cand-22). */
export function abortable(work: Promise<void>, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise((done, fail) => {
    signal.addEventListener("abort", () => fail(signal.reason), { once: true });
    work.then(done, fail);
  });
}

/** The folders an address lies in, outermost first: its source's root, then each folder down to its parent. */
export function ancestorsOf(at: string): string[] {
  const parsed = splitAt(at);
  if (!parsed) return [];
  const prefix = parsed.source === "user" ? "user:" : `${parsed.source}:`;
  return [rootOf(parsed.source), ...parsed.rel.slice(0, -1).map((_, i) => `${prefix}${parsed.rel.slice(0, i + 1).join("/")}`)];
}

/** A node opens as a folder: a folder, or a link the viewer follows into one. */
export const opensAsDir = (e: Pick<EnvEntry, "kind" | "targetKind" | "followed">) => e.kind === "dir" || (e.kind === "link" && e.followed && e.targetKind === "dir");

const ROW = "flex h-8 w-full min-w-0 cursor-pointer items-stretch text-left hover:bg-muted data-[disabled]:cursor-default data-[disabled]:hover:bg-transparent";
/** The margin cell's dot, centred in the 32 px row. */
const MARGIN = "items-center";
const BODY = "flex min-w-0 flex-1 items-center gap-1 pr-3 pl-[calc(0.25rem+(var(--tree-level)-1)*1rem)]";
/** A row's name; beside «не прочитана» it stands whole, up to the row less its chevron and a link's mark: which folder it
 * is reads first, and the note gives its room — the dot and the title say the rest. */
const nameClass = (unread: boolean) => cn("truncate font-mono text-xs text-foreground", unread ? "max-w-[calc(100%-2.5rem)] shrink-0" : "min-w-0");
const unreadNote = (why: string | undefined) => why && <span className="min-w-0 truncate text-xs text-ink-2">{UNREAD}</span>;
/** Focus stays on the item: its own row shows it, never the rows of its open group. */
const ITEM = FOCUS_TREE_ROW;

export interface EnvTreeProps {
  sources: readonly EnvSource[];
  /** The page's folders, held once for every tree on it (`EnvProvider`). */
  folders: EnvFolders;
  /** The open address: its folders open, its row marked. */
  current: string | null;
  /** A node chosen: its address. */
  onOpen: (at: string) => void;
  className?: string;
}

export function EnvTree({ sources, folders, current, onOpen, className }: EnvTreeProps) {
  const { dirs, failed, load, reopen } = folders;
  const [kept, keep] = usePref<string[]>(TREE_OPEN, [rootOf("user")]);

  // The open address's folders open when it is opened; a folder above it the user then closes stays closed.
  const [revealed, setRevealed] = useState(current);
  const [forced, setForced] = useState<string[]>(() => (current ? ancestorsOf(current) : []));
  if (revealed !== current) {
    setRevealed(current);
    setForced(current ? ancestorsOf(current) : []);
  }
  const expanded = useMemo(() => [...new Set([...kept, ...forced])], [kept, forced]);
  const setExpanded = (next: string[]) => {
    keep(next.filter((v) => !isPlaceholder(v)));
    setForced((f) => f.filter((v) => next.includes(v)));
    // a branch opened again draws its last listing: ui-sdk asks only for a branch that has no rows yet
    for (const at of next) if (!expanded.includes(at)) reopen(at);
  };

  // The folders open as last left and those the open address lies in are read before the tree shows, so nothing
  // moves under the reader once it has (Strict 1); a folder the page already holds is not read again.
  const unread = expanded.filter((at) => !at.startsWith("source:") && !(at in dirs) && !(at in failed)).join("\n");
  const [ready, setReady] = useState(false);
  if (!ready && !unread) setReady(true);
  useEffect(() => {
    if (!unread) return;
    let live = true;
    void Promise.allSettled(unread.split("\n").map(load)).then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [unread, load]);

  // An address opened from outside this tree — a status row, a place, a URL — brings its row into view once the folders
  // it lies in have answered, by as little as shows it; a row pressed here stays where it stands (rules/ui →
  // Conventions 12; p4-review-critic-craft-2#craft-18).
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef<string | null>(null);
  const reached = ready && (current === null || ancestorsOf(current).every((at) => at.startsWith("source:") || at in dirs || at in failed));
  useLayoutEffect(() => {
    if (!reached || shown.current === current) return;
    shown.current = current;
    const row = current && box.current?.querySelector<HTMLElement>(`[data-env-node="${CSS.escape(current)}"]`);
    const scroller = row && row.closest<HTMLElement>(`[data-slot=${TREE_SCROLL}]`);
    if (row && scroller) revealIn(scroller, row, { nearest: true, focus: false });
  }, [current, reached]);

  // the row the context menu opened on
  const [menuAt, setMenuAt] = useState<string | null>(null);
  /** The menu's header: the node's own name, never its internal address. */
  const menuName = menuAt && !menuAt.startsWith("source:") ? (splitAt(menuAt)?.rel.at(-1) ?? null) : null;
  const entryAt = (at: string): EnvEntry | null => {
    const parsed = splitAt(at);
    if (!parsed || parsed.rel.length < 2) return null;
    const parent = at.slice(0, at.lastIndexOf("/"));
    return dirs[parent]?.entries.find((e) => e.name === parsed.rel[parsed.rel.length - 1]) ?? null;
  };
  const menuGroups = (): MenuGroups => {
    if (!menuAt || menuAt.startsWith("source:")) return [];
    const path = displayPath(menuAt, sources);
    const entry = entryAt(menuAt);
    const items = [...(path ? [copyItem(COPY.path, path)] : []), ...(entry?.target ? [copyItem(COPY.target, entry.target)] : []), copyItem(COPY.address, `${window.location.origin}${envPath(menuAt)}`)];
    return [items];
  };

  if (!ready) return <Loading className={className} />;
  const kinds = rootKinds(sources);

  const entryRows = (at: string): ReactNode => {
    const dir = dirs[at];
    if (!dir) return null;
    return (
      <>
        {dir.entries.map((e) => entryNode(`${at}/${e.name}`, e))}
        {dir.more > 0 && (
          <TreeItem value={placeholder("more", at)} disabled className={ITEM}>
            <TreeItemLabel className={ROW}>
              <MarginCell className={MARGIN} />
              <span className={cn(BODY, "text-xs text-muted-foreground")}>
                <span className="w-4 shrink-0" />
                {moreEntries(dir.more)}
              </span>
            </TreeItemLabel>
          </TreeItem>
        )}
      </>
    );
  };

  function entryNode(at: string, entry: EnvEntry): ReactNode {
    const branch = opensAsDir(entry);
    const why = failed[at];
    const note = why ? folderFailed(why) : entry.kind !== "link" ? entry.refused : entry.broken ? LINK_BROKEN : !entry.followed ? (entry.refused ?? LINK_OUTSIDE) : null;
    const title = note ? `${entry.name} — ${note}` : entry.kind === "link" ? `${entry.name} ⇢ ${entry.target}` : entry.name;
    return (
      <TreeItem key={entry.name} value={at} branch={branch} label={entry.name} className={ITEM}>
        <TreeItemLabel data-env-node={at} title={title} className={cn(ROW, at === current && TARGET_MARK)}>
          <MarginCell className={MARGIN}>{entry.broken || why ? <Dot tone="warning" /> : null}</MarginCell>
          <span className={BODY}>
            <Chevron branch={branch} />
            <span className={cn(nameClass(Boolean(why)), entry.broken && "max-w-[60%] shrink-0")}>{entry.name}</span>
            {entry.kind === "link" && (
              <span className={cn("flex font-mono text-xs whitespace-nowrap text-muted-foreground", entry.broken ? "min-w-0" : "shrink-0")}>
                <span className="shrink-0 whitespace-pre">{entry.broken ? "⇢ " : "⇢"}</span>
                {entry.broken && <span className="min-w-0 truncate">{LINK_BROKEN}</span>}
              </span>
            )}
            {unreadNote(why)}
          </span>
        </TreeItemLabel>
        {branch && <TreeGroup>{entryRows(at)}</TreeGroup>}
      </TreeItem>
    );
  }

  return (
    <Menu kind="context" groups={menuGroups()} label={menuName ?? TREE_LABEL} header={menuName ? { text: menuName, title: (menuAt && displayPath(menuAt, sources)) ?? menuName } : null}>
      <div
        ref={box}
        className={cn("min-w-0", className)}
        onContextMenuCapture={(e) => {
          const node = (e.target as HTMLElement).closest<HTMLElement>("[data-slot=tree-item]")?.querySelector<HTMLElement>(":scope > [data-env-node]");
          setMenuAt(node?.dataset.envNode ?? null);
        }}
      >
        <Tree
          aria-label={TREE_LABEL}
          mode="none"
          expandOnPress
          current={current}
          expanded={expanded}
          onExpandedChange={(next) => setExpanded(next)}
          loadChildren={(value, { signal }) => (value.startsWith("source:") ? Promise.resolve() : abortable(load(value).then(() => undefined), signal))}
          onAction={(value) => {
            if (value.startsWith("source:") || isPlaceholder(value)) return;
            // a press that folds a folder the open address lies in tidies the tree; what is read stays (craft-4)
            if (current && expanded.includes(value) && ancestorsOf(current).includes(value)) return;
            shown.current = value;
            onOpen(value);
          }}
          announcement={({ type, label }) => treeAnnouncement(type, label)}
        >
          {sources.map((s, i) => (
            <TreeItem key={s.id} value={rootOf(s.id)} branch label={s.label} className={ITEM}>
              <TreeItemLabel data-env-node={rootOf(s.id)} title={sourceTitle(s)} className={ROW}>
                <MarginCell className={MARGIN} />
                <span className={BODY}>
                  <Chevron branch />
                  <span className="shrink-0 truncate text-sm font-semibold text-foreground">{s.label}</span>
                  {kinds[i] && <span className="min-w-0 truncate text-xs text-muted-foreground">· {kinds[i]}</span>}
                </span>
              </TreeItemLabel>
              <TreeGroup>
                {s.folders.length === 0 ? (
                  <TreeItem value={placeholder("none", rootOf(s.id))} disabled className={ITEM}>
                    <TreeItemLabel className={ROW}>
                      <MarginCell className={MARGIN} />
                      <span className={cn(BODY, "text-xs text-muted-foreground")}>{NO_FOLDERS}</span>
                    </TreeItemLabel>
                  </TreeItem>
                ) : (
                  s.folders.map((f) => {
                    const at = `${s.id}:${f.key}`;
                    const why = failed[at];
                    return (
                      <TreeItem key={f.key} value={at} branch label={f.label} className={ITEM}>
                        <TreeItemLabel data-env-node={at} title={[displayPath(at, sources) ?? f.label, why && folderFailed(why)].filter(Boolean).join(" — ")} className={cn(ROW, at === current && TARGET_MARK)}>
                          <MarginCell className={MARGIN}>{why ? <Dot tone="warning" /> : null}</MarginCell>
                          <span className={BODY}>
                            <Chevron branch />
                            <span className={nameClass(Boolean(why))}>{f.label}</span>
                            {unreadNote(why)}
                          </span>
                        </TreeItemLabel>
                        <TreeGroup>{entryRows(at)}</TreeGroup>
                      </TreeItem>
                    );
                  })
                )}
              </TreeGroup>
            </TreeItem>
          ))}
        </Tree>
      </div>
    </Menu>
  );
}

/** A branch's chevron, turning as it opens, a spinner while its folder loads; a leaf keeps the same 16 px. */
function Chevron({ branch }: { branch: boolean }) {
  if (!branch) return <span aria-hidden="true" className="w-4 shrink-0" />;
  return (
    <TreeItemIndicator className="flex size-4 shrink-0 items-center justify-center text-muted-foreground data-[expanded]:[&>svg]:rotate-90">
      {(state) => (state.loading ? <LoaderCircleIcon aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" /> : <ChevronRightIcon aria-hidden="true" className="size-3.5 transition-transform duration-fast" />)}
    </TreeItemIndicator>
  );
}
