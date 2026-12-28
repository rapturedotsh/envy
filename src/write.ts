import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { EnvyError, errorCode } from "./errors.js";

function current(path: string): string | undefined {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
}

/**
 * Write a file, creating its directory, and return whether anything was written.
 *
 * A file that already holds exactly this is left alone, so a second run of a setup script
 * changes nothing at all: no new mtime, no watcher waking up, no diff. Anything that stops
 * the file being read is left for the write to report, since that is the call that has to
 * succeed.
 */
export function write(path: string, content: string): boolean {
  if (current(path) === content) return false;

  try {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content, "utf8");
  } catch (error) {
    throw new EnvyError(`${path} could not be written (${errorCode(error)}).`);
  }

  return true;
}
