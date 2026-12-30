/* ============================================================
   RPN Calculator — button-driven engine (no keyboard input)
   ============================================================ */

(function () {
  "use strict";

  // ---------- State ----------
  let stack = [];          // committed values (the RPN stack)
  let currentEntry = "";   // number being built with the digit buttons

  const MAX_LEN = 16;      // guard against absurdly long entries

  // ---------- DOM ----------
  const stackDisplay = document.getElementById("stackDisplay");
  const stackEmpty = document.getElementById("stackEmpty");
  const stackHint = document.getElementById("stackHint");
  const entryDisplay = document.getElementById("entryDisplay");
  const btnPush = document.getElementById("btnPush");
  const btnBackspace = document.getElementById("btnBackspace");
  const btnSign = document.getElementById("btnSign");
  const btnClear = document.getElementById("btnClear");
  const btnPop = document.getElementById("btnPop");
  const btnTheme = document.getElementById("btnTheme");
  const btnHelp = document.getElementById("btnHelp");
  const btnHelpClose = document.getElementById("btnHelpClose");
  const btnHelpDone = document.getElementById("btnHelpDone");
  const helpDialog = document.getElementById("helpDialog");

  // ---------- Number formatting (stack display) ----------
  // Trims floating-point noise and falls back to exponent form for extremes.
  function formatNumber(value) {
    if (!Number.isFinite(value)) return "—";
    if (value === 0) return "0";

    const rounded = Number(value.toPrecision(12));

    if (Math.abs(rounded) >= 1e12 || (Math.abs(rounded) < 1e-9 && rounded !== 0)) {
      return rounded
        .toExponential(6)
        .replace(/(\.\d*?)0+e/, "$1e")
        .replace(/\.e/, "e");
    }
    return String(rounded);
  }

  // ---------- Current-entry editing ----------
  function appendDigit(d) {
    if (currentEntry.length >= MAX_LEN) return;
    if (currentEntry === "0") {
      currentEntry = d;              // avoid leading zeros like "05"
    } else {
      currentEntry += d;
    }
    renderEntry();
  }

  function appendDecimal() {
    if (currentEntry.includes(".")) return;   // only one decimal point
    if (currentEntry === "" || currentEntry === "-") {
      currentEntry += "0.";
    } else {
      currentEntry += ".";
    }
    renderEntry();
  }

  function backspace() {
    if (currentEntry === "") return;
    currentEntry = currentEntry.slice(0, -1);
    if (currentEntry === "-") currentEntry = "";
    renderEntry();
  }

  function toggleSign() {
    if (currentEntry === "") {
      currentEntry = "-";            // start a negative number
    } else if (currentEntry.startsWith("-")) {
      currentEntry = currentEntry.slice(1);
    } else {
      currentEntry = "-" + currentEntry;
    }
    renderEntry();
  }

  function parseEntry() {
    if (currentEntry === "" || currentEntry === "-" || currentEntry === ".") return null;
    const value = Number(currentEntry);
    return Number.isFinite(value) ? value : null;
  }

  // Push the pending entry onto the stack. Returns true if something was pushed.
  function commitEntry() {
    if (currentEntry === "") return false;
    const value = parseEntry();
    if (value === null) {
      setHint("Enter a valid number.", false);
      return false;
    }
    push(value);
    currentEntry = "";
    setHint("");
    return true;
  }

  // ---------- Core stack operations ----------
  function push(value) {
    stack.push(value);
  }

  function clearAll() {
    stack = [];
    currentEntry = "";
    setHint("");
    render();
  }

  function popStack() {
    if (stack.length === 0) {
      setHint("Stack is empty.", false);
      return;
    }
    stack.pop();
    setHint("");
    render();
  }

  function applyOperator(op) {
    if (stack.length < 2) {
      setHint("Need two values for this operation.", false);
      return;
    }
    const b = stack.pop();
    const a = stack.pop();

    let result;
    switch (op) {
      case "+": result = a + b; break;
      case "-": result = a - b; break;
      case "*": result = a * b; break;
      case "/":
        if (b === 0) {
          setHint("Cannot divide by zero.", false);
          stack.push(a, b);          // restore operands so the user can adjust
          render();
          return;
        }
        result = a / b;
        break;
      default:
        return;
    }

    if (!Number.isFinite(result)) {
      setHint("Result is not a finite number.", false);
      stack.push(a, b);
      render();
      return;
    }

    stack.push(result);
    setHint("");
    render();
  }

  // Operator buttons auto-commit a pending valid entry, then apply.
  function handleOperator(op) {
    if (currentEntry !== "") {
      const value = parseEntry();
      if (value !== null) {
        push(value);
        currentEntry = "";
      }
    }
    applyOperator(op);
  }

  // ---------- Unary (single-operand) operations ----------
  function applyUnary(op) {
    if (stack.length < 1) {
      setHint("Stack is empty.", false);
      return;
    }
    const a = stack.pop();

    let result;
    switch (op) {
      case "pct":                       // percent: divide by 100
        result = a / 100;
        break;
      case "sqr":                       // square
        result = a * a;
        break;
      case "sqrt":                      // square root
        if (a < 0) {
          setHint("Cannot take the square root of a negative number.", false);
          stack.push(a);
          render();
          return;
        }
        result = Math.sqrt(a);
        break;
      case "recip":                     // reciprocal
        if (a === 0) {
          setHint("Cannot divide by zero.", false);
          stack.push(a);
          render();
          return;
        }
        result = 1 / a;
        break;
      default:
        stack.push(a);
        return;
    }

    if (!Number.isFinite(result)) {
      setHint("Result is not a finite number.", false);
      stack.push(a);
      render();
      return;
    }

    stack.push(result);
    setHint("");
    render();
  }

  // Unary buttons auto-commit a pending valid entry, then apply.
  function handleUnary(op) {
    if (currentEntry !== "") {
      const value = parseEntry();
      if (value !== null) {
        push(value);
        currentEntry = "";
      }
    }
    applyUnary(op);
  }

  // ---------- Rendering ----------
  function renderEntry() {
    if (currentEntry === "") {
      entryDisplay.textContent = "0";
      entryDisplay.classList.add("entry__display--empty");
    } else {
      entryDisplay.textContent = currentEntry;
      entryDisplay.classList.remove("entry__display--empty");
    }
  }

  function renderStack() {
    stackDisplay.innerHTML = "";

    if (stack.length === 0) {
      stackDisplay.appendChild(stackEmpty);
      return;
    }

    // Render the entire stack, oldest first and the top of the stack last.
    // The display is a scrollable window sized to show five rows at a time.
    stack.forEach((value, i) => {
      const isTop = i === stack.length - 1;
      const row = document.createElement("div");
      row.className = "stack__row" + (isTop ? " stack__row--top" : "");

      const label = document.createElement("span");
      label.className = "stack__label";
      label.textContent = isTop ? "T" : String(i + 1);

      const val = document.createElement("span");
      val.textContent = formatNumber(value);

      row.appendChild(label);
      row.appendChild(val);
      stackDisplay.appendChild(row);
    });

    // Keep the top of the stack (the bottom of the list) in view.
    stackDisplay.scrollTop = stackDisplay.scrollHeight;
  }

  function render() {
    renderStack();
    renderEntry();
  }

  function setHint(message, ok) {
    stackHint.textContent = message;
    stackHint.classList.toggle("stack__hint--ok", !!ok && message !== "");
  }

  // ---------- Events (buttons only) ----------
  document.querySelectorAll("[data-digit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const v = btn.dataset.digit;
      if (v === ".") appendDecimal();
      else appendDigit(v);
    });
  });

  document.querySelectorAll("[data-op]").forEach((btn) => {
    btn.addEventListener("click", () => handleOperator(btn.dataset.op));
  });

  document.querySelectorAll("[data-unary]").forEach((btn) => {
    btn.addEventListener("click", () => handleUnary(btn.dataset.unary));
  });

  btnPush.addEventListener("click", () => {
    if (currentEntry === "") {
      setHint("Nothing to push.", false);
      return;
    }
    commitEntry();
    render();
  });

  btnBackspace.addEventListener("click", backspace);
  btnSign.addEventListener("click", toggleSign);
  btnPop.addEventListener("click", popStack);
  btnClear.addEventListener("click", clearAll);

  // ---------- Theme (light / dark, defaults to system) ----------
  const THEME_KEY = "rpn-theme";
  const root = document.documentElement;
  const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");

  function systemTheme() {
    return colorScheme.matches ? "dark" : "light";
  }

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
    btnTheme.setAttribute("aria-label", label);
    btnTheme.setAttribute("title", label);
  }

  function savedTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "light" || saved === "dark" ? saved : null;
  }

  btnTheme.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
  });

  // Follow the system while no explicit choice has been made.
  colorScheme.addEventListener("change", () => {
    if (!savedTheme()) applyTheme(systemTheme());
  });

  applyTheme(savedTheme() || systemTheme());

  // ---------- Help dialog ----------
  btnHelp.addEventListener("click", () => helpDialog.showModal());
  btnHelpClose.addEventListener("click", () => helpDialog.close());
  btnHelpDone.addEventListener("click", () => helpDialog.close());

  // Clicking the backdrop (the dialog element itself) closes it; Esc is native.
  helpDialog.addEventListener("click", (event) => {
    if (event.target === helpDialog) helpDialog.close();
  });

  // ---------- Init ----------
  render();
})();