import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { EnvyError, errorCode } from "./errors.js";
import { checkLocal } from "./git.js";
import { BASE, profileFile } from "./names.js";
import { parse } from "./parse.js";

/**
 * One file's names and values, in the order the file has them. `local` marks a developer's
 * own file, whose blanks are gaps rather than values.
 */
export type Layer = { file: string; local: boolean; entries: Map<string, string> };

/** One file, or `undefined` when it is not there. A local file is read only once checked. */
export function read(cwd: string, file: string, local = false): Layer | undefined {
  let text: string;

  try {
    text = readFileSync(join(cwd, file), "utf8");
  } catch (error) {
    if (errorCode(error) === "ENOENT") return undefined;

    throw new EnvyError(`${file} could not be read (${errorCode(error)}).`);
  }

  return { file, local, entries: parse(text, file) };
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

  return present.map((file) => read(cwd, file, true)).filter((layer) => layer !== undefined);
}

/**
 * Merge layers in order, later winning. With `guarded`, the first layer is the base and a
 * key any later layer has that the base does not is refused, which is what turns a typo
 * into an error rather than a value nothing reads.
 *
 * A blank in a local file is a gap still to fill, which is what `init` writes, so it never
 * hides a value from a file beneath it. A committed file's blank is a value like any other:
 * a profile blanking a key is saying each developer brings their own.
 */
export function merge(layers: Layer[], guarded: boolean): Map<string, string> {
  const merged = new Map<string, string>();
  const [first, ...rest] = layers;

  for (const [key, value] of first?.entries ?? []) merged.set(key, value);

  for (const layer of rest) {
    for (const [key, value] of layer.entries) {
      if (guarded && !merged.has(key)) {
        throw new EnvyError(
          `${layer.file} has ${key}, which ${BASE} does not. Add it to ${BASE}, or remove it from ${layer.file} if it is a typo.`,
        );
      }

      if (layer.local && value === "" && merged.get(key)) continue;

      merged.set(key, value);
    }
  }

  return merged;
}
