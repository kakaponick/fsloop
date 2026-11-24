// The toast (ui → Toast; rules/ui → Conventions 6) on ui-sdk's toast: it reports the result of the user's own action —
// a title of at most 60 characters, at most one action. Success leaves on its own; a failure stays until closed. An
// event the user did not start is never a toast. The copy helper copies, then says «Скопировано: <что>» (the design
// check). A toast is raised like every overlay; what it reports shows as a dot — green for done, red for a failure —
// never a fill (ui → Status color is a dot).
import { Toast, ToastAction, ToastClose, ToastDescription, ToastRegion, ToastTitle, toast } from "@ui-sdk/react/toast";
import { XIcon } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button.tsx";
import { OVERLAY } from "./overlay.ts";
import { Dot } from "./status-dot.tsx";

export const TOAST_MAX_TITLE = 60;

export interface ToastAction {
  label: string;
  onClick: () => void;
}

/** A title over the bound is cut with «…»: a caller's long value (a path, a cause) never stretches the toast. */
export const toastTitle = (title: string): string => (title.length > TOAST_MAX_TITLE ? `${title.slice(0, TOAST_MAX_TITLE - 1)}…` : title);
const bounded = toastTitle;

export const notify = {
  /** A success: leaves on its own. */
  success: (title: string) => toast.success(bounded(title)),
  /** A failure: stays until closed; the cause goes under the title, the action (Повторить) beside it. */
  error: (title: string, { cause, action }: { cause?: string; action?: ToastAction } = {}) =>
    toast.error(bounded(title), { description: cause, duration: Number.POSITIVE_INFINITY, action: action && { label: action.label, onAction: () => action.onClick() } }),
};

/** Copies a value — a selection joined by newlines — then raises «Скопировано: <что>»; a refusal says why. */
export async function copyText(value: string | readonly string[], what: string): Promise<boolean> {
  const text = typeof value === "string" ? value : value.join("\n");
  try {
    if (!navigator.clipboard) throw new DOMException("clipboard", "NotAllowedError");
    await navigator.clipboard.writeText(text);
    notify.success(`Скопировано: ${what}`);
    return true;
  } catch (error) {
    notify.error(`Не скопировано: ${what}`, { cause: copyCause(error) });
    return false;
  }
}

/** Why a copy failed, in the user's words: the browser's refusal is named; any other cause is shown as written. */
function copyCause(error: unknown): string {
  if (error instanceof DOMException && error.name === "NotAllowedError") return "браузер не дал доступа к буферу обмена — скопируйте ещё раз, когда вкладка в фокусе";
  return error instanceof Error ? error.message : String(error);
}

export const CLOSE_TOAST = "Закрыть уведомление";

/** The app's one toaster: bottom right, newest at the bottom, each toast 320 px wide. */
export function AppToaster() {
  // the queue outlives the region: what it still shows when the app leaves goes with it
  useEffect(() => () => void toast.dismiss(), []);
  return (
    <ToastRegion side="bottom" align="end" aria-label="Уведомления" className="fixed right-4 bottom-4 z-50 m-0 flex w-80 flex-col-reverse gap-2 p-0">
      {(item) => (
        <Toast className={cn(OVERLAY, "flex items-start gap-2 p-3 transition-[opacity,translate] duration-(--duration-base) ease-(--ease) data-[starting-style]:translate-y-1 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-(--duration-fast) motion-reduce:transition-none")}>
          <Dot tone={item.type === "error" ? "danger" : "success"} className="mt-1.5" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <ToastTitle className="text-sm break-words text-foreground" />
            <ToastDescription className="text-xs break-words text-ink-2" />
            {item.action && <ToastAction render={<Button variant="outline" size="sm" className="mt-2 self-start" />} />}
          </div>
          {item.type === "error" && (
            <ToastClose render={<Button variant="ghost" size="icon-xs" aria-label={CLOSE_TOAST} className="-mt-1 -mr-1" />}>
              <XIcon aria-hidden="true" />
            </ToastClose>
          )}
        </Toast>
      )}
    </ToastRegion>
  );
}
