// F222: čišćenje test podataka koje se čuje. supabase-js ne baca grešku, pa je golo `await admin...delete()` tiho
// ostavljalo redove i naloge u bazi. Svaki korak ide kroz step(); greška ne zaustavlja ostale korake.

import { inCleanup } from "./live-fixtures";

type StepError = { message: string; code?: string; status?: number };
export type Step = <T extends { error: StepError | null }>(operation: PromiseLike<T>) => Promise<T>;

/** Nalog koji je već obrisao sam test (npr. uklanjanje zaposlenog) nije neuspjelo čišćenje. */
const alreadyGone = (e: StepError) => e.code === "user_not_found";

/** Izvrši korake čišćenja i vrati spisak neuspjelih (prazan = sve obrisano). Za e2e: expect.soft(...).toEqual([]). */
export async function collectCleanup(run: (step: Step) => Promise<void>): Promise<string[]> {
  const failures: string[] = [];
  let n = 0;
  const step: Step = async <T extends { error: StepError | null }>(operation: PromiseLike<T>) => {
    n++;
    const url = (operation as { url?: unknown }).url; // PostgREST upit: tabela i filter u poruci
    const label = url instanceof URL ? `${url.pathname.replace("/rest/v1/", "")}${url.search}` : `korak ${n}`;
    let result: T;
    try {
      result = await operation;
    } catch (e) {
      result = { data: null, error: { message: e instanceof Error ? e.message : String(e) } } as unknown as T;
    }
    if (result.error && !alreadyGone(result.error)) failures.push(`${label}: ${result.error.message}`);
    return result;
  };
  try {
    // F229: brisanja liveOpts klijenta se ovdje ponavljaju na mrežnoj grešci (ne mogu napraviti drugi red)
    await inCleanup(() => run(step));
  } catch (e) {
    failures.push(`čišćenje prekinuto: ${e instanceof Error ? e.message : String(e)}`);
  }
  return failures;
}

/** Isto, za vitest afterAll: neuspjeh obara test fajl. */
export async function loudCleanup(run: (step: Step) => Promise<void>): Promise<void> {
  const failures = await collectCleanup(run);
  if (failures.length > 0) throw new Error(`čišćenje nije uspjelo: ${failures.join("; ")}`);
}
