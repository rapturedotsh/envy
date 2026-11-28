import { afterEach, describe, expect, it } from "vitest";
import { staleReport } from "~/ui/verify";
import { capture, setEnv } from "../helpers/output";

const undo: Array<() => void> = [];

afterEach(() => {
  while (undo.length > 0) undo.pop()?.();
});

function plain(): void {
  undo.push(setEnv("NO_COLOR", "1"));
  undo.push(setEnv("FORCE_COLOR", undefined));
}

function coloured(): void {
  undo.push(setEnv("NO_COLOR", undefined));
  undo.push(setEnv("FORCE_COLOR", "1"));
}

describe("staleReport", () => {
  it("should print nothing when nothing is out of date", async () => {
    plain();

    const printed = await capture(() => {
      staleReport([]);
    });

    expect(printed).toBe("");
  });

  it("should name a file that is out of date", async () => {
    plain();

    const printed = await capture(() => {
      staleReport([{ kind: "file", path: "apps/web/.env", found: "different" }]);
    });

    expect(printed).toContain("apps/web/.env");
    expect(printed).toContain("out of date");
  });

  it("should say when a file was never written", async () => {
    plain();

    const printed = await capture(() => {
      staleReport([{ kind: "file", path: "apps/phone/.env", found: "absent" }]);
    });

    expect(printed).toContain("never written");
  });

  it("should say when nothing has answered a value", async () => {
    plain();

    const printed = await capture(() => {
      staleReport([{ kind: "value", path: "web.stripePublishableKey", found: "unanswered" }]);
    });

    expect(printed).toContain("web.stripePublishableKey");
    expect(printed).toContain("nothing has answered it");
  });

  it("should say when a value was never generated", async () => {
    plain();

    const printed = await capture(() => {
      staleReport([{ kind: "value", path: "session.sealKey", found: "ungenerated" }]);
    });

    expect(printed).toContain("never generated");
  });

  it("should print the values before the files, so the cause reads before the effect", async () => {
    plain();

    const printed = await capture(() => {
      staleReport([
        { kind: "file", path: "apps/web/.env", found: "different" },
        { kind: "value", path: "web.stripePublishableKey", found: "unanswered" },
      ]);
    });

    expect(printed.indexOf("web.stripePublishableKey")).toBeLessThan(
      printed.indexOf("apps/web/.env"),
    );
  });

  it("should say what to do about it", async () => {
    plain();

    const printed = await capture(() => {
      staleReport([{ kind: "file", path: ".env", found: "different" }]);
    });

    expect(printed).toContain("run the setup");
  });

  it("should align the reasons under each other", async () => {
    plain();

    const printed = await capture(() => {
      staleReport([
        { kind: "file", path: ".env", found: "different" },
        { kind: "file", path: "apps/web/.env.local", found: "different" },
      ]);
    });

    const columns = printed
      .split("\n")
      .filter((row) => row.includes("out of date") && row.includes(".env"))
      .map((row) => row.indexOf("out of date"));

    expect(columns[0]).toBe(columns[1]);
  });

  it("should drop to plain lines without colour", async () => {
    plain();

    const printed = await capture(() => {
      staleReport([{ kind: "file", path: ".env", found: "different" }]);
    });

    expect(printed).not.toContain("\u001B[");
  });

  it("should colour the mark when colour is on", async () => {
    coloured();

    const printed = await capture(() => {
      staleReport([{ kind: "file", path: ".env", found: "different" }]);
    });

    expect(printed).toContain("\u001B[31m");
  });

  it("should print nothing but the path and the reason on a line", async () => {
    plain();

    const printed = await capture(() => {
      staleReport([{ kind: "file", path: ".env", found: "different" }]);
    });

    const row = printed.split("\n").find((text) => text.includes(".env")) ?? "";

    // A path and a reason is all a line can hold, which is what keeps a value out of this
    // block for good: there is nothing here a diff could later be hung off.
    expect(row.trim()).toBe("✗ .env  out of date");
  });
});
