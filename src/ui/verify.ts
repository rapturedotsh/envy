import type { Stale } from "../verify.js";
import { dim, red } from "./colour.js";
import { line } from "./out.js";

const REASONS = {
  absent: "never written",
  different: "out of date",
  unanswered: "nothing has answered it",
  ungenerated: "never generated",
} as const;

/**
 * The verify block: everything that is out of date, on one line each.
 *
 * Values first and files second, because an unanswered value is usually why the file that
 * reads it does not match, and a reader should meet the cause before the effect.
 *
 * Paths and reasons only. A file envy writes is credentials from the first line to the
 * last, so this block can never grow a diff, a sample line or a "found this, wanted that":
 * `tests/ui/verify.test.ts` is what holds that open.
 */
export function staleReport(entries: Stale[]): void {
  if (entries.length === 0) return;

  const order = [
    ...entries.filter((entry) => entry.kind === "value"),
    ...entries.filter((entry) => entry.kind === "file"),
  ];
  const width = Math.max(...order.map((entry) => entry.path.length));

  line();
  line("out of date");

  for (const entry of order) {
    line(`  ${red("✗")} ${entry.path.padEnd(width)}  ${dim(REASONS[entry.found])}`);
  }

  line();
  line(`  ${dim("run the setup to bring them up to date")}`);
}
