/*
  common.js
  Connects the page to the C program and holds small helpers
  for pages, forms, tables and messages.
  The library, bank or booking rules are NOT here. They are in main.c.
*/

let app = {};            // settings given by script.js
let c = null;            // the running C program
let saved = null;        // operations done in this browser

/* ---------- Talking to C ---------- */

function putInput(text) {
  const memory = new Uint8Array(c.memory.buffer);
  const bytes = new TextEncoder().encode(text).slice(0, 1990);
  memory.set(bytes, c.getInput());
  memory[c.getInput() + bytes.length] = 0;
}

function readOutput() {
  const memory = new Uint8Array(c.memory.buffer);
  const start = c.getOutput();
  let end = start;
  while (memory[end] !== 0) end++;
  return new TextDecoder().decode(memory.slice(start, end));
}

function clockText() {
  const now = new Date();
  const two = n => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}|${two(now.getHours())}:${two(now.getMinutes())}`;
}

function runInC(number, text, clock) {
  putInput(clock);
  c.setClock();
  putInput(text);
  c.runOperation(number);
  return readOutput();
}

/* Turns the text from C into { ok, message, tables } */
function readResult(text) {
  const lines = text.split("\n").filter(line => line !== "");
  const result = { ok: lines[0].startsWith("OK|"), message: lines[0].slice(lines[0].indexOf("|") + 1).replace(/Rs (\d+)/g, (all, amount) => rupees(amount)), tables: {}, text };
  let name = null, headings = null;
  for (const line of lines.slice(1)) {
    if (line.startsWith("TABLE|")) {
      name = line.slice(6);
      headings = null;
      result.tables[name] = [];
    } else if (!headings) {
      headings = line.split("|");
    } else {
      const values = line.split("|");
      const row = {};
      headings.forEach((heading, i) => row[heading] = values[i] ?? "");
      result.tables[name].push(row);
    }
  }
  return result;
}

/* Runs one operation, for example callC(5, studentId, bookId, date) */
function callC(number, ...values) {
  const text = values.map(value => String(value ?? "").replace(/[|\n\r]/g, " ").trim()).join("|");
  const clock = clockText();
  const isChange = app.changes.includes(number);
  if (isChange) loadIfChangedInOtherTab();
  const result = readResult(runInC(number, text, clock));
  if (isChange) {
    saved.operations.push({ number, text, clock });
    save();
  }
  return result;
}

/* Case 50 gives every array, for pages that need more than one list */
function allData() {
  return callC(50).tables;
}

/* ---------- Remembering the data after a refresh ---------- */
/* The browser keeps the list of operations and runs them again in C. */

function save() {
  try { localStorage.setItem(app.key, JSON.stringify(saved)); } catch (error) { /* private window */ }
}

function readSaved() {
  try { return JSON.parse(localStorage.getItem(app.key)); } catch (error) { return null; }
}

function startData() {
  const old = readSaved();
  saved = old && old.operations && old.operations.length ? old : { start: clockText(), operations: [] };
  putInput(saved.start);
  c.setClock();
  c.loadSampleData();
  for (const item of saved.operations) runInC(item.number, item.text, item.clock);
}

function loadIfChangedInOtherTab() {
  const old = readSaved();
  if (old && old.operations.length && (old.operations.length !== saved.operations.length || old.start !== saved.start)) startData();
}

function resetData() {
  openDialog("Reset to sample data?", "<p>Everything you added or changed in this browser will be removed.</p>", "Reset data", () => {
    saved = { start: clockText(), operations: [] };
    save();
    startData();
    if (app.onReset) app.onReset();
    return { ok: true, message: "Sample data loaded" };
  });
}

/* ---------- Starting the app ---------- */

async function startApp(settings) {
  app = settings;
  try {
    const bytes = Uint8Array.from(atob(C_PROGRAM), letter => letter.charCodeAt(0));
    const nothing = new Proxy({}, { get: () => () => 0 });
    const program = await WebAssembly.instantiate(bytes, { wasi_snapshot_preview1: nothing });
    c = program.instance.exports;
    if (c._initialize) c._initialize();
  } catch (error) {
    document.getElementById("page").innerHTML = "<p class='empty'>The C program could not start. Run compile.py again and reload this page.</p>";
    throw error;
  }
  startData();
  window.addEventListener("hashchange", () => { showPage(); window.scrollTo(0, 0); });
  window.addEventListener("storage", event => {
    if (event.key === app.key) { startData(); showPage(); }
  });
  document.querySelectorAll("[data-reset]").forEach(button => button.onclick = resetData);
  showPage();
  if (saved.operations.length && saved.start.slice(0, 10) !== clockText().slice(0, 10)) {
    showMessage(`Showing your data from ${niceDate(saved.start.slice(0, 10))}. Use Reset data for fresh dates.`);
  }
}

/* ---------- Pages ---------- */

function showPage() {
  let [name, value] = location.hash.slice(1).split("/");
  if (!app.pages[name]) { name = app.firstPage; value = undefined; }
  document.body.dataset.page = name;
  document.querySelectorAll("nav a").forEach(link => {
    if (link.getAttribute("href") === "#" + name) {
      link.setAttribute("aria-current", "page");
      link.parentElement.scrollLeft = link.offsetLeft - 40;
    }
    else link.removeAttribute("aria-current");
  });
  if (app.beforePage) app.beforePage(name);
  app.pages[name](document.getElementById("page"), value);
}

/* ---------- Text helpers ---------- */

function esc(text) {
  return String(text ?? "").replace(/[&<>"']/g, letter => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[letter]));
}

function rupees(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN");
}

function todayText(addDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + addDays);
  const two = n => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function niceDate(text, style = { day: "numeric", month: "short" }) {
  if (!text || text === "-") return "";
  return new Date(text + "T00:00").toLocaleDateString("en-IN", style);
}

function niceTime(text) {
  let [hour, minute] = text.split(":").map(Number);
  const half = hour < 12 ? "AM" : "PM";
  hour = hour % 12 || 12;
  return `${hour}:${String(minute).padStart(2, "0")} ${half}`;
}

function plural(count, word) {
  return `${count} ${word}${Number(count) === 1 ? "" : "s"}`;
}

/* ---------- Tables ---------- */
/* columns: [["Heading", row => "html", "num"], ...] */

function makeTable(rows, columns, emptyText) {
  if (!rows.length) return `<p class="empty">${emptyText}</p>`;
  const head = columns.map(col => `<th class="${col[2] || ""}">${col[0]}</th>`).join("");
  const body = rows.map(row => "<tr>" + columns.map(col =>
    `<td class="${col[2] || ""}" data-label="${col[0]}"><div>${col[1](row)}</div></td>`).join("") + "</tr>").join("");
  return `<div class="table-box"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/* ---------- Messages, forms and dialogs ---------- */

let messageTimer;
function showMessage(text, isError) {
  const box = document.getElementById("message");
  box.textContent = text;
  box.className = isError ? "show error" : "show";
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => box.className = "", 4500);
}

/* send(values) must return a result from callC */
function connectForm(form, send, done) {
  form.addEventListener("submit", event => {
    event.preventDefault();
    const result = send(Object.fromEntries(new FormData(form)));
    let problem = form.querySelector(".problem");
    if (!problem) {
      problem = document.createElement("p");
      problem.className = "problem";
      problem.setAttribute("role", "alert");
      const buttons = form.querySelector(".buttons");
      buttons.before(problem);
    }
    problem.textContent = result.ok ? "" : result.message;
    if (result.ok) {
      showMessage(result.message);
      if (done) done(result);
    }
  });
}

/* A dialog with a form. It stays open when C returns an error. */
function openDialog(title, body, buttonText, send, done) {
  const dialog = document.createElement("dialog");
  dialog.innerHTML = `<form novalidate>
    <h2>${esc(title)}</h2>
    ${body}
    <div class="buttons">
      ${buttonText ? `<button type="submit" class="main">${esc(buttonText)}</button>` : ""}
      <button type="button" class="plain" data-close>${buttonText ? "Go back" : "Close"}</button>
    </div>
  </form>`;
  document.body.append(dialog);
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  dialog.addEventListener("close", () => dialog.remove());
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  connectForm(dialog.querySelector("form"), send || (() => ({ ok: true })), result => {
    dialog.close();
    showPage();
    if (done) done(result);
  });
  dialog.showModal();
  return dialog;
}

/* One labelled input. options makes it a select box. */
function field(label, name, settings = {}) {
  const { type = "text", value = "", options, hint = "", more = "" } = settings;
  const control = options
    ? `<select name="${name}" ${more}>${options.map(option => {
        const [key, text] = Array.isArray(option) ? option : [option, option];
        return `<option value="${esc(key)}" ${String(key) === String(value) ? "selected" : ""}>${esc(text)}</option>`;
      }).join("")}</select>`
    : `<input name="${name}" type="${type}" value="${esc(value)}" autocomplete="off" ${more}>`;
  return `<label class="field"><span>${label}</span>${control}${hint ? `<small>${hint}</small>` : ""}</label>`;
}
