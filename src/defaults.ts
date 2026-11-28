/**
 * `write` puts files on disk. `verify` writes nothing at all: every writer compares what it
 * would have produced against what is there, and the run reports what no longer matches.
 *
 * A union rather than a boolean because `verify: false` meaning "write it" reads wrong, and
 * because the modes a setup script wants are not done at two.
 */
export type Mode = "write" | "verify";

/** Carried by everything that can write, so a single call can override the whole run. */
export type ModeOptions = {
  /** `verify` compares instead of writing. Defaults to the process-wide setting. */
  mode?: Mode;
};

export type Defaults = {
  /**
   * Milliseconds before anything that waits gives up, when the call does not say.
   *
   * There is deliberately no built-in default. envy cannot know whether `pnpm install` on
   * this machine takes four seconds or four minutes, and a ceiling that is wrong kills a
   * working setup halfway through. This is how a repository opts into one.
   */
  timeout?: number;

  /** `false` silences every warning for the process. */
  warn?: boolean;

  /**
   * Whether this run writes anything. `verify` is how a repository asks "is everything on
   * disk still what the schema and the answers say it should be", in CI or in a hook.
   */
  mode?: Mode;
};

let settings: Defaults = {};

/**
 * Set a timeout or a warning setting for the whole script. Any call overrides it.
 *
 * Read at call time rather than captured at import time, so calling this after the
 * imports still applies to everything that runs afterwards.
 */
export function defaults(next: Defaults): void {
  settings = { ...settings, ...next };
}

export function currentDefaults(): Defaults {
  return settings;
}

/** Only for tests. A script has no reason to put the settings back. */
export function resetDefaults(): void {
  settings = {};
}

/**
 * The timeout a call should use: its own, else the process-wide one, else none.
 */
export function resolveTimeout(given: number | undefined): number | undefined {
  return given ?? settings.timeout;
}

/**
 * The mode a call should use: its own, else the process-wide one, else `write`.
 *
 * Writing is the default because a setup script that was never told otherwise is being run
 * by somebody who wants their machine set up.
 */
export function resolveMode(given: Mode | undefined): Mode {
  return given ?? settings.mode ?? "write";
}
