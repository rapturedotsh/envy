import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { env, init, load, missing, set, write } from "@rapturedotsh/envy";

/**
 * The smallest useful setup: envy.json, a local file, one `.env`.
 *
 *   pnpm example:single
 *
 * The first run creates envy.local.json with the keys still to fill in and generates the
 * session secret into it. Every run after that writes nothing at all, because the secret is
 * kept and `.env` already holds exactly this.
 */
const cwd = fileURLToPath(new URL("..", import.meta.url));

init({ cwd });

if (load({ cwd }).SESSION_SECRET === "") {
  set("SESSION_SECRET", randomBytes(32).toString("base64url"), { cwd });
}

const values = load({ cwd });

write(join(cwd, ".env"), env(values));

const blank = missing(values);

console.log(
  blank.length === 0
    ? "Wrote .env."
    : `Wrote .env. Still blank, to fill in in envy.local.json: ${blank.join(", ")}.`,
);
