import { access, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { defaults, resetDefaults } from "~/defaults";
import { resetWarnings } from "~/ui/warn";
import { resetVerify, staleFound } from "~/verify";
import { GENERATED, write } from "~/write";
import { capture, setEnv } from "./helpers/output";
import { withTempDir } from "./helpers/temp";

const undo: Array<() => void> = [];

afterEach(() => {
  while (undo.length > 0) undo.pop()?.();

  resetWarnings();
  resetVerify();
  resetDefaults();
});

function plain(): void {
  undo.push(setEnv("NO_COLOR", "1"));
  undo.push(setEnv("ENVY_NO_WARN", undefined));
}

const generated = `# ${GENERATED}.\nA=1\n`;

describe("write", () => {
  it("should write the content", async () => {
    await withTempDir(async (cwd) => {
      await write(join(cwd, ".env"), "A=1\n");

      expect(await readFile(join(cwd, ".env"), "utf8")).toBe("A=1\n");
    });
  });

  it("should say it changed the file", async () => {
    await withTempDir(async (cwd) => {
      expect((await write(join(cwd, ".env"), "A=1\n")).changed).toBe(true);
    });
  });

  it("should leave a file that already holds exactly this alone", async () => {
    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await write(path, "A=1\n");

      const before = (await stat(path)).mtimeMs;

      await new Promise((wake) => setTimeout(wake, 20));

      expect((await write(path, "A=1\n")).changed).toBe(false);
      expect((await stat(path)).mtimeMs).toBe(before);
    });
  });

  it("should rewrite a file whose content changed", async () => {
    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await write(path, "A=1\n");

      expect((await write(path, "A=2\n")).changed).toBe(true);
      expect(await readFile(path, "utf8")).toBe("A=2\n");
    });
  });

  it("should create the directory when it is not there", async () => {
    await withTempDir(async (cwd) => {
      await write(join(cwd, "deep", "nested", ".env"), "A=1\n");

      expect(await readFile(join(cwd, "deep", "nested", ".env"), "utf8")).toBe("A=1\n");
    });
  });

  it("should resolve a relative path against cwd", async () => {
    await withTempDir(async (cwd) => {
      await write(".env", "A=1\n", { cwd });

      expect(await readFile(join(cwd, ".env"), "utf8")).toBe("A=1\n");
    });
  });

  it("should give the absolute path back", async () => {
    await withTempDir(async (cwd) => {
      expect((await write(".env", "A=1\n", { cwd })).path).toBe(join(cwd, ".env"));
    });
  });

  it("should warn before replacing a file envy did not write", async () => {
    plain();

    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await writeFile(path, "MINE=1\n", "utf8");

      const printed = await capture(() => write(path, generated, { cwd }));

      expect(printed).toContain("was not written by envy");
    });
  });

  it("should still replace it", async () => {
    plain();

    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await writeFile(path, "MINE=1\n", "utf8");
      await capture(() => write(path, generated, { cwd }));

      expect(await readFile(path, "utf8")).toBe(generated);
    });
  });

  it("should not warn the second time, once the file says it is generated", async () => {
    plain();

    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await writeFile(path, "MINE=1\n", "utf8");
      await capture(() => write(path, generated, { cwd }));
      resetWarnings();

      const printed = await capture(() => write(path, `${generated}B=2\n`, { cwd }));

      expect(printed).not.toContain("was not written by envy");
    });
  });

  it("should not warn when there was no file there", async () => {
    plain();

    await withTempDir(async (cwd) => {
      const printed = await capture(() => write(join(cwd, ".env"), generated, { cwd }));

      expect(printed).toBe("");
    });
  });

  it("should not warn about content that does not claim to be generated", async () => {
    plain();

    await withTempDir(async (cwd) => {
      const path = join(cwd, "notes.txt");

      await writeFile(path, "mine\n", "utf8");

      const printed = await capture(() => write(path, "theirs\n", { cwd }));

      expect(printed).toBe("");
    });
  });

  it("should let the call silence the warning", async () => {
    plain();

    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await writeFile(path, "MINE=1\n", "utf8");

      const printed = await capture(() => write(path, generated, { cwd, warn: false }));

      expect(printed).toBe("");
    });
  });

  it("should fail with the path when it cannot write", async () => {
    await withTempDir(async (cwd) => {
      // A directory where the file should be, so the write cannot succeed.
      await write(join(cwd, "blocked", "inside.txt"), "x\n");

      await expect(write(join(cwd, "blocked"), "x\n")).rejects.toThrow(/blocked/u);
    });
  });
});

describe("write in verify mode", () => {
  it("should not create a file that is not there", async () => {
    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await write(path, "A=1\n", { mode: "verify" });

      await expect(access(path)).rejects.toThrow();
    });
  });

  it("should not create the directories either", async () => {
    await withTempDir(async (cwd) => {
      await write(join(cwd, "apps", "web", ".env"), "A=1\n", { mode: "verify" });

      await expect(access(join(cwd, "apps"))).rejects.toThrow();
    });
  });

  it("should leave a file that differs byte identical and untouched", async () => {
    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await writeFile(path, "A=1\n", "utf8");

      const before = await stat(path);

      await new Promise((wake) => setTimeout(wake, 20));
      await write(path, "A=2\n", { mode: "verify" });

      expect(await readFile(path, "utf8")).toBe("A=1\n");
      expect((await stat(path)).mtimeMs).toBe(before.mtimeMs);
    });
  });

  it("should say the file would have changed when it is not there", async () => {
    await withTempDir(async (cwd) => {
      const result = await write(join(cwd, ".env"), "A=1\n", { mode: "verify" });

      expect(result.changed).toBe(true);
      expect(result.written).toBe(false);
    });
  });

  it("should say the file would have changed when it holds something else", async () => {
    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await writeFile(path, "A=1\n", "utf8");

      expect((await write(path, "A=2\n", { mode: "verify" })).changed).toBe(true);
    });
  });

  it("should say nothing changed when the file already holds exactly this", async () => {
    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await writeFile(path, "A=1\n", "utf8");

      const result = await write(path, "A=1\n", { mode: "verify" });

      expect(result.changed).toBe(false);
      expect(result.written).toBe(false);
    });
  });

  it("should note a file that is not there as never written", async () => {
    await withTempDir(async (cwd) => {
      await write(join(cwd, ".env"), "A=1\n", { cwd, mode: "verify" });

      expect(staleFound()).toEqual([{ kind: "file", path: ".env", found: "absent" }]);
    });
  });

  it("should note a file that holds something else as out of date", async () => {
    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await writeFile(path, "A=1\n", "utf8");
      await write(path, "A=2\n", { cwd, mode: "verify" });

      expect(staleFound()).toEqual([{ kind: "file", path: ".env", found: "different" }]);
    });
  });

  it("should note nothing when the file already holds exactly this", async () => {
    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await writeFile(path, "A=1\n", "utf8");
      await write(path, "A=1\n", { cwd, mode: "verify" });

      expect(staleFound()).toEqual([]);
    });
  });

  it("should note a path relative to the directory it was given", async () => {
    await withTempDir(async (cwd) => {
      await write(join(cwd, "apps", "web", ".env"), "A=1\n", { cwd, mode: "verify" });

      expect(staleFound()[0]?.path).toMatch(/apps.web..env/u);
    });
  });

  it("should not warn about overwriting a file it is not going to overwrite", async () => {
    plain();

    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await writeFile(path, "MINE=1\n", "utf8");

      const printed = await capture(() => write(path, generated, { cwd, mode: "verify" }));

      expect(printed).toBe("");
    });
  });

  it("should never print what the file would have held", async () => {
    plain();

    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await writeFile(path, "STRIPE_SECRET_KEY=sk_test_old\n", "utf8");

      const printed = await capture(() =>
        write(path, "STRIPE_SECRET_KEY=sk_test_theRealOne\n", { cwd, mode: "verify" }),
      );

      expect(printed).not.toContain("sk_test_theRealOne");
      expect(printed).not.toContain("sk_test_old");
    });
  });

  it("should take the mode from the process-wide setting", async () => {
    defaults({ mode: "verify" });

    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await write(path, "A=1\n");

      await expect(access(path)).rejects.toThrow();
    });
  });

  it("should let a call write anyway while the run is verifying", async () => {
    defaults({ mode: "verify" });

    await withTempDir(async (cwd) => {
      const path = join(cwd, ".env");

      await write(path, "A=1\n", { mode: "write" });

      expect(await readFile(path, "utf8")).toBe("A=1\n");
    });
  });
});
