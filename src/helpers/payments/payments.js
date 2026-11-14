import { api } from "../../services/api";

let req = api();

export function Payments() {
  return {
    top_up_amount: 0,

    async req_opay_cashier(wallet_address, payload = {}) {
      if (!wallet_address) {
        throw new Error("Payment environment configuration is incomplete.");
      }
      let res = await req.post(
        `api/v1/client/payments/opay/cashier/${wallet_address}`,
        payload,
      );

      const result = res?.data ?? res ?? {};
      if (!result?.success) {
        throw new Error(result?.message || "Failed to initiate payment");
      }
      return result;
    },

    format(amount, currency = "₦") {
      if (amount === null || typeof amount === undefined) {
        console.warn("Amount is null or undefined, defaulting to 0");
        amount = 0;
      }

      const value = Number(amount);
      return (
        currency +
        value.toLocaleString("en-NG", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 12,
        })
      );
    },
  };
}
