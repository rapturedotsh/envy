import { describe, expect, it, vi } from "vitest";
import { env, init, load, missing, set, write } from "~/index";
import { files, repo, tempDir, track } from "./helpers/temp";

const SECRET = "sk_test_51HsEcReTvAlUe";

/** Everything a thrown error could show anyone: its message, its stack and its own fields. */
function shown(work: () => unknown): string {
  try {
    work();
  } catch (error) {
    const own = error instanceof Error ? Object.getOwnPropertyNames(error) : [];

    return [
      String(error),
      error instanceof Error ? error.stack : "",
      JSON.stringify(error, own),
    ].join("\n");
  }

  throw new Error("expected the call to throw");
}

describe("a value in a broken local file", () => {
  it.each([
    ["a missing comma after it", `{"A": "${SECRET}" "B": ""}`],
    ["a trailing comma after it", `{"A": "${SECRET}",}`],
    ["no closing quote", `{"A": "${SECRET}`],
    ["a bad escape inside it", `{"A": "${SECRET}\\x"}`],
    ["a line break inside it", `{"A": "${SECRET}\n"}`],
    ["no quotes around it", `{"A": ${SECRET}}`],
    ["text after the object", `{"A": ""} ${SECRET}`],
    ["the same key twice", `{"A": "${SECRET}", "A": "${SECRET}"}`],
    ["a key the base does not have", `{"B": "${SECRET}"}`],
    ["a nested key the base does not have", `{"a": {"b": "${SECRET}"}}`],
    ["two forms of one name", `{"A": "${SECRET}", "a": "${SECRET}"}`],
    ["a number nested beside it", `{"x": {"y": "${SECRET}", "z": 1}}`],
    ["a bad key beside it", `{"x": {"y": "${SECRET}", "z z": ""}}`],
  ])("should never reach the error when it has %s", (_, text) => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" }, "envy.local.json": text });

    expect(shown(() => load({ cwd }))).not.toContain(SECRET);
  });

  it("should never reach the error when the file holding it is committed", () => {
    const cwd = repo(tempDir());

    files(cwd, { "envy.json": { A: "" }, "envy.local.json": { A: SECRET } });
    track(cwd, "envy.local.json");

    expect(shown(() => load({ cwd }))).not.toContain(SECRET);
  });

  it("should never reach the error when the file holding it is not ignored", () => {
    const cwd = repo(tempDir(), "");

    files(cwd, { "envy.json": { A: "" }, "envy.local.json": { A: SECRET } });

    expect(shown(() => load({ cwd }))).not.toContain(SECRET);
  });
});

describe("a value handed to envy", () => {
  it("should never reach the error when set refuses its key", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" } });

    expect(shown(() => set("B", SECRET, { cwd }))).not.toContain(SECRET);
  });

  it("should never reach the error when env refuses its name", () => {
    expect(shown(() => env({ "not-a-name": SECRET }))).not.toContain(SECRET);
  });
});

describe("envy", () => {
  it("should print nothing at all, working or failing", () => {
    const cwd = tempDir();
    const printed = [
      vi.spyOn(process.stdout, "write"),
      vi.spyOn(process.stderr, "write"),
      ...(["log", "info", "warn", "error", "debug"] as const).map((name) =>
        vi.spyOn(console, name),
      ),
    ];

    files(cwd, { "envy.json": { A: "", B: "" } });

    try {
      init({ cwd });
      set("A", SECRET, { cwd });
      missing(load({ cwd }));
      write(`${cwd}/.env`, env(load({ cwd })));
      shown(() => set("C", SECRET, { cwd }));
      shown(() => load({ cwd, profile: "local" }));

      for (const spy of printed) expect(spy).not.toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });
});
