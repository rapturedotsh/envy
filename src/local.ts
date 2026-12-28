import { existsSync } from "node:fs";
import { join } from "node:path";
import { EnvyError } from "./errors.js";
import { checkLocal } from "./git.js";
import { merge, read, readBase, readLocal, readOverlay } from "./layers.js";
import { BASE, isEnvName, LOCAL, localFile, resolveProfile } from "./names.js";
import { write } from "./write.js";

export type LocalOptions = {
  /** Where the files are. Defaults to the current directory. */
  cwd?: string | undefined;
  /**
   * Which profile's local file, `envy.<profile>.local.json`. Defaults to `ENVY_PROFILE`, and
   * `""` means `envy.local.json`.
   */
  profile?: string | undefined;
};

/**
 * A local file's text: the base's order first, then anything the base does not have in
 * the order it was found, two spaces, and a trailing newline. The same entries always give
 * the same bytes, which is what keeps a second run from writing anything.
 */
function render(entries: Map<string, string>, order: Map<string, string>): string {
  const ordered = new Map<string, string>();

  for (const key of order.keys()) {
    const value = entries.get(key);

    if (value !== undefined) ordered.set(key, value);
  }

  for (const [key, value] of entries) {
    if (!ordered.has(key)) ordered.set(key, value);
  }

  return `${JSON.stringify(Object.fromEntries(ordered), null, 2)}\n`;
}

/**
 * Put one value in the local file, creating the file when it is not there. Returns whether
 * anything was written, which is never when the file already holds this value.
 *
 * For what a script makes or captures rather than what a person types: a secret it
 * generated, a key a container printed. envy generates nothing itself.
 */
export function set(key: string, value: string, options: LocalOptions = {}): boolean {
  if (!isEnvName(key)) {
    throw new EnvyError(
      `${JSON.stringify(key)} is not an env name. Use letters, digits and underscores, not starting with a digit.`,
    );
  }

  if (typeof value !== "string") throw new EnvyError(`The value for ${key} must be a string.`);

  const cwd = options.cwd ?? process.cwd();
  const file = localFile(resolveProfile(options.profile));
  const base = readBase(cwd);

  if (!base.entries.has(key)) {
    throw new EnvyError(`${key} is not in ${BASE}, so it cannot be set. Add it there first.`);
  }

  checkLocal(cwd, [file]);

  const current = read(cwd, file)?.entries ?? new Map<string, string>();

  if (current.get(key) === value) return false;

  current.set(key, value);

  return write(join(cwd, file), render(current, base.entries));
}

/**
 * Create the local file with every key still blank beneath it, each set to `""`, so a
 * developer has the list of what to fill in. Never touches a file that is already there.
 * Returns whether it created one.
 *
 * Beneath it means the committed files and, for a profile's local file, `envy.local.json`
 * too: a blank written into `envy.<profile>.local.json` would otherwise hide a value the
 * developer already has in their own.
 */
export function init(options: LocalOptions = {}): boolean {
  const cwd = options.cwd ?? process.cwd();
  const profile = resolveProfile(options.profile);
  const file = localFile(profile);

  checkLocal(cwd, [file]);

  if (existsSync(join(cwd, file))) return false;

  const base = readBase(cwd);
  const beneath = profile === undefined ? [] : readLocal(cwd, [LOCAL]);
  const merged = merge([base, ...readOverlay(cwd, profile), ...beneath], true);
  const blank = new Map([...merged].filter(([, value]) => value === ""));

  return write(join(cwd, file), render(blank, base.entries));
}
