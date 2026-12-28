import { execFileSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { onTestFinished } from "vitest";

/**
 * A directory of its own for one test, removed when the test finishes. The real path,
 * because git compares it against `GIT_CEILING_DIRECTORIES` and a Windows runner's temp
 * directory is an 8.3 short name.
 */
export function tempDir(): string {
  const directory = mkdtempSync(join(realpathSync.native(tmpdir()), "envy-test-"));

  onTestFinished(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  return directory;
}

/** Puts files in a directory. An object is written as envy would write it. */
export function files(directory: string, contents: Record<string, string | object>): void {
  for (const [name, content] of Object.entries(contents)) {
    const text = typeof content === "string" ? content : `${JSON.stringify(content, null, 2)}\n`;

    writeFileSync(join(directory, name), text, "utf8");
  }
}

/**
 * Makes the directory a git work tree, with `.gitignore` holding whatever is given. Real
 * git, spawned directly, because the check this exercises is git's own answer.
 */
export function repo(directory: string, gitignore = "*.local.json\n"): string {
  execFileSync("git", ["init", "-q"], { cwd: directory, stdio: "ignore" });
  writeFileSync(join(directory, ".gitignore"), gitignore, "utf8");

  return directory;
}

/** Stages a file even though it is ignored, which is all `git ls-files` needs to see it. */
export function track(directory: string, file: string): void {
  execFileSync("git", ["add", "-f", "--", file], { cwd: directory, stdio: "ignore" });
}

/** Sets an environment variable for the rest of one test, including unsetting it. */
export function setEnv(name: string, value: string | undefined): void {
  const before = process.env[name];

  const put = (next: string | undefined): void => {
    if (next === undefined) {
      Reflect.deleteProperty(process.env, name);
    } else {
      process.env[name] = next;
    }
  };

  put(value);
  onTestFinished(() => put(before));
}
