import Swal from "sweetalert2";
// import GLightbox from "glightbox";
import { api } from "../services/api.js";
import { db } from "../engine/database.js";
import SignaturePad from "../services/signature.js";

async function initDB() {
  if (!db.ready) {
    await db.init();
  }

  return db;
}
// let lightbox = GLightbox({});
let req = api();
export function Helpers() {
  return {
    copied: false,
    clock_time: "00:00:00 AM",
    is_online: false,
    async get_app_data() {
      const db = await initDB();
      const app_name = await db.get("xnamespace");
      return await req.post("api/v1/apps/data/" + app_name);
    },
    signature(options = {}) {
      return SignaturePad.open(options);
    },
    copy(text) {
      navigator.clipboard.writeText(text).catch(() => {});

      if (this && typeof this === "object" && "copied" in this) {
        this.copied = true;
        setTimeout(() => (this.copied = false), 2000);
      }

      if (this && typeof this.showToast === "function") {
        this.showToast("Copied to clipboard!");
      }
    },

    async api_req_post(url, data = {}) {
      try {
        const res = await req.post(url, data);
        return res;
      } catch (error) {
        console.error(
          `API request error (${method.toUpperCase()} ${url}):`,
          error,
        );
        throw error;
      }
    },
    open_file(file, name = "Preview") {
      // lightbox.setElements([
      //   {
      //     href: file,
      //     type: "image",
      //     title: name,
      //   },
      // ]);
      // lightbox.open();
    },

    update_clock_time(with_date = false) {
      let date_object = new Date();
      this.clock_time = date_object.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    },
  };
}
