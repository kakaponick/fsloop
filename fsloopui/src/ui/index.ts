// fsloopUI's shared components (DESIGN.md → Components): every presentational part a view builds from, over ui-sdk's
// components. A view imports from here, never a second copy of a part.
export { CLOSE, Dash, MissingLine, missingText, NotFound, NotRecorded, notFoundText, NUMBERED, numberRange, numberText, OBJECT_WORDS, type NumberedKind, type ObjectKind } from "./absent.tsx";
export { AddressMenu, addressWhat, itemName } from "./address.tsx";
export { Clamp, COLLAPSE, EXPAND, type ClampProps } from "./clamp.tsx";
export { ChoiceToggles, type Choice, type ChoiceTogglesProps } from "./choice-toggles.tsx";
export { CopyText, type CopyTextProps } from "./copy-text.tsx";
export { CountLink, type CountLinkProps } from "./count-link.tsx";
export { CountTabs, CountTabsContent, TabCount, type CountTab, type CountTabsProps } from "./count-tabs.tsx";
export { AppDialog, type AppDialogProps } from "./dialog.tsx";
export { Button, CONTROL_FOCUS, type ButtonProps, type ButtonSize, type ButtonVariant } from "./button.tsx";
export { BACKDROP, DIALOG_BOX } from "./dialog.tsx";
export { EmptyState, emptyStateText, emptyWhen, RESET_FILTERS, RESET_SEARCH, resetLabel, type EmptyStateProps, type EmptyWhen } from "./empty-state.tsx";
export { LIST_ROW, OVERLAY, OVERLAY_MOTION } from "./overlay.ts";
export { baseName, fileFailure, folderFailure } from "./failure.ts";
export { FactList, MORE, type Fact, type FactListProps, type LeadFact } from "./fact-list.tsx";
export { FIELD } from "./field.tsx";
export { GUTTER, VIEW_FRAME } from "./frame.ts";
export { FieldCap, type FieldCapProps } from "./field-cap.tsx";
export { InToolbar } from "./in-toolbar.ts";
export { ScrollBox, type CueEdge, type ScrollBoxProps } from "./overflow-cue.tsx";
export { Fold, FoldTrigger, useFold, type FoldProps } from "./fact-list.tsx";
export { flatItem, FlatList, focusListStop, focusSearch, listStop, type FlatListProps } from "./flat-list.tsx";
export { useAnnounce } from "./announce.ts";
export { FrameStrip, FrameThumb, FrameViewer, THUMB, WHEEL_GESTURE_GAP, type Frame } from "./frames.tsx";
export { ListPopover, type ListPopoverProps } from "./list-popover.tsx";
export { HeldStrip, heldStripText, heldVerb, type HeldCounts, type HeldLeftKind, type HeldNoun, type HeldVerb } from "./held-strip.tsx";
export { keyLabel, Keys } from "./kbd.tsx";
export { LINK_CLIP, LINK_LOOK, LinkButton } from "./link-button.tsx";
export { Loading, LOADING_WORD } from "./loading.tsx";
export {
  codeLine,
  cutLine,
  ExpandChevron,
  ExpandRow,
  firstSentence,
  ASK_LINE,
  AskAfter,
  FOUND_INSIDE,
  GROUP_HEADING,
  GroupHeading,
  LIST_MARK,
  lineNodes,
  ListCaption,
  ListRow,
  MarginCell,
  ROW_RULE,
  rowLine,
  runLine,
  useOpenRows,
  type ExpandRowProps,
  type GroupHeadingProps,
  type ListLine,
  type ListRowProps,
  type MarginCellProps,
  type MeasureText,
  type RowLine,
  type RowSearch,
  type RunLine,
} from "./list.tsx";
export { EDGE_MS, FOCUS_ROW, markProps, OUT_OF_FILTER, OutOfFilter, OwnMark, TARGET_MARK, useEdgeMarks, type MarkState } from "./marks.tsx";
export { Message, type MessageProps } from "./message.tsx";
export { OPEN_FRAME } from "./marks.tsx";
export { copyItem, copyLabel, Menu, PLACE_WHAT, type MenuAction, type MenuChoice, type MenuGroups, type MenuHeader, type MenuItem } from "./menu.tsx";
export { PartFailed, partFailedText, RETRY, type Gender } from "./part-failed.tsx";
export { UiProvider } from "./provider.tsx";
export { RunningText, parseBlocks, type Paint, type RenderCode, type Resolve, type RunningTextProps } from "./running-text.tsx";
export { comboboxValueText, CountCombobox, CountSelect, OptionCount, SELECT_MAX_OPTIONS, type CountOption } from "./select.tsx";
export { Dot, StatusDot, stateWord, type DotState, type StatusDotProps } from "./status-dot.tsx";
export { REVEAL_GAP, revealIn, SCROLLER, useReveal, type RevealOptions } from "./reveal.ts";
export { readPref, usePref, writePref } from "./storage.ts";
export { AppToaster, copyText, notify, TOAST_MAX_TITLE, toastTitle, type ToastAction } from "./toast.tsx";
export { GlossaryTooltip, glossaryFrom, glossaryLines, GLOSSARY_MAX_ENTRIES, GLOSSARY_MAX_LINE, Hint, type GlossaryEntry } from "./tooltip.tsx";
export { isTextField, useShortcut } from "./use-shortcut.ts";
