import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { defaults, resetDefaults } from "~/defaults";
import { Fail } from "~/errors";
import { run } from "~/ui/run";
import { warn } from "~/ui/warn";
import { recordStale, resetVerify, staleFound } from "~/verify";
import { write } from "~/write";
import { capture, setEnv, setInteractive } from "../helpers/output";
import { withTempDir } from "../helpers/temp";

const undo: Array<() => void> = [];

afterEach(() => {
  while (undo.length > 0) undo.pop()?.();

  process.exitCode = undefined;

  resetVerify();
  resetDefaults();
});

function plain(): void {
  undo.push(setEnv("NO_COLOR", "1"));
  undo.push(setEnv("ENVY_NO_WARN", undefined));
  undo.push(setInteractive(false));
}

describe("run", () => {
  it("should print the title", async () => {
    plain();

    const printed = await capture(() => run("Bootstrap", () => undefined));

    expect(printed).toContain("Bootstrap");
  });

  it("should print how long it took", async () => {
    plain();

    const printed = await capture(() => run("Bootstrap", () => undefined));

    expect(printed).toMatch(/done in \d/u);
  });

  it("should print a failure as a message and exit 1", async () => {
    plain();

    const printed = await capture(() =>
      run("Bootstrap", () => {
        throw new Fail("docker is not answering");
      }),
    );

    expect(printed).toContain("docker is not answering");
    expect(printed).not.toContain("at ");
    expect(process.exitCode).toBe(1);
  });

  it("should rethrow anything that is not a failure", async () => {
    plain();

    await capture(async () => {
      await expect(
        run("Bootstrap", () => {
          throw new TypeError("a bug");
        }),
      ).rejects.toThrow(TypeError);
    });
  });

  it("should leave the exit code alone when the work succeeded", async () => {
    plain();

    await capture(() => run("Bootstrap", () => undefined));

    expect(process.exitCode).toBeUndefined();
  });

  it("should silence warnings for the whole run when told to", async () => {
    plain();

    const printed = await capture(() =>
      run(
        "Bootstrap",
        () => {
          warn({ title: "a footgun" });
        },
        { warn: false },
      ),
    );

    expect(printed).not.toContain("a footgun");
  });

  it("should put the warning setting back when the run ends", async () => {
    plain();

    await capture(() => run("Bootstrap", () => undefined, { warn: false }));

    const printed = await capture(() => {
      warn({ title: "a later footgun" });
    });

    expect(printed).toContain("a later footgun");
  });

  it("should put the warning setting back even when the run failed", async () => {
    plain();

    await capture(() =>
      run(
        "Bootstrap",
        () => {
          throw new Fail("no");
        },
        { warn: false },
      ),
    );

    const printed = await capture(() => {
      warn({ title: "a later footgun" });
    });

    expect(printed).toContain("a later footgun");
  });
});

describe("run in verify mode", () => {
  it("should say up front that nothing will be written", async () => {
    plain();
    defaults({ mode: "verify" });

    const printed = await capture(() => run("Bootstrap", () => undefined));

    expect(printed).toContain("nothing will be written");
  });

  it("should say so when everything is up to date", async () => {
    plain();
    defaults({ mode: "verify" });

    const printed = await capture(() => run("Bootstrap", () => undefined));

    expect(printed).toContain("everything is up to date");
    expect(process.exitCode).toBeUndefined();
  });

  it("should report everything that is out of date and exit 1", async () => {
    plain();

    const printed = await capture(() =>
      run("Bootstrap", () => {
        recordStale({ kind: "file", path: "apps/web/.env", found: "different" });
        recordStale({ kind: "value", path: "web.stripeKey", found: "unanswered" });
      }),
    );

    expect(printed).toContain("apps/web/.env");
    expect(printed).toContain("web.stripeKey");
    expect(printed).toContain("2 things are out of date");
    expect(process.exitCode).toBe(1);
  });

  it("should count one thing as one thing", async () => {
    plain();

    const printed = await capture(() =>
      run("Bootstrap", () => {
        recordStale({ kind: "file", path: ".env", found: "absent" });
      }),
    );

    expect(printed).toContain("1 thing is out of date");
  });

  it("should not say it is done when something is out of date", async () => {
    plain();

    const printed = await capture(() =>
      run("Bootstrap", () => {
        recordStale({ kind: "file", path: ".env", found: "absent" });
      }),
    );

    expect(printed).not.toMatch(/done in \d/u);
  });

  it("should fail the run over a file the work left out of date", async () => {
    plain();
    defaults({ mode: "verify" });

    await withTempDir(async (cwd) => {
      const printed = await capture(() =>
        run("Bootstrap", async () => {
          await write(join(cwd, ".env"), "A=1\n", { cwd });
        }),
      );

      expect(printed).toContain("never written");
      expect(process.exitCode).toBe(1);
    });
  });

  it("should never print a value out of a file it found out of date", async () => {
    plain();
    defaults({ mode: "verify" });

    await withTempDir(async (cwd) => {
      const printed = await capture(() =>
        run("Bootstrap", async () => {
          await write(join(cwd, ".env"), "STRIPE_SECRET_KEY=sk_test_theRealOne\n", { cwd });
        }),
      );

      expect(printed).not.toContain("sk_test_theRealOne");
    });
  });

  it("should clear what it found when the run ends", async () => {
    plain();

    await capture(() =>
      run("Bootstrap", () => {
        recordStale({ kind: "file", path: ".env", found: "absent" });
      }),
    );

    expect(staleFound()).toEqual([]);
  });

  it("should clear what it found even when the run failed", async () => {
    plain();

    await capture(() =>
      run("Bootstrap", () => {
        recordStale({ kind: "file", path: ".env", found: "absent" });

        throw new Fail("docker is not answering");
      }),
    );

    expect(staleFound()).toEqual([]);
  });

  it("should not carry what one run found into the next", async () => {
    plain();

    await capture(() =>
      run("First", () => {
        recordStale({ kind: "file", path: ".env", found: "absent" });
      }),
    );

    process.exitCode = undefined;

    const printed = await capture(() => run("Second", () => undefined));

    expect(printed).not.toContain(".env");
    expect(process.exitCode).toBeUndefined();
  });
});
