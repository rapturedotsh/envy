import { spawnSync } from "node:child_process";
import { EnvyError } from "./errors.js";

/**
 * The exit status of one git command, or `null` when git could not be run at all.
 *
 * Spawned directly with an argument array, never through a shell, and with nothing
 * inherited on stdio: envy prints nothing, and git has nothing to say here that a status
 * does not.
 */
function git(cwd: string, args: string[]): number | null {
  const result = spawnSync("git", args, { cwd, stdio: "ignore", windowsHide: true });

  return result.error === undefined ? result.status : null;
}

/**
 * Refuse a local file that git would commit, before it is read or written.
 *
 * A local file is the one place a developer's secrets live, so one that is tracked, or that
 * `git add .` would pick up, is a leak waiting for a push. Asking git rather than reading
 * `.gitignore` means every rule git applies counts: nested ignore files, negations,
 * `info/exclude` and the global excludes file.
 *
 * Outside a work tree, or with no git installed, there is nothing to commit the file to,
 * and the check is skipped.
 */
export function checkLocal(cwd: string, files: string[]): void {
  if (files.length === 0) return;

  if (git(cwd, ["rev-parse", "--is-inside-work-tree"]) !== 0) return;

  for (const file of files) {
    if (git(cwd, ["ls-files", "--error-unmatch", "--", file]) === 0) {
      throw new EnvyError(
        `${file} is committed, and it holds this machine's own values. Run git rm --cached ${file}, add *.local.json to .gitignore, and rotate any secret it held.`,
      );
    }

    if (git(cwd, ["check-ignore", "-q", "--", file]) !== 0) {
      throw new EnvyError(
        `${file} must be gitignored, because it holds this machine's own values. Add *.local.json to .gitignore.`,
      );
    }
  }
}
