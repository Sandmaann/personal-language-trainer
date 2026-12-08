/** Test helper: a copy of `record` without `field`, for "missing field" cases. */
export function omit(record: object, field: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => key !== field));
}
