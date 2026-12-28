import { merge, readBase, readLocal, readOverlay } from "./layers.js";
import { LOCAL, localFile, resolveProfile } from "./names.js";

export type LoadOptions = {
  /** Where the files are. Defaults to the current directory. */
  cwd?: string | undefined;
  /** Which profile to layer in. Defaults to `ENVY_PROFILE`, and `""` means none. */
  profile?: string | undefined;
  /**
   * `false` reads only the local files and the environment, skipping `envy.json` and
   * `envy.<profile>.json`, and with them the check that every key is one the base has.
   */
  base?: boolean | undefined;
  /** `false` leaves the environment out, so only the files count. */
  env?: boolean | undefined;
};

/**
 * Read and merge the files, later winning, in Vite's order: `envy.json`, `envy.local.json`,
 * `envy.<profile>.json`, `envy.<profile>.local.json`. Then let a real environment variable
 * of the same name win over all of them. Only names some file has are looked up in the
 * environment: envy cannot know which of everything else in it is meant for this.
 *
 * `TKey` names the keys for the compiler and checks nothing at run time. The base is what
 * says which keys exist.
 */
export function load<TKey extends string = string>(
  options: LoadOptions = {},
): Readonly<Record<TKey, string>> {
  const cwd = options.cwd ?? process.cwd();
  const profile = resolveProfile(options.profile);
  const base = options.base ?? true;
  const below = base ? [readBase(cwd)] : [];
  const locals = readLocal(cwd, profile === undefined ? [LOCAL] : [LOCAL, localFile(profile)]);
  const overlay = base ? readOverlay(cwd, profile) : [];

  const merged = merge(
    [
      ...below,
      ...locals.filter((layer) => layer.file === LOCAL),
      ...overlay,
      ...locals.filter((layer) => layer.file !== LOCAL),
    ],
    base,
  );

  if (options.env ?? true) {
    for (const key of merged.keys()) {
      const value = process.env[key];

      // A type check rather than `undefined`, because `process.env.__proto__` is an object.
      if (typeof value === "string") merged.set(key, value);
    }
  }

  // The one cast: what was read is a record of strings, and `TKey` is the caller's word for
  // which names it holds, which nothing at run time can confirm.
  return Object.freeze(Object.fromEntries(merged)) as Readonly<Record<TKey, string>>;
}

/**
 * The names whose value is `""`, in the order the files have them: what a developer still
 * has to fill in. Only ever names, so the result is safe to print.
 */
export function missing(values: Readonly<Record<string, string>>): string[] {
  return Object.keys(values).filter((key) => values[key] === "");
}
