/* script.js - bank desk screens of Pocket Bank. The ATM is in atm.js.
   Every money rule is checked in main.c. */

/* ---------- Dashboard ---------- */

function showHome(page) {
  const summary = callC(15).tables.summary[0];
  const data = allData();
  const money = type => data.accounts.filter(a => a.type === type).reduce((sum, a) => sum + Number(a.balance), 0);
  const savings = money("Savings"), current = money("Current");
  page.innerHTML = `
    <section class="intro"><div><h1>A small bank you can run yourself</h1>
        <p>Pocket Bank is a banking and ATM system for learning how a bank works. Staff open accounts and move money at the counter. Customers use the ATM with a PIN.</p>
        <div class="buttons"><a class="main" href="#atm">Use the ATM</a><a class="plain" href="#open">Open an account</a></div></div>
      <div class="intro-art" aria-hidden="true"><div class="art-slip"><b>₹2,000</b>Cash withdrawn<br>Please take your receipt</div>
        <div class="art-card"><b>Pocket Bank</b><i></i><span>50001</span>Ravi Shankar</div></div></section>
    <h2 style="margin:40px 0 14px">The bank today</h2>
    <dl class="money-line">
      <div><dt>Money held for customers</dt><dd class="total">${rupees(summary.money)}</dd></div>
      <div><dt>Deposited today</dt><dd>${rupees(summary.deposits)}</dd></div>
      <div><dt>Withdrawn today</dt><dd>${rupees(summary.withdrawals)}</dd></div></dl>
    <section class="split"><h2>Savings and Current</h2>
      <div class="split-bar" aria-hidden="true"><i style="flex:${savings}"></i><i style="flex:${current}"></i></div>
      <p><span><b>Savings</b> ${rupees(savings)} in ${plural(summary.savings, "account")}</span><span><b>Current</b> ${rupees(current)} in ${plural(summary.current, "account")}</span></p>
      <p class="muted" style="margin-top:8px">${summary.accounts} accounts: ${summary.active} active, ${summary.blocked} blocked, ${summary.closed} closed.</p></section>
    <section><h2>Latest transactions</h2>${transactionTable(data.transactions.slice(0, 8), data.accounts)}</section>`;
}

function transactionTable(rows, accounts) {
  const nameOf = number => (accounts.find(a => a.number === number) || { name: number }).name;
  const isIn = t => t.type === "Deposit" || t.type === "Transfer in";
  const columns = [
    ["Date", t => `${niceDate(t.date)}, ${niceTime(t.time)}`],
    ["Account", t => `<a href="#accounts/${t.account}">${t.account}</a> ${esc(nameOf(t.account))}`],
    ["Type", t => t.other !== "0" ? `${t.type === "Transfer in" ? "Transfer from" : "Transfer to"} ${t.other}` : t.type],
    ["Amount", t => `<span class="${isIn(t) ? "plus" : "minus"}">${isIn(t) ? "+" : "−"}${rupees(t.amount)}</span>`, "num"],
    ["Balance after", t => rupees(t.balanceAfter), "num"]
  ];
  return makeTable(rows, columns, "No transactions yet.");
}

/* ---------- Accounts ---------- */

function showAccounts(page, number) {
  if (number) return showAccount(page, number);
  page.innerHTML = `
    <header class="page-head head-row"><h1>Accounts</h1>
      <div class="find-box"><label class="sr" for="find">Search accounts</label><input id="find" type="search" placeholder="Number, name or phone"></div></header>
    <div id="list"></div>`;
  const find = document.getElementById("find");
  const draw = () => {
    const result = find.value.trim() ? callC(3, find.value) : callC(2);
    document.getElementById("list").innerHTML = makeTable(result.ok ? result.tables.accounts : [], [
      ["Account", a => `<a href="#accounts/${a.number}"><b>${a.number}</b></a>`],
      ["Name", a => esc(a.name)],
      ["Type", a => a.type],
      ["Phone", a => a.phone],
      ["Status", a => `<span class="tag ${a.status}">${a.status}</span>`],
      ["Balance", a => `<b>${rupees(a.balance)}</b>`, "num"]
    ], "No account matches. Check the number or try the customer's name.");
  };
  find.oninput = draw;
  draw();
}

function showAccount(page, number) {
  const result = callC(6, number);
  if (!result.ok) { location.hash = "#accounts"; return; }
  const account = result.tables.accounts[0];
  const closed = account.status === "Closed";
  page.innerHTML = `
    <p style="margin-bottom:14px"><a href="#accounts">All accounts</a></p>
    <section class="passbook"><div><h1>${esc(account.name)}</h1>
        <p>${account.type} account <b>${account.number}</b> <span class="tag ${account.status}">${account.status}</span></p>
        <p class="muted" style="margin-top:8px">${account.phone}, ${esc(account.address)}. Opened ${niceDate(account.opened, { day: "numeric", month: "short", year: "numeric" })}.</p></div>
      <div class="balance"><span class="muted">Balance</span><strong>${rupees(account.balance)}</strong></div>
      ${closed ? "" : `<div class="buttons">
        ${account.status === "Active" ? `<a class="main" href="#counter/${account.number}">Deposit, withdraw or transfer</a>` : ""}
        <button class="plain" id="update">Update details</button>
        <button class="plain" id="block">${account.status === "Active" ? "Block account" : "Unblock account"}</button>
        <button class="danger" id="close">Close account</button></div>`}</section>
    <section><div class="tabs" role="group" aria-label="Statement"><button aria-pressed="true" data-case="7">Mini statement</button><button aria-pressed="false" data-case="8">Full statement</button></div>
      <div id="statement"></div></section>`;
  const accounts = allData().accounts;
  const draw = operation => {
    page.querySelectorAll("[data-case]").forEach(b => b.setAttribute("aria-pressed", b.dataset.case === operation));
    document.getElementById("statement").innerHTML = transactionTable(callC(Number(operation), number).tables.transactions, accounts);
  };
  page.querySelectorAll("[data-case]").forEach(b => b.onclick = () => draw(b.dataset.case));
  draw("7");
  if (closed) return;
  document.getElementById("update").onclick = () => openDialog("Update details", `<div class="fields">
    ${field("Phone", "phone", { type: "tel", value: account.phone, more: "maxlength=10 inputmode=numeric" })}
    ${field("Address", "address", { value: account.address, more: "maxlength=79" })}</div>`, "Save details", v => callC(12, number, v.phone, v.address));
  document.getElementById("block").onclick = () => openDialog(account.status === "Active" ? "Block this account?" : "Unblock this account?",
    `<p>${account.status === "Active" ? "No money can be deposited, withdrawn or sent until you unblock it." : "The customer can use the account and ATM again."}</p>`,
    account.status === "Active" ? "Block account" : "Unblock account", () => callC(13, number));
  document.getElementById("close").onclick = () => openDialog("Close this account?",
    `<p>The balance must be ₹0. It is ${rupees(account.balance)} now. A closed account cannot be opened again.</p>`, "Close account", () => callC(14, number));
}

/* ---------- Open account ---------- */

function showOpen(page) {
  page.innerHTML = `<header class="page-head"><h1>Open account</h1>
      <p>First deposit: at least ₹500 for Savings and ₹1,000 for Current. Use made-up details only.</p></header>
    <form class="form-page" id="form" novalidate><div class="fields">
      ${field("Customer name", "name", { more: "maxlength=49" })}
      ${field("Phone", "phone", { type: "tel", hint: "10 digits", more: "maxlength=10 inputmode=numeric" })}
      ${field("Address", "address", { more: "maxlength=79" }).replace("field", "field wide")}
      ${field("Account type", "type", { options: ["Savings", "Current"] })}
      ${field("First deposit (₹)", "deposit", { type: "number", more: "min=500" })}
      ${field("ATM PIN", "pin", { type: "password", hint: "4 digits", more: "maxlength=4 inputmode=numeric" })}</div>
      <div class="buttons"><button class="main">Check details</button></div></form>`;
  document.getElementById("form").addEventListener("submit", event => {
    event.preventDefault();
    const v = Object.fromEntries(new FormData(event.target));
    openDialog("Check before opening", `<dl class="review"><dt>Name</dt><dd>${esc(v.name) || "Missing"}</dd><dt>Phone</dt><dd>${esc(v.phone) || "Missing"}</dd>
      <dt>Address</dt><dd>${esc(v.address) || "Missing"}</dd><dt>Type</dt><dd>${v.type}</dd><dt>First deposit</dt><dd>${v.deposit ? rupees(v.deposit) : "Missing"}</dd></dl>`,
      "Open account", () => callC(1, v.name, v.phone, v.address, v.type, v.pin, v.deposit),
      () => location.hash = "#accounts/" + allData().accounts.slice(-1)[0].number);
  });
}

/* ---------- Counter ---------- */

const counterWork = { deposit: "Deposit", withdraw: "Withdraw", transfer: "Transfer" };
let counterNow = "deposit";

function showCounter(page, number = "") {
  const accounts = callC(2).tables.accounts.filter(a => a.status !== "Closed");
  const choices = [["", "Choose an account"], ...accounts.map(a => [a.number, `${a.number} ${a.name}${a.status === "Blocked" ? " (blocked)" : ""}`])];
  page.innerHTML = `<header class="page-head"><h1>Counter</h1></header>
    <div class="tabs" role="group" aria-label="Work">${Object.entries(counterWork).map(([key, name]) => `<button aria-pressed="${key === counterNow}" data-work="${key}">${name}</button>`).join("")}</div>
    <div class="counter"><form id="form" novalidate><div class="fields">
        ${field(counterNow === "transfer" ? "From account" : "Account", "account", { options: choices, value: number })}
        ${counterNow === "transfer" ? field("To account", "to", { options: choices }) : ""}
        ${field("Amount (₹)", "amount", { type: "number", more: "min=1 max=1000000 step=1" })}</div>
        <div class="buttons"><button class="main">${counterWork[counterNow]}</button></div></form>
      <aside class="slip" id="slip" aria-live="polite"></aside></div>`;
  page.querySelectorAll("[data-work]").forEach(b => b.onclick = () => { counterNow = b.dataset.work; showCounter(page, form.account.value); });
  const form = document.getElementById("form");
  const draw = () => {
    const account = accounts.find(a => a.number === form.account.value);
    const amount = Number(form.amount.value) || 0;
    const after = account ? Number(account.balance) + (counterNow === "deposit" ? amount : -amount) : 0;
    document.getElementById("slip").innerHTML = account ? `<h2>${esc(account.name)}</h2><dl><dt>Type</dt><dd>${account.type}</dd><dt>Status</dt><dd>${account.status}</dd>
      <dt>Balance now</dt><dd>${rupees(account.balance)}</dd><dt>${counterWork[counterNow]}</dt><dd>${counterNow === "deposit" ? "+" : "−"}${rupees(amount)}</dd>
      <dt><b>Balance after</b></dt><dd class="${after < 0 ? "bad" : ""}">${after < 0 ? "Not enough" : rupees(after)}</dd></dl>`
      : `<h2>Balance before and after</h2><p class="muted">Choose an account to see it.</p>`;
  };
  form.oninput = draw;
  draw();
  connectForm(form, v => counterNow === "deposit" ? callC(4, v.account, v.amount)
    : counterNow === "withdraw" ? callC(5, v.account, v.amount, "BANK") : callC(9, v.account, v.to, v.amount),
    () => showCounter(page, form.account.value));
}

startApp({
  key: "pocketbank-data",
  changes: [1, 4, 5, 9, 10, 11, 12, 13, 14],
  pages: { home: showHome, accounts: showAccounts, open: showOpen, counter: showCounter, atm: showAtm },
  firstPage: "home",
  beforePage: name => { if (name !== "atm") endAtm(); },
  onReset: () => endAtm()
});
