import { api } from "../../services/api";

let req = api();
export function Devices() {
  return {
    devices: [],
    device_name: null,
    async load_store_devices(store_id) {
      try {
        const response = await req.post(
          `api/v1/client/store/${store_id}/devices/all`,
        );
        const data = response?.data ?? response ?? {};

        if (data?.success) {
          this.devices = Array.isArray(data.devices) ? data.devices : [];
          return this.devices;
        }
        this.devices = [];
        return [];
      } catch (error) {
        throw new Error(`Failed to load devices: ${error?.message ?? error}`);
      }
    },
    async create_device(store_id) {
      if (!store_id || !this.device_name) {
        throw new Error("store_id and device_name are required.");
      }

      try {
        const response = await req.post(
          `api/v1/client/store/${store_id}/devices/create`,
          { name: this.device_name },
        );
        const data = response?.data ?? response ?? {};

        if (data?.success) {
          this.devices.push(data.device);
          return data.device;
        }
        throw new Error(data?.message || "Failed to create device");
      } catch (error) {
        throw new Error(`Failed to create device: ${error?.message ?? error}`);
      }
    },
  };
}
