// What every screen of fsloopUI stands in: the one toaster. ui-sdk's tooltips group and time themselves without a
// provider (ui-sdk tooltip → Delay and Grouping), so none wraps the app.
import type { ReactNode } from "react";
import { AppToaster } from "./toast.tsx";

export function UiProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <AppToaster />
    </>
  );
}
