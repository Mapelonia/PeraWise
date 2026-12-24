// The app was renamed from MyFinance to PeraWise. Data saved under the old "myfinance-*" keys is moved to the
// matching "perawise-*" keys once, before anything reads storage. Existing PeraWise data is never overwritten.

const OLD_PREFIX = "myfinance-";
const NEW_PREFIX = "perawise-";

export function migrateLegacyKeys(storage) {
  let moved = 0;
  try {
    const oldKeys = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(OLD_PREFIX)) oldKeys.push(k);
    }
    for (const oldKey of oldKeys) {
      const newKey = NEW_PREFIX + oldKey.slice(OLD_PREFIX.length);
      const value = storage.getItem(oldKey);
      if (value === null) continue;
      if (storage.getItem(newKey) === null) {
        storage.setItem(newKey, value);
        moved++;
      }
      storage.removeItem(oldKey);
    }
  } catch {
    // Storage blocked or full: leave the old keys in place so nothing is lost; the next start tries again.
  }
  return moved;
}

export function migrateAllStorage() {
  if (typeof window === "undefined") return;
  try { migrateLegacyKeys(window.localStorage); } catch { /* unavailable */ }
  try { migrateLegacyKeys(window.sessionStorage); } catch { /* unavailable */ }
}
