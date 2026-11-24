// `EnvTree` (surfaces/env.md → BLOCKS → Tree): the sources as they lie on disk, on ui-sdk's tree — each source a root,
// its folders under it, every folder's entries loaded when it first opens. A row is 32 px and opens with the 24 px
// margin and its rule, a dot there only where the node has a state (a link to nothing, a folder that did not load);
// then 16 px per level and a chevron on a branch — no file or folder icons, the chevron already tells a branch. Names
// are mono; a link reads «name ⇢ target», the target cut first. A link the viewer does not follow is a leaf that says
// why in its title. The open address wears the current mark; the open folders are kept as last left.
import { Tree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from "@ui-sdk/react/tree";
import { ChevronRightIcon, LoaderCircleIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { EnvDir, EnvEntry, EnvSource } from "../../shared/env.ts";
import { useApi } from "@/api";
import { cn } from "@/lib/utils";
import { copyItem, Dot, Loading, Menu, TARGET_MARK, usePref, type MenuGroups } from "@/ui";
import { envPath } from "../app/routes.ts";
import { COPY, displayPath, folderFailed, LINK_BROKEN, LINK_OUTSIDE, moreEntries, NO_FOLDERS, sourceKind, sourceTitle, splitAt, TREE_LABEL } from "./words.ts";

/** The open folders, kept in the browser as last left (`ui` → Persisted preferences). */
export const TREE_OPEN = "env:tree-open";
const rootOf = (id: string) => `source:${id}`;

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
const MARGIN = "flex w-margin shrink-0 items-center justify-center border-r border-rule";
const BODY = "flex min-w-0 flex-1 items-center gap-1 pr-3 pl-[calc(0.25rem+(var(--tree-level)-1)*1rem)]";
/** Focus stays on the item: its own row shows it, never the rows of its open group. */
const ITEM = "outline-none [&:focus-visible>[data-slot=tree-label]]:shadow-focus-row";

export interface EnvTreeProps {
  sources: readonly EnvSource[];
  /** Moves with every read of the environment: the open folders are read again, in place. */
  version: number;
  /** The open address: its folders open, its row marked. */
  current: string | null;
  /** A node chosen: its address. */
  onOpen: (at: string) => void;
  className?: string;
}

export function EnvTree({ sources, version, current, onOpen, className }: EnvTreeProps) {
  const api = useApi();
  const [dirs, setDirs] = useState<Record<string, EnvDir>>({});
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [kept, keep] = usePref<string[]>(TREE_OPEN, [rootOf("user")]);
  const [ready, setReady] = useState(false);
  /** The folders read so far: what a new read of the environment reads again. */
  const read = useRef(new Set<string>());

  /** One folder read: its entries, or why not — then a rejection, so ui-sdk marks the branch failed. */
  const load = useCallback(
    async (at: string): Promise<void> => {
      if (at.startsWith("source:")) return;
      let cause: string | null = null;
      try {
        const res = await api.envDir(at);
        if (res.ok) {
          read.current.add(at);
          setDirs((d) => ({ ...d, [at]: res.value }));
          setFailed((f) => {
            if (!(at in f)) return f;
            const rest = { ...f };
            delete rest[at];
            return rest;
          });
          return;
        }
        cause = res.cause ?? res.error;
      } catch (e) {
        cause = e instanceof Error ? e.message : String(e);
      }
      setFailed((f) => ({ ...f, [at]: cause as string }));
      throw new Error(cause as string);
    },
    [api],
  );

  // The open address's folders open when it is opened; a folder above it the user then closes stays closed.
  const [revealed, setRevealed] = useState(current);
  const [forced, setForced] = useState<string[]>(() => (current ? ancestorsOf(current) : []));
  if (revealed !== current) {
    setRevealed(current);
    setForced(current ? ancestorsOf(current) : []);
  }
  const expanded = useMemo(() => [...new Set([...kept, ...forced])], [kept, forced]);
  const setExpanded = (next: string[]) => {
    keep(next.filter((v) => !v.endsWith("#more")));
    setForced((f) => f.filter((v) => next.includes(v)));
  };

  // The folders open as last left and those the open address lies in are read before the tree shows, so nothing
  // moves under the reader once it has (Strict 1).
  useEffect(() => {
    const missing = expanded.filter((at) => !at.startsWith("source:") && !read.current.has(at));
    if (!missing.length) {
      setReady(true);
      return;
    }
    let live = true;
    void Promise.allSettled(missing.map(load)).then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [expanded, load]);

  // A new read of the environment: every folder shown is read again and replaced where it stands.
  const seen = useRef(version);
  useEffect(() => {
    if (seen.current === version) return;
    seen.current = version;
    for (const at of read.current) void load(at).catch(() => {});
  }, [version, load]);

  // the row the context menu opened on
  const [menuAt, setMenuAt] = useState<string | null>(null);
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

  const entryRows = (at: string): ReactNode => {
    const dir = dirs[at];
    if (!dir) return null;
    return (
      <>
        {dir.entries.map((e) => entryNode(`${at}/${e.name}`, e))}
        {dir.more > 0 && (
          <TreeItem value={`${at}#more`} disabled className={ITEM}>
            <TreeItemLabel className={ROW}>
              <span className={MARGIN} />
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
          <span className={MARGIN}>{entry.broken || why ? <Dot tone="warning" /> : null}</span>
          <span className={BODY}>
            <Chevron branch={branch} />
            <span className={cn("shrink-0 truncate font-mono text-xs text-foreground", entry.kind === "link" && "max-w-[60%]")}>{entry.name}</span>
            {entry.kind === "link" && <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">⇢ {entry.broken ? LINK_BROKEN : entry.target}</span>}
            {why && <span className="min-w-0 truncate text-xs text-foreground">{folderFailed(why)}</span>}
          </span>
        </TreeItemLabel>
        {branch && <TreeGroup>{entryRows(at)}</TreeGroup>}
      </TreeItem>
    );
  }

  return (
    <Menu kind="context" groups={menuGroups()} label={menuAt ?? TREE_LABEL} header={menuAt ? { text: menuAt } : null}>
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
          loadChildren={(value) => load(value)}
          onAction={(value) => {
            if (value.startsWith("source:") || value.endsWith("#more")) return;
            onOpen(value);
          }}
          announcement={({ type, label }) => ({ expanded: `${label}: открыта`, collapsed: `${label}: закрыта`, loading: `${label}: загрузка…`, "load-failed": `Папка ${label} не прочитана — откройте ещё раз` })[type] ?? null}
        >
          {sources.map((s) => (
            <TreeItem key={s.id} value={rootOf(s.id)} branch label={s.label} className={ITEM}>
              <TreeItemLabel data-env-node={rootOf(s.id)} title={sourceTitle(s)} className={ROW}>
                <span className={MARGIN} />
                <span className={BODY}>
                  <Chevron branch />
                  <span className="shrink-0 truncate text-sm font-semibold text-foreground">{s.label}</span>
                  <span className="min-w-0 truncate text-xs text-muted-foreground">· {sourceKind(s)}</span>
                </span>
              </TreeItemLabel>
              <TreeGroup>
                {s.folders.length === 0 ? (
                  <TreeItem value={`${rootOf(s.id)}#more`} disabled className={ITEM}>
                    <TreeItemLabel className={ROW}>
                      <span className={MARGIN} />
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
                          <span className={MARGIN}>{why ? <Dot tone="warning" /> : null}</span>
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

/** A branch's chevron, turning as it opens, a spinner while its folder loads; a leaf keeps the same 16 px. */
function Chevron({ branch }: { branch: boolean }) {
  if (!branch) return <span aria-hidden="true" className="w-4 shrink-0" />;
  return (
    <TreeItemIndicator className="flex size-4 shrink-0 items-center justify-center text-muted-foreground data-[expanded]:[&>svg]:rotate-90">
      {(state) => (state.loading ? <LoaderCircleIcon aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" /> : <ChevronRightIcon aria-hidden="true" className="size-3.5 transition-transform duration-fast" />)}
    </TreeItemIndicator>
  );
}
