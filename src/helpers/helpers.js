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
export function Helpers() {
  let req = api();
  return {
    copied: false,
    clock_time: "00:00:00 AM",

    async is_online(timeout = 5000) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);

      try {
        await fetch("https://almaxcloud.com/", {
          method: "HEAD",
          mode: "no-cors",
          cache: "no-store",
          signal: controller.signal,
        });

        return true;
      } catch {
        return false;
      } finally {
        clearTimeout(timer);
      }
    },
    async get_app_data() {
      const db = await initDB();
      const app_name = await db.get("xnamespace");
      if (await this.is_online()) {
        let res = await req.post("api/v1/apps/data/" + app_name);
        await db.set("xprofile", res, "array");
      }

      let data = await db.get("xprofile");
      if (!data) {
        throw new Error("Some thing When wrong");
      }
      return data;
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
    async use_geo_services() {
      try {
        const res = await req.get("api/v1/geo/all", {});
        const countries = res.countries ?? [];

        this.countries = [];
        this.states = [];
        this.cities = [];

        countries.forEach((country) => {
          this.countries.push({
            id: country.id,
            name: country.name,
            flag: country.flag,
          });

          country.states?.forEach((state) => {
            this.states.push({
              id: state.id,
              country_id: country.id,
              name: state.name,
            });

            state.cities?.forEach((city) => {
              this.cities.push({
                id: city.id,
                state_id: state.id,
                name: city.name,
              });
            });
          });
        });
      } catch (error) {
        console.error("Geo services:", error);
      }
    },
    async just_test() {
      return await this.api_req_post("/api/v1/client/public/index.json", {});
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

    /**
     * Core-X Alpine.js Security Guard Helper
     *
     * Drop-in mixin/method for Alpine components.
     * Relies on:
     *   - `this.user.has_pin` (boolean)
     *   - `req.post(path, body)` (your existing API client)
     *
     * Usage inside Alpine component:
     *   await this.guard('pin', () => this.transfer());
     *   await this.guard('password', () => this.change_email());
     *   await this.guard('otp', () => this.confirm_payment());
     */
    async guard(type = "pin", callback = null) {
      const mode = String(type || "pin")
        .toLowerCase()
        .trim();
      if (!["pin", "password", "otp"].includes(mode)) {
        throw new Error(
          `guard(): Invalid type "${type}". Expected 'pin', 'password', or 'otp'.`,
        );
      }

      // Prevent duplicate guard modals if one is already open
      if (document.getElementById("corex-guard-backdrop")) return false;

      // Inject minimal keyframe styles once if not already present
      if (!document.getElementById("corex-guard-styles")) {
        const style = document.createElement("style");
        style.id = "corex-guard-styles";
        style.textContent = `
        @keyframes cgFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes cgSlideUp { from { opacity: 0; transform: translateY(14px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes cgShake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-7px); }
          40%, 80% { transform: translateX(7px); }
        }
        .cg-backdrop { animation: cgFadeIn 0.2s ease-out forwards; }
        .cg-modal { animation: cgSlideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .cg-shake { animation: cgShake 0.35s ease-in-out; }
      `;
        document.head.appendChild(style);
      }
      if (type == "otp") {
        await req.post("api/v1/auth/user/guard/verify", {});
      }

      // Attempt tracking & lockout configuration
      const MAX_ATTEMPTS = 3;
      const LOCKOUT_MS = 30 * 1000;
      const STORAGE_KEY = "_corex_guard_lock";

      const getLockState = () => {
        try {
          return (
            JSON.parse(localStorage.getItem(STORAGE_KEY)) || {
              attempts: 0,
              lockedUntil: 0,
            }
          );
        } catch {
          return { attempts: 0, lockedUntil: 0 };
        }
      };

      const saveLockState = (state) => {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch {}
      };

      const getRemainingLockSeconds = () => {
        const { lockedUntil } = getLockState();
        if (!lockedUntil) return 0;
        const diff = lockedUntil - Date.now();
        if (diff <= 0) {
          saveLockState({ attempts: 0, lockedUntil: 0 });
          return 0;
        }
        return Math.ceil(diff / 1000);
      };

      // Injects modal into DOM and resolves `true` on verification success or `false` on cancel
      const openGuardModal = (stepMode) => {
        return new Promise((resolve) => {
          let isCreate = stepMode === "create";
          let createStage = 1; // 1 = Enter new 4-digit PIN, 2 = Confirm 4-digit PIN
          let firstPin = "";
          let pinBuffer = "";
          let busy = false;
          let lockTimer = null;
          if (this.user?.has_pin) {
            isCreate = false;
            stepMode = "pin";
          }

          const meta = {
            create: {
              title: "Create Security PIN",
              subtitle: "Set a 4-digit PIN to secure your account",
              endpoint: "api/v1/auth/user/guard/create",
              accent: "indigo",
            },
            pin: {
              title: "Enter Security PIN",
              subtitle: "Enter your 4-digit PIN to authorize",
              endpoint: "api/v1/auth/user/guard/pin",
              accent: "indigo",
            },
            password: {
              title: "Verify Password",
              subtitle: "Enter your account password to continue",
              endpoint: "api/v1/auth/user/guard/password",
              accent: "amber",
            },
            otp: {
              title: "OTP Verification",
              subtitle: "Enter the 6-digit verification code",
              endpoint: "api/v1/auth/user/guard/otp",
              accent: "emerald",
            },
          }[stepMode];

          // Glass backdrop (closes ONLY when Cancel button is clicked or verification succeeds)
          const backdrop = document.createElement("div");
          backdrop.id = "corex-guard-backdrop";
          backdrop.className =
            "cg-backdrop fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-lg";

          const bodyMarkup =
            stepMode === "pin" || isCreate
              ? `
            <div id="cg-dots" class="flex items-center justify-center gap-4 my-6">
              ${[0, 1, 2, 3].map((i) => `<div data-dot="${i}" class="w-4 h-4 rounded-full border-2 border-slate-600 bg-transparent transition-all duration-150"></div>`).join("")}
            </div>
            <div id="cg-feedback" class="min-h-[20px] text-center text-xs text-rose-400 font-medium mb-4"></div>
            <div class="grid grid-cols-3 gap-2.5 select-none">
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9]
                .map(
                  (n) => `
                <button type="button" data-key="${n}" class="cg-key h-12 rounded-xl bg-slate-800/90 hover:bg-slate-700 active:bg-indigo-600 active:scale-95 text-lg font-semibold text-white border border-slate-700/60 transition-all">${n}</button>
              `,
                )
                .join("")}
              <button type="button" data-act="clear" class="cg-key h-12 rounded-xl bg-slate-800/50 hover:bg-slate-700/70 active:scale-95 text-xs font-semibold text-slate-400 hover:text-white border border-slate-700/40 transition-all">CLEAR</button>
              <button type="button" data-key="0" class="cg-key h-12 rounded-xl bg-slate-800/90 hover:bg-slate-700 active:bg-indigo-600 active:scale-95 text-lg font-semibold text-white border border-slate-700/60 transition-all">0</button>
              <button type="button" data-act="back" class="cg-key h-12 rounded-xl bg-slate-800/50 hover:bg-slate-700/70 active:scale-95 flex items-center justify-center text-slate-300 hover:text-white border border-slate-700/40 transition-all" aria-label="Backspace">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M3 12l6.414 6.414a2 2 0 001.414.586H19a2 2 0 002-2V7a2 2 0 00-2-2h-8.172a2 2 0 00-1.414.586L3 12z"></path></svg>
              </button>
            </div>
          `
              : stepMode === "password"
                ? `
              <form id="cg-form" class="mt-5 space-y-4">
                <div class="relative">
                  <input type="password" id="cg-input" autocomplete="current-password" placeholder="Enter account password..."
                    class="w-full px-4 py-3 rounded-xl bg-slate-950/90 border border-slate-700 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 text-sm text-white placeholder-slate-500 outline-none transition-all pr-12" />
                  <button type="button" id="cg-toggle-pwd" class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 text-xs font-medium">Show</button>
                </div>
                <div id="cg-feedback" class="min-h-[20px] text-center text-xs text-rose-400 font-medium"></div>
                <button type="submit" class="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 active:scale-[0.99] text-white text-xs font-semibold uppercase tracking-wider shadow-lg shadow-amber-600/20 transition-all">Verify Password</button>
              </form>
            `
                : `
              <form id="cg-form" class="mt-5 space-y-4">
                <input type="text" id="cg-input" inputmode="numeric" maxlength="6" placeholder="••••••"
                  class="w-full px-4 py-3.5 rounded-xl bg-slate-950/90 border border-slate-700 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 text-center text-2xl tracking-[0.55em] font-mono font-bold text-white placeholder-slate-600 outline-none transition-all" />
                <div id="cg-feedback" class="min-h-[20px] text-center text-xs text-rose-400 font-medium"></div>
                <button type="submit" class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white text-xs font-semibold uppercase tracking-wider shadow-lg shadow-emerald-600/20 transition-all">Verify 6-Digit OTP</button>
              </form>
            `;

          backdrop.innerHTML = `
          <div class="cg-modal w-full max-w-sm bg-slate-900/95 border border-slate-700/80 rounded-3xl p-6 shadow-2xl text-slate-100 relative">
            <div class="flex items-center justify-between mb-2">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-${meta.accent}-500/15 border border-${meta.accent}-500/30 flex items-center justify-center text-${meta.accent}-400 shrink-0">
                  <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                </div>
                <div>
                  <h3 id="cg-title" class="text-base font-bold text-white">${meta.title}</h3>
                  <p id="cg-subtitle" class="text-xs text-slate-400">${meta.subtitle}</p>
                </div>
              </div>
              ${isCreate ? `<span id="cg-step" class="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-800 text-indigo-400 border border-slate-700">1/2</span>` : ""}
            </div>

            ${bodyMarkup}

            <div class="mt-5 pt-4 border-t hidden border-slate-800">
              <button type="button" id="cg-cancel" class="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-rose-950/60 text-slate-300 hover:text-rose-300 border border-slate-700 hover:border-rose-800/60 text-xs font-semibold transition-all">
                Cancel
              </button>
            </div>
          </div>
        `;

          document.body.appendChild(backdrop);

          const card = backdrop.querySelector(".cg-modal");
          const feedback = backdrop.querySelector("#cg-feedback");
          const cancelBtn = backdrop.querySelector("#cg-cancel");

          // Clicking glass backdrop gives shake feedback without closing (only Cancel closes)
          backdrop.addEventListener("click", (e) => {
            if (e.target === backdrop) {
              card.classList.remove("cg-shake");
              void card.offsetWidth;
              card.classList.add("cg-shake");
            }
          });

          const close = (passed) => {
            if (lockTimer) clearInterval(lockTimer);
            document.removeEventListener("keydown", onKeydown);
            backdrop.remove();
            resolve(passed);
          };

          const setDisabled = (disabled) => {
            backdrop
              .querySelectorAll("button:not(#cg-cancel), input")
              .forEach((el) => {
                el.disabled = disabled;
                el.classList.toggle("opacity-50", disabled);
                el.classList.toggle("cursor-not-allowed", disabled);
              });
          };

          const shakeError = (msg) => {
            feedback.className =
              "min-h-[20px] text-center text-xs text-rose-400 font-medium mb-2";
            feedback.textContent = msg;
            card.classList.remove("cg-shake");
            void card.offsetWidth;
            card.classList.add("cg-shake");
          };

          const checkLockout = () => {
            if (isCreate) return false;
            const secs = getRemainingLockSeconds();
            if (secs <= 0) {
              setDisabled(false);
              return false;
            }
            setDisabled(true);
            const renderCountdown = () => {
              const left = getRemainingLockSeconds();
              if (left <= 0) {
                clearInterval(lockTimer);
                lockTimer = null;
                feedback.textContent = "";
                setDisabled(false);
              } else {
                feedback.className =
                  "min-h-[20px] text-center text-xs text-rose-400 font-semibold mb-2";
                feedback.textContent = `Too many failed attempts. Try again in ${left}s`;
              }
            };
            renderCountdown();
            if (!lockTimer) lockTimer = setInterval(renderCountdown, 1000);
            return true;
          };

          const submitApi = async (body) => {
            if (busy || checkLockout()) return;
            busy = true;
            setDisabled(true);
            feedback.className = `min-h-[20px] text-center text-xs text-${meta.accent}-400 font-medium mb-2`;
            feedback.textContent = isCreate
              ? "Creating PIN..."
              : "Verifying...";

            try {
              const res = await req.post(meta.endpoint, body);

              if (res && (res.status === true || res.success === true)) {
                if (!isCreate) saveLockState({ attempts: 0, lockedUntil: 0 });
                close(true);
                return;
              }

              busy = false;
              if (isCreate) {
                setDisabled(false);
                shakeError(res?.message || "Unable to create PIN.");
                return;
              }

              // Failed attempt tracking & lockout
              const current = getLockState();
              const attempts = (current.attempts || 0) + 1;
              if (attempts >= MAX_ATTEMPTS) {
                saveLockState({
                  attempts,
                  lockedUntil: Date.now() + LOCKOUT_MS,
                });
                checkLockout();
              } else {
                saveLockState({ attempts, lockedUntil: 0 });
                setDisabled(false);
                const left = MAX_ATTEMPTS - attempts;
                shakeError(
                  `${res?.message || "Verification failed."} (${left} attempt${left === 1 ? "" : "s"} left)`,
                );
              }
            } catch (err) {
              busy = false;
              setDisabled(false);
              shakeError("Network error. Please try again.");
            }
          };

          let onKeydown = () => {};

          // 4-Digit Keypad Logic (PIN Creation & PIN Verification)
          if (stepMode === "pin" || isCreate) {
            const dots = backdrop.querySelectorAll("#cg-dots [data-dot]");
            const renderDots = () => {
              dots.forEach((d, i) => {
                d.className =
                  i < pinBuffer.length
                    ? "w-4 h-4 rounded-full border-2 border-indigo-400 bg-indigo-400 scale-110 shadow-[0_0_10px_rgba(129,140,248,0.6)] transition-all duration-150"
                    : "w-4 h-4 rounded-full border-2 border-slate-600 bg-transparent transition-all duration-150";
              });
            };

            const handleDigit = async (digit) => {
              if (busy || checkLockout() || pinBuffer.length >= 4) return;
              feedback.textContent = "";
              pinBuffer += digit;
              renderDots();

              if (pinBuffer.length === 4) {
                if (isCreate) {
                  if (createStage === 1) {
                    firstPin = pinBuffer;
                    pinBuffer = "";
                    createStage = 2;
                    setTimeout(() => {
                      backdrop.querySelector("#cg-title").textContent =
                        "Confirm Security PIN";
                      backdrop.querySelector("#cg-subtitle").textContent =
                        "Re-enter your 4-digit PIN to confirm";
                      backdrop.querySelector("#cg-step").textContent = "2/2";
                      renderDots();
                    }, 150);
                  } else {
                    if (pinBuffer !== firstPin) {
                      shakeError("PINs did not match. Start over.");
                      createStage = 1;
                      firstPin = "";
                      pinBuffer = "";
                      setTimeout(() => {
                        backdrop.querySelector("#cg-title").textContent =
                          "Create Security PIN";
                        backdrop.querySelector("#cg-subtitle").textContent =
                          "Set a 4-digit PIN to secure your account";
                        backdrop.querySelector("#cg-step").textContent = "1/2";
                        renderDots();
                      }, 350);
                      return;
                    }
                    const confirmPin = pinBuffer;
                    await submitApi({ pin: firstPin, confirm_pin: confirmPin });
                    pinBuffer = "";
                    renderDots();
                  }
                } else {
                  const enteredPin = pinBuffer;
                  await submitApi({ pin: enteredPin });
                  pinBuffer = "";
                  renderDots();
                }
              }
            };

            backdrop.querySelectorAll(".cg-key").forEach((btn) => {
              btn.addEventListener("click", () => {
                if (busy || checkLockout()) return;
                const k = btn.getAttribute("data-key");
                const act = btn.getAttribute("data-act");
                if (k !== null) handleDigit(k);
                else if (act === "clear") {
                  pinBuffer = "";
                  feedback.textContent = "";
                  renderDots();
                } else if (act === "back") {
                  pinBuffer = pinBuffer.slice(0, -1);
                  feedback.textContent = "";
                  renderDots();
                }
              });
            });

            onKeydown = (e) => {
              if (busy || checkLockout()) return;
              if (/^\d$/.test(e.key)) {
                e.preventDefault();
                handleDigit(e.key);
              } else if (e.key === "Backspace") {
                e.preventDefault();
                pinBuffer = pinBuffer.slice(0, -1);
                renderDots();
              }
            };
            document.addEventListener("keydown", onKeydown);
          } else if (stepMode === "password") {
            const form = backdrop.querySelector("#cg-form");
            const input = backdrop.querySelector("#cg-input");
            const toggle = backdrop.querySelector("#cg-toggle-pwd");
            setTimeout(() => input.focus(), 50);

            toggle.addEventListener("click", () => {
              const hidden = input.type === "password";
              input.type = hidden ? "text" : "password";
              toggle.textContent = hidden ? "Hide" : "Show";
            });

            form.addEventListener("submit", async (e) => {
              e.preventDefault();
              if (!input.value.trim())
                return shakeError("Please enter your password.");
              await submitApi({ password: input.value });
              input.value = "";
              input.focus();
            });
          } else if (stepMode === "otp") {
            const form = backdrop.querySelector("#cg-form");
            const input = backdrop.querySelector("#cg-input");
            setTimeout(() => input.focus(), 50);

            input.addEventListener("input", () => {
              input.value = input.value.replace(/\D/g, "").slice(0, 6);
            });

            form.addEventListener("submit", async (e) => {
              e.preventDefault();
              if (input.value.length !== 6)
                return shakeError("OTP must be 6 digits.");
              await submitApi({ otp: input.value });
              input.value = "";
              input.focus();
            });
          }

          checkLockout();
          cancelBtn.addEventListener("click", () => close(false));
        });
      };

      // 1. If PIN check is requested & `this.user.has_pin` is false -> prompt PIN creation first
      if (mode === "pin" && !this.user?.has_pin) {
        const created = await openGuardModal("create");
        if (!created) return false;
        if (this.user) this.user.has_pin = true;
      }

      // 2. Prompt verification for 'pin', 'password', or 'otp'
      const verified = await openGuardModal(mode);
      if (!verified) return false;

      // 3. Execute callback ONLY after successful security check
      if (typeof callback === "function") {
        return await callback();
      }

      return true;
    },

    // Optional alias for backward compatibility
    async pin_guard(callback) {
      return this.guard("pin", callback);
    },
    /**
     * Core-X User ID System — Dynamic DOM Modal Injector
     *
     * Checks for `?x=` in the URL query string, resolves the user profile via `req.post()`,
     * and dynamically injects a self-contained dark-mode Core-X ID Card modal into the DOM.
     *
     * Usage inside your Alpine.js component:
     * async init() {
     *     await this.check_for_x();
     * }
     */

    async check_for_x() {
      const urlParams = new URLSearchParams(window.location.search);
      const x = urlParams.get("x");

      // Exit immediately if ?x= is missing or empty
      if (!x || x.trim() === "") return;

      try {
        // Send request using your req.post helper
        let res = await req.post("api/v1/resolve/profile", { x });

        // Handle Axios-style (.data) or direct JSON responses seamlessly
        const payload = res?.data ? res.data : res;

        if (payload && payload.success === true && payload.user) {
          this.injectCoreXIdModal(payload.user);
        } else {
          console.warn(
            "[Core-X ID] Profile resolution returned unsuccessful:",
            payload,
          );
        }
      } catch (error) {
        console.error("[Core-X ID] Failed to resolve profile:", error);
      }
    },

    /**
     * Escapes HTML special characters to safely inject dynamic user strings into the DOM.
     * @param {any} str
     * @returns {string}
     */
    escapeHtml(str) {
      if (str === null || str === undefined) return "";
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    },

    /**
     * Builds and injects the dark Core-X Citizen ID Card modal directly into document.body.
     * @param {Object} user - Resolved user object from api/v1/resolve/profile
     */
    injectCoreXIdModal(user) {
      // Remove any existing Core-X ID modal before injecting a new one
      const existingModal = document.getElementById("corex-id-modal-overlay");
      if (existingModal) existingModal.remove();

      const fullName = this.escapeHtml(
        user.name ||
          `${user.first_name || ""} ${user.last_name || ""}`.trim() ||
          "Unknown Citizen",
      );
      const username = this.escapeHtml(user.username || "user");
      const uuid = this.escapeHtml(user.uuid || user.id || "N/A");
      const avatar = this.escapeHtml(user.profile_photo_url || "default.png");
      const bio = this.escapeHtml(user.bio || "");
      const email = this.escapeHtml(user.email || "");
      const phone = this.escapeHtml(user.phone_number || "");
      const language = this.escapeHtml(user.language || "");
      const gender = this.escapeHtml(user.gender || "");
      const address = this.escapeHtml(user.address || "");
      const status = this.escapeHtml(user.status || "VERIFIED");
      const isActive = String(user.status || "").toLowerCase() === "active";
      const trustScore = Number(user.trust_score ?? 0);
      const connections = Number(user.connections ?? 0);
      const network = Array.isArray(user.network) ? user.network : [];

      // Format location string cleanly
      const locationParts = [user.city, user.state, user.country]
        .filter(Boolean)
        .map(this.escapeHtml);
      const locationStr = locationParts.join(", ");

      // Build Affiliated Organizations HTML ($network)
      const networkHtml =
        network.length > 0
          ? `
        <div class="space-y-2">
            <div class="flex items-center justify-between">
                <span class="text-[11px] font-mono uppercase tracking-wider text-slate-400">Affiliated Entities & Network</span>
                <span class="text-[10px] font-mono text-cyan-400">${network.length} VERIFIED</span>
            </div>
            <div class="max-h-36 overflow-y-auto space-y-2 pr-1">
                ${network
                  .map(
                    (org) => `
                    <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/50 border border-slate-700/70 hover:border-cyan-500/40 transition">
                        <div class="flex items-center gap-3 min-w-0">
                            <img 
                                src="${this.escapeHtml(org.logo || "default-org.png")}" 
                                alt="${this.escapeHtml(org.name)}" 
                                class="h-9 w-9 rounded-lg object-cover bg-slate-950 border border-slate-700 shrink-0"
                            >
                            <div class="min-w-0">
                                <p class="text-xs font-semibold text-white truncate">${this.escapeHtml(org.name)}</p>
                                <p class="text-[11px] text-slate-400 truncate">
                                    Lead: <span class="text-slate-300">${this.escapeHtml(org.lead || "N/A")}</span>
                                </p>
                            </div>
                        </div>
                        ${
                          org.rc_number
                            ? `
                            <div class="shrink-0 ml-2 text-right">
                                <span class="block text-[9px] font-mono uppercase text-slate-500">RC NO</span>
                                <span class="text-[11px] font-mono text-cyan-300">${this.escapeHtml(org.rc_number)}</span>
                            </div>
                        `
                            : ""
                        }
                    </div>
                `,
                  )
                  .join("")}
            </div>
        </div>`
          : "";

      // Modal HTML Template
      const modalHTML = `
    <div id="corex-id-modal-overlay" class="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md opacity-0 transition-opacity duration-300">
        <!-- Backdrop Click Zone -->
        <div id="corex-id-backdrop" class="fixed inset-0"></div>

        <!-- CORE-X DARK ID CARD -->
        <div id="corex-id-card" class="relative w-full max-w-lg overflow-hidden rounded-2xl border border-cyan-500/35 shadow-[0_0_55px_-12px_rgba(6,182,212,0.5)] text-slate-100 transform scale-95 transition-transform duration-300">
            
            <!-- Top Neon Gradient Strip -->
            <div class="h-1.5 w-full bg-gradient-to-r from-cyan-400 via-blue-500 to-white-600"></div>

            <!-- Ambient Cyberpunk Glows -->
            <div class="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full bg-white-500/15 blur-3xl"></div>
            <div class="pointer-events-none absolute -bottom-24 -left-24 h-56 w-56 rounded-full bg-white-600/15 blur-3xl"></div>

            <!-- Card Header -->
            <div class="relative flex items-center justify-between px-6 pt-5 pb-3.5 border-b border-slate-800">
                <div class="flex items-center gap-2.5">
                    <div class="flex h-8 w-8 items-center justify-center ro ">
                        <img src="https://almaxcloud.com/logo.png"/>
                    </div>
                    <div>
                        <span class="text-xs font-bold tracking-[0.22em] text-cyan-400 uppercase block leading-none">Core-X ID</span>
                    </div>
                </div>

                <div class="flex items-center gap-3">
                    <!-- Account Status Badge -->
                    <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase tracking-wider border ${isActive ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "bg-cyan-500/10 text-cyan-300 border-cyan-500/30"}">
                        <span class="h-1.5 w-1.5 rounded-full animate-pulse ${isActive ? "bg-emerald-400" : "bg-cyan-400"}"></span>
                        ${status}
                    </span>

                    <!-- Top-Right Close Button -->
                    <button type="button" data-close-corex-id aria-label="Close ID Card" class="text-slate-400 hover:text-white hover:bg-slate-800 p-1.5 rounded-lg transition cursor-pointer">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                        </svg>
                    </button>
                </div>
            </div>

            <!-- Card Body -->
            <div class="relative p-6 space-y-5">
                
                <!-- Identity Header: Avatar + Core Info -->
                <div class="flex flex-col sm:flex-row items-center sm:items-start gap-5">
                    <div class="relative shrink-0">
                        <div class="h-24 w-24 rounded-xl p-0.5 bg-gradient-to-br from-cyan-400 via-blue-500 to-purple-600 shadow-[0_0_24px_rgba(6,182,212,0.35)]">
                            <img src="${avatar}" alt="${fullName}" class="h-full w-full object-cover rounded-[10px] bg-slate-950">
                        </div>
                        <div class="absolute  hidden -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-0.5 rounded-md bg-slate-950 border border-cyan-400/50 text-[10px] font-mono font-semibold text-cyan-300 shadow-lg">
                            TRUST ${trustScore}%
                        </div>
                    </div>

                    <div class="flex-1 text-center sm:text-left min-w-0">
                        <h3 class="text-xl font-bold text-white tracking-tight truncate">${fullName}</h3>
                        <p class="text-sm font-mono text-cyan-400">@${username}</p>

                        <!-- Location, Gender & Language Tags -->
                        <div class="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-slate-400">
                            ${
                              locationStr
                                ? `
                                <span class="inline-flex items-center gap-1">
                                    <svg class="w-3.5 h-3.5 text-purple-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/>
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/>
                                    </svg>
                                    <span>${locationStr}</span>
                                </span>
                            `
                                : ""
                            }
                            ${gender ? `<span class="capitalize font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">${gender}</span>` : ""}
                            ${language ? `<span class="uppercase font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 border border-slate-700">${language}</span>` : ""}
                        </div>

                        ${bio ? `<p class="mt-2.5 text-xs text-slate-300/90 leading-relaxed line-clamp-2">${bio}</p>` : ""}
                    </div>
                </div>

                <!-- Vital Metrics Strip -->
                <div class="grid grid-cols-3 hidden gap-2.5">
                    <div class="rounded-xl bg-slate-950/80 border border-slate-800 p-3 text-center">
                        <span class="block text-[10px] font-mono uppercase tracking-wider text-slate-400">Connections</span>
                        <span class="mt-0.5 block text-lg font-bold font-mono text-white">${connections.toLocaleString()}</span>
                    </div>
                    <div class="rounded-xl bg-slate-950/80 border border-slate-800 p-3 text-center">
                        <span class="block text-[10px] font-mono uppercase tracking-wider text-slate-400">Trust Score</span>
                        <span class="mt-0.5 block text-lg font-bold font-mono text-cyan-400">${trustScore}</span>
                    </div>
                    <div class="rounded-xl bg-slate-950/80 border border-slate-800 p-3 text-center">
                        <span class="block text-[10px] font-mono uppercase tracking-wider text-slate-400">Orgs Linked</span>
                        <span class="mt-0.5 block text-lg font-bold font-mono text-purple-400">${network.length}</span>
                    </div>
                </div>

                <!-- Contact & Address Details -->
                ${
                  email || phone || address
                    ? `
                    <div class="rounded-xl bg-slate-950/70 border border-slate-800/90 p-3 space-y-1.5 text-xs">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            ${
                              email
                                ? `
                                <div class="flex items-center gap-1.5 truncate">
                                    <span class="text-slate-500 font-mono">EMAIL:</span>
                                    <span class="font-mono text-slate-200 truncate">${email}</span>
                                </div>
                            `
                                : ""
                            }
                            ${
                              phone
                                ? `
                                <div class="flex items-center gap-1.5">
                                    <span class="text-slate-500 font-mono">PHONE:</span>
                                    <span class="font-mono text-slate-200">${phone}</span>
                                </div>
                            `
                                : ""
                            }
                        </div>
                        ${
                          address
                            ? `
                            <div class="flex items-start gap-1.5 pt-1 border-t border-slate-800/70">
                                <span class="text-slate-500 font-mono shrink-0">ADDR:</span>
                                <span class="text-slate-300 truncate">${address}</span>
                            </div>
                        `
                            : ""
                        }
                    </div>
                `
                    : ""
                }

                <!-- Affiliated Organizations List -->
                ${networkHtml}
            </div>

            <!-- Card Footer: UUID Copy & Close Button -->
            <div class="relative px-6 py-3.5 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-3">
                <button type="button" id="corex-copy-uuid-btn" data-uuid="${uuid}" title="Copy Core-X UUID" class="group flex items-center gap-2 text-left min-w-0 hover:text-cyan-400 transition cursor-pointer">
                    <span class="text-[10px] font-mono uppercase text-slate-500 shrink-0">UUID //</span>
                    <span id="corex-uuid-label" class="text-xs font-mono text-slate-300 group-hover:text-cyan-300 truncate">${uuid}</span>
                    <svg class="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/>
                    </svg>
                </button>

                <button type="button" data-close-corex-id class="shrink-0 px-4 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/40 text-xs font-mono font-semibold tracking-wider uppercase transition cursor-pointer">
                    Close
                </button>
            </div>

        </div>
    </div>
    `;

      // Inject modal into the view
      document.body.insertAdjacentHTML("beforeend", modalHTML);

      const overlay = document.getElementById("corex-id-modal-overlay");
      const card = document.getElementById("corex-id-card");
      const backdrop = document.getElementById("corex-id-backdrop");
      const closeButtons = overlay.querySelectorAll("[data-close-corex-id]");
      const copyBtn = document.getElementById("corex-copy-uuid-btn");
      const uuidLabel = document.getElementById("corex-uuid-label");

      // Trigger smooth entrance animation
      requestAnimationFrame(() => {
        overlay.classList.remove("opacity-0");
        card.classList.remove("scale-95");
        card.classList.add("scale-100");
      });

      // Close & cleanup handler
      const closeModal = () => {
        overlay.classList.add("opacity-0");
        card.classList.remove("scale-100");
        card.classList.add("scale-95");

        document.removeEventListener("keydown", handleEsc);

        setTimeout(() => {
          overlay.remove();
          // Strip ?x= from URL without page reload
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete("x");
          window.history.replaceState({}, "", cleanUrl);
        }, 250);
      };

      const handleEsc = (e) => {
        if (e.key === "Escape") closeModal();
      };

      // Bind close listeners (Close buttons, Backdrop click, and Escape key)
      closeButtons.forEach((btn) => btn.addEventListener("click", closeModal));
      // backdrop.addEventListener("click", closeModal);
      // document.addEventListener("keydown", handleEsc);

      // Bind UUID Copy-to-Clipboard action
      if (copyBtn) {
        copyBtn.addEventListener("click", () => {
          const rawUuid = copyBtn.getAttribute("data-uuid");
          if (!rawUuid || rawUuid === "N/A") return;
          navigator.clipboard.writeText(rawUuid);
          const originalText = uuidLabel.textContent;
          uuidLabel.textContent = "COPIED TO CLIPBOARD";
          uuidLabel.classList.add("text-emerald-400");
          setTimeout(() => {
            uuidLabel.textContent = originalText;
            uuidLabel.classList.remove("text-emerald-400");
          }, 1500);
        });
      }
    },
  };
}
