/**
 * The one error envy throws on purpose. Its message names files and keys, and never a
 * value, so a caller can print it as it is.
 *
 * Anything else that escapes is a bug in envy or in the calling script, and is allowed to
 * throw as itself.
 */
export class EnvyError extends Error {
  override readonly name = "EnvyError";
}

/**
 * The `code` Node puts on a failed file system call, such as `ENOENT`. Only the code is
 * ever carried into a message: it says what went wrong without repeating anything read.
 */
export function errorCode(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) return String(error.code);

  return "an unexpected error";
}
