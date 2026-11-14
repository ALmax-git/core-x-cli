import { api } from "./api";

let req = api();

export function Sales() {
  const normalizeText = (value = "") =>
    String(value ?? "")
      .trim()
      .toLowerCase();

  const toNumber = (value, fallback = 0) => {
    if (value === null || value === undefined || value === "") {
      return fallback;
    }

    const cleaned = String(value).replace(/[%,$\s]/g, "");
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const parseSaleDate = (value) => {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  };

  const isSameDay = (date, today) => {
    if (!date || !today) return false;
    return (
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate()
    );
  };

  const isSameWeek = (date, today) => {
    if (!date || !today) return false;

    const start = new Date(today);
    const day = (start.getDay() + 6) % 7;
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - day);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);

    return date >= start && date <= end;
  };

  const isSameMonth = (date, today) => {
    if (!date || !today) return false;

    return (
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth()
    );
  };

  return {
    sales: [],
    filteredSales: [],
    salesSearch: "",
    salesRange: "all",
    salesStaff: "all",
    salesLoading: false,
    absolute_revenue: 0,
    absolute_sale_count: 0,
    absolute_sale_unit_count: 0,

    refreshFilteredSales() {
      if (!this.salesStaff) {
        this.salesStaff = "all";
      }
      if (!this.salesRange) {
        this.salesRange = "all";
      }

      const list = Array.isArray(this.sales) ? this.sales : [];
      const query = normalizeText(this.salesSearch);
      const range = this.salesRange || "all";
      const staff = this.salesStaff || "all";
      const today = new Date();

      this.filteredSales = list.filter((sale) => {
        const productName = normalizeText(sale?.product?.name);
        const productBrand = normalizeText(sale?.product?.brand);
        const staffName = normalizeText(this.saleStaffName(sale));
        const globalKey = normalizeText(
          sale?.global_key || sale?.product_global_key,
        );
        const haystack = [
          productName,
          productBrand,
          staffName,
          sale?.product?.category,
          globalKey,
        ].join(" ");

        if (query && !haystack.includes(query)) {
          return false;
        }

        if (staff !== "all" && staffName !== normalizeText(staff)) {
          return false;
        }

        const saleDate = parseSaleDate(sale?.created_at || sale?.date);
        if (range !== "all" && saleDate) {
          const matches = {
            today: () => isSameDay(saleDate, today),
            week: () => isSameWeek(saleDate, today),
            month: () => isSameMonth(saleDate, today),
          };

          if (!matches[range]?.()) {
            return false;
          }
        }

        return true;
      });

      this.absolute_revenue = this.filteredSales.reduce(
        (sum, sale) => sum + toNumber(sale?.total, 0),
        0,
      );

      this.absolute_sale_count = this.filteredSales.length;
      this.absolute_sale_unit_count = this.filteredSales.reduce(
        (sum, sale) => sum + toNumber(sale?.quantity, 0),
        0,
      );

      return this.filteredSales;
    },

    get salesStats() {
      const list =
        Array.isArray(this.filteredSales) && this.filteredSales.length
          ? this.filteredSales
          : Array.isArray(this.sales)
            ? this.sales
            : [];
      const totalRevenue = list.reduce(
        (sum, sale) => sum + toNumber(sale?.total, 0),
        0,
      );
      const totalMargin = list.reduce(
        (sum, sale) => sum + toNumber(this.saleMargin(sale), 0),
        0,
      );
      const totalUnits = list.reduce(
        (sum, sale) => sum + toNumber(sale?.quantity, 0),
        0,
      );

      return {
        totalRevenue,
        totalMargin,
        totalUnits,
        totalRecords: list.length,
        averageTicket: list.length ? totalRevenue / list.length : 0,
      };
    },

    get salesStaffOptions() {
      const names = Array.isArray(this.sales)
        ? this.sales
            .map((sale) => {
              const name = this.saleStaffName(sale);
              return name ? normalizeText(name) : null;
            })
            .filter(Boolean)
        : [];

      return ["all", ...new Set(names)];
    },

    saleStaffName(sale) {
      const user = sale?.user ?? {};
      return [
        user?.name,
        user?.first_name,
        user?.last_name,
        user?.surname,
        user?.username,
      ]
        .filter(Boolean)
        .join(" ")
        .trim();
    },

    saleMargin(sale) {
      const product = sale?.product ?? {};
      const productMargin = toNumber(product?.margin ?? sale?.margin ?? 0, 0);
      const saleTotal = toNumber(sale?.total, 0);
      const quantity = toNumber(sale?.quantity, 1);
      const unitCost = toNumber(product?.stock_price, 0);

      if (Number.isFinite(productMargin) && productMargin > 0) {
        return productMargin;
      }

      const estimatedCost = unitCost * quantity;
      return Math.max(saleTotal - estimatedCost, 0);
    },

    saleDateLabel(value) {
      const saleDate = parseSaleDate(value);
      if (!saleDate) return "Unknown date";

      return saleDate.toLocaleString("en-NG", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    },

    async load_store_sales(store_id) {
      if (!store_id) {
        throw new Error("store_id is required.");
      }

      this.salesLoading = true;

      try {
        const response = await req.post(
          `api/v1/client/store/sales/${store_id}/all`,
        );
        const data = response?.data ?? response ?? {};

        if (data?.success) {
          this.sales = Array.isArray(data.sales) ? data.sales : [];
          if (!this.salesStaff) {
            this.salesStaff = "all";
          }
          this.filteredSales = this.refreshFilteredSales();
          return this.sales;
        }

        this.sales = [];
        this.salesStaff = "all";
        this.filteredSales = [];
        return [];
      } finally {
        this.salesLoading = false;
      }
    },
  };
}
