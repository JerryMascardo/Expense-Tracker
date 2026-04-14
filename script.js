const STORAGE_KEY = "expenseTrackerTransactions";

const form = document.getElementById("transaction-form");
const titleInput = document.getElementById("title");
const amountInput = document.getElementById("amount");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const formMessage = document.getElementById("form-message");
const listElement = document.getElementById("transaction-list");
const emptyState = document.getElementById("empty-state");
const clearAllButton = document.getElementById("clear-all");

const balanceElement = document.getElementById("balance");
const incomeElement = document.getElementById("income");
const expenseElement = document.getElementById("expenses");
const chartElement = document.getElementById("chart");

const transactions = loadTransactions();

initialize();

function initialize() {
  dateInput.value = formatDateInput(new Date());
  form.addEventListener("submit", onSubmit);
  clearAllButton.addEventListener("click", onClearAll);
  render();
}

function onSubmit(event) {
  event.preventDefault();
  formMessage.textContent = "";

  const title = titleInput.value.trim();
  const amount = Number(amountInput.value);
  const category = categoryInput.value;
  const date = dateInput.value;

  if (!title) {
    formMessage.textContent = "Please enter a title.";
    return;
  }

  if (!Number.isFinite(amount) || amount === 0) {
    formMessage.textContent = "Amount must be a valid number and cannot be 0.";
    return;
  }

  if (!date) {
    formMessage.textContent = "Please select a date.";
    return;
  }

  transactions.unshift({
    id: crypto.randomUUID(),
    title,
    amount,
    category,
    date,
  });

  persistTransactions();
  render();
  form.reset();
  categoryInput.value = "Other";
  dateInput.value = formatDateInput(new Date());
}

function onClearAll() {
  if (transactions.length === 0) {
    return;
  }

  const shouldClear = window.confirm("Delete all transactions?");
  if (!shouldClear) {
    return;
  }

  transactions.length = 0;
  persistTransactions();
  render();
}

function deleteTransaction(id) {
  const index = transactions.findIndex((item) => item.id === id);
  if (index === -1) {
    return;
  }

  transactions.splice(index, 1);
  persistTransactions();
  render();
}

function render() {
  renderSummary();
  renderList();
  renderChart();
}

function renderSummary() {
  const income = transactions
    .filter((item) => item.amount > 0)
    .reduce((total, item) => total + item.amount, 0);

  const expenses = transactions
    .filter((item) => item.amount < 0)
    .reduce((total, item) => total + Math.abs(item.amount), 0);

  const balance = income - expenses;

  incomeElement.textContent = formatCurrency(income);
  expenseElement.textContent = formatCurrency(expenses);
  balanceElement.textContent = formatCurrency(balance);
}

function renderList() {
  listElement.innerHTML = "";

  if (transactions.length === 0) {
    emptyState.hidden = false;
    return;
  }

  emptyState.hidden = true;

  for (const transaction of transactions) {
    const item = document.createElement("li");
    const type = transaction.amount >= 0 ? "income" : "expense";
    item.className = `transaction-item ${type}`;

    item.innerHTML = `
      <div class="transaction-main">
        <span class="transaction-title"></span>
        <span class="transaction-amount ${type}"></span>
      </div>
      <div class="transaction-meta">
        <span class="transaction-detail"></span>
        <button type="button" class="delete-btn" aria-label="Delete transaction">Delete</button>
      </div>
    `;

    const title = item.querySelector(".transaction-title");
    const amount = item.querySelector(".transaction-amount");
    const detail = item.querySelector(".transaction-detail");
    const deleteButton = item.querySelector(".delete-btn");

    title.textContent = transaction.title;
    amount.textContent = formatSignedCurrency(transaction.amount);

    const dateLabel = formatDisplayDate(transaction.date);
    detail.textContent = `${transaction.category} • ${dateLabel}`;

    deleteButton.addEventListener("click", () => deleteTransaction(transaction.id));
    listElement.appendChild(item);
  }
}

function renderChart() {
  const days = getLast7Days();
  const totalsByDay = new Map(days.map((day) => [day, 0]));

  for (const transaction of transactions) {
    if (transaction.amount < 0 && totalsByDay.has(transaction.date)) {
      totalsByDay.set(
        transaction.date,
        totalsByDay.get(transaction.date) + Math.abs(transaction.amount)
      );
    }
  }

  const values = [...totalsByDay.values()];
  const max = Math.max(...values, 0);

  chartElement.innerHTML = "";

  for (const date of days) {
    const value = totalsByDay.get(date);
    const heightRatio = max > 0 ? value / max : 0;
    const height = Math.round(heightRatio * 130);

    const bar = document.createElement("div");
    bar.className = "chart-bar";

    bar.innerHTML = `
      <div class="bar-value">${formatCompactCurrency(value)}</div>
      <div class="bar-visual" style="height: ${height}px"></div>
      <div class="bar-label">${formatDayLabel(date)}</div>
    `;

    chartElement.appendChild(bar);
  }
}

function loadTransactions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter(isValidTransaction)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  } catch {
    return [];
  }
}

function persistTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function isValidTransaction(transaction) {
  return (
    transaction &&
    typeof transaction.id === "string" &&
    typeof transaction.title === "string" &&
    typeof transaction.category === "string" &&
    typeof transaction.date === "string" &&
    Number.isFinite(Number(transaction.amount))
  );
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function formatSignedCurrency(value) {
  if (value < 0) {
    return `-${formatCurrency(Math.abs(value))}`;
  }
  return `+${formatCurrency(value)}`;
}

function formatCompactCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value || 0);
}

function formatDateInput(date) {
  return date.toISOString().slice(0, 10);
}

function formatDisplayDate(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDayLabel(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  return date.toLocaleDateString("en-US", { weekday: "short" });
}

function getLast7Days() {
  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 6; i >= 0; i -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    days.push(formatDateInput(date));
  }

  return days;
}
