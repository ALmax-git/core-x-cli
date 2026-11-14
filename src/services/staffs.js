import { api } from "./api";

let req = api();

export function Staffs() {
  return {
    staffs: [],

    async load_store_staffs(store_id) {
      if (!store_id) {
        throw new Error("store_id is required.");
      }

      try {
        const response = await req.post(`api/v1/client/staffs/${store_id}/all`);
        const data = response?.data ?? response ?? {};

        if (data?.success) {
          this.staffs = Array.isArray(data.staffs) ? data.staffs : [];

          return this.staffs;
        }

        this.staffs = [];
        return [];
      } catch (error) {
        throw new Error(
          `Failed to load store staffs: ${error?.message ?? error}`,
        );
      }
    },
  };
}
