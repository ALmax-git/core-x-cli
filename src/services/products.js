import { api } from "./api";

let req = api();

function normalizeCollection(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];
  return Object.values(value);
}

export class Product {
  constructor(data = {}) {
    // Fillable fields mapped with default values & casts
    this.id = data.id ?? null;
    this.client_id = data.client_id ?? null;
    this.user_id = data.user_id ?? null;
    this.category_id = data.category_id ?? null;
    this.livestock_id = data.livestock_id ?? null;
    this.name = data.name ?? "";
    this.brand = data.brand ?? "";
    this.sub_title = data.sub_title ?? "";
    this.description = data.description ?? "";

    // Casts: Floats
    this.discount = Number.parseFloat(data.discount ?? 0);
    this.stock_price = Number.parseFloat(data.stock_price ?? 0);
    this.sale_price = Number.parseFloat(data.sale_price ?? 0);
    this.real_price = Number.parseFloat(data.real_price ?? 0);
    this.available_stock = Number.parseFloat(data.available_stock ?? 0);

    this.color = data.color ?? "";
    this.size = data.size ?? "";
    this.si_unit = data.si_unit ?? "";
    this.weight = data.weight ?? null;

    // Casts: Enums / Status / Booleans
    this.status = data.status ?? "active";
    this.is_livestock = Boolean(data.is_livestock ?? false);
    this.sold = Number.parseInt(data.sold ?? 0, 10);
    this.type = data.type ?? "item";

    this.global_key = data.global_key ?? "";
    this.min_stock_value = Number.parseFloat(data.min_stock_value ?? 0);
    this.has_reminder = Boolean(data.has_reminder ?? false);
    this.is_non_stock_item = Boolean(data.is_non_stock_item ?? false);
    this.is_recipe = Boolean(data.is_recipe ?? false);
    this.is_index_able =
      data.is_index_able !== undefined ? Boolean(data.is_index_able) : true;
    this.meta = data.meta ?? {};

    // Relationships
    this.client = data.client ?? null;
    this.livestock = data.livestock ?? null;
    this.category = data.category ?? null;
    this.user = data.user ?? null;
    this.variants = Array.isArray(data.variants) ? data.variants : [];
    this.sale_units = Array.isArray(data.sale_units) ? data.sale_units : [];
    this.likes = Array.isArray(data.likes) ? data.likes : [];
    this.images = Array.isArray(data.images) ? data.images : [];
    this.addons = Array.isArray(data.addons) ? data.addons : [];
    this.used_as_addon = Array.isArray(data.used_as_addon)
      ? data.used_as_addon
      : [];
    this.labels = Array.isArray(data.labels)
      ? data.labels.filter((l) => l && l.status !== "archived")
      : [];
    this.sales = Array.isArray(data.sales) ? data.sales : [];
  }

  /**
   * Save or update the product via api/v1/products/save
   */
  async save() {
    try {
      const response = await req.post(
        `api/v1/products/save/${this.id}`,
        this.toJSON(),
      );
      const result = response;

      // If the server returns the updated/created model data, update current instance properties
      if (result?.data || result?.product) {
        Object.assign(this, new Product(result?.data || result?.product));
      }

      return result;
    } catch (error) {
      console.error("Product save error:", error);
      throw error;
    }
  }

  /**
   * Save or update the product media via api/v1/products/upload/media/{id}
   */
  async upload_media(payload) {
    if (!this.id) {
      throw new Error("Cannot upload media for a product without an ID.");
    }

    try {
      const formData = payload instanceof FormData ? payload : new FormData();

      if (
        payload &&
        typeof payload === "object" &&
        !(payload instanceof FormData)
      ) {
        Object.entries(payload).forEach(([key, value]) => {
          if (value === undefined || value === null) return;

          if (Array.isArray(value)) {
            value.forEach((item, index) => {
              if (item instanceof File || item instanceof Blob) {
                formData.append(`${key}[]`, item);
              } else {
                formData.append(
                  `${key}[${index}]`,
                  typeof item === "string" ? item : JSON.stringify(item),
                );
              }
            });
            return;
          }

          if (value instanceof File || value instanceof Blob) {
            formData.append(key, value);
            return;
          }

          formData.append(
            key,
            typeof value === "string" ? value : JSON.stringify(value),
          );
        });
      }

      const response = await req.post(
        `api/v1/products/upload/media/${this.id}`,
        payload,
      );

      return response;
    } catch (error) {
      console.error("Product upload error:", error);
      throw error;
    }
  }

  /**
   * Delete the product from the server
   */
  async delete() {
    if (!this.id) {
      throw new Error("Cannot delete a product without an ID.");
    }

    try {
      const response = await req.post(`api/v1/products/delete/${this.id}`);

      if (!response.success) {
        throw new Error(response.message || "Failed to delete product");
      }
      return response;
    } catch (error) {
      console.error("Product delete error:", error);
      throw error;
    }
  }

  /**
   * Static method to find a product by its ID
   */
  static async find(id) {
    try {
      const response = await req.post(`api/v1/products/find/${id}`);

      if (!response.success) {
        if (response.status === 404) return null;
        throw new Error("Failed to fetch product");
      }

      const productData = response?.product ?? response;

      return new Product(productData);
    } catch (error) {
      console.error(`Product find error (ID: ${id}):`, error);
      throw error;
    }
  }
  

  // --- Computed Helper Methods ---

  getTotalSold() {
    let soldCount = this.sold;
    if (this.type === "item" && this.variants.length > 0) {
      soldCount += this.variants.reduce(
        (acc, v) => acc + Number.parseInt(v.sold ?? 0, 10),
        0,
      );
    }
    return soldCount;
  }

  getTotalAvailableStock() {
    const variantStock = this.variants.reduce(
      (acc, v) => acc + Number.parseFloat(v.available_stock ?? 0),
      0,
    );
    return Number.parseFloat(this.available_stock ?? 0) + variantStock;
  }

  getTotalProducts() {
    return this.getTotalAvailableStock() + this.getTotalSold();
  }

  getTotalSalesRevenue() {
    return this.sales.reduce(
      (acc, s) => acc + Number.parseFloat(s.total ?? 0),
      0,
    );
  }

  toJSON() {
    return Object.assign({}, this);
  }
}

export function Products() {
  return {
    products: [],
    product: null,
    categories: [],
    category: "All",
    filteredProducts: [],

    available_stock: null,
    brand: null,
    category_id: null,
    description: null,
    discount: null,
    is_non_stock_item: null,
    name: "",
    real_price: null,
    sale_price: null,
    stock_price: null,
    sub_title: null,

    refreshFilteredProducts() {
      const products = Array.isArray(this.products) ? this.products : [];
      const query = String(this.search ?? "").trim().toLowerCase();
      const selectedCategory = String(this.category || "All").trim();

      this.filteredProducts = products.filter((product) => {
        const categoryName = [
          product?.category,
          product?.category?.name,
          product?.category?.title,
          product?.category_name,
        ]
          .filter(Boolean)
          .map((value) => String(value))
          .join(" ")
          .toLowerCase();

        const matchesCategory =
          !selectedCategory ||
          selectedCategory === "All" ||
          categoryName.includes(selectedCategory.toLowerCase());

        const haystack = [
          product?.name,
          product?.sub_title,
          product?.brand,
          product?.uuid,
          product?.description,
          product?.sale_price,
          categoryName,
        ]
          .filter(Boolean)
          .map((value) => String(value))
          .join(" ")
          .toLowerCase();

        const matchesSearch = !query || haystack.includes(query);

        return matchesCategory && matchesSearch;
      });

      return this.filteredProducts;
    },

    async load_products() {
      const response = await req.post("api/v1/products/get/all");
      const data = response?.data ?? response ?? {};

      if (data?.success) {
        this.categories = data.categories;
        this.products = data.products;
        this.filteredProducts = this.refreshFilteredProducts();
      }
    },

    async delete_product(store_id, products_id) {
      const response = await req.post(
        `products/delete/${store_id}/${products_id}`,
      );
      const data = response?.data ?? response ?? {};

      if (data?.success) {
        return data;
      } else {
        throw new Error("store_id is required." + data.message);
      }
    },

    async load_store_products(store_id) {
      if (!store_id) {
        throw new Error("store_id is required.");
      }

      const response = await req.post(`api/v1/products/store/${store_id}/all`);
      const data = response?.data ?? response ?? {};

      if (data?.success) {
        this.categories = data.categories;
        this.products = data.products;
        this.filteredProducts = this.refreshFilteredProducts();
      }
    },

    get filtered_products() {
      if (!Array.isArray(this.filteredProducts) || !this.filteredProducts.length) {
        return this.refreshFilteredProducts();
      }

      return this.filteredProducts;
    },
  };
}
