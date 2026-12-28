import { describe, expect, it } from "vitest";
import { EnvyError } from "~/errors";
import { checkLocal } from "~/git";
import { files, repo, setEnv, tempDir, track } from "./helpers/temp";

describe("checkLocal", () => {
  it("should pass a file that is gitignored and untracked", () => {
    const cwd = repo(tempDir());

    files(cwd, { "envy.local.json": "{}" });

    expect(() => checkLocal(cwd, ["envy.local.json"])).not.toThrow();
  });

  it("should pass a file that is ignored and not there yet", () => {
    const cwd = repo(tempDir());

    expect(() => checkLocal(cwd, ["envy.local.json"])).not.toThrow();
  });

  it("should count every rule git applies, such as a nested .gitignore", () => {
    const cwd = repo(tempDir(), "");

    files(cwd, { ".gitignore": "/envy.local.json\n" });

    expect(() => checkLocal(cwd, ["envy.local.json"])).not.toThrow();
  });

  it("should refuse a file that is not gitignored", () => {
    const cwd = repo(tempDir(), "");

    files(cwd, { "envy.local.json": "{}" });

    expect(() => checkLocal(cwd, ["envy.local.json"])).toThrow(
      "envy.local.json must be gitignored",
    );
  });

  it("should refuse a file a negation brings back", () => {
    const cwd = repo(tempDir(), "*.local.json\n!envy.local.json\n");

    expect(() => checkLocal(cwd, ["envy.local.json"])).toThrow(/must be gitignored/u);
  });

  it("should refuse a file that is committed, even though it is ignored", () => {
    const cwd = repo(tempDir());

    files(cwd, { "envy.local.json": "{}" });
    track(cwd, "envy.local.json");

    expect(() => checkLocal(cwd, ["envy.local.json"])).toThrow(
      "envy.local.json is committed, and it holds this machine's own values.",
    );
  });

  it("should check every file it is given", () => {
    const cwd = repo(tempDir(), "envy.local.json\n");

    expect(() => checkLocal(cwd, ["envy.local.json", "envy.e2e.local.json"])).toThrow(
      /envy\.e2e\.local\.json must be gitignored/u,
    );
  });

  it("should throw an EnvyError", () => {
    const cwd = repo(tempDir(), "");

    expect(() => checkLocal(cwd, ["envy.local.json"])).toThrow(EnvyError);
  });

  it("should skip the check outside a git work tree", () => {
    const cwd = tempDir();

    files(cwd, { "envy.local.json": "{}" });

    expect(() => checkLocal(cwd, ["envy.local.json"])).not.toThrow();
  });

  it("should skip the check when git cannot be run", () => {
    const cwd = repo(tempDir(), "");

    setEnv("PATH", "");

    expect(() => checkLocal(cwd, ["envy.local.json"])).not.toThrow();
  });
});
