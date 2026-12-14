"use strict";

(() => {
  const desktopSpace = document.getElementById("desktop-space");
  if (!desktopSpace) return;

  const safeStorage = {
    get(key, fallback = null) {
      try { return window.localStorage.getItem(key) ?? fallback; }
      catch { return fallback; }
    },
    set(key, value) {
      try { window.localStorage.setItem(key, value); return true; }
      catch { return false; }
    },
  };

  const statusText = document.getElementById("desktop-status-text");
  const setStatus = (message) => {
    if (statusText) statusText.textContent = message;
  };

  class WindowManager {
    constructor(root) {
      this.root = root;
      this.windows = new Map([...root.querySelectorAll(".window")].map((element) => [element.id, element]));
      this.zIndex = 20;
      this.dragState = null;
      this.frontWindow = null;
      this.bindEvents();
      this.placeInitialWindows();
    }

    bindEvents() {
      this.root.addEventListener("pointerdown", (event) => this.onPointerDown(event));
      document.addEventListener("pointermove", (event) => this.onPointerMove(event));
      document.addEventListener("pointerup", (event) => this.endDrag(event));
      document.addEventListener("pointercancel", (event) => this.endDrag(event));

      this.root.addEventListener("click", (event) => {
        const control = event.target.closest("[data-window-action]");
        if (control) {
          const win = control.closest(".window");
          if (!win) return;
          if (control.dataset.windowAction === "close") this.closeWindow(win);
          if (control.dataset.windowAction === "zoom") this.toggleZoom(win);
          return;
        }
        const launcher = event.target.closest(".finder-item[data-open-window]");
        if (launcher) {
          this.openWindow(launcher.dataset.openWindow);
          return;
        }
        const win = event.target.closest(".window");
        if (win) this.bringToFront(win);
      });

      this.root.addEventListener("dblclick", (event) => {
        const bar = event.target.closest(".title-bar");
        if (!bar || event.target.closest("button")) return;
        const win = bar.closest(".window");
        if (win) this.toggleZoom(win);
      });

      window.addEventListener("resize", () => this.clampAllWindows());
    }

    placeInitialWindows() {
      for (const win of this.windows.values()) {
        const left = Number.parseFloat(getComputedStyle(win).getPropertyValue("--window-left")) || 24;
        const top = Number.parseFloat(getComputedStyle(win).getPropertyValue("--window-top")) || 24;
        win.style.left = `${left}px`;
        win.style.top = `${top}px`;
        if (!win.hidden) this.bringToFront(win);
      }
      this.clampAllWindows();
    }

    onPointerDown(event) {
      const titleBar = event.target.closest(".title-bar");
      if (!titleBar || event.button !== 0 || event.target.closest("button")) return;
      const win = titleBar.closest(".window");
      if (!win || win.hidden || win.classList.contains("is-zoomed")) return;

      const rect = win.getBoundingClientRect();
      const rootRect = this.root.getBoundingClientRect();
      this.dragState = {
        element: win, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
        startLeft: rect.left - rootRect.left, startTop: rect.top - rootRect.top,
      };
      win.classList.add("dragging");
      this.bringToFront(win);
      try { titleBar.setPointerCapture(event.pointerId); } catch { /* Optional pointer capture. */ }
      event.preventDefault();
    }

    onPointerMove(event) {
      if (!this.dragState || event.pointerId !== this.dragState.pointerId) return;
      const d = this.dragState;
      this.setPosition(d.element, d.startLeft + event.clientX - d.startX, d.startTop + event.clientY - d.startY);
    }

    endDrag(event) {
      if (!this.dragState || (event && event.pointerId !== this.dragState.pointerId)) return;
      this.dragState.element.classList.remove("dragging");
      this.dragState = null;
    }

    setPosition(win, left, top) {
      if (win.classList.contains("is-zoomed")) return;
      const maxLeft = Math.max(6, this.root.clientWidth - Math.min(win.offsetWidth, this.root.clientWidth) - 6);
      const titleHeight = win.querySelector(".title-bar")?.offsetHeight || 25;
      const maxTop = Math.max(6, this.root.clientHeight - titleHeight - 6);
      win.style.left = `${Math.min(maxLeft, Math.max(6, left))}px`;
      win.style.top = `${Math.min(maxTop, Math.max(6, top))}px`;
    }

    clampAllWindows() {
      for (const win of this.windows.values()) {
        if (!win.hidden) this.setPosition(win, Number.parseFloat(win.style.left) || 6, Number.parseFloat(win.style.top) || 6);
      }
    }

    bringToFront(win) {
      win.style.zIndex = String(++this.zIndex);
      this.frontWindow = win;
    }

    openWindow(id) {
      const win = this.windows.get(id);
      if (!win) return;
      win.hidden = false;
      this.bringToFront(win);
      if (!win.classList.contains("is-zoomed")) this.clampAllWindows();
      setStatus(`Opened ${win.querySelector(".title-bar-text")?.textContent || "window"}`);
      const focusTarget = win.querySelector("textarea, input, button:not(.window-close):not(.window-zoom)");
      if (focusTarget && id === "window-notes") focusTarget.focus({ preventScroll: true });
    }

    closeWindow(win) {
      win.hidden = true;
      win.classList.remove("is-zoomed");
      const icon = document.querySelector(`[data-open-window="${CSS.escape(win.id)}"]`);
      icon?.focus({ preventScroll: true });
      if (this.frontWindow === win) {
        this.frontWindow = [...this.windows.values()]
          .filter((candidate) => !candidate.hidden)
          .sort((a, b) => Number.parseInt(b.style.zIndex || "0", 10) - Number.parseInt(a.style.zIndex || "0", 10))[0] || null;
      }
      setStatus("Window closed");
    }

    closeAll() {
      for (const win of this.windows.values()) if (!win.hidden) this.closeWindow(win);
      setStatus("All windows closed");
    }

    toggleZoom(win) {
      if (!win.classList.contains("is-zoomed")) {
        win.dataset.previousLeft = win.style.left;
        win.dataset.previousTop = win.style.top;
        win.dataset.previousWidth = win.style.width;
        win.dataset.previousHeight = win.style.height;
        win.classList.add("is-zoomed");
      } else {
        win.classList.remove("is-zoomed");
        win.style.left = win.dataset.previousLeft || "20px";
        win.style.top = win.dataset.previousTop || "20px";
        win.style.width = win.dataset.previousWidth || "";
        win.style.height = win.dataset.previousHeight || "";
        this.clampAllWindows();
      }
      this.bringToFront(win);
    }

    getFrontWindow() {
      if (this.frontWindow && !this.frontWindow.hidden) return this.frontWindow;
      return [...this.windows.values()]
        .filter((candidate) => !candidate.hidden)
        .sort((a, b) => Number.parseInt(b.style.zIndex || "0", 10) - Number.parseInt(a.style.zIndex || "0", 10))[0] || null;
    }
  }

  class DesktopIcons {
    constructor(manager) {
      this.manager = manager;
      this.icons = document.getElementById("desktop-icons");
      this.selected = null;
      document.querySelectorAll(".desktop-icon, .trash-desktop-icon").forEach((icon) => {
        icon.addEventListener("click", () => {
          if (icon.classList.contains("desktop-icon")) this.select(icon);
          else this.manager.openWindow(icon.dataset.openWindow);
        });
        icon.addEventListener("dblclick", () => this.open(icon));
        icon.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            this.open(icon);
          }
        });
      });
      desktopSpace.addEventListener("click", (event) => {
        if (!event.target.closest(".desktop-icon") && !event.target.closest(".trash-desktop-icon") && !event.target.closest(".window")) this.deselect();
      });
    }

    select(icon) {
      this.deselect();
      this.selected = icon;
      icon.classList.add("selected");
      setStatus(`${icon.dataset.name || "Desktop item"} selected`);
    }

    deselect() { this.selected?.classList.remove("selected"); this.selected = null; }

    open(icon) {
      const id = icon.dataset.openWindow;
      if (id) this.manager.openWindow(id);
    }

    arrange() {
      const items = [...this.icons.querySelectorAll(".desktop-icon")];
      items.sort((a, b) => (a.dataset.name || "").localeCompare(b.dataset.name || ""));
      items.forEach((item) => this.icons.append(item));
      setStatus("Desktop arranged by name");
    }

    toggleVisibility(force) {
      const hidden = typeof force === "boolean" ? !force : !this.icons.classList.contains("is-hidden");
      this.icons.classList.toggle("is-hidden", hidden);
      const setting = document.getElementById("show-icons-setting");
      if (setting) setting.checked = !hidden;
      const menuItem = document.querySelector('[data-command="toggle-icons"]');
      if (menuItem) menuItem.textContent = hidden ? "Show Desktop Icons" : "Hide Desktop Icons";
      safeStorage.set("pb7-icons-hidden", String(hidden));
      setStatus(hidden ? "Desktop icons hidden" : "Desktop icons shown");
    }
  }

  class MenuSystem {
    constructor(manager, icons) {
      this.manager = manager;
      this.icons = icons;
      this.triggers = [...document.querySelectorAll("[data-menu-trigger]")];
      this.menus = [...document.querySelectorAll(".dropdown-menu")];
      this.triggers.forEach((trigger) => {
        trigger.addEventListener("click", (event) => {
          event.stopPropagation();
          const menu = document.getElementById(trigger.dataset.menuTrigger);
          const shouldOpen = menu?.hidden;
          this.closeAll();
          if (menu && shouldOpen) this.setOpen(trigger, menu, true);
        });
      });
      this.menus.forEach((menu) => menu.addEventListener("click", (event) => {
        const item = event.target.closest("[data-command]");
        if (!item) return;
        this.runCommand(item.dataset.command);
        this.closeAll();
      }));
      document.addEventListener("click", (event) => {
        if (!event.target.closest(".menu-wrap")) this.closeAll();
      });
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") this.closeAll();
      });
      this.activeTrigger = null;
    }

    setOpen(trigger, menu, open) {
      menu.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
      this.activeTrigger = open ? trigger : null;
      if (open) menu.querySelector("[role='menuitem']")?.focus();
    }

    closeAll() {
      this.menus.forEach((menu) => { menu.hidden = true; });
      this.triggers.forEach((trigger) => trigger.setAttribute("aria-expanded", "false"));
      this.activeTrigger = null;
    }

    runCommand(command) {
      const open = (id) => this.manager.openWindow(id);
      switch (command) {
        case "open-about": open("window-system"); break;
        case "open-control": open("window-control"); break;
        case "open-calculator": open("window-calculator"); break;
        case "open-notes": open("window-notes"); break;
        case "open-disk": open("window-disk"); break;
        case "open-clock": open("window-clock"); break;
        case "close-front":
          if (this.manager.getFrontWindow()) this.manager.closeWindow(this.manager.getFrontWindow());
          else setStatus("No active window");
          break;
        case "close-all": this.manager.closeAll(); break;
        case "arrange-icons": this.icons.arrange(); break;
        case "toggle-icons": this.icons.toggleVisibility(); break;
        case "refresh-clock": ClockApp.update(); setStatus("Clock refreshed"); break;
        case "empty-trash": TrashApp.empty(); break;
        case "sleep": SleepApp.sleep(); break;
        case "edit-undo": this.editCommand("undo"); break;
        case "edit-cut": this.editCommand("cut"); break;
        case "edit-copy": this.editCommand("copy"); break;
        case "edit-paste": this.editCommand("paste"); break;
        case "edit-select-all": this.editCommand("selectAll"); break;
      }
    }

    async editCommand(command) {
      const editor = document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLInputElement
        ? document.activeElement
        : document.getElementById("notes-editor");
      if (!editor) return this.notify("Open SimpleText to use text-editing commands.");
      if (command === "selectAll") { editor.select(); return; }
      if (command === "undo") { document.execCommand("undo"); return; }
      if (command === "copy" || command === "cut") {
        const selected = editor.value.slice(editor.selectionStart, editor.selectionEnd);
        if (!selected) return this.notify("Select some text first.");
        try {
          await navigator.clipboard.writeText(selected);
          if (command === "cut") editor.setRangeText("", editor.selectionStart, editor.selectionEnd, "start");
          setStatus(command === "cut" ? "Text cut to clipboard" : "Text copied");
          NotesApp.save();
        } catch { this.notify("Clipboard access was blocked by the browser. You can still use your keyboard shortcuts."); }
        return;
      }
      if (command === "paste") {
        try {
          const value = await navigator.clipboard.readText();
          editor.setRangeText(value, editor.selectionStart, editor.selectionEnd, "end");
          editor.dispatchEvent(new Event("input", { bubbles: true }));
          editor.focus();
        } catch { this.notify("Clipboard access was blocked. Use your browser's paste shortcut instead."); }
      }
    }

    notify(message) { Dialogs.show("Edit", message); }
  }

  const manager = new WindowManager(desktopSpace);
  const icons = new DesktopIcons(manager);
  const menus = new MenuSystem(manager, icons);

  class Dialogs {
    static show(title, message) {
      const dialog = document.getElementById("notice-dialog");
      if (!dialog) return;
      document.getElementById("notice-title").textContent = title;
      document.getElementById("notice-message").textContent = message;
      if (!dialog.open) dialog.showModal();
    }
  }

  class NotesApp {
    static init() {
      this.editor = document.getElementById("notes-editor");
      this.status = document.getElementById("notes-status");
      if (!this.editor) return;
      this.editor.value = safeStorage.get("pb7-note", "");
      this.editor.addEventListener("input", () => {
        const saved = this.save();
        if (this.status) this.status.textContent = saved ? "Saved locally" : "Not saved (storage unavailable)";
      });
    }
    static save() {
      const editor = document.getElementById("notes-editor");
      if (!editor) return false;
      const saved = safeStorage.set("pb7-note", editor.value);
      const status = document.getElementById("notes-status");
      if (status) status.textContent = saved ? "Saved locally" : "Not saved";
      return saved;
    }
  }
  NotesApp.init();

  class CalculatorApp {
    constructor() {
      this.display = document.getElementById("calculator-display");
      this.keys = document.getElementById("calculator-keys");
      this.current = "0";
      this.stored = null;
      this.operator = null;
      this.resetNext = false;
      this.bind();
      this.render();
    }
    bind() {
      this.keys?.addEventListener("click", (event) => {
        const button = event.target.closest("button");
        if (!button) return;
        if (button.dataset.digit !== undefined) this.digit(button.dataset.digit);
        else this.action(button.dataset.calc);
      });
      document.addEventListener("keydown", (event) => {
        if (event.target.matches("textarea, input, [contenteditable='true']")) return;
        if (!document.getElementById("window-calculator") || document.getElementById("window-calculator").hidden) return;
        if (/^[0-9]$/.test(event.key)) this.digit(event.key);
        else if (event.key === ".") this.action("decimal");
        else if (event.key === "+") this.action("add");
        else if (event.key === "-") this.action("subtract");
        else if (event.key === "*") this.action("multiply");
        else if (event.key === "/") { event.preventDefault(); this.action("divide"); }
        else if (event.key === "Enter" || event.key === "=") this.action("equals");
        else if (event.key === "Escape") this.action("clear");
        else if (event.key === "%") this.action("percent");
      });
    }
    digit(value) {
      if (this.resetNext) { this.current = value; this.resetNext = false; }
      else if (this.current === "0") this.current = value;
      else if (this.current.length < 13) this.current += value;
      this.render();
    }
    action(name) {
      if (name === "clear") { this.current = "0"; this.stored = null; this.operator = null; this.resetNext = false; }
      else if (name === "decimal") {
        if (this.resetNext) { this.current = "0"; this.resetNext = false; }
        if (!this.current.includes(".")) this.current += ".";
      } else if (name === "sign") {
        if (this.current !== "0") this.current = this.current.startsWith("-") ? this.current.slice(1) : `-${this.current}`;
      } else if (name === "percent") {
        this.current = this.format(Number(this.current) / 100);
      } else if (["add", "subtract", "multiply", "divide"].includes(name)) {
        if (this.operator && !this.resetNext) this.calculate();
        this.stored = Number(this.current);
        this.operator = name;
        this.resetNext = true;
      } else if (name === "equals") {
        if (this.operator !== null && this.stored !== null) this.calculate();
        this.operator = null;
      }
      this.render();
    }
    calculate() {
      const left = this.stored;
      const right = Number(this.current);
      let result = 0;
      switch (this.operator) {
        case "add": result = left + right; break;
        case "subtract": result = left - right; break;
        case "multiply": result = left * right; break;
        case "divide":
          if (right === 0) { this.current = "Error"; this.stored = null; this.operator = null; this.resetNext = true; return; }
          result = left / right; break;
      }
      this.current = this.format(result);
      this.stored = Number(this.current);
      this.resetNext = true;
    }
    format(value) {
      if (!Number.isFinite(value)) return "Error";
      return String(Number(value.toPrecision(11)));
    }
    render() { if (this.display) this.display.textContent = this.current.length > 13 ? this.current.slice(0, 13) : this.current; }
  }
  new CalculatorApp();

  class ClockApp {
    static is24Hour = safeStorage.get("pb7-clock-24h", "false") === "true";
    static update() {
      const now = new Date();
      const options = { hour: "2-digit", minute: "2-digit", hour12: !this.is24Hour };
      const time = new Intl.DateTimeFormat(undefined, options).format(now);
      const clock = document.getElementById("menu-clock");
      const face = document.getElementById("clock-face-time");
      const date = document.getElementById("clock-date");
      if (clock) clock.textContent = new Intl.DateTimeFormat(undefined, { weekday: "short", ...options }).format(now);
      if (face) face.textContent = time;
      if (date) date.textContent = new Intl.DateTimeFormat(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(now);
    }
  }
  const clockToggle = document.getElementById("clock-24h");
  if (clockToggle) {
    clockToggle.checked = ClockApp.is24Hour;
    clockToggle.addEventListener("change", () => {
      ClockApp.is24Hour = clockToggle.checked;
      safeStorage.set("pb7-clock-24h", String(ClockApp.is24Hour));
      ClockApp.update();
    });
  }
  ClockApp.update();
  window.setInterval(() => ClockApp.update(), 15_000);

  const year = document.getElementById("current-year");
  if (year) year.textContent = String(new Date().getFullYear());

  class ControlPanel {
    static init() {
      const savedWallpaper = safeStorage.get("pb7-wallpaper", "green");
      this.setWallpaper(savedWallpaper);
      document.querySelectorAll("[data-wallpaper]").forEach((button) => {
        button.addEventListener("click", () => this.setWallpaper(button.dataset.wallpaper));
      });
      const reduceMotion = document.getElementById("reduce-motion");
      reduceMotion.checked = safeStorage.get("pb7-reduce-motion", "false") === "true";
      document.body.classList.toggle("reduce-motion", reduceMotion.checked);
      reduceMotion.addEventListener("change", () => {
        document.body.classList.toggle("reduce-motion", reduceMotion.checked);
        safeStorage.set("pb7-reduce-motion", String(reduceMotion.checked));
      });
      const showIcons = document.getElementById("show-icons-setting");
      showIcons.checked = safeStorage.get("pb7-icons-hidden", "false") !== "true";
      showIcons.addEventListener("change", () => icons.toggleVisibility(showIcons.checked));
    }
    static setWallpaper(name) {
      const allowed = ["green", "blue", "purple", "gray"];
      if (!allowed.includes(name)) name = "green";
      desktopSpace.classList.remove(...allowed.map((value) => `wallpaper-${value}`));
      desktopSpace.classList.add(`wallpaper-${name}`);
      safeStorage.set("pb7-wallpaper", name);
      document.querySelectorAll("[data-wallpaper]").forEach((button) => {
        const selected = button.dataset.wallpaper === name;
        button.classList.toggle("is-selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      setStatus(`Desktop pattern: ${name}`);
    }
  }
  ControlPanel.init();

  class TrashApp {
    static empty() {
      Dialogs.show("Empty Trash", "The Trash is already empty. No files on your device will be deleted by this simulation.");
      setStatus("Trash checked");
    }
  }
  document.getElementById("empty-trash-button")?.addEventListener("click", () => TrashApp.empty());

  class SleepApp {
    static sleep() {
      const screen = document.getElementById("sleep-screen");
      screen.hidden = false;
      document.getElementById("wake-button")?.focus();
      setStatus("System asleep");
    }
    static wake() {
      document.getElementById("sleep-screen").hidden = true;
      setStatus("Welcome back");
    }
  }
  document.getElementById("wake-button")?.addEventListener("click", () => SleepApp.wake());
  document.getElementById("sleep-screen")?.addEventListener("click", (event) => {
    if (event.target.id === "sleep-screen") SleepApp.wake();
  });

  const learnMore = document.getElementById("learn-more");
  const projectDetails = document.getElementById("project-details");
  learnMore?.addEventListener("click", () => {
    const expanded = learnMore.getAttribute("aria-expanded") === "true";
    learnMore.setAttribute("aria-expanded", String(!expanded));
    projectDetails.hidden = expanded;
    learnMore.textContent = expanded ? "Learn More" : "Show Less";
  });

  const noticeDialog = document.getElementById("notice-dialog");
  const noticeMessage = document.getElementById("notice-message");
  document.getElementById("view-project")?.addEventListener("click", () => {
    const projectUrl = "";
    if (projectUrl) window.open(projectUrl, "_blank", "noopener,noreferrer");
    else Dialogs.show("Project Link", "The Overgrown project link has not been configured yet.");
  });

  // Restore user preference for desktop icons after all controls are initialized.
  if (safeStorage.get("pb7-icons-hidden", "false") === "true") icons.toggleVisibility(false);

  console.info("%cPB System 7.0%c Finder ready", "font-weight: bold; font-size: 12px;", "font-size: 12px;");
})();
