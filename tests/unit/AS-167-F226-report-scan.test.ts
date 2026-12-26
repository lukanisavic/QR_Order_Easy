// @vitest-environment node
// F226 (AS-167): čuvar. Serverska komponenta koja provjerava `.error` (ili uopšte pita bazu) mora kvar i prijaviti.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(import.meta.dirname, "../../src");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));

const REPORT = /\b(reportFailure|Sentry\.captureException|Sentry\.captureMessage)\(/;

/** Vraća mjesta na kojima se greška upita provjerava bez prijave, ili se rezultat upita ne provjerava uopšte. */
export function unreported(source: string): string[] {
  const file = ts.createSourceFile("x.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const reportedConditions: string[] = [];
  const ternaries: string[] = [];
  const queried: string[] = [];
  const errorsIn = (node: ts.Node): string[] => {
    if (ts.isPropertyAccessExpression(node) && node.name.text === "error") return [node.getText()];
    if (ts.isIdentifier(node) && node.text === "error") return ["error"];
    return node.getChildren().flatMap(errorsIn);
  };
  const isQuery = (node: ts.Node) => /\.(from|rpc)\(|fetchAllVenues\(/.test(node.getText());
  const visit = (node: ts.Node) => {
    if (ts.isIfStatement(node)) {
      const errors = errorsIn(node.expression);
      // `if (error) report()` i blok sa prijavom ili throw su u redu
      if (errors.length) {
        const body = node.thenStatement.getText();
        if (REPORT.test(body) || /\bthrow\b/.test(body)) reportedConditions.push(...errors);
        else if (!REPORT.test(node.parent.getText())) ternaries.push(...errors);
      }
    }
    if (ts.isConditionalExpression(node)) ternaries.push(...errorsIn(node.condition));
    if (ts.isVariableDeclaration(node) && node.initializer && ts.isAwaitExpression(node.initializer) && isQuery(node.initializer)) {
      if (ts.isIdentifier(node.name)) queried.push(`${node.name.text}.error`);
      else if (ts.isArrayBindingPattern(node.name)) {
        for (const el of node.name.elements) if (ts.isBindingElement(el)) queried.push(`${el.name.getText()}.error`);
      }
      else if (ts.isObjectBindingPattern(node.name)) queried.push(node.name.elements.some((el) => (el.propertyName ?? el.name).getText() === "error") ? "error" : "no-error-field");
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  for (const e of ternaries) if (!reportedConditions.includes(e)) found.push(`checked without report: ${e}`);
  for (const q of queried) if (!reportedConditions.includes(q) && !ternaries.includes(q)) found.push(`never reported: ${q}`);
  return found;
}

const serverComponents = ["app", "components"]
  .flatMap((d) => files(path.join(SRC, d)))
  .filter((f) => f.endsWith(".tsx") && !/^\s*["']use (client|server)["']/.test(readFileSync(f, "utf8")));

describe("AS-167 F226 čuvar serverskih sekcija", () => {
  it("test_AS_167_no_server_section_checks_a_query_error_without_reporting_it", () => {
    const bad = serverComponents.flatMap((f) => unreported(readFileSync(f, "utf8")).map((x) => `${path.relative(SRC, f)}: ${x}`));
    expect(serverComponents.length).toBeGreaterThan(40);
    expect(bad).toEqual([]);
  });

  it.each([
    ["silent_if", `async function A(){ const r = await s.from("a").select(); if (r.error) { return <p/>; } }`],
    ["silent_ternary", `async function A(){ const r = await s.from("a").select(); return r.error ? <p/> : null; }`],
    ["unchecked", `async function A(){ const r = await s.from("a").select(); return <p>{r.data}</p>; }`],
    ["one_of_two", `async function A(){ const [a, b] = await Promise.all([s.from("a"), s.from("b")]); if (a.error) reportFailure("a", a.error); return <p>{b.data}</p>; }`],
    ["destructured", `async function A(){ const { data } = await s.rpc("a"); return <p>{data}</p>; }`],
  ])("test_AS_167_scan_catches_%s", (_n, source) => {
    expect(unreported(source)).not.toEqual([]);
  });

  it("test_AS_167_no_client_catch_turns_a_failure_into_a_generic_error_silently", () => {
    const bad: string[] = [];
    let seen = 0;
    for (const f of files(SRC).filter((x) => x.endsWith(".tsx"))) {
      const source = readFileSync(f, "utf8");
      // gost: telefon bez mreže je očekivan ishod, a kvar prijavljuje server (server akcije i ruta)
      if (!/^\s*["']use client["']/.test(source) || f.includes(`${path.sep}guest${path.sep}`)) continue;
      const visit = (node: ts.Node) => {
        if (ts.isCatchClause(node) && /error: "generic"|set(Error|DlFailed)\(/.test(node.getText())) {
          seen += 1;
          if (!REPORT.test(node.getText())) bad.push(path.relative(SRC, f));
        }
        ts.forEachChild(node, visit);
      };
      visit(ts.createSourceFile(f, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
    }
    expect(seen).toBeGreaterThan(10);
    expect(bad).toEqual([]);
  });
});
