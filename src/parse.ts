import { EnvyError } from "./errors.js";
import { isEnvName } from "./names.js";

const SPACE = /[ \t\n\r]*/uy;

// biome-ignore lint/suspicious/noControlCharactersInRegex: JSON allows no unescaped control character inside a string, and this class is how that is refused.
const STRING = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/uy;

/**
 * Read one envy file: a JSON object whose every value is a string.
 *
 * Written out rather than handed to `JSON.parse`, because V8 quotes a stretch of the input
 * in its syntax errors (`Unexpected token ... "sk_test_..." is not valid JSON`), and that
 * input is somebody's secrets. Here a mistake is reported as a line and a column, and the
 * only text ever handed to `JSON.parse` is a single string token this has already matched,
 * which cannot fail.
 */
export function parse(text: string, file: string): Map<string, string> {
  const source = text.startsWith("﻿") ? text.slice(1) : text;
  const entries = new Map<string, string>();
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

  skip();

  if (source[at] !== "{") {
    throw new EnvyError(`${file} must hold one JSON object, with a string for every name.`);
  }

  at += 1;
  skip();

  if (source[at] === "}") {
    at += 1;
  } else {
    for (;;) {
      skip();

      const key = string();

      if (!isEnvName(key)) {
        throw new EnvyError(
          `${file} has ${JSON.stringify(key)}, which is not an env name. Use letters, digits and underscores, not starting with a digit.`,
        );
      }

      if (entries.has(key)) throw new EnvyError(`${file} has ${key} twice.`);

      skip();

      if (source[at] !== ":") throw invalid(source, at, file);

      at += 1;
      skip();

      if (source[at] !== '"') {
        throw new EnvyError(
          `${key} in ${file} must be a string. Quote it, as in "3000" rather than 3000.`,
        );
      }

      entries.set(key, string());
      skip();

      const next = source[at];

      at += 1;

      if (next === "}") break;
      if (next !== ",") throw invalid(source, at - 1, file);
    }
  }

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
