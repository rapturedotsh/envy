import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { env, init, load, missing, write } from "@rapturedotsh/envy";

/**
 * The same keys, with a profile laid over them.
 *
 *   pnpm example:profiles
 *
 * runs this twice: once plain, writing `.env`, and once as `setup.ts e2e`, writing
 * `.env.e2e`. `ENVY_PROFILE=e2e` does the same as the argument, and is how a CI job picks a
 * profile without changing the command.
 */
const cwd = fileURLToPath(new URL("..", import.meta.url));
const profile = process.argv[2] ?? process.env.ENVY_PROFILE ?? "";

init({ cwd });

const values = load({ cwd, profile });
const file = profile === "" ? ".env" : `.env.${profile}`;

write(join(cwd, file), env(values, { header: profile === "" ? [] : `Profile ${profile}.` }));

const blank = missing(values);

console.log(
  blank.length === 0
    ? `Wrote ${file}.`
    : `Wrote ${file}. Still blank, to fill in in envy.local.json: ${blank.join(", ")}.`,
);
