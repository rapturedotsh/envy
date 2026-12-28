import { mkdirSync, readFileSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EnvyError } from "~/errors";
import { write } from "~/write";
import { tempDir } from "./helpers/temp";

describe("write", () => {
  it("should write the content and say it did", () => {
    const path = join(tempDir(), ".env");

    expect(write(path, "A=1\n")).toBe(true);
    expect(readFileSync(path, "utf8")).toBe("A=1\n");
  });

  it("should leave a file that already holds exactly this alone", () => {
    const path = join(tempDir(), ".env");
    const past = new Date("2020-01-01T00:00:00Z");

    write(path, "A=1\n");
    utimesSync(path, past, past);

    expect(write(path, "A=1\n")).toBe(false);
    expect(statSync(path).mtimeMs).toBe(past.getTime());
  });

  it("should rewrite a file whose content changed", () => {
    const path = join(tempDir(), ".env");

    write(path, "A=1\n");

    expect(write(path, "A=2\n")).toBe(true);
    expect(readFileSync(path, "utf8")).toBe("A=2\n");
  });

  it("should replace a file envy did not write", () => {
    const path = join(tempDir(), ".env");

    writeFileSync(path, "MINE=1\n", "utf8");
    write(path, "A=1\n");

    expect(readFileSync(path, "utf8")).toBe("A=1\n");
  });

  it("should create the directory when it is not there", () => {
    const path = join(tempDir(), "apps", "web", ".env");

    write(path, "A=1\n");

    expect(readFileSync(path, "utf8")).toBe("A=1\n");
  });

  it("should fail naming the path when a directory is in the way", () => {
    const path = join(tempDir(), "blocked");

    mkdirSync(path);

    expect(() => write(path, "A=1\n")).toThrow(`${path} could not be written (EISDIR).`);
  });

  it("should fail with an EnvyError when a file is where its directory should be", () => {
    const cwd = tempDir();

    writeFileSync(join(cwd, "file"), "", "utf8");

    expect(() => write(join(cwd, "file", ".env"), "A=1\n")).toThrow(EnvyError);
  });
});
