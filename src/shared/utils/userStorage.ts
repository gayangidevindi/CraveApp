export function getLegacyUserStorageId(userId: string): string | null {
  const legacyId = /^(?:dummyjson|local):(-?\d+)$/.exec(userId)?.[1];
  if (legacyId !== undefined) {
    return legacyId;
  }

  if (/^-?\d+$/.test(userId)) {
    return Number(userId) < 0
      ? `local:${userId}`
      : `dummyjson:${userId}`;
  }

  return null;
}
