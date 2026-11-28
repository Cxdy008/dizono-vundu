/** True when a partial update carries at least one defined field. */
export const hasChanges = (changes: object) =>
  Object.values(changes).some((value) => value !== undefined);
