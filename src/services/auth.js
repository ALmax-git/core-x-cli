import { db } from "../engine/database.js";
import { Helpers } from "../helpers/helpers.js";
import { api } from "./api.js";

const STYLE_ID = "xengine-auth-styles";
async function initDB() {
  if (!db.ready) {
    await db.init();
  }

  return db;
}
let activeOverlay = null;
let req = api();
let helpers = Helpers();
const DEFAULT_ENDPOINTS = {
  login: "api/v1/auth/login",
  register: "api/v1/auth/register",
  logout: "api/v1/auth/logout",
  publicApp: (namespace) => `client/public/${encodeURIComponent(namespace)}`,
};
const routes = { ...DEFAULT_ENDPOINTS };
function createElement(tag, className, text = "") {
  const element = document.createElement(tag);

  if (className) element.className = className;
  if (text) element.textContent = text;

  return element;
}
function getErrorMessage(error) {
  const data = error?.response?.data ?? error?.data ?? error;

  const validationErrors = data?.errors;

  if (validationErrors && typeof validationErrors === "object") {
    const first = Object.values(validationErrors).flat()[0];

    if (typeof first === "string") return first;
  }

  return (
    data?.message ||
    error?.message ||
    "Authentication failed. Please try again."
  );
}

export function hydrateAuthData(savedAuth, fallback = {}) {
  const source = Array.isArray(savedAuth)
    ? Object.fromEntries(savedAuth)
    : (savedAuth ?? {});

  const user = source?.user ?? source;
  const hydrated = {
    ...fallback,
    ...source,
    user: {
      ...(fallback.user ?? {}),
      ...(user ?? {}),
    },
    wallet: {
      ...(fallback.wallet ?? {}),
      ...(user?.wallet ?? source?.wallet ?? {}),
    },
  };

  if (user && typeof user === "object") {
    for (const [key, value] of Object.entries(user)) {
      hydrated[key] = value;
    }
  }

  return hydrated;
}

export function Auth(self_auth = false) {
  return {
    profile: null,
    auth: {
      id: null,
      uuid: null,
      client_id: null,
      name: "Guest User",
      username: "anonymous",
      email: null,
      first_name: null,
      surname: null,
      last_name: null,
      phone_number: null,
      country: null,
      state: null,
      city: null,
      bio: null,
      profile_photo_url: "https://api.dicebear.com/10.x/planets/svg?seed=happy",
      language: null,
      gender: null,
      address: null,
      date_of_birth: null,
      status: null,
      preferences: null,
      timezone: null,
      wallet: {
        uuid: null,
        label: null,
        icon_url:
          "https://api.dicebear.com/10.x/shapes/svg?seed=Almax%20Cloud%20Wallet",
        address: null,
        number: null,
        locked_balance: null,
        balance: null,
        available_balance: null,
        private_key_encrypted: null,
        created_by: null,
        provider: null,
        tag: null,
        metadata: null,
        is_default: null,
        is_active: null,
        is_cold_storage: null,
        status: null,
        last_balance_sync: null,
        activated_at: null,
        deactivated_at: null,
        pin: null,
        account_number: null,
        account_name: null,
        bank_id: null,
        assets: {
          balance: null,
          address: null,
          locked_balance: null,
          pending_balance: null,
          status: null,
          type: null,
          icon_url:
            "https://api.dicebear.com/10.x/shapes/svg?seed=Almax%20Cloud%20Wallet",
          label: null,
          symbol: null,
          is_verified: null,
          value: null,
          code: null,
          description: null,
          is_active: null,
          withdrawal_fee: null,
          network_fee: 3.0,
        },
      },
    },
    get auth_bearer() {
      if (this.auth?.token) return this.auth.token;

      return (async () => {
        try {
          const database = await initDB();
          return (await database.get("bearer")) ?? null;
        } catch (error) {
          return null;
        }
      })();
    },
    get auth_bearer() {
      if (this.auth?.token) return this.auth.token;

      return (async () => {
        try {
          const database = await initDB();
          return (await database.get("bearer")) ?? null;
        } catch (error) {
          return null;
        }
      })();
    },
    async auth_check(safe = false) {
      this.profile = await helpers.get_app_data();
      if (this.profile) {
        const database = await initDB();
        const _auth = await database.get("auth");

        if (_auth) {
          const hydratedAuth = hydrateAuthData(_auth, this.auth);
          this.auth = hydratedAuth;
          this.auth.user = {
            ...(hydratedAuth.user ?? {}),
            ...(hydratedAuth ?? {}),
          };
          if (this.auth.user?.wallet) {
            this.auth.wallet = this.auth.user.wallet;
          }
        } else {
          if (!safe) {
            await this.openModal(this.profile);
          }
        }
      } else {
        throw new Error(`Core-X API error: Invalid namespace`);
      }
    },
    async logout() {
      const database = await initDB();
      await database.delete("auth");
      await database.delete("bearer");
      this.openModal(this.profile);
      try {
        await req.post(routes.logout, {});
      } catch (error) {
        console.log(error);
        // throw new Error(`Core-X API error: unable to kill session`);
      }

      this.auth = {
        ...this.auth,
        id: null,
        uuid: null,
        name: "Guest User",
        username: "anonymous",
        email: null,
        first_name: null,
        surname: null,
        last_name: null,
        phone_number: null,
        country: null,
        state: null,
        city: null,
        bio: null,
        profile_photo_url:
          "https://api.dicebear.com/10.x/planets/svg?seed=happy",
        language: null,
        gender: null,
        address: null,
        date_of_birth: null,
        status: null,
        preferences: null,
        timezone: null,
        user: {
          name: "Guest User",
          username: "anonymous",
          email: null,
        },
        wallet: {
          ...(this.auth?.wallet ?? {}),
          uuid: null,
          label: null,
          icon_url:
            "https://api.dicebear.com/10.x/shapes/svg?seed=Almax%20Cloud%20Wallet",
          address: null,
          number: null,
          locked_balance: null,
          balance: null,
          available_balance: null,
          private_key_encrypted: null,
          created_by: null,
          provider: null,
          tag: null,
          metadata: null,
          is_default: null,
          is_active: null,
          is_cold_storage: null,
          status: null,
          last_balance_sync: null,
          activated_at: null,
          deactivated_at: null,
          pin: null,
          account_number: null,
          account_name: null,
          bank_id: null,
          assets: {
            ...(this.auth?.wallet?.assets ?? {}),
            balance: null,
            address: null,
            locked_balance: null,
            pending_balance: null,
            status: null,
            type: null,
            icon_url:
              "https://api.dicebear.com/10.x/shapes/svg?seed=Almax%20Cloud%20Wallet",
            label: null,
            symbol: null,
            is_verified: null,
            value: null,
            code: null,
            description: null,
            is_active: null,
            withdrawal_fee: null,
            network_fee: 3.0,
          },
        },
      };
      this.user = null;

      return true;
    },
    async openModal() {
      if (activeOverlay) {
        return activeOverlay.__promise;
      }

      this.injectStyles();

      return new Promise((resolve) => {
        const overlay = createElement("div", "xe-auth-overlay");
        const modal = createElement("section", "xe-auth-modal");

        overlay.setAttribute("role", "presentation");

        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute(
          "aria-label",
          `${this.profile?.name} authentication`,
        );

        const promise = new Promise((done) => {
          overlay.__resolve = done;
        });

        // The public promise resolves with the user's result.
        overlay.__promise = promise;
        activeOverlay = overlay;

        const close = createElement("button", "xe-auth-close", "×");
        close.type = "button";
        close.setAttribute("aria-label", "Close authentication");

        close.addEventListener("click", () => {
          this.closeModal();
        });

        const brand = createElement("div", "xe-auth-brand");

        if (this.profile.icon) {
          const logo = createElement("img", "xe-auth-logo");
          logo.src = this.profile.icon;
          logo.alt = `${this.profile?.name} logo`;
          logo.referrerPolicy = "no-referrer";
          logo.addEventListener("error", () => logo.remove(), {
            once: true,
          });
          brand.appendChild(logo);
        }

        const appName = createElement(
          "h2",
          "xe-auth-title",
          this.profile?.name,
        );
        const subtitle = createElement(
          "p",
          "xe-auth-subtitle",
          this.profile.description || "Sign in to continue.",
        );

        brand.append(appName, subtitle);

        const form = createElement("form", "xe-auth-form");
        const errorBox = createElement("div", "xe-auth-error");
        errorBox.setAttribute("role", "alert");
        errorBox.hidden = true;

        const heading = createElement("h3", "", "Welcome back");
        heading.style.margin = "0 0 8px";

        const nameField = document.createElement("input");
        nameField.className = "xe-auth-input";
        nameField.name = "name";
        nameField.type = "text";
        nameField.autocomplete = "name";
        nameField.placeholder = "Your name";
        nameField.required = true;
        nameField.hidden = true;

        const emailField = document.createElement("input");
        emailField.className = "xe-auth-input";
        emailField.name = "email";
        emailField.type = "email";
        emailField.autocomplete = "email";
        emailField.placeholder = "you@example.com";
        emailField.required = true;

        const passwordField = document.createElement("input");
        passwordField.className = "xe-auth-input";
        passwordField.name = "password";
        passwordField.type = "password";
        passwordField.autocomplete = "current-password";
        passwordField.placeholder = "Password";
        passwordField.minLength = 8;
        passwordField.required = true;

        const confirmField = document.createElement("input");
        confirmField.className = "xe-auth-input";
        confirmField.name = "password_confirmation";
        confirmField.type = "password";
        confirmField.autocomplete = "new-password";
        confirmField.placeholder = "Confirm password";
        confirmField.minLength = 8;
        confirmField.hidden = true;

        function addField(labelText, input) {
          const label = createElement("label", "xe-auth-field", labelText);
          label.appendChild(input);
          form.appendChild(label);
          return label;
        }

        const nameRow = addField("Full name", nameField);
        const emailRow = addField("Email address", emailField);
        const passwordRow = addField("Password", passwordField);
        const confirmRow = addField("Confirm password", confirmField);

        const submit = createElement("button", "xe-auth-submit", "Sign in");
        submit.type = "submit";

        const switchRow = createElement("div", "xe-auth-switch");
        const switchText = document.createTextNode("New here? ");
        const switchButton = createElement(
          "button",
          "xe-auth-link",
          "Create account",
        );
        switchButton.type = "button";

        const powered = createElement("div", "xe-auth-powered");
        powered.append(
          document.createTextNode("Powered by "),
          createElement("strong", "", "ALmax Cloud"),
        );

        let mode = "login";

        function setMode(nextMode, name = "App") {
          mode = nextMode;

          const registering = mode === "register";

          heading.textContent = registering
            ? "Create your account"
            : "Welcome back";

          subtitle.textContent = registering
            ? `Create an account to continue to ${name}.`
            : `Sign in to continue to ${name}.`;

          nameField.hidden = !registering;
          confirmField.hidden = !registering;
          nameRow.hidden = !registering;
          confirmRow.hidden = !registering;

          nameRow.style.display = registering ? "" : "none";
          confirmRow.style.display = registering ? "" : "none";

          nameField.required = registering;
          confirmField.required = registering;

          passwordField.autocomplete = registering
            ? "new-password"
            : "current-password";

          passwordField.value = "";
          confirmField.value = "";

          submit.textContent = registering ? "Create account" : "Sign in";

          switchText.textContent = registering
            ? "Already have an account? "
            : "New here? ";

          switchButton.textContent = registering ? "Sign in" : "Create account";

          errorBox.hidden = true;
        }

        switchButton.addEventListener("click", () => {
          setMode(mode === "login" ? "register" : "login", this?.profile?.name);
        });

        form.addEventListener("submit", async (event) => {
          event.preventDefault();

          if (submit.disabled) return;

          const email = emailField.value.trim();
          const password = passwordField.value;

          if (mode === "register" && password !== confirmField.value) {
            errorBox.textContent = "Passwords do not match.";
            errorBox.hidden = false;
            return;
          }

          submit.disabled = true;
          errorBox.hidden = true;

          try {
            const credentials =
              mode === "login"
                ? {
                    email: email,
                    password,
                  }
                : {
                    name: nameField.value.trim(),
                    email,
                    password,
                    password_confirmation: confirmField.value,
                  };

            const response = await req.post(
              mode === "login" ? routes.login : routes.register,
              credentials,
            );

            const data = this.unwrap(response);

            // Adapt this to the actual Core-X login response.
            const database = await initDB();

            await database.set("auth", data, "array");
            await database.set("bearer", data.token);
            if (typeof window != undefined) {
              window.location.reload();
            }
            this.closeModal({
              authenticated: true,
              user: data.user ?? null,
              session: data,
            });
          } catch (error) {
            errorBox.textContent = error?.message ?? getErrorMessage(error);
            errorBox.hidden = false;
          } finally {
            submit.disabled = false;
          }
        });

        // overlay.addEventListener("click", (event) => {
        //   if (event.target === overlay) this.closeModal();
        // });

        form.append(submit, switchRow);
        switchRow.append(switchText, switchButton);

        modal.append(close, brand, heading, errorBox, form, powered);

        overlay.appendChild(modal);
        document.body.appendChild(overlay);

        setMode("login", this?.profile?.name);
        emailField.focus();

        // Resolve the outer promise with the modal result.
        promise.then(resolve);
      });
    },
    closeModal(result = { authenticated: false, cancelled: true }) {
      if (!activeOverlay) return;

      const overlay = activeOverlay;
      activeOverlay = null;

      const resolve = overlay.__resolve;
      overlay.remove();

      resolve(result);
    },
    unwrap(response) {
      return response?.data?.data ?? response?.data ?? response ?? {};
    },

    firstValue(object, keys) {
      for (const key of keys) {
        const value = object?.[key];

        if (typeof value === "string" && value.trim()) {
          return value.trim();
        }
      }

      return "";
    },
    injectStyles() {
      if (document.getElementById(STYLE_ID)) return;

      const style = document.createElement("style");
      style.id = STYLE_ID;

      style.textContent = `
        .xe-auth-overlay {
            position: fixed;
            inset: 0;
            z-index: 8888;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(3, 7, 18, .78);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
        }

        .xe-auth-modal {
            width: 100%;
            max-width: 410px;
            max-height: calc(100vh - 40px);
            overflow-y: auto;
            padding: 30px;
            color: #f8fafc;
            background: #000000;
            border: 1px solid #263449;
            border-radius: 20px;
            box-shadow: 0 25px 100px #0008;
            font: 14px/1.5 system-ui, sans-serif;
        }

        .xe-auth-close {
            float: right;
            color: #ffffff;
            background: transparent;
            border: 0;
            cursor: pointer;
            font-size: 24px;
            display: none;
        }

        .xe-auth-brand {
            text-align: center;
            margin-bottom: 25px;
        }

        .xe-auth-logo {
            width: 58px;
            height: 58px;
            object-fit: contain;
            border-radius: 14px;
            margin-bottom: 12px;
        }

        .xe-auth-title {
            margin: 0;
            font-size: 22px;
            font-weight: 700;
            overflow-wrap: anywhere;
        }

        .xe-auth-subtitle {
            margin: 6px 0 0;
            color: #94a3b8;
        }

        .xe-auth-field {
            display: block;
            margin: 16px 0;
            color: #cbd5e1;
        }

        .xe-auth-input {
            display: block;
            box-sizing: border-box;
            width: 100%;
            margin-top: 7px;
            padding: 12px 13px;
            color: #f8fafc;
            background: #000000;
            border: 1px solid #949494;
            border-radius: 9px;
            outline: none;
            font: inherit;
        }

        .xe-auth-input:focus {
            border-color: #ffffff;
            box-shadow: 0 0 0 3px #06b6d420;
        }

        .xe-auth-submit {
            width: 100%;
            margin-top: 8px;
            padding: 13px;
            color: #000000;
            background: #ffffff;
            border: 0;
            border-radius: 9px;
            font: inherit;
            font-weight: 700;
            cursor: pointer;
        }

        .xe-auth-submit:disabled {
            opacity: .55;
            cursor: wait;
        }

        .xe-auth-switch {
            margin-top: 20px;
            text-align: center;
            color: #94a3b8;
        }

        .xe-auth-link {
            padding: 0;
            color: #22d3ee;
            background: none;
            border: 0;
            cursor: pointer;
            font: inherit;
        }

        .xe-auth-error {
            color: #fca5a5;
            margin: 12px 0;
            overflow-wrap: anywhere;
        }

        .xe-auth-powered {
            margin-top: 24px;
            color: #64748b;
            text-align: center;
            font-size: 11px;
            letter-spacing: .04em;
        }

        .xe-auth-powered strong {
            color: #94a3b8;
        }

        @media (max-width: 480px) {
            .xe-auth-modal {
                padding: 24px 20px;
                border-radius: 16px;
            }
        }
    `;

      document.head.appendChild(style);
    },
  };
}
