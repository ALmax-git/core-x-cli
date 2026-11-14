import { api } from "./api";
let req = api();

export function Carts() {
  return {
    carts: [],
    async load_auth_user_carts() {
        try {
        
        const response = await req.post(
          `api/v1/client/store/${store_id}/carts`,
        );
        const data = response?.data ?? response ?? {};

        if (data?.success) {
          this.carts = Array.isArray(data.carts) ? data.carts : [];
          return this.carts;
        }

        this.carts = [];
        return [];
      } catch (error) {
        throw new Error(
          `Failed to load store carts: ${error?.message ?? error}`,
        );
      }
    },
    async add_to_cart(store_id, product_id) {
      if (!store_id || !product_id) {
        throw new Error("store_id and product_id are required.");
      }

      try {
        const response = await req.post(
          `api/v1/client/store/${store_id}/carts/add`,
          { product_id },
        );
        const data = response?.data ?? response ?? {};

        if (data?.success) {
          this.carts.push(data.cart);
          return data.cart;
        }
        throw new Error(data?.message || "Failed to add to cart");
      } catch (error) {
        throw new Error(`Failed to add to cart: ${error?.message ?? error}`);
      }
    },
  };
}
