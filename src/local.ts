import { existsSync } from "node:fs";
import { join } from "node:path";
import { EnvyError } from "./errors.js";
import { checkLocal } from "./git.js";
import { type Layer, merge, read, readBase, readLocal, readOverlay } from "./layers.js";
import { BASE, isEnvName, LOCAL, localFile, resolveProfile, shown } from "./names.js";
import { type Entry, pathOf } from "./parse.js";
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

type Tree = { [key: string]: string | Tree };

/**
 * Put a value at its path, making the objects on the way. `false` when something is
 * already in the way. The objects have no prototype, so a key such as `constructor` finds
 * nothing that is not there.
 */
function place(root: Tree, entry: Entry): boolean {
  let node = root;

  for (const parent of entry.parents) {
    const child = node[parent];

    if (typeof child === "string") return false;

    if (child === undefined) {
      const created: Tree = Object.create(null);

      node[parent] = created;
      node = created;
    } else {
      node = child;
    }
  }

  if (node[entry.key] !== undefined) return false;

  node[entry.key] = entry.value;

  return true;
}

/**
 * A local file's text, in the base's shape: each key the base has at the base's path, in
 * the base's order, then anything the base does not have where it was found, with two
 * spaces and a trailing newline. The same values always give the same bytes, which is what
 * keeps a second run from writing anything.
 */
function render(values: Map<string, Entry>, base: Layer, file: string): string {
  const root: Tree = Object.create(null);

  for (const [name, at] of base.entries) {
    const value = values.get(name)?.value;

    if (value !== undefined) place(root, { ...at, value });
  }

  for (const [name, entry] of values) {
    if (base.entries.has(name) || place(root, entry)) continue;

    throw new EnvyError(
      `${file} has ${shown(pathOf(entry))}, which ${BASE} does not, in the way of a key it does. Remove it from ${file}.`,
    );
  }

  return `${JSON.stringify(root, null, 2)}\n`;
}

/**
 * Put one value in the local file, under its env name, creating the file when it is not
 * there. It goes where the base has the key, nested if the base nests it. Returns whether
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

  const at = base.entries.get(key);

  if (at === undefined) {
    throw new EnvyError(`${key} is not in ${BASE}, so it cannot be set. Add it there first.`);
  }

  checkLocal(cwd, [file]);

  const current = read(cwd, file)?.entries ?? new Map<string, Entry>();

  if (current.get(key)?.value === value) return false;

  current.set(key, { ...at, value });

  return write(join(cwd, file), render(current, base, file));
}

/**
 * Create the local file with every key still blank beneath it, each set to `""`, so a
 * developer has the list of what to fill in. Never touches a file that is already there.
 * Returns whether it created one.
 *
 * Beneath `envy.local.json` is `envy.json`. Beneath a profile's local file are `envy.json`,
 * `envy.local.json` and `envy.<profile>.json`, so the list is only what is still to fill in
 * for that profile.
 */
export function init(options: LocalOptions = {}): boolean {
  const cwd = options.cwd ?? process.cwd();
  const profile = resolveProfile(options.profile);
  const file = localFile(profile);

  checkLocal(cwd, [file]);

  if (existsSync(join(cwd, file))) return false;

  const base = readBase(cwd);
  const beneath = profile === undefined ? [] : readLocal(cwd, [LOCAL]);
  const merged = merge([base, ...beneath, ...readOverlay(cwd, profile)], true);
  const blank = new Map(
    [...base.entries]
      .filter(([name]) => merged.get(name) === "")
      .map(([name, at]) => [name, { ...at, value: "" }]),
  );

  return write(join(cwd, file), render(blank, base, file));
}
