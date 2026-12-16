/*
  atm.js - the ATM screen.
  atm.step says which screen is open. The keypad fills atm.entry.
  Login, limits and money rules are checked in main.c.
*/

const sampleCards = [["50001", "Ravi Shankar", "1234"], ["50005", "Joseph Paul", "5678"], ["50004", "Fatima Begum", "4567"]];
const newAtm = () => ({ step: "start", account: "", entry: "", values: [], error: "", message: "", cash: 0, receipt: null });
let atm = newAtm();

function endAtm() { atm = newAtm(); }

/* Screens where the customer types a number */
const questions = {
  start: { title: "Welcome to Pocket Bank", text: "Type your account number, or insert a sample card", size: 5 },
  pin: { title: "Enter your PIN", text: "Then press Enter", size: 4, secret: true },
  withdraw: { title: "Amount to withdraw", text: "Multiples of ₹100, up to ₹10,000", size: 6, money: true },
  deposit: { title: "Amount to deposit", text: "Place the notes in the cash slot", size: 7, money: true },
  transferTo: { title: "Send money to", text: "Type the other account number", size: 5 },
  transferAmount: { title: "Amount to send", text: "", size: 7, money: true },
  oldPin: { title: "Enter your old PIN", text: "", size: 4, secret: true },
  newPin: { title: "Choose a new PIN", text: "4 digits", size: 4, secret: true },
  newPinAgain: { title: "Type the new PIN again", text: "", size: 4, secret: true }
};

const menus = {
  menu: { title: "What would you like to do?", options: ["Withdraw cash", "Fast cash", "Deposit", "Transfer money", "Balance", "Mini statement", "Change PIN", "Take card"] },
  fast: { title: "Fast cash", options: ["₹500", "₹1,000", "₹2,000", "Go back", "₹3,000", "₹5,000", "₹10,000", "Take card"] },
  again: { title: "", options: ["", "", "", "Another transaction", "", "", "", "Take card"] }
};

function goTo(step, change = {}) {
  Object.assign(atm, { step, entry: "", error: "" }, change);
  drawAtm();
}

function finish(result, title, cash = 0) {
  if (!result.ok) return goTo(atm.step, { error: result.message });
  const account = callC(6, atm.account).tables.accounts[0];
  const last = callC(7, atm.account).tables.transactions[0];
  goTo("again", { message: title, cash, receipt: { title, amount: last.amount, balance: account.balance, id: last.id } });
}

/* ---------- Choosing with the side buttons ---------- */

function chooseOption(name) {
  if (!name) return;
  if (name === "Take card") { endAtm(); showMessage("Please take your card"); return drawAtm(); }
  if (name === "Go back" || name === "Another transaction") return goTo("menu", { cash: 0, receipt: null });
  if (name.startsWith("₹")) {
    const amount = name.replace(/\D/g, "");
    return finish(callC(5, atm.account, amount, "ATM"), "Cash withdrawn", amount);
  }
  if (name === "Withdraw cash") goTo("withdraw");
  if (name === "Fast cash") goTo("fast");
  if (name === "Deposit") goTo("deposit");
  if (name === "Transfer money") goTo("transferTo");
  if (name === "Change PIN") goTo("oldPin");
  if (name === "Balance") goTo("balance");
  if (name === "Mini statement") goTo("mini");
}

/* ---------- Keypad ---------- */

function pressKey(key) {
  const question = questions[atm.step];
  if (key === "Cancel") {
    if (atm.account && atm.step !== "pin" && atm.step !== "menu") return goTo("menu", { cash: 0, receipt: null });
    endAtm();
    return drawAtm();
  }
  if (!question) return;
  if (key === "Clear") return goTo(atm.step);
  if (key === "Enter") return pressEnter();
  if (atm.entry.length + key.length <= question.size) { atm.entry += key; atm.error = ""; drawAtm(); }
}

function pressEnter() {
  const value = atm.entry;
  if (!value) { atm.error = "Use the keypad to type a number"; return drawAtm(); }
  if (atm.step === "start") return insertCard(value);
  if (atm.step === "pin") {
    const result = callC(10, atm.account, value);
    if (result.ok) return goTo("menu");
    if (result.message.startsWith("Wrong PIN.")) return goTo("pin", { error: result.message });
    const message = result.message;
    endAtm();
    return goTo("start", { error: message });
  }
  if (atm.step === "withdraw") return finish(callC(5, atm.account, value, "ATM"), "Cash withdrawn", value);
  if (atm.step === "deposit") return finish(callC(4, atm.account, value), "Cash deposited");
  if (atm.step === "transferTo") {
    if (!callC(6, value).ok) return goTo("transferTo", { error: "Account not found" });
    return goTo("transferAmount", { values: [value] });
  }
  if (atm.step === "transferAmount") return finish(callC(9, atm.account, atm.values[0], value), "Money sent to " + atm.values[0]);
  if (atm.step === "oldPin") return goTo("newPin", { values: [value] });
  if (atm.step === "newPin") return goTo("newPinAgain", { values: [atm.values[0], value] });
  if (atm.step === "newPinAgain") {
    if (value !== atm.values[1]) return goTo("newPin", { values: [atm.values[0]], error: "The two new PINs are different" });
    const result = callC(11, atm.account, atm.values[0], value);
    return result.ok ? goTo("again", { message: result.message }) : goTo("oldPin", { error: result.message });
  }
}

function insertCard(number) {
  const account = callC(6, number);
  if (!account.ok) return goTo("start", { error: "Account not found" });
  const status = account.tables.accounts[0].status;
  if (status !== "Active") return goTo("start", { error: `This account is ${status.toLowerCase()}. Visit the bank desk` });
  goTo("pin", { account: number });
}

/* ---------- Drawing ---------- */

function showAtm(page) {
  page.innerHTML = `<h1 class="sr">ATM</h1><div class="atm-page"><div class="machine" id="machine"></div>
    <aside class="cards"><h2>Sample cards</h2><p>Insert one to try the ATM.</p>
      <div class="card-row">${sampleCards.map(([number, name, pin]) => `<button class="bank-card" data-card="${number}"><b>${number}</b>${name}<br>PIN ${pin}</button>`).join("")}</div></aside></div>`;
  page.querySelectorAll("[data-card]").forEach(card => card.onclick = () => {
    endAtm();
    insertCard(card.dataset.card);
  });
  drawAtm();
}

function screenBody() {
  const question = questions[atm.step];
  if (question) {
    const shown = question.secret ? "●".repeat(atm.entry.length) : question.money && atm.entry ? rupees(atm.entry) : atm.entry;
    return `<div class="screen-body"><p class="entry" aria-live="polite">${shown}</p><p class="atm-error" role="alert">${esc(atm.error)}</p></div>`;
  }
  if (atm.step === "balance") {
    const account = callC(6, atm.account).tables.accounts[0];
    return `<div class="screen-body"><p>${esc(account.name)}</p><p class="big">${rupees(account.balance)}</p><p>${account.type} account ${account.number}</p></div>`;
  }
  if (atm.step === "mini") {
    const rows = callC(7, atm.account).tables.transactions;
    return `<div class="screen-body list"><ul class="mini">${rows.map(t => `<li><span>${niceDate(t.date)}</span><span>${t.type}</span><b>${/Deposit|in/.test(t.type) && t.type !== "Transfer out" && t.type !== "Withdraw" ? "+" : "−"}${rupees(t.amount)}</b></li>`).join("")}</ul></div>`;
  }
  const options = menus[atm.step].options;
  return `<div class="options">${options.map(name => name ? `<button data-option="${name}">${name}</button>` : "<i></i>").join("")}</div>`;
}

function drawAtm() {
  const machine = document.getElementById("machine");
  if (!machine) return;
  const question = questions[atm.step];
  const titles = { balance: "Your balance", mini: "Last 5 transactions", again: atm.message };
  const title = titles[atm.step] || (question || menus[atm.step]).title;
  const help = question ? question.text : ["balance", "mini"].includes(atm.step) ? "Press Cancel to go back" : atm.error;
  const options = menus[atm.step] ? menus[atm.step].options : [];
  const sideKeys = from => [0, 1, 2, 3].map(i => `<button data-option="${options[from + i] || ""}" tabindex="-1" aria-hidden="true"></button>`).join("");
  const r = atm.receipt;
  machine.innerHTML = `
    <div class="machine-top"><span>Pocket Bank</span><span>ATM</span></div>
    <div class="display"><div class="side-keys">${sideKeys(0)}</div>
      <div class="screen"><div class="screen-head"><h2>${esc(title)}</h2><p class="${!question && atm.error ? "atm-error" : ""}" style="margin-inline:auto">${esc(help)}</p></div>${screenBody()}</div>
      <div class="side-keys">${sideKeys(4)}</div></div>
    <div class="controls">
      <div><div class="slot-box"><div class="slot"></div>${atm.account ? `<div class="card-in ${atm.step === "pin" && !atm.entry && !atm.error ? "fresh" : ""}"></div>` : ""}Card</div>
        <div class="slot-box"><div class="slot"></div>${r ? `<div class="receipt"><b>Pocket Bank</b>${esc(r.title)}<br>Account ${atm.account}<br>Amount ${rupees(r.amount)}<br>Balance ${rupees(r.balance)}<br>Number ${r.id}</div>` : ""}Receipt</div></div>
      <div class="keypad">${["1", "2", "3", "Cancel", "4", "5", "6", "Clear", "7", "8", "9", "Enter", "00", "0", "000"].map(key =>
        `<button data-key="${key}" class="${isNaN(key) ? "act " + key.toLowerCase() : ""}">${key}</button>`).join("")}</div>
      <div><div class="slot-box"><div class="slot"></div>${atm.cash ? `<div class="cash">${rupees(atm.cash)}</div>` : ""}Cash</div></div></div>`;
  machine.querySelectorAll("[data-option]").forEach(b => b.onclick = () => chooseOption(b.dataset.option));
  machine.querySelectorAll("[data-key]").forEach(b => b.onclick = () => {
    pressKey(b.dataset.key);
    const same = machine.querySelector(`[data-key="${b.dataset.key}"]`);
    if (same) same.focus({ preventScroll: true });
  });
}

/* The computer keyboard also works */
document.addEventListener("keydown", event => {
  if (document.body.dataset.page !== "atm" || document.querySelector("dialog")) return;
  if (/^\d$/.test(event.key)) pressKey(event.key);
  else if (event.key === "Backspace") { atm.entry = atm.entry.slice(0, -1); drawAtm(); }
  else if (event.key === "Escape") pressKey("Cancel");
  else if (event.key === "Enter" && !event.target.closest("button, a")) pressKey("Enter");
});
