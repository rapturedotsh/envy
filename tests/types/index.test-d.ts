import { describe, expectTypeOf, it } from "vitest";
import type * as surface from "~/index";
import { env, load, missing, set } from "~/index";

describe("the public surface", () => {
  it("should carry exactly these runtime exports", () => {
    expectTypeOf<keyof typeof surface>().toEqualTypeOf<
      "env" | "EnvyError" | "init" | "load" | "missing" | "set" | "write"
    >();
  });
});

describe("load", () => {
  it("should give a record of strings by default", () => {
    expectTypeOf(load()).toEqualTypeOf<Readonly<Record<string, string>>>();
  });

  it("should give a record of the keys it is told about", () => {
    expectTypeOf(load<"API_URL" | "SECRET">()).toEqualTypeOf<
      Readonly<Record<"API_URL" | "SECRET", string>>
    >();
  });

  it("should reject a key it was not told about", () => {
    const values = load<"API_URL">();

    // @ts-expect-error API_ULR is not one of the keys load was given
    values.API_ULR;
  });

  it("should reject an assignment, because what it gives is read only", () => {
    const values = load<"API_URL">();

    // @ts-expect-error the merged values are frozen
    values.API_URL = "x";
  });

  it("should reject an option it does not have", () => {
    // @ts-expect-error there is no format option
    load({ format: "yaml" });
  });

  it("should accept an option that is explicitly undefined", () => {
    load({ cwd: undefined, profile: undefined, base: undefined, env: undefined });
  });
});

describe("missing", () => {
  it("should take what load gives, typed or not", () => {
    expectTypeOf(missing(load<"A">())).toEqualTypeOf<string[]>();
    expectTypeOf(missing(load())).toEqualTypeOf<string[]>();
  });
});

describe("set", () => {
  it("should reject a value that is not a string", () => {
    // @ts-expect-error a value is always a string
    set("PORT", 3000);
  });
});

describe("env", () => {
  it("should accept a value that is undefined, which it leaves out", () => {
    expectTypeOf(env({ A: "1", B: undefined })).toEqualTypeOf<string>();
  });

  it("should reject a value that is not a string", () => {
    // @ts-expect-error a value is always a string
    env({ PORT: 3000 });
  });
});
