import { EnvyError } from "./errors.js";
import { envName, isEnvName, isSegment, shown } from "./names.js";

const SPACE = /[ \t\n\r]*/uy;

// biome-ignore lint/suspicious/noControlCharactersInRegex: JSON allows no unescaped control character inside a string, and this class is how that is refused.
const STRING = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/uy;

/**
 * One value in a file, under the keys that lead to it as they are written. `parents` is
 * empty for a key at the top.
 */
export type Entry = { parents: readonly string[]; key: string; value: string };

export function pathOf(entry: Entry): string[] {
  return [...entry.parents, entry.key];
}

/**
 * Read one envy file: a JSON object whose values are strings or objects like it, keyed by
 * the env name each string stands for.
 *
 * Written out rather than handed to `JSON.parse`, because V8 quotes a stretch of the input
 * in its syntax errors (`Unexpected token ... "sk_test_..." is not valid JSON`), and that
 * input is somebody's secrets. Here a mistake is reported as a line and a column, and the
 * only text ever handed to `JSON.parse` is a single string token this has already matched,
 * which cannot fail.
 */
export function parse(text: string, file: string): Map<string, Entry> {
  const source = text.startsWith("\uFEFF") ? text.slice(1) : text;
  const entries = new Map<string, Entry>();
  let at = 0;

  const skip = (): void => {
    SPACE.lastIndex = at;
    SPACE.exec(source);
    at = SPACE.lastIndex;
  };

  const string = (): string => {
    STRING.lastIndex = at;

    const token = STRING.exec(source)?.[0];

    if (token === undefined) throw invalid(source, at, file);

    at = STRING.lastIndex;

    return JSON.parse(token);
  };

  const leaf = (parents: readonly string[], key: string, value: string): void => {
    const path = [...parents, key];
    const name = envName(path);

    if (!isEnvName(name)) {
      throw new EnvyError(
        `${file} has ${shown(path)}, which cannot be an env name because it starts with a digit.`,
      );
    }

    const other = entries.get(name);

    if (other !== undefined) {
      throw new EnvyError(
        `${file} has ${pathOf(other).join(".")} and ${path.join(".")}, which are both ${name}. Keep one.`,
      );
    }

    entries.set(name, { parents, key, value });
  };

  const object = (parents: readonly string[]): void => {
    const keys = new Set<string>();

    at += 1;
    skip();

    if (source[at] === "}") {
      at += 1;

      return;
    }

    for (;;) {
      skip();

      const key = string();
      const path = [...parents, key];

      if (!isSegment(key)) {
        throw new EnvyError(
          `${file} has ${JSON.stringify(path.join("."))}, which is not a valid key. Use letters and digits, with single dashes or underscores between them.`,
        );
      }

      if (keys.has(key)) throw new EnvyError(`${file} has ${path.join(".")} twice.`);

      keys.add(key);
      skip();

      if (source[at] !== ":") throw invalid(source, at, file);

      at += 1;
      skip();

      if (source[at] === "{") {
        object(path);
      } else if (source[at] === '"') {
        leaf(parents, key, string());
      } else {
        throw new EnvyError(
          `${shown(path)} in ${file} must be a string or an object. Quote it, as in "3000" rather than 3000.`,
        );
      }

      skip();

      const next = source[at];

      at += 1;

      if (next === "}") return;
      if (next !== ",") throw invalid(source, at - 1, file);
    }
  };

  skip();

  if (source[at] !== "{") {
    throw new EnvyError(`${file} must hold one JSON object, of strings and objects like it.`);
  }

  object([]);
  skip();

  if (at !== source.length) throw invalid(source, at, file);

  return entries;
}

function invalid(source: string, at: number, file: string): EnvyError {
  const before = source.slice(0, at);
  const line = before.split("\n").length;
  const column = at - before.lastIndexOf("\n");

  return new EnvyError(`${file} is not valid JSON at line ${line}, column ${column}.`);
}
