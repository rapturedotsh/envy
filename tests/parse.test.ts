import { describe, expect, it } from "vitest";
import { EnvyError } from "~/errors";
import { parse } from "~/parse";

function read(text: string): Record<string, string> {
  return Object.fromEntries(parse(text, "envy.json"));
}

describe("parse", () => {
  it("should read an object of strings", () => {
    expect(read('{"A": "1", "B": ""}')).toEqual({ A: "1", B: "" });
  });

  it("should keep the order the file has", () => {
    expect([...parse('{"B": "", "A": ""}', "envy.json").keys()]).toEqual(["B", "A"]);
  });

  it("should read an empty object", () => {
    expect(read(" {\n} \n")).toEqual({});
  });

  it("should read what JSON.stringify writes", () => {
    const values = { A: 'quote " and \\ slash', B: "line\nbreak", C: "tab\t", D: "é and 😀" };

    expect(read(JSON.stringify(values, null, 2))).toEqual(values);
  });

  it("should read every escape JSON has", () => {
    expect(read('{"A": "\\"\\\\\\/\\b\\f\\n\\r\\t\\u00e9"}').A).toBe('"\\/\b\f\n\r\té');
  });

  it("should read a file with Windows line endings", () => {
    expect(read('{\r\n  "A": "1",\r\n  "B": "2"\r\n}\r\n')).toEqual({ A: "1", B: "2" });
  });

  it("should read past a byte order mark", () => {
    expect(read('﻿{"A": "1"}')).toEqual({ A: "1" });
  });

  it.each([
    ["an array", '["A"]'],
    ["a string", '"A"'],
    ["a number", "1"],
    ["null", "null"],
    ["nothing", ""],
    ["only whitespace", "  \n"],
  ])("should refuse %s at the top", (_, text) => {
    expect(() => read(text)).toThrow("envy.json must hold one JSON object");
  });

  it.each([
    ["a number", "3000"],
    ["true", "true"],
    ["false", "false"],
    ["null", "null"],
    ["an object", '{"B": "1"}'],
    ["an array", '["1"]'],
  ])("should refuse %s as a value, naming the key", (_, value) => {
    expect(() => read(`{"PORT": ${value}}`)).toThrow("PORT in envy.json must be a string.");
  });

  it.each(["1A", "my-key", "a.b", "a b", "", "é"])("should refuse %j as a key", (key) => {
    expect(() => read(`{${JSON.stringify(key)}: ""}`)).toThrow(
      `envy.json has ${JSON.stringify(key)}, which is not an env name.`,
    );
  });

  it("should refuse a key that is there twice", () => {
    expect(() => read('{"A": "1", "A": "2"}')).toThrow("envy.json has A twice.");
  });

  it.each([
    ["a trailing comma", '{\n  "A": "1",\n}', 3, 1],
    ["a line comment", '{\n  // what A is\n  "A": "1"\n}', 2, 3],
    ["a block comment", '{ /* A */ "A": "1" }', 1, 3],
    ["a missing colon", '{"A" "1"}', 1, 6],
    ["a missing comma", '{\n  "A": "1"\n  "B": "2"\n}', 3, 3],
    ["something after the object", '{"A": "1"} {}', 1, 12],
    ["an unterminated string", '{"A": "1', 1, 7],
    ["an unterminated object", '{"A": "1"', 1, 10],
    ["a line break inside a string", '{"A": "a\nb"}', 1, 7],
    ["an unknown escape", '{"A": "\\x41"}', 1, 7],
    ["a single quoted key", "{'A': \"1\"}", 1, 2],
    ["an unquoted key", '{A: "1"}', 1, 2],
  ])("should refuse %s, with the line and column", (_, text, line, column) => {
    expect(() => read(text)).toThrow(
      `envy.json is not valid JSON at line ${line}, column ${column}.`,
    );
  });

  it("should throw an EnvyError", () => {
    expect(() => read("[]")).toThrow(EnvyError);
  });

  it("should name the file it was given", () => {
    expect(() => parse("[]", "envy.e2e.local.json")).toThrow(/^envy\.e2e\.local\.json /u);
  });
});
