import readline from "node:readline";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import packageJson from "../../package.json" with { type: "json" };
import { Auth } from "../services/auth.js";
import { api } from "../services/api.js";

const VERSION = packageJson.version;
const API_URL = "https://api.almaxcloud.com";
const APP_ID = "core-x-cli";
const SESSION_FILE = path.join(
  os.homedir(),
  ".config",
  "core-x-cli",
  "session.json",
);

const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  cyan: "\x1b[38;5;51m",
  blue: "\x1b[38;5;39m",
  green: "\x1b[38;5;82m",
  yellow: "\x1b[38;5;220m",
  red: "\x1b[38;5;203m",
  white: "\x1b[97m",
  gray: "\x1b[38;5;245m",
  bg: "\x1b[48;5;232m",
};

const color = (value, shade) => `${shade}${value}${C.reset}`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let rl;
let selected = 0;
let currentPage = "overview";
let running = true;
let keypressHandler = null;
let busy = false;
let notice = "";
let noticeColor = C.gray;
let setupStep = 0;
let loggedIn = false;
let account = null;
let projectName = "";
let inputMode = null;
let inputValue = "";
let menuItems = [];
let previousPage = "overview";
let pendingLogin = null;
let rememberDevice = true;
let sessionToken = null;

function ensureSessionDir() {
  try {
    fs.mkdirSync(path.dirname(SESSION_FILE), { recursive: true, mode: 0o700 });
  } catch {
    // ignore fs errors in restricted environments
  }
}

function readStoredSession() {
  try {
    const raw = fs.readFileSync(SESSION_FILE, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeStoredSession(payload) {
  ensureSessionDir();
  fs.writeFileSync(SESSION_FILE, JSON.stringify(payload, null, 2), {
    mode: 0o600,
  });
}

function clearStoredSession() {
  try {
    fs.unlinkSync(SESSION_FILE);
  } catch {
    // ignore if nothing is stored
  }
}

function getDeviceId() {
  const stored = readStoredSession();
  if (stored?.deviceId) return stored.deviceId;

  const deviceId =
    crypto.randomUUID?.() ??
    `core-x-${Date.now()}-${Math.random().toString(16).slice(2)}`;

  const nextState = stored || {};
  nextState.deviceId = deviceId;
  writeStoredSession(nextState);
  return deviceId;
}

function restoreSession() {
  const stored = readStoredSession();
  if (!stored?.token || !stored?.username) return false;

  loggedIn = true;
  account = { name: stored.username, username: stored.username };
  sessionToken = stored.token;
  rememberDevice = Boolean(stored.rememberDevice);
  return true;
}

async function performLogin(username, password, remember = true) {
  try {
    setNotice("Signing in…", C.cyan);
    render();

    // await boot(APP_ID);
    const response = await Auth().login(username, password);
    const token =
      response?.sessionKey ??
      response?.session_key ??
      response?.token ??
      response?.data?.sessionKey ??
      response?.data?.token ??
      response?.data?.session ??
      null;

    if (!token) {
      throw new Error("Authentication succeeded but no session was returned.");
    }

    const api = api();

    loggedIn = true;
    account = { name: username, username };
    sessionToken = token;
    rememberDevice = remember;

    saveSession(username, token, remember);

    setNotice("Signed in successfully.", C.green);
    currentPage = "overview";
    render();
  } catch (error) {
    loggedIn = false;
    account = null;
    sessionToken = null;
    clearStoredSession();
    setNotice(
      error?.message || "Login failed. Check your username and password.",
      C.red,
    );
    render();
  }
}

function beginLogin() {
  pendingLogin = { username: "", rememberDevice: true };
  beginInput({ id: "username", label: "Username" });
}

function saveSession(username, token, remember = true) {
  if (remember) {
    writeStoredSession({
      username,
      deviceId: getDeviceId(),
      token,
      rememberDevice: true,
      lastLogin: new Date().toISOString(),
    });
    return;
  }

  clearStoredSession();
}

function parseLoginArgs(args = []) {
  const values = { username: null, password: null, remember: true };
  let positional = [];

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--user" || arg === "-u") {
      values.username = args[index + 1] ?? null;
      index += 1;
      continue;
    }

    if (arg === "--password" || arg === "-p") {
      values.password = args[index + 1] ?? null;
      index += 1;
      continue;
    }

    if (arg === "--remember-device" || arg === "--remember") {
      values.remember = true;
      continue;
    }

    if (arg === "--no-remember" || arg === "--forget-device") {
      values.remember = false;
      continue;
    }

    positional.push(arg);
  }

  if (!values.username && positional[0]) {
    values.username = positional[0];
  }

  if (!values.password && positional[1]) {
    values.password = positional[1];
  }

  return values;
}

function bindKeypress() {
  if (!rl) return;

  if (keypressHandler) {
    rl.removeListener("keypress", keypressHandler);
  }

  keypressHandler = (str, key) => {
    if (running && key) handleKey(key);
  };

  rl.on("keypress", keypressHandler);
}

const navItems = [
  { id: "overview", label: "Overview", icon: "◈" },
  // { id: "projects", label: "Projects", icon: "◇" },
  { id: "api", label: "API Explorer", icon: "⌘" },
  { id: "marketplace", label: "Marketplace", icon: "▤" },
  { id: "agent", label: "AI Agent", icon: "✳" },
  { id: "settings", label: "Settings", icon: "⚙" },
];

function terminalSize() {
  return {
    width: process.stdout.columns || 100,
    height: process.stdout.rows || 30,
  };
}

function clear() {
  process.stdout.write("\x1b[2J\x1b[H");
}

function writeAt(row, col, text) {
  process.stdout.write(`\x1b[${row};${col}H${text}`);
}

function pad(value, width) {
  const text = String(value);
  return text.length > width
    ? text.slice(0, width)
    : text + " ".repeat(width - text.length);
}

function line(char = "─", width = terminalSize().width - 2) {
  return color(char.repeat(Math.max(1, width)), C.gray);
}

function panel(title, content, width = 50) {
  const inner = width - 4;
  const output = [
    `┌─ ${title} ${"─".repeat(Math.max(0, inner - title.length - 2))}┐`,
    ...content.map((item) => `│ ${pad(item, inner)} │`),
    `└${"─".repeat(width - 2)}┘`,
  ];

  return output.join("\n");
}

function setNotice(message, shade = C.gray) {
  notice = message;
  noticeColor = shade;
}

function header() {
  const { width } = terminalSize();

  const brand = color(" ◈ CORE-X ", C.cyan + C.bold);
  const title = color("TERMINAL", C.white + C.bold);
  const edition = color("ALMAX CLOUD", C.gray);
  const right = color(
    `v${VERSION}  •  ${loggedIn ? "CONNECTED" : "LOCAL NODE"}`,
    C.gray,
  );

  writeAt(1, 2, `${brand}${title}`);

  const rightStart = Math.max(40, width - right.length - 3);
  writeAt(1, rightStart, right);
  writeAt(2, 2, line("─", width - 4));
  writeAt(3, 3, edition);
}

function footer() {
  const { height, width } = terminalSize();

  writeAt(height - 3, 2, line("─", width - 4));
  writeAt(
    height - 2,
    3,
    color("↑↓", C.cyan) +
      color(" Navigate  ", C.gray) +
      color("↵", C.cyan) +
      color(" Select  ", C.gray) +
      color("?", C.cyan) +
      color(" Help  ", C.gray) +
      color("Esc", C.cyan) +
      color(" Back  ", C.gray) +
      color("Ctrl+C", C.cyan) +
      color(" Exit", C.gray),
  );

  const status = notice
    ? color(`● ${notice}`, noticeColor)
    : color(`● ${API_URL}`, C.gray);

  writeAt(height - 1, 3, status.slice(0, Math.max(1, width - 6)));
}

function sidebar() {
  const { height } = terminalSize();

  writeAt(5, 3, color("WORKSPACE", C.gray + C.bold));

  navItems.forEach((item, index) => {
    const row = 7 + index * 2;
    if (row >= height - 5) return;

    const active = currentPage === item.id;
    const marker = active ? "▌" : " ";
    const text = `${marker} ${item.icon}  ${item.label}`;

    writeAt(
      row,
      2,
      active
        ? color(pad(text, 22), C.cyan + C.bold)
        : color(pad(text, 22), C.gray),
    );
  });

  const dividerCol = 27;
  for (let row = 4; row < height - 3; row++) {
    writeAt(row, dividerCol, color("│", C.gray));
  }

  writeAt(terminalSize().height - 5, 3, color("CORE-X CLI", C.gray));
}

function heading(title, subtitle = "") {
  writeAt(5, 31, color(title, C.white + C.bold));

  if (subtitle) {
    writeAt(6, 31, color(subtitle, C.gray));
  }
}

function renderOverview() {
  heading(
    loggedIn
      ? `Welcome back, ${account?.name || "Developer"}.`
      : "Welcome to Core-X.",
    "Your workspace. Your infrastructure. One interface.",
  );

  writeAt(9, 31, color("WORKSPACE INITIALIZATION", C.cyan + C.bold));
  writeAt(10, 31, line("─", Math.min(55, terminalSize().width - 36)));

  const steps = [
    ["Environment check", "Node.js and local environment"],
    ["Connect to Core-X API", API_URL],
    ["Authenticate account", "Sign in to your ALmax Cloud account"],
    ["Initialize workspace", "Create or select a project"],
  ];

  steps.forEach(([title, description], index) => {
    const row = 12 + index * 3;
    let status = color("○", C.gray);

    if (index < setupStep) status = color("✓", C.green);
    else if (index === setupStep) status = color("›", C.cyan + C.bold);

    writeAt(
      row,
      32,
      `${status}  ${color(title, index === setupStep ? C.white : C.gray)}`,
    );
    writeAt(row + 1, 36, color(description, C.gray));
  });

  writeAt(
    25,
    32,
    color("Enter", C.cyan + C.bold) + color("  Continue setup", C.white),
  );
  writeAt(26, 32, color("L", C.cyan + C.bold) + color("      Login", C.gray));
  writeAt(
    27,
    32,
    color("Q", C.cyan + C.bold) + color("      Exit terminal", C.gray),
  );
}

function renderProjects() {
  heading("Your Projects", "Create and manage Core-X integrations.");

  writeAt(10, 32, color("NO PROJECTS LOADED", C.yellow));
  writeAt(12, 32, "Initialize a workspace to get started.");
  writeAt(15, 32, color("[ N ]", C.cyan) + " New project");
  writeAt(17, 32, color("[ R ]", C.cyan) + " Refresh projects");

  if (projectName) {
    writeAt(20, 32, color(`Local project: ${projectName}`, C.green));
  }
}

function renderApi() {
  heading("API Explorer", "Explore the Core-X developer platform.");

  writeAt(10, 32, color("API ENDPOINT", C.gray));
  writeAt(12, 32, color(API_URL, C.cyan));
  writeAt(15, 32, "Authentication is required for protected endpoints.");
  writeAt(18, 32, color("[ D ]", C.cyan) + " View API configuration");
  writeAt(20, 32, color("[ O ]", C.cyan) + " Open developer documentation");
  writeAt(23, 32, color("API requests are not connected yet.", C.yellow));
}

function renderMarketplace() {
  heading("Marketplace", "Commerce tools for the Core-X ecosystem.");

  writeAt(10, 32, color("DISCOVER", C.cyan + C.bold));
  writeAt(13, 32, "Search products, vendors, and services.");
  writeAt(15, 32, "Manage carts and prepare orders.");
  writeAt(18, 32, color("[ S ]", C.cyan) + " Search marketplace");
  writeAt(20, 32, color("[ C ]", C.cyan) + " View cart");
  writeAt(
    23,
    32,
    color("Live marketplace integration is not connected.", C.yellow),
  );
}

function renderAgent() {
  heading("Core-X AI Agent", "Your intelligent terminal companion.");

  writeAt(10, 32, color("AGENT STATUS", C.gray));
  writeAt(12, 32, color("Not configured", C.yellow));
  writeAt(15, 32, "Connect an approved AI provider to enable assistance.");
  writeAt(18, 32, color("[ C ]", C.cyan) + " Configure agent");
  writeAt(
    23,
    32,
    color("No AI requests will be sent from this prototype.", C.gray),
  );
}

function renderSettings() {
  heading("Settings", "Configure your local developer environment.");

  writeAt(10, 32, `CLI version: ${VERSION}`);
  writeAt(12, 32, `Node.js: ${process.version}`);
  writeAt(14, 32, `Platform: ${process.platform} (${process.arch})`);
  writeAt(
    16,
    32,
    `Terminal: ${terminalSize().width} × ${terminalSize().height}`,
  );
  writeAt(19, 32, color("[ L ]", C.cyan) + " Login");
  writeAt(
    20,
    32,
    color("[ R ]", C.cyan) +
      ` Remember device: ${rememberDevice ? "On" : "Off"}`,
  );
  writeAt(21, 32, color("[ O ]", C.cyan) + " Logout");
}

function renderInput() {
  const { height } = terminalSize();
  const label = inputMode?.label || "Input";
  const outputValue =
    inputMode?.id === "password"
      ? "*".repeat(Math.max(1, inputValue.length))
      : inputValue;

  writeAt(height - 6, 3, color(`${label}: `, C.cyan));
  writeAt(height - 6, 3 + label.length + 2, `${outputValue}█`);
}

function render() {
  if (!process.stdout.isTTY) {
    console.log(`Core-X CLI v${VERSION}`);
    console.log(
      "Run xengine in an interactive terminal to launch the full-screen interface.",
    );
    return;
  }

  clear();
  header();
  sidebar();

  switch (currentPage) {
    case "overview":
      renderOverview();
      break;
    case "projects":
      renderProjects();
      break;
    case "api":
      renderApi();
      break;
    case "marketplace":
      renderMarketplace();
      break;
    case "agent":
      renderAgent();
      break;
    case "settings":
      renderSettings();
      break;
    default:
      renderOverview();
  }

  if (inputMode) renderInput();
  footer();
}

function navigate(direction) {
  const index = navItems.findIndex((item) => item.id === currentPage);
  const next = (index + direction + navItems.length) % navItems.length;
  currentPage = navItems[next].id;
}

async function checkEnvironment() {
  setupStep = 1;
  render();
  await sleep(400);

  try {
    const response = await fetch(API_URL, {
      method: "HEAD",
      signal: AbortSignal.timeout(2500),
    });

    setNotice(`API host responded (${response.status})`, C.green);
  } catch {
    setNotice("API host not verified; offline mode available", C.yellow);
  }

  setupStep = 2;
  render();
}

function beginInput(mode) {
  inputMode = mode;
  inputValue = "";
  render();
}

async function submitInput() {
  const value = inputValue.trim();
  const mode = inputMode;

  inputMode = null;
  inputValue = "";

  if (!value) {
    setNotice("No input provided", C.yellow);
    render();
    return;
  }

  switch (mode.id) {
    case "username": {
      pendingLogin = pendingLogin || {};
      pendingLogin.username = value;
      beginInput({ id: "password", label: "Password" });
      return;
    }

    case "password": {
      const username = pendingLogin?.username;
      if (!username) {
        beginLogin();
        return;
      }

      await performLogin(username, value, rememberDevice);
      pendingLogin = null;
      return;
    }

    case "login": {
      const username = value;
      pendingLogin = { username, rememberDevice: true };
      beginInput({ id: "password", label: "Password" });
      return;
    }

    case "project":
      projectName = value;
      setNotice(`Local project "${value}" selected`, C.green);
      currentPage = "projects";
      render();
      break;

    case "search":
      setNotice(`Marketplace search is not connected: ${value}`, C.yellow);
      render();
      break;

    case "agent":
      setNotice("AI provider is not configured", C.yellow);
      render();
      break;

    default:
      render();
  }
}

async function activate() {
  if (busy) return;
  busy = true;

  try {
    if (inputMode) {
      await submitInput();
      return;
    }

    switch (currentPage) {
      case "overview":
        if (setupStep === 0) {
          setupStep = 1;
          render();
          await checkEnvironment();
        } else if (setupStep === 1) {
          await checkEnvironment();
        } else if (setupStep === 2) {
          beginLogin();
        } else {
          currentPage = "projects";
          render();
        }
        break;

      case "projects":
        beginInput({
          id: "project",
          label: "Project name",
        });
        break;

      case "api":
        setNotice("Configure API access before making requests", C.yellow);
        render();
        break;

      case "marketplace":
        beginInput({
          id: "search",
          label: "Search marketplace",
        });
        break;

      case "agent":
        beginInput({
          id: "agent",
          label: "Describe your task",
        });
        break;

      case "settings":
        setNotice("Settings are currently read-only", C.gray);
        render();
        break;
    }
  } finally {
    busy = false;
  }
}

function handleKey(key) {
  if (key.name === "c" && key.ctrl) {
    shutdown();
    return;
  }

  if (key.name === "escape") {
    if (inputMode) {
      inputMode = null;
      inputValue = "";
    } else {
      currentPage = "overview";
    }

    render();
    return;
  }

  if (inputMode) {
    if (key.name === "return") {
      void submitInput();
    } else if (key.name === "backspace") {
      inputValue = inputValue.slice(0, -1);
      render();
    } else if (
      key.sequence &&
      !key.ctrl &&
      !key.meta &&
      key.sequence.length === 1
    ) {
      if (key.sequence >= " " && key.sequence <= "~") {
        inputValue += key.sequence;
        render();
      }
    }

    return;
  }

  if (key.name === "up") {
    navigate(-1);
    render();
    return;
  }

  if (key.name === "down") {
    navigate(1);
    render();
    return;
  }

  if (key.name === "return") {
    void activate();
    return;
  }

  const char = key.sequence?.toLowerCase();

  switch (char) {
    case "q":
      shutdown();
      break;
    case "?":
      setNotice("↑↓ Navigate • Enter Select • Esc Back • Ctrl+C Exit", C.cyan);
      render();
      break;
    case "l":
      beginLogin();
      break;
    case "n":
      if (currentPage === "projects") {
        beginInput({ id: "project", label: "Project name" });
      }
      break;
    case "s":
      if (currentPage === "marketplace") {
        beginInput({ id: "search", label: "Search marketplace" });
      }
      break;
    case "c":
      if (currentPage === "marketplace") {
        setNotice("Cart integration is not connected", C.yellow);
        render();
      } else if (currentPage === "agent") {
        setNotice("Configure an AI provider in a future release", C.yellow);
        render();
      }
      break;
    case "o":
      if (currentPage === "api") {
        setNotice("Documentation: https://api.almaxcloud.com", C.cyan);
        render();
      } else if (currentPage === "settings") {
        loggedIn = false;
        account = null;
        sessionToken = null;
        clearStoredSession();
        setNotice("Local session cleared", C.gray);
        render();
      }
      break;
    case "r":
      if (currentPage === "settings") {
        rememberDevice = !rememberDevice;
        setNotice(
          `Remember device: ${rememberDevice ? "enabled" : "disabled"}`,
          C.cyan,
        );
        render();
      }
      break;
    case "r":
      if (currentPage === "projects") {
        setNotice("No remote project service configured", C.yellow);
        render();
      }
      break;
    case "d":
      if (currentPage === "api") {
        setNotice(`Base URL: ${API_URL}`, C.cyan);
        render();
      }
      break;
  }
}

function shutdown() {
  if (!running) return;
  running = false;

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(false);
    process.stdin.pause();
  }

  if (rl) rl.close();

  process.stdout.write("\x1b[?25h\x1b[0m\x1b[2J\x1b[H");
  console.log(`Core-X CLI v${VERSION} — session ended.`);
}

export async function run(args = []) {
  if (args.includes("--version") || args.includes("-v")) {
    console.log(`Core-X CLI v${VERSION}`);
    return;
  }

  if (args.includes("--help") || args.includes("-h")) {
    console.log(`
Core-X CLI

Usage:
  xengine                       Launch the interactive terminal
  xengine login <username> <password> [--remember-device|--no-remember]
  xengine login --user <username> --password <password>
  xengine --help                Show help
  xengine --version             Show version

Keyboard:
  ↑ / ↓    Navigate
  Enter    Select
  Esc      Back
  Ctrl+C   Exit
`);
    return;
  }

  if (args[0] === "login") {
    const loginArgs = parseLoginArgs(args.slice(1));
    const username = (loginArgs.username || "").trim();
    const password = (loginArgs.password || "").trim();

    if (!username || !password) {
      console.error(
        "Usage: xengine login <username> <password> [--remember-device|--no-remember]",
      );
      process.exitCode = 1;
      return;
    }

    try {
      // await boot(APP_ID);
      const response = await Auth().login(username, password);
      const token =
        response?.sessionKey ??
        response?.session_key ??
        response?.token ??
        response?.data?.sessionKey ??
        response?.data?.token ??
        response?.data?.session ??
        null;

      if (!token) {
        throw new Error("Login succeeded but no session key was returned.");
      }

      saveSession(username, token, loginArgs.remember);
      const api = api();

      console.log(`Logged in as ${username}`);
      return;
    } catch (error) {
      clearStoredSession();
      console.error(error?.message || "Login failed.");
      process.exitCode = 1;
      return;
    }
  }

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.log(`Core-X CLI v${VERSION}`);
    console.log("Use xengine in an interactive terminal.");
    return;
  }

  running = true;
  setupStep = 0;
  currentPage = "overview";
  inputMode = null;
  notice = "";
  loggedIn = false;
  account = null;
  sessionToken = null;
  rememberDevice = true;

  if (restoreSession()) {
    setNotice("Session restored for this device.", C.green);
    currentPage = "overview";
  }

  process.stdout.write("\x1b[?1049h\x1b[?25l");
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding("utf8");

  // rl = readline.createInterface({
  //   input: process.stdin,
  //   escapeCodeTimeout: 25,
  // });

  // rl.on("keypress", (str, key) => {
  //   if (running && key) handleKey(key);
  // });
  process.stdin.on("data", handleInput);
  function handleInput(data) {
    if (!running) return;

    // Ctrl+C
    if (data.includes("\x03")) {
      shutdown();
      return;
    }

    // Escape
    if (data === "\x1b") {
      handleKey({ name: "escape", sequence: data });
      return;
    }

    // Arrow keys
    if (data === "\x1b[A") {
      handleKey({ name: "up", sequence: data });
      return;
    }

    if (data === "\x1b[B") {
      handleKey({ name: "down", sequence: data });
      return;
    }

    // Enter and Backspace
    if (data === "\r" || data === "\n") {
      handleKey({ name: "return", sequence: data });
      return;
    }

    if (data === "\x7f" || data === "\b") {
      handleKey({ name: "backspace", sequence: data });
      return;
    }

    // Ordinary characters
    for (const char of data) {
      handleKey({
        name: char === "?" ? "?" : undefined,
        sequence: char,
      });
    }
  }
  process.stdout.on("resize", render);

  render();

  // Check the local runtime first.
  await sleep(300);
  setupStep = 1;
  render();
  await sleep(300);
  setupStep = 2;
  setNotice(
    "Environment ready. Select Continue to configure your account.",
    C.green,
  );
  render();
}
