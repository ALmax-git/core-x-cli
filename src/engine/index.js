import { db } from "./database.js";
import { api } from "../services/api.js";

async function initDB() {
  if (!db.ready) {
    await db.init();
  }

  return db;
}

const db_keys = [
  "xnamespace",
  "xtoken",
  "is_booted",
  "x-source",
  "session",
  "bearer",
];
export function boot() {
  let booted = false;

  return {
    ...api(),
    async destroy() {
      const database = await initDB();
      await database.set("is_booted", false, "bool");
      return "destroyed";
    },
    async new_app(xnamespace, xtoken) {
      if (!xnamespace || !xtoken) {
        throw new Error(
          "You need to boot XEngine with you app namespace and public key",
        );
      }

      const database = await initDB();
      const wasBooted = Boolean(await database.get("is_booted"));

      await database.set("xnamespace", xnamespace, "string");
      await database.set("xtoken", xtoken, "string");
      if (wasBooted) {
        const _token = database.get("x-source");
        return {
          status: "success",
          success: true,
          _token,
        };
      }

      const res = await this.build(xnamespace, xtoken);

      if (res?.success) {
        const token = res?.data?.token ?? res?.data?.auth?.token ?? null;

        await database.set("is_booted", true, "bool");
        await database.set("x-source", token, "string");
        booted = true;

        return {
          status: res.status ?? "success",
          success: true,
          token,
        };
      }

      await database.set("is_booted", false, "bool");
      booted = false;

      return {
        status: res?.status ?? "error",
        success: false,
        token: null,
      };
    },
    async build(app, xtoken) {
      await initDB();

      const data = {
        xnamespace: app,
        xtoken,
      };

      return this.request("api/v1/app/boot/" + app, {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    get is_booted() {
      return booted;
    },

    async app_id() {
      const database = await initDB();
      return await database.get("x-source");
    },

    async db_get(params) {
      if (!db_keys.includes(key)) {
        return;
      }
      const database = await initDB();
      return await database.get(key);
    },
    async db_set(key, value = null, format = "string") {
      if (!db_keys.includes(key)) {
        return;
      }
      const validFormats = ["string", "number", "bool", "array"];

      if (!validFormats.includes(format)) {
        throw new Error(`Invalid format: ${format}`);
      }

      if (value === null) {
        return this.db_delete(key);
      }
      const database = await initDB();
      return await database.set(key, value, format);
    },
    async db_delete(key) {
      if (!db_keys.includes(key)) {
        return;
      }
      const database = await initDB();
      return await db.delete(key);
    },
    async isBooted() {
      const status = await initDB().then((database) =>
        database.get("is_booted"),
      );
      booted = Boolean(status);
      return booted;
    },
  };
}

export { initDB };
