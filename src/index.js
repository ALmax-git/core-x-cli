import { Payments } from "./helpers/payments/payments.js";
import { Helpers } from "./helpers/helpers.js";
import { Auth } from "./services/auth.js";
import { boot } from "./engine/index.js";
import { Products } from "./services/products.js";
import { Product } from "./services/products.js";
import { Sales } from "./services/sales.js";
import { Staffs } from "./services/staffs.js";
import { api } from "./services/api.js";
import { Devices } from "./helpers/payments/devices.js";
import { Procurements } from "./services/procurement.js";
import { Stock, StockEntry } from "./services/procurement.js";
export default function XEngine() {
  return {
    ...boot(),
    ...Auth(),
  };
}
export {
  Payments,
  Helpers,
  Auth,
  Products,
  Product,
  Sales,
  Staffs,
  Devices,
  Procurements,
  Stock,
  StockEntry,
  api,
};
