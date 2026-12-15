/** Whole minutes for "next card in …", at least 1, so a short wait never reads "0 minutes". */
export function waitMinutes(waitMs: number): number {
  return Math.max(1, Math.ceil(waitMs / 60_000));
}
