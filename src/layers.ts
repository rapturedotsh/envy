import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { EnvyError, errorCode } from "./errors.js";
import { checkLocal } from "./git.js";
import { BASE, profileFile, shown } from "./names.js";
import { type Entry, parse, pathOf } from "./parse.js";

/** One file's values by env name, in the order the file has them. */
export type Layer = { file: string; entries: Map<string, Entry> };

/** One file, or `undefined` when it is not there. A local file is read only once checked. */
export function read(cwd: string, file: string): Layer | undefined {
  let text: string;

  try {
    text = readFileSync(join(cwd, file), "utf8");
  } catch (error) {
    if (errorCode(error) === "ENOENT") return undefined;

    throw new EnvyError(`${file} could not be read (${errorCode(error)}).`);
  }

  return { file, entries: parse(text, file) };
}

/** `envy.json`, which has to be there, because it is the list of every key that exists. */
export function readBase(cwd: string): Layer {
  const base = read(cwd, BASE);

  if (base === undefined) {
    throw new EnvyError(
      `${BASE} is missing in ${cwd}. It is the committed list of every key, so create it there.`,
    );
  }

  return base;
}

/** `envy.<profile>.json`, when there is a profile and the file is there. */
export function readOverlay(cwd: string, profile: string | undefined): Layer[] {
  const overlay = profile === undefined ? undefined : read(cwd, profileFile(profile));

  return overlay === undefined ? [] : [overlay];
}

/**
 * Those of these local files that exist, in order, each checked against git before it is
 * read.
 */
export function readLocal(cwd: string, files: string[]): Layer[] {
  const present = files.filter((file) => existsSync(join(cwd, file)));

  checkLocal(cwd, present);

  return present.map((file) => read(cwd, file)).filter((layer) => layer !== undefined);
}

/**
 * Merge layers by env name, in order, later winning, so an override may be written nested or
 * flat whichever way the base has it. With `guarded`, the first layer is the base and a
 * name any later layer has that the base does not is refused, which is what turns a typo
 * into an error rather than a value nothing reads.
 *
 * A blank above the first layer never overrides anything. Only in `envy.json` does it mean
 * something, which is that the key is still to fill in, so the blanks `init` writes can
 * never hide a value from a file beneath them.
 */
export function merge(layers: Layer[], guarded: boolean): Map<string, string> {
  const merged = new Map<string, string>();
  const [first, ...rest] = layers;

  for (const [name, entry] of first?.entries ?? []) merged.set(name, entry.value);

  for (const layer of rest) {
    for (const [name, entry] of layer.entries) {
      if (guarded && !merged.has(name)) {
        throw new EnvyError(
          `${layer.file} has ${shown(pathOf(entry))}, which ${BASE} does not. Add it to ${BASE}, or remove it from ${layer.file} if it is a typo.`,
        );
      }

      if (entry.value !== "" || !merged.has(name)) merged.set(name, entry.value);
    }
  }

  return merged;
}
