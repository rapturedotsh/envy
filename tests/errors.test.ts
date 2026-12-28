import { describe, expect, it } from "vitest";
import { EnvyError, errorCode } from "~/errors";

describe("EnvyError", () => {
  it("should carry the message it was given", () => {
    expect(new EnvyError("envy.json is missing").message).toBe("envy.json is missing");
  });

  it("should be an Error", () => {
    expect(new EnvyError("no")).toBeInstanceOf(Error);
  });

  it("should name itself", () => {
    expect(new EnvyError("no").name).toBe("EnvyError");
  });
});

describe("errorCode", () => {
  it("should give the code of a file system error", () => {
    expect(errorCode(Object.assign(new Error("no"), { code: "EACCES" }))).toBe("EACCES");
  });

  it("should say so when an error has no code", () => {
    expect(errorCode(new Error("no"))).toBe("an unexpected error");
  });

  it("should say so when what was thrown is not an object", () => {
    expect(errorCode("no")).toBe("an unexpected error");
  });
});
