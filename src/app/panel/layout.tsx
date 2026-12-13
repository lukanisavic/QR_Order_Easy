import { Suspense } from "react";
import { PanelLayoutContent } from "./layout-content";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <PanelLayoutContent>{children}</PanelLayoutContent>
    </Suspense>
  );
}
