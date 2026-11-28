import { describe, expectTypeOf, it } from "vitest";
import type { Mode, WriteResult } from "~/index";
import { envy } from "~/index";

/**
 * The mode is the one setting that decides whether a script changes the machine it is run
 * on, so a typo in it is the worst kind: a `--check` that quietly writes. A union rather
 * than a string is what makes that a compile error, and this file is where that is held.
 */
describe("Mode", () => {
  it("should be exactly the two modes", () => {
    expectTypeOf<Mode>().toEqualTypeOf<"write" | "verify">();
  });
});

describe("defaults", () => {
  it("should take a mode for the whole script", () => {
    envy.defaults({ mode: "verify" });
  });

  it("should reject a mode that is not one", () => {
    // @ts-expect-error "dry" is not a mode: there is `write` and there is `verify`
    envy.defaults({ mode: "dry" });
  });
});

describe("write", () => {
  it("should take a mode for one call", () => {
    void envy.write(".env", "A=1\n", { mode: "verify" });
  });

  it("should reject a mode that is not one", () => {
    // @ts-expect-error "check" is the flag a script exposes, not the mode envy takes
    void envy.write(".env", "A=1\n", { mode: "check" });
  });

  it("should say whether the file differed and whether anything was written", () => {
    expectTypeOf<WriteResult["changed"]>().toEqualTypeOf<boolean>();
    expectTypeOf<WriteResult["written"]>().toEqualTypeOf<boolean>();
  });
});

describe("load", () => {
  it("should take a mode", () => {
    void envy.load(envy.defineConfig({ stripe: { values: { secretKey: {} } } }), {
      mode: "verify",
    });
  });

  it("should reject a mode that is not one", () => {
    void envy.load(envy.defineConfig({ stripe: { values: { secretKey: {} } } }), {
      // @ts-expect-error a mode is not a boolean, however much `--check` looks like one
      mode: true,
    });
  });
});
