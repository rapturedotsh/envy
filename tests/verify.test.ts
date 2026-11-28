import { afterEach, describe, expect, it } from "vitest";
import { recordStale, resetVerify, staleFound } from "~/verify";

afterEach(() => {
  resetVerify();
});

describe("recordStale", () => {
  it("should keep what was noted", () => {
    recordStale({ kind: "file", path: ".env", found: "absent" });

    expect(staleFound()).toEqual([{ kind: "file", path: ".env", found: "absent" }]);
  });

  it("should keep the order things were found in", () => {
    recordStale({ kind: "file", path: ".env", found: "different" });
    recordStale({ kind: "value", path: "stripe.secretKey", found: "unanswered" });

    expect(staleFound().map((entry) => entry.path)).toEqual([".env", "stripe.secretKey"]);
  });

  it("should note the same file once when a run writes it twice", () => {
    recordStale({ kind: "file", path: ".env", found: "absent" });
    recordStale({ kind: "file", path: ".env", found: "different" });

    expect(staleFound()).toHaveLength(1);
  });

  it("should keep a value and a file that happen to share a path", () => {
    recordStale({ kind: "file", path: "web.env", found: "absent" });
    recordStale({ kind: "value", path: "web.env", found: "unanswered" });

    expect(staleFound()).toHaveLength(2);
  });

  it("should hand back a copy, so a caller cannot change what was found", () => {
    recordStale({ kind: "file", path: ".env", found: "absent" });

    staleFound().pop();

    expect(staleFound()).toHaveLength(1);
  });
});

describe("resetVerify", () => {
  it("should clear what was found", () => {
    recordStale({ kind: "file", path: ".env", found: "absent" });
    resetVerify();

    expect(staleFound()).toEqual([]);
  });
});
