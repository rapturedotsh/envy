import { realpathSync } from "node:fs";
import { tmpdir } from "node:os";

/**
 * Every test runs in a directory of its own under the temp directory. Stopping git there
 * means a test that never ran `git init` is outside a work tree, even on a machine whose
 * temp directory sits inside one, and a profile set in the shell running the suite never
 * reaches a test that did not set it.
 */
process.env.GIT_CEILING_DIRECTORIES = realpathSync.native(tmpdir());
delete process.env.ENVY_PROFILE;
