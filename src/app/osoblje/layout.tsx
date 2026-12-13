import { Suspense } from "react";
import { OsobljeLayoutContent } from "./layout-content";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <OsobljeLayoutContent>{children}</OsobljeLayoutContent>
    </Suspense>
  );
}
