import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { EnvyError } from "~/errors";
import { load, missing } from "~/load";
import { files, repo, setEnv, tempDir } from "./helpers/temp";

const KEY = "ENVY_TEST_VALUE";

type Source = "envy.json" | "envy.e2e.json" | "envy.local.json" | "envy.e2e.local.json" | "env";

const order: Source[] = [
  "envy.json",
  "envy.local.json",
  "envy.e2e.json",
  "envy.e2e.local.json",
  "env",
];

const pairs = order.flatMap((lower, at) =>
  order.slice(at + 1).map((higher) => ({ lower, higher })),
);

describe("load", () => {
  it("should read envy.json on its own", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { API_URL: "http://localhost:4000", SECRET: "" } });

    expect(load({ cwd })).toEqual({ API_URL: "http://localhost:4000", SECRET: "" });
  });

  it("should return a frozen object", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "1" } });

    expect(Object.isFrozen(load({ cwd }))).toBe(true);
  });

  it("should keep the order envy.json has, whichever file filled a key in", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { C: "", A: "", B: "" },
      "envy.local.json": { B: "2", A: "1" },
    });

    expect(Object.keys(load({ cwd }))).toEqual(["C", "A", "B"]);
  });

  it("should give flat names for nested keys", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { api: { url: "http://localhost:4000" }, web: { "auth-secret": "" } },
    });

    expect(load({ cwd })).toEqual({ API_URL: "http://localhost:4000", WEB_AUTH_SECRET: "" });
  });

  it("should let a flat override win over a nested key, and the other way round", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { web: { "auth-secret": "" }, API_URL: "" },
      "envy.local.json": { WEB_AUTH_SECRET: "local", api: { url: "local" } },
    });

    expect(load({ cwd })).toEqual({ WEB_AUTH_SECRET: "local", API_URL: "local" });
  });

  it("should keep a key that names something on a prototype as an ordinary key", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { constructor: "x", web: { "to-string": "y" } } });

    expect(load({ cwd })).toEqual({ CONSTRUCTOR: "x", WEB_TO_STRING: "y" });
  });

  it.each(pairs)("should let $higher win over $lower", ({ lower, higher }) => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { [KEY]: lower === "envy.json" ? "lower" : "base" } });

    for (const source of [lower, higher]) {
      if (source === "envy.json") continue;

      const value = source === lower ? "lower" : "higher";

      if (source === "env") {
        setEnv(KEY, value);
      } else {
        files(cwd, { [source]: { [KEY]: value } });
      }
    }

    expect(load({ cwd, profile: "e2e" })[KEY]).toBe("higher");
  });

  it.each(["envy.e2e.json", "envy.local.json", "envy.e2e.local.json"])(
    "should never let a blank in %s override a value",
    (file) => {
      const cwd = tempDir();

      files(cwd, { "envy.json": { A: "base" }, [file]: { A: "" } });

      expect(load({ cwd, profile: "e2e" }).A).toBe("base");
    },
  );

  it("should never let a blank override a value from a file between it and the base", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { A: "" },
      "envy.local.json": { A: "local" },
      "envy.e2e.json": { A: "" },
      "envy.e2e.local.json": { A: "" },
    });

    expect(load({ cwd, profile: "e2e" }).A).toBe("local");
  });

  it("should keep a blank in envy.json as a key still to fill in", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" }, "envy.local.json": { A: "" } });

    expect(load({ cwd }).A).toBe("");
  });

  it("should let a committed profile win over a developer's own envy.local.json", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { DATABASE_URL: "postgres://localhost:5432/app" },
      "envy.local.json": { DATABASE_URL: "postgres://localhost:6543/mine" },
      "envy.e2e.json": { DATABASE_URL: "postgres://localhost:5433/e2e" },
    });

    expect(load({ cwd }).DATABASE_URL).toBe("postgres://localhost:6543/mine");
    expect(load({ cwd, profile: "e2e" }).DATABASE_URL).toBe("postgres://localhost:5433/e2e");
  });

  it("should take envy.json alone when no other file is there", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "1" } });

    expect(load({ cwd, profile: "e2e" })).toEqual({ A: "1" });
  });

  it("should leave out a profile's files when no profile is asked for", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { A: "base" },
      "envy.e2e.json": { A: "profile" },
      "envy.e2e.local.json": { A: "profile local" },
    });

    expect(load({ cwd }).A).toBe("base");
  });

  it("should leave out another profile's files", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { A: "base" },
      "envy.cloud.json": { A: "cloud" },
      "envy.cloud.local.json": { A: "cloud local" },
    });

    expect(load({ cwd, profile: "e2e" }).A).toBe("base");
  });

  it("should refuse to load when envy.json is not there", () => {
    const cwd = tempDir();

    files(cwd, { "envy.local.json": { A: "1" } });

    expect(() => load({ cwd })).toThrow(/envy\.json is missing/u);
  });

  it("should throw an EnvyError", () => {
    expect(() => load({ cwd: tempDir() })).toThrow(EnvyError);
  });

  it("should refuse an envy.json it cannot read", () => {
    const cwd = tempDir();

    mkdirSync(join(cwd, "envy.json"));

    expect(() => load({ cwd })).toThrow(/envy\.json could not be read \(EISDIR\)/u);
  });

  it.each(["envy.e2e.json", "envy.local.json", "envy.e2e.local.json"])(
    "should refuse a key in %s that envy.json does not have",
    (file) => {
      const cwd = tempDir();

      files(cwd, { "envy.json": { API_URL: "" }, [file]: { API_ULR: "x" } });

      expect(() => load({ cwd, profile: "e2e" })).toThrow(
        `${file} has API_ULR, which envy.json does not.`,
      );
    },
  );

  it("should name the path and the env name of a nested key envy.json does not have", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { web: { "auth-secret": "" } },
      "envy.local.json": { web: { "auth-secert": "x" } },
    });

    expect(() => load({ cwd })).toThrow(
      "envy.local.json has web.auth-secert (WEB_AUTH_SECERT), which envy.json does not.",
    );
  });

  it("should read the files from the current directory by default", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "1" } });
    vi.spyOn(process, "cwd").mockReturnValue(cwd);

    try {
      expect(load()).toEqual({ A: "1" });
    } finally {
      vi.restoreAllMocks();
    }
  });
});

describe("load with base: false", () => {
  it("should read the local files without envy.json", () => {
    const cwd = tempDir();

    files(cwd, { "envy.local.json": { A: "1" } });

    expect(load({ cwd, base: false })).toEqual({ A: "1" });
  });

  it("should skip envy.json and the profile file when they are there", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { A: "base", B: "base" },
      "envy.e2e.json": { B: "profile", C: "profile" },
      "envy.local.json": { A: "local" },
    });

    expect(load({ cwd, base: false, profile: "e2e" })).toEqual({ A: "local" });
  });

  it("should not let a blank in the profile's local file override envy.local.json", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.local.json": { A: "local" },
      "envy.e2e.local.json": { A: "", B: "" },
    });

    expect(load({ cwd, base: false, profile: "e2e" })).toEqual({ A: "local", B: "" });
  });

  it("should let the profile's local file win over envy.local.json", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.local.json": { A: "local", B: "local" },
      "envy.e2e.local.json": { B: "profile local", C: "profile local" },
    });

    expect(load({ cwd, base: false, profile: "e2e" })).toEqual({
      A: "local",
      B: "profile local",
      C: "profile local",
    });
  });

  it("should give nothing when there are no local files", () => {
    expect(load({ cwd: tempDir(), base: false })).toEqual({});
  });

  it("should still let the environment win over a local file", () => {
    const cwd = tempDir();

    files(cwd, { "envy.local.json": { [KEY]: "file" } });
    setEnv(KEY, "env");

    expect(load({ cwd, base: false })[KEY]).toBe("env");
  });
});

describe("load and the environment", () => {
  it("should leave the environment out with env: false", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { [KEY]: "file" } });
    setEnv(KEY, "env");

    expect(load({ cwd, env: false })[KEY]).toBe("file");
  });

  it("should take an empty variable as a value, as it would any other", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { [KEY]: "file" } });
    setEnv(KEY, "");

    expect(load({ cwd })[KEY]).toBe("");
  });

  it("should let a variable win over a nested key by its env name", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { envy: { test: { value: "file" } } } });
    setEnv(KEY, "env");

    expect(load({ cwd })[KEY]).toBe("env");
  });

  it("should not pick up a variable no file names", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "1" } });
    setEnv(KEY, "env");

    expect(load({ cwd })).toEqual({ A: "1" });
  });
});

describe("load and profiles", () => {
  it("should take the profile from ENVY_PROFILE when the call gives none", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "base" }, "envy.e2e.json": { A: "e2e" } });
    setEnv("ENVY_PROFILE", "e2e");

    expect(load({ cwd }).A).toBe("e2e");
  });

  it("should let the call's profile win over ENVY_PROFILE", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { A: "base" },
      "envy.e2e.json": { A: "e2e" },
      "envy.cloud.json": { A: "cloud" },
    });
    setEnv("ENVY_PROFILE", "e2e");

    expect(load({ cwd, profile: "cloud" }).A).toBe("cloud");
  });

  it("should read no profile with profile: '' whatever ENVY_PROFILE says", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "base" }, "envy.e2e.json": { A: "e2e" } });
    setEnv("ENVY_PROFILE", "e2e");

    expect(load({ cwd, profile: "" }).A).toBe("base");
  });

  it("should read no profile when ENVY_PROFILE is empty", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "base" } });
    setEnv("ENVY_PROFILE", "");

    expect(load({ cwd }).A).toBe("base");
  });

  it.each(["E2E", "-e2e", "e2e_ci", "e2e.ci", "../e2e", "e2e ci"])(
    "should refuse %j as a profile name",
    (profile) => {
      const cwd = tempDir();

      files(cwd, { "envy.json": { A: "1" } });

      expect(() => load({ cwd, profile })).toThrow(/is not a profile name\./u);
    },
  );

  it("should accept a profile with digits and dashes", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "base" }, "envy.2-e2e.json": { A: "e2e" } });

    expect(load({ cwd, profile: "2-e2e" }).A).toBe("e2e");
  });

  it("should refuse local as a profile", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "1" } });

    expect(() => load({ cwd, profile: "local" })).toThrow(/"local" cannot be a profile,/u);
  });

  it("should say when a bad profile name came from ENVY_PROFILE", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "1" } });
    setEnv("ENVY_PROFILE", "E2E");

    expect(() => load({ cwd })).toThrow(/\(from ENVY_PROFILE\)/u);
  });

  it("should say when local came from ENVY_PROFILE", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "1" } });
    setEnv("ENVY_PROFILE", "local");

    expect(() => load({ cwd })).toThrow(/cannot be a profile \(from ENVY_PROFILE\)/u);
  });
});

describe("load and git", () => {
  it("should read a local file that is gitignored", () => {
    const cwd = repo(tempDir());

    files(cwd, { "envy.json": { A: "" }, "envy.local.json": { A: "1" } });

    expect(load({ cwd }).A).toBe("1");
  });

  it("should refuse a local file that is not gitignored, before reading it", () => {
    const cwd = repo(tempDir(), "");

    files(cwd, { "envy.json": { A: "" }, "envy.local.json": "not json" });

    expect(() => load({ cwd })).toThrow(/envy\.local\.json must be gitignored/u);
  });

  it("should refuse a profile's local file that is not gitignored", () => {
    const cwd = repo(tempDir(), "envy.local.json\n");

    files(cwd, {
      "envy.json": { A: "" },
      "envy.local.json": { A: "1" },
      "envy.e2e.local.json": { A: "2" },
    });

    expect(() => load({ cwd, profile: "e2e" })).toThrow(
      /envy\.e2e\.local\.json must be gitignored/u,
    );
  });

  it("should not ask git about a local file that is not there", () => {
    const cwd = repo(tempDir(), "");

    files(cwd, { "envy.json": { A: "1" } });

    expect(load({ cwd })).toEqual({ A: "1" });
  });
});

describe("missing", () => {
  it("should name every key whose value is empty, in order", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { C: "", A: "shared", B: "" },
    });

    expect(missing(load({ cwd }))).toEqual(["C", "B"]);
  });

  it("should name a nested key by its env name", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { web: { url: "x", "auth-secret": "" } } });

    expect(missing(load({ cwd }))).toEqual(["WEB_AUTH_SECRET"]);
  });

  it("should leave out a key a local file filled in", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { A: "", B: "" },
      "envy.local.json": { A: "sk_test_filled" },
    });

    expect(missing(load({ cwd }))).toEqual(["B"]);
  });

  it("should give nothing when every key has a value", () => {
    expect(missing({ A: "1", B: "2" })).toEqual([]);
  });

  it("should give names and never a value", () => {
    expect(missing({ A: "sk_test_secret", B: "" }).join()).not.toContain("sk_test_secret");
  });
});
