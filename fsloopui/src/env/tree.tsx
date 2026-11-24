// `EnvTree` (surfaces/env.md → BLOCKS → Tree): the sources as they lie on disk, on ui-sdk's tree — each source a root,
// its folders under it, every folder's entries loaded when it first opens. A row is 32 px and opens with the 24 px
// margin and its rule, a dot there only where the node has a state (a link to nothing, a folder that did not load);
// then 16 px per level and a chevron on a branch — no file or folder icons, the chevron already tells a branch. Names
// are mono; a link reads «name ⇢ target», the target cut before its last two parts, so the end that tells targets
// apart stands whole (craft-9). A root names its kind once for its group (craft-10). A link the viewer does not follow
// is a leaf that says why in its title. The open address wears the current mark; the open folders are kept as last left.
import { Tree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from "@ui-sdk/react/tree";
import { ChevronRightIcon, LoaderCircleIcon } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { EnvEntry, EnvSource } from "../../shared/env.ts";
import { cn } from "@/lib/utils";
import { copyItem, Dot, Loading, MarginCell, Menu, TARGET_MARK, usePref, type MenuGroups } from "@/ui";
import { FOCUS_TREE_ROW } from "@/ui/marks.tsx";
import { pathEnds } from "../app/facts.tsx";
import { envPath } from "../app/routes.ts";
import type { EnvFolders } from "./state.tsx";
import { COPY, displayPath, folderFailed, LINK_BROKEN, LINK_OUTSIDE, moreEntries, NO_FOLDERS, rootKinds, sourceTitle, splitAt, TREE_LABEL, treeAnnouncement } from "./words.ts";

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
  const { dirs, failed, load } = folders;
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
    const title = entry.kind === "link" ? (entry.broken ? `${entry.name} — ${LINK_BROKEN}` : !entry.followed ? `${entry.name} — ${entry.refused ?? LINK_OUTSIDE}` : `${entry.name} ⇢ ${entry.target}`) : entry.refused ? `${entry.name} — ${entry.refused}` : entry.name;
    return (
      <TreeItem key={entry.name} value={at} branch={branch} label={entry.name} className={ITEM}>
        <TreeItemLabel data-env-node={at} title={title} className={cn(ROW, at === current && TARGET_MARK)}>
          <MarginCell className={MARGIN}>{entry.broken || why ? <Dot tone="warning" /> : null}</MarginCell>
          <span className={BODY}>
            <Chevron branch={branch} />
            <span className={cn("shrink-0 truncate font-mono text-xs text-foreground", entry.kind === "link" && "max-w-[60%]")}>{entry.name}</span>
            {entry.kind === "link" && (
              <span className="flex min-w-0 overflow-hidden font-mono text-xs whitespace-nowrap text-muted-foreground">
                <span className="shrink-0 whitespace-pre">{"⇢ "}</span>
                {entry.broken ? <span className="min-w-0 truncate">{LINK_BROKEN}</span> : entry.target && <LinkTarget target={entry.target} />}
              </span>
            )}
            {why && <span className="min-w-0 truncate text-xs text-foreground">{folderFailed(why)}</span>}
          </span>
        </TreeItemLabel>
        {branch && <TreeGroup>{entryRows(at)}</TreeGroup>}
      </TreeItem>
    );
  }

  return (
    <Menu kind="context" groups={menuGroups()} label={menuName ?? TREE_LABEL} header={menuName ? { text: menuName, title: (menuAt && displayPath(menuAt, sources)) ?? menuName } : null}>
      <div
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
          loadChildren={(value, { signal }) => abortable(load(value), signal)}
          onAction={(value) => {
            if (value.startsWith("source:") || isPlaceholder(value)) return;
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
                        <TreeItemLabel data-env-node={at} title={displayPath(at, sources) ?? f.label} className={cn(ROW, at === current && TARGET_MARK)}>
                          <MarginCell className={MARGIN}>{why ? <Dot tone="warning" /> : null}</MarginCell>
                          <span className={BODY}>
                            <Chevron branch />
                            <span className="shrink-0 truncate font-mono text-xs text-foreground">{f.label}</span>
                            {why && <span className="min-w-0 truncate text-xs text-foreground">{folderFailed(why)}</span>}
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

/** A link's target cut before its last two parts (p1-assess-craft-env#craft-9): what every target shares
 * («C:/Users/…», «~/.agents») gives way first, the end that tells it apart stands whole — the run page's own cut
 * (`pathEnds`); the whole target is the row's title. */
function LinkTarget({ target }: { target: string }) {
  const [head, tail] = pathEnds(target);
  return (
    <span data-slot="path" className="flex min-w-0">
      <span className="min-w-0 truncate">{head}</span>
      <span className="shrink-0">{tail}</span>
    </span>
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
