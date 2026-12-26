import { PAGE } from "@/components/panel/ui";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className={`${PAGE} flex flex-1 flex-col gap-4`} aria-busy="true">
      <Skeleton className="h-9 w-full max-w-sm rounded-xl" />
      <Skeleton className="h-64 w-full max-w-md rounded-2xl" />
    </main>
  );
}
