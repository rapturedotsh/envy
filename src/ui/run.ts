import { resolveMode } from "../defaults.js";
import { Fail, isFail } from "../errors.js";
import { resetVerify, staleFound } from "../verify.js";
import { bold, dim, red } from "./colour.js";
import { elapsed, errorLine, line } from "./out.js";
import { note } from "./report.js";
import { resetSteps } from "./step.js";
import { staleReport } from "./verify.js";
import { resetWarnings, setRunWarn } from "./warn.js";

export type RunOptions = {
  /** `false` silences every warning for this run. */
  warn?: boolean;
};

/**
 * The frame around a whole setup script: a heading, the total time, and a failure that
 * reads as a message rather than a stack.
 *
 * A `Fail` is something the person running this is meant to read, so it is printed and the
 * process exits 1. Anything else is a bug in envy or in the script, so it is rethrown with
 * its stack intact rather than flattened into a friendly sentence.
 *
 * It is also where a verify run gets its verdict. Everything that compared as out of date
 * is reported in one block and then fails the run once, the way `check` does with
 * prerequisites: one list, one trip to go and fix things.
 */
export async function run(
  title: string,
  work: () => void | Promise<void>,
  options: RunOptions = {},
): Promise<void> {
  const started = Date.now();
  const verifying = resolveMode(undefined) === "verify";

  setRunWarn(options.warn);

  line();
  line(bold(title));

  if (verifying) note("checking what is on disk. nothing will be written.");

  try {
    await work();

    const stale = staleFound();

    if (stale.length > 0) {
      staleReport(stale);

      throw new Fail(`${stale.length} thing${stale.length === 1 ? " is" : "s are"} out of date.`);
    }

    if (verifying) note("everything is up to date");

    line();
    line(dim(`done in ${elapsed(Date.now() - started)}`));
  } catch (error) {
    resetSteps();

    if (!isFail(error)) throw error;

    errorLine();
    errorLine(`${red("failed")} ${error.message}`);

    process.exitCode = 1;
  } finally {
    resetWarnings();
    resetVerify();
  }
}
