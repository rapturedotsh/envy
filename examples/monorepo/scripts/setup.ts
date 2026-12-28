import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { env, init, load, missing, set, write } from "@rapturedotsh/envy";

/**
 * One envy setup at the root, and each app getting only what it reads.
 *
 *   pnpm example:monorepo
 *
 * The API gets the secrets. The web app and the admin get the public half, under the prefix
 * their bundler exposes to the browser, and never anything else: which key reaches which
 * file is written out here, once, where a reviewer can see it.
 *
 * envy.json nests the keys by what they belong to, and `load` gives them back flat:
 * `api.session-secret` is `API_SESSION_SECRET`.
 */
type Key =
  | "API_URL"
  | "API_DATABASE_URL"
  | "API_SESSION_SECRET"
  | "WEB_URL"
  | "STRIPE_SECRET_KEY"
  | "STRIPE_PUBLISHABLE_KEY"
  | "ANALYTICS_TOKEN";

const cwd = fileURLToPath(new URL("..", import.meta.url));

init({ cwd });

if (load<Key>({ cwd }).API_SESSION_SECRET === "") {
  set("API_SESSION_SECRET", randomBytes(32).toString("base64url"), { cwd });
}

const values = load<Key>({ cwd });

function prefixed(prefix: string, keys: Key[]): Record<string, string> {
  return Object.fromEntries(keys.map((key) => [`${prefix}${key}`, values[key]]));
}

write(
  join(cwd, "services", "api", ".env"),
  env(
    {
      DATABASE_URL: values.API_DATABASE_URL,
      SESSION_SECRET: values.API_SESSION_SECRET,
      STRIPE_SECRET_KEY: values.STRIPE_SECRET_KEY,
      CORS_ORIGIN: values.WEB_URL,
    },
    { header: "For services/api." },
  ),
);

write(
  join(cwd, "apps", "web", ".env.local"),
  env(prefixed("NEXT_PUBLIC_", ["API_URL", "STRIPE_PUBLISHABLE_KEY", "ANALYTICS_TOKEN"]), {
    header: ["For apps/web.", "Everything here reaches the browser."],
  }),
);

write(
  join(cwd, "apps", "admin", ".env.local"),
  env(prefixed("VITE_", ["API_URL", "ANALYTICS_TOKEN"]), {
    header: ["For apps/admin.", "Everything here reaches the browser."],
  }),
);

const blank = missing(values);

console.log(
  blank.length === 0
    ? "Wrote three env files."
    : `Wrote three env files. Still blank, to fill in in envy.local.json: ${blank.join(", ")}.`,
);
