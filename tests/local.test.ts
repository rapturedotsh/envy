import { existsSync, readFileSync, statSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { load } from "~/load";
import { init, set } from "~/local";
import { files, repo, setEnv, tempDir, track } from "./helpers/temp";

const past = new Date("2020-01-01T00:00:00Z");

function text(cwd: string, file: string): string {
  return readFileSync(join(cwd, file), "utf8");
}

/** Backdates a file, so a later write shows as a newer mtime without waiting for one. */
function backdate(cwd: string, file: string): void {
  utimesSync(join(cwd, file), past, past);
}

function touched(cwd: string, file: string): boolean {
  return statSync(join(cwd, file)).mtimeMs !== past.getTime();
}

describe("set", () => {
  it("should create envy.local.json with the value", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { ADMIN_KEY: "" } });

    expect(set("ADMIN_KEY", "abc", { cwd })).toBe(true);
    expect(text(cwd, "envy.local.json")).toBe('{\n  "ADMIN_KEY": "abc"\n}\n');
  });

  it("should add to the values already there", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "", B: "" }, "envy.local.json": { A: "1" } });
    set("B", "2", { cwd });

    expect(JSON.parse(text(cwd, "envy.local.json"))).toEqual({ A: "1", B: "2" });
  });

  it("should replace a value that changed", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" }, "envy.local.json": { A: "old" } });

    expect(set("A", "new", { cwd })).toBe(true);
    expect(JSON.parse(text(cwd, "envy.local.json"))).toEqual({ A: "new" });
  });

  it("should write the base's order, then the keys the base does not have", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { A: "", B: "", C: "" },
      "envy.local.json": { EXTRA: "x", C: "3" },
    });
    set("A", "1", { cwd });

    expect(text(cwd, "envy.local.json")).toBe('{\n  "A": "1",\n  "C": "3",\n  "EXTRA": "x"\n}\n');
  });

  it("should write a key the base nests at the base's path", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { web: { "auth-secret": "" } } });
    set("WEB_AUTH_SECRET", "abc", { cwd });

    expect(text(cwd, "envy.local.json")).toBe('{\n  "web": {\n    "auth-secret": "abc"\n  }\n}\n');
  });

  it("should write in the base's shape and order, flat and nested mixed", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { PORT: "", web: { url: "", key: "" }, api: { key: "" } },
      "envy.local.json": { API_KEY: "a", WEB_KEY: "k" },
    });
    set("PORT", "3000", { cwd });

    expect(JSON.parse(text(cwd, "envy.local.json"))).toEqual({
      PORT: "3000",
      web: { key: "k" },
      api: { key: "a" },
    });
    expect(text(cwd, "envy.local.json").indexOf("web")).toBeLessThan(
      text(cwd, "envy.local.json").indexOf("api"),
    );
  });

  it("should put two keys the base nests under one parent into one object", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { web: { url: "", key: "" } }, "envy.local.json": { WEB_KEY: "k" } });
    set("WEB_URL", "u", { cwd });

    expect(text(cwd, "envy.local.json")).toBe(
      '{\n  "web": {\n    "url": "u",\n    "key": "k"\n  }\n}\n',
    );
  });

  it("should leave a flat local file alone when the value is already there", () => {
    const cwd = tempDir();
    const flat = '{ "WEB_URL": "x" }';

    files(cwd, { "envy.json": { web: { url: "" } }, "envy.local.json": flat });

    expect(set("WEB_URL", "x", { cwd })).toBe(false);
    expect(text(cwd, "envy.local.json")).toBe(flat);
  });

  it("should keep a key the base does not have where the local file has it", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { web: { url: "" } },
      "envy.local.json": { extra: { thing: "x" } },
    });
    set("WEB_URL", "1", { cwd });

    expect(JSON.parse(text(cwd, "envy.local.json"))).toEqual({
      web: { url: "1" },
      extra: { thing: "x" },
    });
  });

  it("should refuse a key the base does not have that is in the way of one it does", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { web: { url: "" } }, "envy.local.json": { web: "x" } });

    expect(() => set("WEB_URL", "1", { cwd })).toThrow(
      "envy.local.json has web (WEB), which envy.json does not, in the way of a key it does.",
    );
  });

  it("should refuse a key the base does not have whose place a key it does has taken", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { web: "" },
      "envy.local.json": { web: { url: "y" } },
    });

    expect(() => set("WEB", "1", { cwd })).toThrow(
      /has web\.url \(WEB_URL\), which envy\.json does not/u,
    );
  });

  it("should write a key named like something on a prototype", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { constructor: { "to-string": "" } } });
    set("CONSTRUCTOR_TO_STRING", "x", { cwd });

    expect(JSON.parse(text(cwd, "envy.local.json"))).toEqual({ constructor: { "to-string": "x" } });
  });

  it("should write the same bytes and nothing else when run twice", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "", B: "" } });
    set("B", "2", { cwd });
    set("A", "1", { cwd });

    const first = text(cwd, "envy.local.json");

    backdate(cwd, "envy.local.json");

    expect(set("B", "2", { cwd })).toBe(false);
    expect(set("A", "1", { cwd })).toBe(false);
    expect(text(cwd, "envy.local.json")).toBe(first);
    expect(touched(cwd, "envy.local.json")).toBe(false);
  });

  it("should leave a file laid out by hand alone when the value is the same", () => {
    const cwd = tempDir();
    const handmade = '{ "A": "1" }';

    files(cwd, { "envy.json": { A: "" }, "envy.local.json": handmade });

    expect(set("A", "1", { cwd })).toBe(false);
    expect(text(cwd, "envy.local.json")).toBe(handmade);
  });

  it("should write the profile's local file with a profile", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" } });
    set("A", "1", { cwd, profile: "e2e" });

    expect(existsSync(join(cwd, "envy.local.json"))).toBe(false);
    expect(JSON.parse(text(cwd, "envy.e2e.local.json"))).toEqual({ A: "1" });
  });

  it("should take the profile from ENVY_PROFILE", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" } });
    setEnv("ENVY_PROFILE", "e2e");
    set("A", "1", { cwd });

    expect(existsSync(join(cwd, "envy.e2e.local.json"))).toBe(true);
  });

  it("should work in the current directory by default", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" } });
    vi.spyOn(process, "cwd").mockReturnValue(cwd);

    try {
      set("A", "1");
    } finally {
      vi.restoreAllMocks();
    }

    expect(JSON.parse(text(cwd, "envy.local.json"))).toEqual({ A: "1" });
  });

  it("should refuse a key envy.json does not have", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { ADMIN_KEY: "" } });

    expect(() => set("ADMIN_KYE", "abc", { cwd })).toThrow(
      "ADMIN_KYE is not in envy.json, so it cannot be set.",
    );
    expect(existsSync(join(cwd, "envy.local.json"))).toBe(false);
  });

  it("should refuse a key that is a key only in a profile's file", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" }, "envy.e2e.json": { B: "" } });

    expect(() => set("B", "1", { cwd, profile: "e2e" })).toThrow(/B is not in envy\.json/u);
  });

  it("should refuse a key that is not an env name", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" } });

    expect(() => set("my-key", "1", { cwd })).toThrow('"my-key" is not an env name.');
  });

  it("should refuse a value that is not a string", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { PORT: "" } });

    expect(() => Reflect.apply(set, undefined, ["PORT", 3000, { cwd }])).toThrow(
      "The value for PORT must be a string.",
    );
  });

  it("should refuse when envy.json is not there", () => {
    expect(() => set("A", "1", { cwd: tempDir() })).toThrow(/envy\.json is missing/u);
  });

  it("should refuse a local file that is not valid", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" }, "envy.local.json": "[]" });

    expect(() => set("A", "1", { cwd })).toThrow(/envy\.local\.json must hold one JSON object/u);
  });

  it("should write the local file when it is gitignored", () => {
    const cwd = repo(tempDir());

    files(cwd, { "envy.json": { A: "" } });

    expect(set("A", "1", { cwd })).toBe(true);
  });

  it("should refuse to create a local file that is not gitignored", () => {
    const cwd = repo(tempDir(), "");

    files(cwd, { "envy.json": { A: "" } });

    expect(() => set("A", "1", { cwd })).toThrow(/envy\.local\.json must be gitignored/u);
    expect(existsSync(join(cwd, "envy.local.json"))).toBe(false);
  });

  it("should refuse to write to a local file that is committed", () => {
    const cwd = repo(tempDir());

    files(cwd, { "envy.json": { A: "" }, "envy.local.json": { A: "old" } });
    track(cwd, "envy.local.json");

    expect(() => set("A", "new", { cwd })).toThrow(/envy\.local\.json is committed/u);
    expect(JSON.parse(text(cwd, "envy.local.json"))).toEqual({ A: "old" });
  });
});

describe("init", () => {
  it("should create envy.local.json with every blank key set to empty", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { STRIPE_KEY: "", API_URL: "http://localhost", SECRET: "" } });

    expect(init({ cwd })).toBe(true);
    expect(text(cwd, "envy.local.json")).toBe('{\n  "STRIPE_KEY": "",\n  "SECRET": ""\n}\n');
  });

  it("should write the blanks in the base's shape", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { web: { url: "http://localhost", "auth-secret": "" }, STRIPE_KEY: "" },
    });
    init({ cwd });

    expect(text(cwd, "envy.local.json")).toBe(
      '{\n  "web": {\n    "auth-secret": ""\n  },\n  "STRIPE_KEY": ""\n}\n',
    );
  });

  it("should create an empty object when nothing is blank", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "1" } });
    init({ cwd });

    expect(text(cwd, "envy.local.json")).toBe("{}\n");
  });

  it("should work in the current directory by default", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" } });
    vi.spyOn(process, "cwd").mockReturnValue(cwd);

    try {
      init();
    } finally {
      vi.restoreAllMocks();
    }

    expect(JSON.parse(text(cwd, "envy.local.json"))).toEqual({ A: "" });
  });

  it("should never overwrite a local file that is there", () => {
    const cwd = tempDir();
    const mine = '{ "A": "mine" }\n';

    files(cwd, { "envy.json": { A: "", B: "" }, "envy.local.json": mine });
    backdate(cwd, "envy.local.json");

    expect(init({ cwd })).toBe(false);
    expect(text(cwd, "envy.local.json")).toBe(mine);
    expect(touched(cwd, "envy.local.json")).toBe(false);
  });

  it("should leave a local file it created alone the second time", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" } });
    init({ cwd });

    expect(init({ cwd })).toBe(false);
  });

  it("should not read the profile's committed file without a profile", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "1" }, "envy.e2e.json": { A: "" } });
    init({ cwd });

    expect(text(cwd, "envy.local.json")).toBe("{}\n");
  });

  it("should create the profile's local file with what is blank after the profile", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { A: "", B: "shared", C: "" },
      "envy.e2e.json": { A: "e2e", B: "" },
    });

    expect(init({ cwd, profile: "e2e" })).toBe(true);
    expect(existsSync(join(cwd, "envy.local.json"))).toBe(false);
    expect(text(cwd, "envy.e2e.local.json")).toBe('{\n  "C": ""\n}\n');
  });

  it("should leave out of a profile's local file what envy.local.json fills in", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { A: "", B: "" },
      "envy.local.json": { A: "sk_test_mine" },
    });
    init({ cwd, profile: "e2e" });

    expect(JSON.parse(text(cwd, "envy.e2e.local.json"))).toEqual({ B: "" });
  });

  it("should list for a profile only what nothing beneath its local file fills in", () => {
    const cwd = tempDir();

    files(cwd, {
      "envy.json": { A: "", B: "", C: "" },
      "envy.local.json": { A: "local" },
      "envy.e2e.json": { B: "e2e" },
    });
    init({ cwd, profile: "e2e" });

    expect(JSON.parse(text(cwd, "envy.e2e.local.json"))).toEqual({ C: "" });
  });

  it("should write blanks that do not hide what a profile fills in", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "", B: "" }, "envy.e2e.json": { A: "e2e" } });
    init({ cwd });

    expect(load({ cwd, profile: "e2e" })).toEqual({ A: "e2e", B: "" });
  });

  it("should take the profile from ENVY_PROFILE", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" } });
    setEnv("ENVY_PROFILE", "e2e");
    init({ cwd });

    expect(existsSync(join(cwd, "envy.e2e.local.json"))).toBe(true);
  });

  it("should refuse a key in the profile's file that envy.json does not have", () => {
    const cwd = tempDir();

    files(cwd, { "envy.json": { A: "" }, "envy.e2e.json": { B: "" } });

    expect(() => init({ cwd, profile: "e2e" })).toThrow(/envy\.e2e\.json has B/u);
  });

  it("should refuse when envy.json is not there", () => {
    const cwd = tempDir();

    expect(() => init({ cwd })).toThrow(/envy\.json is missing/u);
    expect(existsSync(join(cwd, "envy.local.json"))).toBe(false);
  });

  it("should create the local file when it is gitignored", () => {
    const cwd = repo(tempDir());

    files(cwd, { "envy.json": { A: "" } });

    expect(init({ cwd })).toBe(true);
  });

  it("should refuse to create a local file that is not gitignored", () => {
    const cwd = repo(tempDir(), "");

    files(cwd, { "envy.json": { A: "" } });

    expect(() => init({ cwd })).toThrow(/envy\.local\.json must be gitignored/u);
    expect(existsSync(join(cwd, "envy.local.json"))).toBe(false);
  });

  it("should refuse a local file that is committed rather than pass over it", () => {
    const cwd = repo(tempDir());

    files(cwd, { "envy.json": { A: "" }, "envy.local.json": "{}" });
    track(cwd, "envy.local.json");

    expect(() => init({ cwd })).toThrow(/envy\.local\.json is committed/u);
  });
});
