import { db } from "../engine/database.js";

export function api() {
  async function request(path, options = {}) {
    if (!db.ready) {
      await db.init();
    }

    // const baseUrl = "https://api.almaxcloud.com";
    const baseUrl = "http://127.0.0.1:8080";
    const _xnamespace = await db.get("xnamespace");
    const _token = await db.get("xtoken");
    const endpoint = path.replace(/^\/+/, "");
    const Bearer = await db.get("bearer");

    const headers = new Headers(options.headers || {});
    headers.set("Accept", "application/json");
    if (Bearer) {
      headers.set("Authorization", "Bearer " + Bearer);
    }
    const body = options.body;
    const hasBody = body !== undefined && body !== null;
    const isFormData =
      typeof FormData !== "undefined" && body instanceof FormData;

    if (hasBody && !isFormData && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const normalizedBody =
      hasBody && !isFormData && typeof body !== "string"
        ? JSON.stringify(body)
        : body;

    const token = _token;
    const xnamespace = _xnamespace;

    if (token) {
      headers.set("X-Authorization", `Bearer ${token}`);
    }
    if (token) {
      headers.set("XSource", `${xnamespace}`);
    }

    const response = await fetch(`${baseUrl}/${endpoint}`, {
      ...options,
      body: normalizedBody,
      headers,
    });

    if (!response.ok) {
      throw new Error(
        `Core-X API error: ${response.status} ${response.statusText}`,
      );
    }

    if (response.status === 204) {
      return null;
    }

    const contentType = response.headers.get("content-type") || "";
    const rawBody = await response.text();

    if (!rawBody) {
      return null;
    }

    if (
      contentType.includes("application/json") ||
      contentType.includes("+json")
    ) {
      try {
        return JSON.parse(rawBody);
      } catch (error) {
        return rawBody;
      }
    }

    try {
      return JSON.parse(rawBody);
    } catch (error) {
      return rawBody;
    }
  }

  return {
    request,

    get(path, options = {}) {
      return request(path, { ...options, method: "GET" });
    },

    post(path, data, options = {}) {
      return request(path, {
        ...options,
        method: "POST",
        body: data,
      });
    },

    put(path, data, options = {}) {
      return request(path, {
        ...options,
        method: "PUT",
        body: data,
      });
    },

    delete(path, options = {}) {
      return request(path, { ...options, method: "DELETE" });
    },
  };
}
