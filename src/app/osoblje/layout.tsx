import { Suspense } from "react";
import { OsobljeLayoutContent } from "./layout-content";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="theme-brand flex-1" />}>
      <OsobljeLayoutContent>{children}</OsobljeLayoutContent>
    </Suspense>
  );
}
