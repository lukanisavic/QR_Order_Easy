// F125: čita vitest JSON izvještaj i za svaki test ispisuje "<status> <KILLED|PASSED|OTHER> <naslov>".
// KILLED = test je pao AssertionError-om čija poruka sadrži zadatu oznaku provjere (npr. "orders.insert"),
// tj. pao je baš zbog te provjere, a ne zbog hook-a, mreže ili druge provjere.
import { readFileSync } from "node:fs";

const [file, label] = process.argv.slice(2);
const report = JSON.parse(readFileSync(file, "utf8"));
for (const suite of report.testResults ?? []) {
  for (const t of suite.assertionResults ?? []) {
    if (t.status === "pending" || t.status === "skipped" || t.status === "todo") continue;
    const msg = (t.failureMessages ?? []).join("\n");
    let v = "OTHER";
    if (t.status === "passed") v = "PASSED";
    else if (t.status === "failed" && /AssertionError/.test(msg) && label && msg.includes(label)) v = "KILLED";
    console.log(`${v} ${t.title}`);
  }
}
