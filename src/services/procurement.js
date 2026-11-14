import { api } from "./api";

let req = api();

function normalizeCollection(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];
  return Object.values(value);
}

/**
 * Injects scoped dark-theme mobile-first CSS and a 3-step wizard HTML modal
 * into the document once, binding directly to the parent Alpine component.
 */
function ensureStockModalInjected() {
  if (document.getElementById("corex-stock-modal")) return;

  // 1. Inject Scoped Mobile-First Dark Theme Styles
  if (!document.getElementById("corex-stock-modal-styles")) {
    const style = document.createElement("style");
    style.id = "corex-stock-modal-styles";
    style.textContent = `
      .cx-modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(2, 6, 23, 0.16);
        backdrop-filter: blur(6px);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        z-index: 9999;
        padding: 0;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      @media (min-width: 640px) {
        .cx-modal-backdrop {
          align-items: center;
          padding: 1rem;
        }
      }
      .cx-modal-container { 
        color: #f1f5f9;
        width: 100%;
        max-width: 760px;
        height: 94vh;
        max-height: 94vh; 
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.65);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      @media (min-width: 640px) {
        .cx-modal-container {
          height: auto;
          max-height: 90vh;
          border-radius: 16px;
        }
      }
      .cx-modal-header {
        padding: 1rem 1.25rem;
        border-bottom: 1px solid #000b1d74;
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #000000;
      }
      .cx-modal-title {
        font-size: 1.0625rem;
        font-weight: 700;
        margin: 0;
        color: #f8fafc;
        letter-spacing: -0.01em;
      }
      .cx-close-btn {
        background: #000b1d;
        border: 1px solid #334155;
        font-size: 1.25rem;
        line-height: 1;
        color: #ff0000;
        cursor: pointer;
        width: 34px;
        height: 34px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 8px;
        transition: all 0.15s ease;
      }
      .cx-close-btn:hover {
        background: #334155;
        color: #ffffff;
      }
      /* Wizard Stepper */
      .cx-stepper {
        display: grid;
        grid-template-columns: repeat(3, 1fr); 
        border-bottom: 1px solid #000b1d;
        padding: 0.75rem 1rem;
        gap: 0.5rem;
      }
      .cx-step-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.35rem;
        cursor: pointer;
        text-align: center;
        opacity: 0.5;
        transition: opacity 0.2s ease;
      }
      @media (min-width: 640px) {
        .cx-step-item {
          flex-direction: row;
          justify-content: center;
          gap: 0.6rem;
        }
      }
      .cx-step-item.active, .cx-step-item.completed {
        opacity: 1;
      }
      .cx-step-badge {
        width: 26px;
        height: 26px;
        border-radius: 999px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.75rem;
        font-weight: 700;
        background: #000b1d;
        color: #94a3b8;
        border: 1px solid #334155;
      }
      .cx-step-item.active .cx-step-badge {
        background: #3b82f6;
        color: #ffffff;
        border-color: #60a5fa;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25);
      }
      .cx-step-item.completed .cx-step-badge {
        background: #10b981;
        color: #022c22;
        border-color: #34d399;
      }
      .cx-step-label {
        font-size: 0.75rem;
        font-weight: 600;
        color: #cbd5e1;
      }
      .cx-step-item.active .cx-step-label {
        color: #ffffff;
      }
      /* Modal Body & Form Controls */
      .cx-modal-body {
        padding: 1.25rem;
        overflow-y: auto;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 1.125rem;
      }
      .cx-error-banner {
        background: rgba(239, 68, 68, 0.14);
        border: 1px solid rgba(239, 68, 68, 0.45);
        color: #fca5a5;
        padding: 0.65rem 0.875rem;
        border-radius: 8px;
        font-size: 0.8125rem;
        font-weight: 500;
      }
      .cx-grid-responsive {
        display: grid;
        grid-template-columns: 1fr;
        gap: 0.875rem;
      }
      @media (min-width: 640px) {
        .cx-grid-responsive {
          grid-template-columns: repeat(2, 1fr);
          gap: 1rem;
        }
      }
      .cx-field {
        display: flex;
        flex-direction: column;
        gap: 0.375rem;
      }
      .cx-label {
        font-size: 0.8125rem;
        font-weight: 600;
        color: #ffffff;
      }
      .cx-input, .cx-select, .cx-textarea { 
    background-color: #00000065;
    border: 1px solid #ffffff29;
    border-bottom: 2.5px solid;
    border-bottom-color: #7f7f7f7f;
    border-radius: 7px;
    padding: 3px 5px 3px 8px;
    outline: medium;
    width: 100%;
    color: white;
    transition: 100ms, border 0s;
    box-shadow: 0 1px 2px #11111150;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .cx-input::placeholder, .cx-textarea::placeholder {
        color: #64748b;
      }
      .cx-input:focus, .cx-select:focus, .cx-textarea:focus {
        outline: none;
        border-color: #3b82f6;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.2);
      }
      /* Mobile-First Product Cards */
      .cx-picker-bar {
        background: #000b1d;
        border: 1px solid #334155;
        padding: 0.875rem;
        border-radius: 12px;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      .cx-entry-list {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      .cx-entry-card {
        margin-top: 10px;
        background: #000b1d;
        border: 1px solid #334155;
        border-radius: 12px;
        padding: 0.875rem;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      .cx-entry-card-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 0.5rem;
      }
      .cx-entry-metrics {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.5rem;
      }
      .cx-mini-label {
        font-size: 0.6875rem;
        text-transform: uppercase;
        letter-spacing: 0.04em;
        color: #94a3b8;
        margin-bottom: 0.25rem;
        display: block;
      }
      .cx-mini-input {
        width: 100%;
        box-sizing: border-box;
        padding: 0.45rem 0.55rem;
        border: 1px solid #000000;
        border-radius: 8px;
        font-size: 0.875rem;
        color: #ffffff;
        background: #0f172a;
      }
      .cx-mini-input:focus {
        outline: none;
        border-color: #3b82f6;
      }
      /* Review Summary Cards */
      .cx-review-panel {
        background: #000000;
        border: 1px solid #334155;
        border-radius: 12px;
        padding: 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
      }
      .cx-review-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.875rem;
        padding-bottom: 0.5rem;
        border-bottom: 1px solid #334155;
      }
      .cx-review-row:last-child {
        border-bottom: none;
        padding-bottom: 0;
      }
      /* Footer & Touch-Friendly Buttons */
      .cx-modal-footer {
        padding: 0.875rem 1.25rem;
        border-top: 1px solid #000409b7;
        background: #00000083;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 0.75rem;
      }
      .cx-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        padding: 0.65rem 1.15rem;
        font-size: 0.9375rem;
        font-weight: 600;
        border-radius: 10px;
        border: 1px solid transparent;
        cursor: pointer;
        transition: all 0.15s ease;
        min-height: 42px;
      }
      .cx-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .cx-btn-primary {
        background: #3b82f6;
        color: #ffffff;
      }
      .cx-btn-primary:hover:not(:disabled) {
        background: #2563eb;
      }
      .cx-btn-success {
        background: #10b981;
        color: #022c22;
      }
      .cx-btn-success:hover:not(:disabled) {
        background: #34d399;
      }
      .cx-btn-secondary {
        background: #000b1d;
        color: #e2e8f0;
        border-color: #334155;
      }
      .cx-btn-secondary:hover:not(:disabled) {
        background: #334155;
      }
      .cx-btn-danger {
        background: rgba(239, 68, 68, 0.15);
        color: #ff0000;
        border: 1px solid rgba(239, 68, 68, 0.3);
        padding: 0.3rem 0.6rem;
        min-height: auto;
        font-size: 0.75rem;
        border-radius: 6px;
      }
      .cx-btn-danger:hover {
        background: rgba(239, 68, 68, 0.25);
      }
    `;
    document.head.appendChild(style);
  }

  // 2. Inject Mobile-First 3-Step Wizard Modal HTML
  const modalWrapper = document.createElement("div");
  modalWrapper.id = "corex-stock-modal";
  modalWrapper.setAttribute("x-show", "stockModalOpen");
  modalWrapper.setAttribute("x-transition.opacity", "");
  modalWrapper.style.display = "none";

  modalWrapper.innerHTML = `
    <div class="cx-modal-backdrop" @keydown.escape.window="close_stock_modal()">
      <div class="cx-modal-container" @click.outside="close_stock_modal()">
        
        <!-- Header -->
        <div class="cx-modal-header">
          <div>
            <h3 class="cx-modal-title">New Stock Procurement</h3>
            <span style="font-size: 0.75rem; color: #64748b;" x-text="'Step ' + wizardStep + ' of 3'"></span>
          </div>
          <button type="button" class="cx-close-btn" @click="close_stock_modal()" aria-label="Close">&times;</button>
        </div>

        <!-- 3-Step Wizard Progress Bar -->
        <div class="cx-stepper">
          <div class="cx-step-item" :class="{ 'active': wizardStep === 1, 'completed': wizardStep > 1 }" @click="go_to_step(1)">
            <div class="cx-step-badge" x-text="wizardStep > 1 ? '✓' : '1'"></div>
            <span class="cx-step-label">Details</span>
          </div>
          <div class="cx-step-item" :class="{ 'active': wizardStep === 2, 'completed': wizardStep > 2 }" @click="go_to_step(2)">
            <div class="cx-step-badge" x-text="wizardStep > 2 ? '✓' : '2'"></div>
            <span class="cx-step-label">Products</span>
          </div>
          <div class="cx-step-item" :class="{ 'active': wizardStep === 3 }" @click="go_to_step(3)">
            <div class="cx-step-badge">3</div>
            <span class="cx-step-label">Review</span>
          </div>
        </div>

        <!-- Wizard Content Body -->
        <div class="cx-modal-body">
          
          <template x-if="wizardError">
            <div class="cx-error-banner" x-text="wizardError"></div>
          </template>

          <!-- STEP 1: PROCUREMENT DETAILS -->
          <div x-show="wizardStep === 1" style="display: flex; flex-direction: column; gap: 1rem;">
            <div class="cx-field">
              <label class="cx-label">Procurement Title *</label>
              <input type="text" class="cx-input" x-model="title" placeholder="e.g., Weekly Warehouse Restock">
            </div>

            <div class="cx-grid-responsive">
              <div class="cx-field">
                <label class="cx-label">Invoice Number</label>
                <input type="text" class="cx-input" x-model="invoice_number" placeholder="INV-2026-001">
              </div>
              <div class="cx-field">
                <label class="cx-label">Supplier ID (Optional)</label>
                <input type="text" class="cx-input" x-model="supplier_id" placeholder="Enter Supplier ID">
              </div>
            </div>

            <div class="cx-grid-responsive">
              <div class="cx-field">
                <label class="cx-label">Order Date</label>
                <input type="date" class="cx-input" x-model="order_date">
              </div>
              <div class="cx-field">
                <label class="cx-label">Expected Delivery Date</label>
                <input type="date" class="cx-input" x-model="expected_date">
              </div>
            </div>

            <div class="cx-field">
              <label class="cx-label">Procurement Note</label>
              <textarea class="cx-textarea" rows="3" x-model="note" placeholder="Optional delivery instructions or supplier notes..."></textarea>
            </div>
          </div>

          <!-- STEP 2: ADD PRODUCTS DATA -->
          <div x-show="wizardStep === 2" style="display: flex; flex-direction: column; gap: 1rem;">
            <div class="cx-picker-bar">
              <label class="cx-label" style="color: #e2e8f0;" x-text"user.name ?? 'Guest...'">Select Product to Add</label>
              <select class="cx-select" x-model="selectedProductId" @change="add_selected_product()">
                <option value="">+ Tap to choose a product...</option>
                <template x-for="prod in (products || [])" :key="prod.id">
                  <option :value="prod.id" x-text="prod.name + (prod.stock_price ? ' — Cost: ' + prod.stock_price : '')"></option>
                </template>
              </select>
            </div>

            <div class="cx-entry-list">
              <template x-if="entries.length === 0">
                <div style="text-align: center; padding: 2rem 1rem; border: 1px dashed #334155; border-radius: 12px; color: #64748b;">
                  No products added yet. Select a product above to build your stock list.
                </div>
              </template>

              <template x-for="(entry, index) in entries" :key="index">
                <div class="cx-entry-card">
                  <div class="cx-entry-card-header">
                    <div>
                      <div style="font-weight: 700; color: #f8fafc; font-size: 0.9375rem;" x-text="entry.product?.name || ('Product #' + entry.product_id)"></div>
                      <div style="font-size: 0.75rem; color: #94a3b8; margin-top: 2px;">
                        Subtotal: <strong style="color: #38bdf8;" x-text="(Number(entry.quantity || 0) * Number(entry.unit_cost_price || 0)).toFixed(2)"></strong>
                      </div>
                    </div>
                    <button type="button" class="cx-btn cx-btn-danger" @click="remove_entry(index)">Remove</button>
                  </div>

                  <div class="cx-entry-metrics">
                    <div>
                      <span class="cx-mini-label">Qty *</span>
                      <input type="number" step="any" min="0.01" class="cx-mini-input" x-model.number="entry.quantity" @input="calculateTotal()">
                    </div>
                    <div>
                      <span class="cx-mini-label">Unit Cost *</span>
                      <input type="number" step="any" min="0" class="cx-mini-input" x-model.number="entry.unit_cost_price" @input="calculateTotal()">
                    </div>
                    <div>
                      <span class="cx-mini-label">Sale Price</span>
                      <input type="number" step="any" min="0" class="cx-mini-input" x-model.number="entry.sale_price">
                    </div>
                  </div>

                  <div>
                    <input type="text" class="cx-mini-input" x-model="entry.batch_number" placeholder="Batch / Lot # (Optional)">
                  </div>
                </div>
              </template>
            </div>
          </div>

          <!-- STEP 3: REVIEW & SAVE -->
          <div x-show="wizardStep === 3" style="display: flex; flex-direction: column; gap: 1rem;">
            
            <!-- Procurement Metadata Summary -->
            <div class="cx-review-panel">
              <div style="font-size: 0.75rem; font-weight: 700; text-transform: uppercase; color: #38bdf8; letter-spacing: 0.05em;">
                Procurement Summary
              </div>
              <div class="cx-review-row">
                <span style="color: #94a3b8;">Title</span>
                <strong style="color: #f8fafc;" x-text="title || '—'"></strong>
              </div>
              <div class="cx-review-row">
                <span style="color: #94a3b8;">Invoice #</span>
                <span style="color: #e2e8f0;" x-text="invoice_number || 'N/A'"></span>
              </div>
              <div class="cx-review-row">
                <span style="color: #94a3b8;">Order Date</span>
                <span style="color: #e2e8f0;" x-text="order_date || '—'"></span>
              </div>
              <div class="cx-review-row">
                <span style="color: #94a3b8;">Line Items</span>
                <strong style="color: #f8fafc;" x-text="entries.length + ' product(s)'"></strong>
              </div>
            </div>

            <!-- Items Breakdown -->
            <div class="cx-review-panel">
              <div style="font-size: 0.75rem; font-weight: 700; text-transform: uppercase; color: #38bdf8; letter-spacing: 0.05em;">
                Items Breakdown
              </div>
              <template x-for="(entry, idx) in entries" :key="idx">
                <div class="cx-review-row">
                  <div>
                    <div style="font-weight: 600; color: #f8fafc;" x-text="entry.product?.name || ('Product #' + entry.product_id)"></div>
                    <div style="font-size: 0.75rem; color: #94a3b8;" x-text="entry.quantity + ' × ' + Number(entry.unit_cost_price).toFixed(2)"></div>
                  </div>
                  <strong style="color: #f8fafc;" x-text="(Number(entry.quantity || 0) * Number(entry.unit_cost_price || 0)).toFixed(2)"></strong>
                </div>
              </template>
            </div>

            <!-- Fees & Payment Finalization -->
            <div class="cx-grid-responsive">
              <div class="cx-field">
                <label class="cx-label">Other Fees / Shipping</label>
                <input type="number" step="any" min="0" class="cx-input" x-model.number="other_fees" @input="calculateTotal()">
              </div>
              <div class="cx-field">
                <label class="cx-label">Amount Paid</label>
                <input type="number" step="any" min="0" class="cx-input" x-model.number="paid_amount">
              </div>
            </div>

            <div class="cx-review-panel" style="background: #0b1120; border-color: #3b82f6;">
              <div class="cx-review-row" style="border: none; padding: 0;">
                <span style="font-size: 0.9375rem; font-weight: 600; color: #cbd5e1;">Grand Total</span>
                <span style="font-size: 1.25rem; font-weight: 800; color: #38bdf8;" x-text="Number(total_amount || 0).toFixed(2)"></span>
              </div>
            </div>

          </div>

        </div>

        <!-- Wizard Navigation Footer -->
        <div class="cx-modal-footer">
          <div>
            <button type="button" class="cx-btn cx-btn-secondary" x-show="wizardStep === 1" @click="close_stock_modal()">
              Cancel
            </button>
            <button type="button" class="cx-btn cx-btn-secondary" x-show="wizardStep > 1" @click="prev_step()">
              &larr; Back
            </button>
          </div>

          <div>
            <button type="button" class="cx-btn cx-btn-primary" x-show="wizardStep < 3" @click="next_step()">
              Next &rarr;
            </button>
            <button type="button" class="cx-btn cx-btn-success" x-show="wizardStep === 3" :disabled="savingStock" @click="save_stock()">
              <span x-text="savingStock ? 'Saving...' : 'Confirm & Save'"></span>
            </button>
          </div>
        </div>

      </div>
    </div>
  `;

  // Append inside the active Alpine root element if available, otherwise document.body
  const alpineRoot = document.querySelector("[x-data]") || document.body;
  alpineRoot.appendChild(modalWrapper);
}

export class StockEntry {
  constructor(data = {}) {
    this.id = data.id ?? null;
    this.stock_id = data.stock_id ?? null;
    this.product_id = data.product_id ?? null;
    this.variant_id = data.variant_id ?? null;
    this.quantity = Number.parseFloat(data.quantity ?? 0);
    this.quantity_recieved = Number.parseFloat(data.quantity_recieved ?? 0);
    this.quantity_damage = Number.parseFloat(data.quantity_damage ?? 0);
    this.unit_cost_price = Number.parseFloat(data.unit_cost_price ?? 0);
    this.sale_price = Number.parseFloat(data.sale_price ?? 0);
    this.status = data.status ?? "pending";
    this.note = data.note ?? "";
    this.batch_number = data.batch_number ?? "";
    this.expire_date = data.expire_date ?? null;
    this.production_date = data.production_date ?? null;

    // Relationships
    this.product = data.product ?? null;
    this.variant = data.variant ?? null;
  }

  toJSON() {
    return Object.assign({}, this);
  }
}

export class Stock {
  constructor(data = {}) {
    this.id = data.id ?? null;
    this.title = data.title ?? "";
    this.client_id = data.client_id ?? null;
    this.created_by_id = data.created_by_id ?? null;
    this.supplier_id = data.supplier_id ?? null;
    this.label = data.label ?? "";
    this.note = data.note ?? "";
    this.internal_note = data.internal_note ?? "";
    this.invoice_number = data.invoice_number ?? "";

    this.other_fees = Number.parseFloat(data.other_fees ?? 0);
    this.total_amount = Number.parseFloat(data.total_amount ?? 0);
    this.paid_amount = Number.parseFloat(data.paid_amount ?? 0);
    this.products_count = Number.parseInt(data.products_count ?? 0, 10);

    this.status = data.status ?? "draft";
    this.payment_status = data.payment_status ?? "unpaid";

    this.order_date = data.order_date ?? new Date().toISOString();
    this.expected_date = data.expected_date ?? null;

    // Relationships
    this.supplier = data.supplier ?? null;
    this.client = data.client ?? null;
    this.creator = data.creator ?? null;
    this.entries = Array.isArray(data.entries)
      ? data.entries.map((entry) => new StockEntry(entry))
      : [];
  }

  async save() {
    try {
      const response = await req.post(
        `api/v1/stocks/store/${this.id ?? ""}`,
        this.toJSON(),
      );
      const result = response;

      if (result?.data || result?.stock) {
        Object.assign(this, new Stock(result?.data || result?.stock));
      }

      return result;
    } catch (error) {
      console.error("Stock save error:", error);
      throw error;
    }
  }

  async delete() {
    if (!this.id) {
      throw new Error("Cannot delete a stock record without an ID.");
    }

    try {
      const response = await req.post(`api/v1/stocks/delete/${this.id}`);
      return response;
    } catch (error) {
      console.error("Stock delete error:", error);
      throw error;
    }
  }

  toJSON() {
    return {
      ...this,
      entries: this.entries.map((entry) => entry.toJSON()),
    };
  }
}

export function Procurements() {
  return {
    stocks: [],
    stock: null,
    filteredStocks: [],
    search: "",
    statusFilter: "All",

    // Modal & Wizard states
    stockModalOpen: false,
    wizardStep: 1,
    wizardError: "",
    savingStock: false,
    selectedProductId: "",

    // Form / Modal binding fields matching Stock attributes
    title: "",
    supplier_id: null,
    invoice_number: "",
    note: "",
    internal_note: "",
    other_fees: 0,
    total_amount: 0,
    paid_amount: 0,
    order_date: new Date().toISOString().split("T")[0],
    expected_date: "",
    entries: [],

    refreshFilteredStocks() {
      const stocks = Array.isArray(this.stocks) ? this.stocks : [];
      const query = String(this.search ?? "")
        .trim()
        .toLowerCase();
      const status = String(this.statusFilter || "All").trim();

      this.filteredStocks = stocks.filter((stock) => {
        const matchesStatus =
          !status ||
          status === "All" ||
          String(stock?.status).toLowerCase() === status.toLowerCase();

        const haystack = [
          stock?.title,
          stock?.invoice_number,
          stock?.label,
          stock?.note,
          stock?.supplier?.name,
        ]
          .filter(Boolean)
          .map((value) => String(value))
          .join(" ")
          .toLowerCase();

        const matchesSearch = !query || haystack.includes(query);

        return matchesStatus && matchesSearch;
      });

      return this.filteredStocks;
    },

    async load_stocks() {
      try {
        const response = await req.post("api/v1/client/store/procurement/load");
        const data = response?.data ?? response ?? {};

        if (data?.success !== false) {
          this.stocks = normalizeCollection(data.stocks ?? data).map(
            (s) => new Stock(s),
          );
          this.filteredStocks = this.refreshFilteredStocks();
        }
      } catch (error) {
        console.error("Failed to load stocks:", error);
      }
    },

    /**
     * Injects modal HTML & styles into the DOM, resets wizard & form data, and opens the modal
     */
    async add_stock() {
      ensureStockModalInjected();
      const activeUser = this.user;

      this.stock = new Stock({
        created_by_id: activeUser?.id ?? null,
        client_id: activeUser?.client_id ?? null,
      });

      // Reset wizard & form binding states
      this.wizardStep = 1;
      this.wizardError = "";
      this.title = "";
      this.supplier_id = null;
      this.invoice_number = "";
      this.note = "";
      this.internal_note = "";
      this.other_fees = 0;
      this.total_amount = 0;
      this.paid_amount = 0;
      this.order_date = new Date().toISOString().split("T")[0];
      this.expected_date = "";
      this.entries = [];
      this.selectedProductId = "";

      this.stockModalOpen = true;
    },

    close_stock_modal() {
      this.stockModalOpen = false;
      this.wizardError = "";
    },

    next_step() {
      this.wizardError = "";

      if (this.wizardStep === 1) {
        if (!String(this.title || "").trim()) {
          this.wizardError =
            "Please enter a procurement title before continuing.";
          return;
        }
        this.wizardStep = 2;
        return;
      }

      if (this.wizardStep === 2) {
        if (!Array.isArray(this.entries) || this.entries.length === 0) {
          this.wizardError = "Please add at least one product to continue.";
          return;
        }
        const invalidEntry = this.entries.find((e) => Number(e.quantity) <= 0);
        if (invalidEntry) {
          this.wizardError =
            "All added products must have a quantity greater than 0.";
          return;
        }
        this.calculateTotal();
        this.wizardStep = 3;
      }
    },

    prev_step() {
      this.wizardError = "";
      if (this.wizardStep > 1) {
        this.wizardStep -= 1;
      }
    },

    go_to_step(targetStep) {
      this.wizardError = "";
      if (targetStep < this.wizardStep) {
        this.wizardStep = targetStep;
      } else if (targetStep === 2 && this.wizardStep === 1) {
        this.next_step();
      } else if (targetStep === 3 && this.wizardStep === 2) {
        this.next_step();
      }
    },

    add_selected_product() {
      if (!this.selectedProductId) return;

      const productList = this.products || [];
      const found = productList.find(
        (p) => String(p.id) === String(this.selectedProductId),
      );

      if (found) {
        this.add_entry(found);
      }
      this.selectedProductId = "";
    },

    /**
     * Adds a product entry line item to the current procurement stock
     */
    add_entry(productData = {}) {
      const existingIndex = this.entries.findIndex(
        (e) => String(e.product_id) === String(productData.id),
      );

      if (existingIndex > -1 && productData.id) {
        this.entries[existingIndex].quantity =
          Number(this.entries[existingIndex].quantity) + 1;
      } else {
        this.entries.push(
          new StockEntry({
            product_id: productData.id ?? null,
            quantity: 1,
            unit_cost_price: productData.stock_price ?? 0,
            sale_price: productData.sale_price ?? 0,
            product: productData,
          }),
        );
      }

      this.calculateTotal();
    },

    remove_entry(index) {
      this.entries.splice(index, 1);
      this.calculateTotal();
    },

    calculateTotal() {
      const subtotal = this.entries.reduce((acc, entry) => {
        return (
          acc + Number(entry.quantity || 0) * Number(entry.unit_cost_price || 0)
        );
      }, 0);

      this.total_amount = Number(
        (subtotal + Number(this.other_fees || 0)).toFixed(2),
      );
    },

    /**
     * Saves the procurement stock data via API request
     */
    async save_stock() {
      if (this.savingStock) return;
      this.savingStock = true;

      try {
        const activeUser = this.user ?? null;

        const payload = {
          title: this.title,
          created_by_id: this.stock?.created_by_id ?? activeUser?.id ?? null,
          client_id: this.stock?.client_id ?? activeUser?.client_id ?? null,
          supplier_id: this.supplier_id,
          invoice_number: this.invoice_number,
          note: this.note,
          internal_note: this.internal_note,
          other_fees: this.other_fees,
          total_amount: this.total_amount,
          paid_amount: this.paid_amount,
          order_date: this.order_date,
          expected_date: this.expected_date,
          products_count: this.entries.length,
          entries: this.entries.map((e) => ({
            ...e.toJSON(),
            client_id: activeUser?.client_id ?? null,
            created_by_id: activeUser?.id ?? null,
          })),
        };

        const response = await req.post(
          "api/v1/client/store/procurement/new",
          payload,
        );

        if (response?.success || response?.data) {
          await this.load_stocks();
          this.close_stock_modal();
        }
        return response;
      } catch (error) {
        console.error("Error saving procurement stock:", error);
        throw error;
      } finally {
        this.savingStock = false;
      }
    },

    get filtered_stock() {
      if (!this.filteredStocks.length) {
        this.refreshFilteredStocks();
      }

      return this.filteredStocks;
    },

    get totalProcurementValue() {
      return this.stocks.reduce(
        (sum, s) => sum + Number(s.total_amount || 0),
        0,
      );
    },

    get totalPaidValue() {
      return this.stocks.reduce(
        (sum, s) => sum + Number(s.paid_amount || 0),
        0,
      );
    },

    get totalBalanceDue() {
      return Math.max(0, this.totalProcurementValue - this.totalPaidValue);
    },

    toggleExpand(id) {
      if (this.expandedIds.includes(id)) {
        this.expandedIds = this.expandedIds.filter((item) => item !== id);
      } else {
        this.expandedIds.push(id);
      }
    },

    viewStockDetail(stock) {
      this.selectedStock = stock;
    },

    formatMoney(val) {
      return Number(val || 0).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    },

    formatDate(dateStr) {
      if (!dateStr) return "—";
      return new Date(dateStr).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    },

    statusBadgeClass(status) {
      const s = String(status || "").toLowerCase();
      if (s === "confirmed" || s === "completed")
        return "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30";
      if (s === "pending")
        return "bg-amber-500/15 text-amber-400 border border-amber-500/30";
      return "bg-slate-800 text-slate-300 border border-slate-700";
    },

    paymentBadgeClass(status) {
      const s = String(status || "").toLowerCase();
      if (s === "paid")
        return "bg-sky-500/15 text-sky-400 border border-sky-500/30";
      if (s === "partial")
        return "bg-amber-500/15 text-amber-400 border border-amber-500/30";
      return "bg-rose-500/15 text-rose-400 border border-rose-500/30";
    },
  };
}
