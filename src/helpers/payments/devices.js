import { api } from "../../services/api";

let req = api();
export function Devices() {
  return {
    devices: [],
    device_name: null,
    async toggle_payload(device, payload) {
      if (!device?.id || !payload?.uuid) {
        throw new Error("device and payload (with pin) are required.");
      }

      // 1. Capture previous state for rollback if the request fails
      const previousValue = payload.value;
      const previousStatus = payload.status; // Optional if you track status on payloads

      // 2. Optimistic UI update (flip value instantly: 0 -> 1 or 1 -> 0)
      payload.value = payload.value == 1 ? 0 : 1;

      try {
        const response = await req.post(
          `api/v1/client/store/devices/toggle/${device.id}/${payload.uuid}`,
        );
        const data = response?.data ?? response ?? {};

        if (data?.success) {
          // If the server returns updated payload/device state, sync it back
          if (data.payload) {
            payload.value = data.payload.value;
            payload.mode = data.payload.mode ?? payload.mode;
          }
        } else {
          // If server reports failure, rollback UI state
          payload.value = previousValue;
          console.error(
            "Toggle failed on server:",
            data?.message || "Unknown error",
          );
        }
      } catch (error) {
        // Rollback state on network or catch error
        payload.value = previousValue;
        throw new Error(
          `Failed to toggle device payload: ${error?.message ?? error}`,
        );
      }
    },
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
