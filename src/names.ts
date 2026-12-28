import { EnvyError } from "./errors.js";

export const BASE = "envy.json";

export const LOCAL = "envy.local.json";

const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/u;

const PROFILE_NAME = /^[a-z0-9][a-z0-9-]*$/u;

const SEGMENT = /^[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)*$/u;

export function isEnvName(name: string): boolean {
  return ENV_NAME.test(name);
}

/** A key in a file: letters and digits, with single dashes or underscores between them. */
export function isSegment(key: string): boolean {
  return SEGMENT.test(key);
}

/** The env name a path of keys stands for: `["web", "auth-secret"]` is `WEB_AUTH_SECRET`. */
export function envName(path: readonly string[]): string {
  return path.map((key) => key.replaceAll("-", "_").toUpperCase()).join("_");
}

/**
 * A path as an error shows it: as written, then the env name it makes where that differs,
 * as in `web.auth-secret (WEB_AUTH_SECRET)`.
 */
export function shown(path: readonly string[]): string {
  const written = path.join(".");
  const name = envName(path);

  return written === name ? written : `${written} (${name})`;
}

/**
 * The profile a call works in: its own `profile`, else `ENVY_PROFILE`, else none.
 *
 * An empty string is none, so `profile: ""` is how a script asks for the plain files
 * whatever the shell it runs in has set.
 */
export function resolveProfile(given: string | undefined): string | undefined {
  const source = given === undefined ? " (from ENVY_PROFILE)" : "";
  const name = given ?? process.env.ENVY_PROFILE;

  if (name === undefined || name === "") return undefined;

  if (name === "local") {
    throw new EnvyError(
      `"local" cannot be a profile${source}, because envy.local.json is already the local file. Pick another name.`,
    );
  }

  if (!PROFILE_NAME.test(name)) {
    throw new EnvyError(
      `${JSON.stringify(name)} is not a profile name${source}. Use lowercase letters, digits and dashes, starting with a letter or a digit.`,
    );
  }

  return name;
}

export function profileFile(profile: string): string {
  return `envy.${profile}.json`;
}

export function localFile(profile: string | undefined): string {
  return profile === undefined ? LOCAL : `envy.${profile}.local.json`;
}
