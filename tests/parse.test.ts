import { describe, expect, it } from "vitest";
import { EnvyError } from "~/errors";
import { parse } from "~/parse";

function read(text: string): Record<string, string> {
  return Object.fromEntries(
    [...parse(text, "envy.json")].map(([name, { value }]) => [name, value]),
  );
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

  it("should uppercase a key and turn its dashes into underscores", () => {
    expect(read('{"api-url": "1", "Session_Secret": "2"}')).toEqual({
      API_URL: "1",
      SESSION_SECRET: "2",
    });
  });

  it("should join a nested path into one env name", () => {
    expect(read('{"web": {"auth-secret": "x"}}')).toEqual({ WEB_AUTH_SECRET: "x" });
  });

  it("should read nesting at any depth", () => {
    expect(read('{"a": {"b": {"c": {"d": "x"}}}}')).toEqual({ A_B_C_D: "x" });
  });

  it("should read flat and nested keys mixed, in the order the file has them", () => {
    const entries = parse('{"PORT": "1", "web": {"url": "2", "key": "3"}, "LAST": "4"}', "x");

    expect([...entries.keys()]).toEqual(["PORT", "WEB_URL", "WEB_KEY", "LAST"]);
  });

  it("should keep the path each value was written under", () => {
    expect(parse('{"web": {"auth-secret": "x"}}', "envy.json").get("WEB_AUTH_SECRET")).toEqual({
      parents: ["web"],
      key: "auth-secret",
      value: "x",
    });
  });

  it("should take an empty object as nothing", () => {
    expect(read('{"web": {}, "api": {"inner": {}}, "A": "1"}')).toEqual({ A: "1" });
  });

  it("should accept a nested key that starts with a digit", () => {
    expect(read('{"auth": {"2fa-secret": "x"}}')).toEqual({ AUTH_2FA_SECRET: "x" });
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
    ["an array", '["1"]'],
  ])("should refuse %s as a value, naming the key", (_, value) => {
    expect(() => read(`{"PORT": ${value}}`)).toThrow(
      "PORT in envy.json must be a string or an object.",
    );
  });

  it("should refuse a value that is not a string, naming its path and env name", () => {
    expect(() => read('{"web": {"port": 3000}}')).toThrow(
      "web.port (WEB_PORT) in envy.json must be a string or an object.",
    );
  });

  it.each([
    ["-a", '"-a"'],
    ["a-", '"a-"'],
    ["_a", '"_a"'],
    ["a_", '"a_"'],
    ["a--b", '"a--b"'],
    ["a__b", '"a__b"'],
    ["a-_b", '"a-_b"'],
    ["a.b", '"a.b"'],
    ["a b", '"a b"'],
    ["", '""'],
    ["é", '"é"'],
  ])("should refuse %j as a key", (key, quoted) => {
    expect(() => read(`{${JSON.stringify(key)}: ""}`)).toThrow(
      `envy.json has ${quoted}, which is not a valid key.`,
    );
  });

  it("should name the path of a bad key that is nested", () => {
    expect(() => read('{"web": {"auth secret": ""}}')).toThrow(
      'envy.json has "web.auth secret", which is not a valid key.',
    );
  });

  it("should refuse a name that starts with a digit, naming the path and the name", () => {
    expect(() => read('{"2fa": {"secret": ""}}')).toThrow(
      "envy.json has 2fa.secret (2FA_SECRET), which cannot be an env name because it starts with a digit.",
    );
  });

  it("should refuse a key at the top that starts with a digit", () => {
    expect(() => read('{"1A": ""}')).toThrow("envy.json has 1A, which cannot be an env name");
  });

  it("should refuse a key that is there twice", () => {
    expect(() => read('{"A": "1", "A": "2"}')).toThrow("envy.json has A twice.");
  });

  it("should refuse a nested key that is there twice", () => {
    expect(() => read('{"web": {"url": "1", "url": "2"}}')).toThrow("envy.json has web.url twice.");
  });

  it("should refuse an object that is there twice, even with different keys in it", () => {
    expect(() => read('{"web": {"a": ""}, "web": {"b": ""}}')).toThrow("envy.json has web twice.");
  });

  it.each([
    ['{"WEB_AUTH_SECRET": "", "web": {"auth-secret": ""}}', "WEB_AUTH_SECRET and web.auth-secret"],
    ['{"web": {"auth-secret": ""}, "WEB_AUTH_SECRET": ""}', "web.auth-secret and WEB_AUTH_SECRET"],
    ['{"web-auth": "", "web_auth": ""}', "web-auth and web_auth"],
    ['{"web": {"auth": ""}, "web-auth": ""}', "web.auth and web-auth"],
    ['{"api_url": "", "API_URL": ""}', "api_url and API_URL"],
  ])("should refuse two paths that make the same name: %s", (text, both) => {
    expect(() => read(text)).toThrow(`envy.json has ${both}, which are both `);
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
    ["an unterminated nested object", '{"web": {"a": "1"', 1, 18],
    ["a trailing comma in a nested object", '{"web": {"a": "1",}}', 1, 19],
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
