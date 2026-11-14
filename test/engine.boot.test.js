import test from "node:test";
import assert from "node:assert/strict";

import { boot } from "../src/engine/index.js";
import { db, normalizeValueForFormat } from "../src/engine/database.js";
import { hydrateAuthData } from "../src/services/auth.js";
import { Product } from "../src/services/products.js";

test("normalizeValueForFormat converts object payloads into array entries for array format", () => {
  const result = normalizeValueForFormat(
    { email: "demo@example.com", name: "Demo User" },
    "array",
  );

  assert.deepEqual(result, [
    ["email", "demo@example.com"],
    ["name", "Demo User"],
  ]);
});

test("hydrateAuthData rebuilds the saved auth object from array entries", () => {
  const storedAuth = [
    [
      "user",
      {
        id: "ac3d33",
        name: "Ali Mustapha Shettima",
        email: "abituho7s@mozmail.com",
        wallet: {
          balance: "250.00",
          currency: "NGN",
        },
      },
    ],
    ["token", "demo-token"],
  ];

  const result = hydrateAuthData(storedAuth, {
    id: null,
    wallet: { balance: "0.00", currency: "USD" },
  });

  assert.equal(result.id, "ac3d33");
  assert.equal(result.name, "Ali Mustapha Shettima");
  assert.equal(result.wallet.balance, "250.00");
  assert.equal(result.wallet.currency, "NGN");
  assert.equal(result.token, "demo-token");
});

test("Product.upload_media sends the provided payload to the API route", async () => {
  const originalFetch = global.fetch;
  const originalState = {
    ready: db.ready,
    init: db.init,
    get: db.get,
    set: db.set,
    delete: db.delete,
  };
  const values = {
    xnamespace: "demo-ns",
    xtoken: "demo-token",
    bearer: "demo-bearer",
  };

  Object.assign(db, {
    ready: true,
    async init() {
      this.ready = true;
      return this;
    },
    async get(key) {
      return Object.prototype.hasOwnProperty.call(values, key)
        ? values[key]
        : null;
    },
    async set(key, value = null, format = "string") {
      if (value === null) {
        delete values[key];
        return true;
      }

      values[key] = value;
      return value;
    },
    async delete(key) {
      delete values[key];
      return true;
    },
  });

  global.fetch = async (url, init = {}) => {
    assert.equal(url, "http://127.0.0.1:8080/api/v1/products/upload/media/42");
    assert.equal(init.method, "POST");
    assert.equal(init.body, JSON.stringify({ files: [{ name: "demo.png" }] }));
    assert.equal(init.headers.get("Authorization"), "Bearer demo-bearer");

    return {
      ok: true,
      status: 200,
      json: async () => ({ success: true, data: { uploaded: true } }),
    };
  };

  try {
    const product = new Product({ id: 42 });
    const result = await product.upload_media({
      files: [{ name: "demo.png" }],
    });

    assert.deepEqual(result, { success: true, data: { uploaded: true } });
  } finally {
    global.fetch = originalFetch;
    Object.assign(db, originalState);
  }
});

test("boot() initializes a shared database and marks the engine as booted", async () => {
  const originalState = {
    ready: db.ready,
    init: db.init,
    get: db.get,
    set: db.set,
    delete: db.delete,
  };
  const values = {};

  Object.assign(db, {
    ready: true,
    async init() {
      this.ready = true;
      return this;
    },
    async get(key) {
      return Object.prototype.hasOwnProperty.call(values, key)
        ? values[key]
        : null;
    },
    async set(key, value = null, format = "string") {
      if (value === null) {
        delete values[key];
        return true;
      }

      values[key] = value;
      return value;
    },
    async delete(key) {
      delete values[key];
      return true;
    },
  });

  try {
    const engine = boot();
    const result = await engine.new_app("demo-ns", "demo-token");

    assert.equal(result, engine);
    assert.equal(engine.is_booted, true);
    assert.equal(await db.get("xnamespace"), "demo-ns");
    assert.equal(await db.get("xtoken"), "demo-token");
    assert.equal(await db.get("is_booted"), true);
  } finally {
    Object.assign(db, originalState);
  }
});
