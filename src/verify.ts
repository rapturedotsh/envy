/**
 * What a verify run found that no longer matches the schema and the answers.
 *
 * Collected rather than thrown, because the question somebody has when a check fails is
 * "what is out of date", and stopping at the first file makes them run it again to find
 * out about the second. `ui.run` reports the lot and fails once, the way `check` does with
 * prerequisites.
 */
export type Stale =
  /** A file that would have been written, and is not what is there. */
  | { kind: "file"; path: string; found: "absent" | "different" }
  /** A value the schema declares that nothing has produced an answer for. */
  | { kind: "value"; path: string; found: "unanswered" | "ungenerated" };

let stale: Stale[] = [];

/**
 * Note something that is out of date, once.
 *
 * Deduped on kind and path: a script may write the same file twice in a run, and hearing
 * about it twice tells nobody anything new.
 */
export function recordStale(entry: Stale): void {
  if (stale.some((seen) => seen.kind === entry.kind && seen.path === entry.path)) return;

  stale.push(entry);
}

/** Everything noted so far, in the order it was found. */
export function staleFound(): Stale[] {
  return [...stale];
}

/** `ui.run` clears this when it finishes, and tests clear it between cases. */
export function resetVerify(): void {
  stale = [];
}
