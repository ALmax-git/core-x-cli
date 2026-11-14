const DB_NAME = "xengine";
const DB_VERSION = 1;
const STORE_NAME = "store";

export function normalizeValueForFormat(value, format) {
  if (format !== "array" || value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === "object") {
    return Object.entries(value);
  }

  return value;
}

export function DB() {
  let db = null;

  return {
    ready: false,

    async init() {
      if (db) {
        this.ready = true;
        return this;
      }

      db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
          const database = request.result;

          if (!database.objectStoreNames.contains(STORE_NAME)) {
            database.createObjectStore(STORE_NAME);
          }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });

      this.ready = true;
      return this;
    },

    async get(key) {
      if (!db) throw new Error("Database not initialized.");

      return new Promise((resolve, reject) => {
        const request = db
          .transaction(STORE_NAME, "readonly")
          .objectStore(STORE_NAME)
          .get(key);

        request.onsuccess = () => resolve(request.result ?? null);
        request.onerror = () => reject(request.error);
      });
    },

    async set(key, value = null, format = "string") {
      if (!db) throw new Error("Database not initialized.");

      const validFormats = ["string", "number", "bool", "array"];

      if (!validFormats.includes(format)) {
        throw new Error(`Invalid format: ${format}`);
      }

      if (value === null) {
        return this.delete(key);
      }

      value = normalizeValueForFormat(value, format);

      const valid =
        (format === "string" && typeof value === "string") ||
        (format === "number" &&
          typeof value === "number" &&
          Number.isFinite(value)) ||
        (format === "bool" && typeof value === "boolean") ||
        (format === "array" && Array.isArray(value));

      if (!valid) {
        throw new TypeError(`Value does not match format "${format}".`);
      }

      return new Promise((resolve, reject) => {
        const request = db
          .transaction(STORE_NAME, "readwrite")
          .objectStore(STORE_NAME)
          .put(value, key);

        request.onsuccess = () => resolve(value);
        request.onerror = () => reject(request.error);
      });
    },

    async delete(key) {
      if (!db) throw new Error("Database not initialized.");

      return new Promise((resolve, reject) => {
        const request = db
          .transaction(STORE_NAME, "readwrite")
          .objectStore(STORE_NAME)
          .delete(key);

        request.onsuccess = () => resolve(true);
        request.onerror = () => reject(request.error);
      });
    },

    close() {
      db?.close();
      db = null;
      this.ready = false;
    },
  };
}

export const db = DB();
