const STORAGE_KEY = "halol-qarz-v1";

const seed = {
  persons: [
    { id: "p1", name: "Afzal Aka", phone: "+998 90 123 45 67" },
    { id: "p2", name: "Sarvar Aka", phone: "+998 93 456 78 90" },
    { id: "p3", name: "Dilshodjon", phone: "+998 97 111 22 33" },
  ],
  debts: [
    { id: "d1", personId: "p1", type: "receivable", amount: 1200000, note: "Oilaviy yordam", date: "2026-12-02" },
    { id: "d2", personId: "p2", type: "payable", amount: 850000, note: "Transport xarajati", date: "2026-11-28" },
    { id: "d3", personId: "p3", type: "receivable", amount: 450000, note: "Ish uchun", date: "2026-11-21" },
  ],
  payments: [],
};

let data = loadData();

function loadData() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const parsed = stored ? JSON.parse(stored) : structuredClone(seed);
    if (!Array.isArray(parsed.payments)) parsed.payments = [];
    return parsed;
  } catch {
    return structuredClone(seed);
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function formatMoney(amount) {
  return new Intl.NumberFormat("uz-UZ").format(amount);
}

function initials(name) {
  return name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function personById(id) {
  return data.persons.find((person) => person.id === id);
}

function formatDate(date) {
  return new Intl.DateTimeFormat("uz-UZ", { day: "2-digit", month: "short", year: "numeric" })
    .format(new Date(`${date}T12:00:00`));
}

function totals() {
  const result = data.debts.reduce((totals, debt) => {
    totals[debt.type] += Number(debt.amount);
    return totals;
  }, { receivable: 0, payable: 0 });
  data.payments.forEach((payment) => {
    result[payment.type] -= Number(payment.amount);
  });
  result.receivable = Math.max(0, result.receivable);
  result.payable = Math.max(0, result.payable);
  return result;
}

function balanceFor(personId, type) {
  const debtTotal = data.debts
    .filter((debt) => debt.personId === personId && debt.type === type)
    .reduce((sum, debt) => sum + Number(debt.amount), 0);
  const paymentTotal = (data.payments || [])
    .filter((payment) => payment.personId === personId && payment.type === type)
    .reduce((sum, payment) => sum + Number(payment.amount), 0);
  return Math.max(0, debtTotal - paymentTotal);
}

function render() {
  const sum = totals();
  document.getElementById("receivableTotal").innerHTML = `${formatMoney(sum.receivable)} <small>UZS</small>`;
  document.getElementById("payableTotal").innerHTML = `${formatMoney(sum.payable)} <small>UZS</small>`;
  document.getElementById("personCount").innerHTML = `${data.persons.length} <small>ta</small>`;

  document.getElementById("miniAvatars").innerHTML = data.persons.slice(0, 4).map((person) =>
    `<span class="mini-avatar">${initials(person.name)}</span>`
  ).join("");

  renderRecent();
  renderTable();
  renderPersons();
  renderPersonOptions();
  renderQr();
}

function renderRecent() {
  const entries = [
    ...data.debts.map((debt) => ({ ...debt, kind: "debt" })),
    ...(data.payments || []).map((payment) => ({ ...payment, kind: "payment", note: "To‘lov amalga oshirildi" })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);

  document.getElementById("recentDebts").innerHTML = entries.length ? entries.map((entry) => {
    const person = personById(entry.personId);
    const isPayment = entry.kind === "payment";
    const label = isPayment
      ? "To‘lov"
      : entry.type === "receivable" ? "Mendan qarzdor" : "Men qarzdorman";
    const labelClass = isPayment ? "type-receivable" : `type-${entry.type}`;
    return `
      <div class="debt-row">
        <div class="person-avatar">${initials(person?.name || "?")}</div>
        <div class="debt-person">
          <strong>${escapeHtml(person?.name || "Noma'lum")}</strong>
          <span>${escapeHtml(entry.note || "Izoh yo'q")} · ${formatDate(entry.date)}</span>
        </div>
        <div class="debt-amount">
          <strong>${isPayment ? "− " : ""}${formatMoney(entry.amount)} UZS</strong>
          <span class="${labelClass}">${label}</span>
        </div>
      </div>`;
  }).join("") : `<div class="empty-state">Hozircha qarzlar yo'q</div>`;
}

function filteredDebts() {
  const search = document.getElementById("debtSearch").value.trim().toLowerCase();
  const filter = document.getElementById("debtFilter").value;
  return [...data.debts]
    .filter((debt) => filter === "all" || debt.type === filter)
    .filter((debt) => {
      const person = personById(debt.personId);
      return `${person?.name || ""} ${debt.note || ""}`.toLowerCase().includes(search);
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function renderTable() {
  const debts = filteredDebts();
  document.getElementById("debtCount").textContent = `${debts.length} ta`;
  document.getElementById("debtTable").innerHTML = debts.length ? debts.map((debt) => {
    const person = personById(debt.personId);
    const remaining = balanceFor(debt.personId, debt.type);
    return `
      <tr>
        <td><div class="table-person"><div class="person-avatar">${initials(person?.name || "?")}</div><strong>${escapeHtml(person?.name || "Noma'lum")}</strong></div></td>
        <td><span class="type-${debt.type}" style="padding:5px 8px;border-radius:20px;font-size:9px;font-weight:700">${debt.type === "receivable" ? "Mendan qarzdor" : "Men qarzdorman"}</span></td>
        <td class="amount-cell">${formatMoney(remaining)} UZS</td>
        <td>${escapeHtml(debt.note || "—")}</td>
        <td>${formatDate(debt.date)}</td>
        <td><button class="row-menu" type="button" data-delete-debt="${debt.id}" title="O'chirish">×</button></td>
      </tr>`;
  }).join("") : `<tr><td colspan="6" style="text-align:center;color:var(--muted)">Mos yozuvlar topilmadi</td></tr>`;
}

function renderPersons() {
  const search = document.getElementById("personSearch").value.trim().toLowerCase();
  const persons = data.persons.filter((person) => person.name.toLowerCase().includes(search));
  document.getElementById("personGrid").innerHTML = persons.length ? persons.map((person) => {
    const receivable = balanceFor(person.id, "receivable");
    const payable = balanceFor(person.id, "payable");
    return `
      <article class="person-card">
        <div class="person-card-head">
          <div class="person-avatar">${initials(person.name)}</div>
          <div class="person-card-info">
            <strong>${escapeHtml(person.name)}</strong>
            <span>${escapeHtml(person.phone || "Telefon ko'rsatilmagan")}</span>
          </div>
        </div>
        <div class="person-balances">
          <div class="balance-box"><span>U mendan qarzdor</span><strong>${formatMoney(receivable)} UZS</strong></div>
          <div class="balance-box"><span>Men qarzdorman</span><strong>${formatMoney(payable)} UZS</strong></div>
        </div>
      </article>`;
  }).join("") : `<div class="empty-state">Shaxslar topilmadi</div>`;
}

function renderPersonOptions() {
  const personOptions = document.getElementById("personOptions");
  personOptions.innerHTML = data.persons.map((person) =>
    `<option value="${escapeHtml(person.name)}"></option>`
  ).join("");
  const paymentSelect = document.getElementById("paymentPerson");
  if (paymentSelect) {
    paymentSelect.innerHTML = data.persons.map((person) =>
      `<option value="${person.id}">${escapeHtml(person.name)}</option>`
    ).join("");
  }
}

function renderQr() {
  const url = new URL(window.location.href);
  url.hash = "";
  document.getElementById("qrImage").src =
    `https://api.qrserver.com/v1/create-qr-code/?size=132x132&margin=4&data=${encodeURIComponent(url.href)}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  })[char]);
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function openModal(id) {
  document.getElementById(id).classList.add("open");
  document.getElementById(id).setAttribute("aria-hidden", "false");
}

function closeModals() {
  document.querySelectorAll(".modal-backdrop").forEach((modal) => {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  });
}

function switchView(view) {
  document.querySelectorAll(".view").forEach((item) => item.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));

  const viewElement = document.getElementById(`${view}View`);
  if (viewElement) viewElement.classList.add("active");
  const nav = document.querySelector(`[data-view="${view}"]`);
  if (nav) nav.classList.add("active");

  const titles = {
    dashboard: ["Umumiy ko'rinish", "Xayrli kun, Admin"],
    debts: ["Qarzlar", "Barcha qarzlar"],
    persons: ["Shaxslar", "Shaxslar ro'yxati"],
  };
  document.getElementById("pageEyebrow").textContent = titles[view][0];
  document.getElementById("pageTitle").textContent = titles[view][1];
  document.getElementById("sidebar").classList.remove("open");
}

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});

document.querySelectorAll("[data-view-target]").forEach((button) => {
  button.addEventListener("click", () => switchView(button.dataset.viewTarget));
});

document.getElementById("menuButton").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
});

document.getElementById("addDebtButton").addEventListener("click", () => {
  if (!data.persons.length) {
    openModal("personModal");
    showToast("Avval shaxs qo'shing");
    return;
  }
  document.getElementById("debtDate").value = new Date().toISOString().slice(0, 10);
  openModal("debtModal");
});

document.getElementById("addPaymentButton").addEventListener("click", () => {
  if (!data.persons.length) {
    openModal("personModal");
    showToast("Avval shaxs qo'shing");
    return;
  }
  document.getElementById("paymentDate").value = new Date().toISOString().slice(0, 10);
  openModal("paymentModal");
});

document.getElementById("addPersonButton").addEventListener("click", () => openModal("personModal"));

document.querySelectorAll("[data-close-modal]").forEach((button) => {
  button.addEventListener("click", closeModals);
});

document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closeModals();
  });
});

document.getElementById("personForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.getElementById("personName").value.trim();
  if (!name) return;
  data.persons.push({
    id: `p${Date.now()}`,
    name,
    phone: document.getElementById("personPhone").value.trim(),
  });
  saveData();
  render();
  event.target.reset();
  closeModals();
  showToast("Shaxs qo'shildi");
});

document.getElementById("debtForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const personName = document.getElementById("debtPerson").value.trim();
  if (!personName) return;
  let person = data.persons.find((item) => item.name.trim().toLowerCase() === personName.toLowerCase());
  const isNewPerson = !person;
  if (!person) {
    person = { id: `p${Date.now()}`, name: personName, phone: "" };
    data.persons.push(person);
  }
  data.debts.push({
    id: `d${Date.now()}`,
    personId: person.id,
    type: document.getElementById("debtType").value,
    amount: Number(document.getElementById("debtAmount").value),
    note: document.getElementById("debtNote").value.trim(),
    date: document.getElementById("debtDate").value,
  });
  saveData();
  render();
  event.target.reset();
  closeModals();
  showToast(isNewPerson ? "Yangi shaxs va qarz saqlandi" : "Qarz muvaffaqiyatli saqlandi");
});

document.getElementById("paymentForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const personId = document.getElementById("paymentPerson").value;
  const type = document.getElementById("paymentType").value;
  const amount = Number(document.getElementById("paymentAmount").value);
  const remaining = balanceFor(personId, type);

  if (!amount || amount <= 0) return;
  if (amount > remaining) {
    showToast(`Qoldiq faqat ${formatMoney(remaining)} UZS`);
    return;
  }

  data.payments.push({
    id: `m${Date.now()}`,
    personId,
    type,
    amount,
    date: document.getElementById("paymentDate").value,
  });
  saveData();
  render();
  event.target.reset();
  closeModals();
  showToast(`To‘lov saqlandi. Qoldiq: ${formatMoney(remaining - amount)} UZS`);
});

document.getElementById("debtTable").addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete-debt]");
  if (!button) return;
  data.debts = data.debts.filter((debt) => debt.id !== button.dataset.deleteDebt);
  saveData();
  render();
  showToast("Yozuv o'chirildi");
});

document.getElementById("debtSearch").addEventListener("input", renderTable);
document.getElementById("debtFilter").addEventListener("change", renderTable);
document.getElementById("personSearch").addEventListener("input", renderPersons);

document.getElementById("copyLinkButton").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    showToast("Havola nusxalandi");
  } catch {
    showToast("Havolani nusxalab bo'lmadi");
  }
});

document.getElementById("themeButton").addEventListener("click", () => {
  document.body.classList.toggle("dark");
});

document.querySelectorAll("[data-summary]").forEach((card) => {
  const openSummary = () => openSummaryModal(card.dataset.summary);
  card.addEventListener("click", openSummary);
  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openSummary();
    }
  });
});

function openSummaryModal(type) {
  const kicker = document.getElementById("summaryModalKicker");
  const title = document.getElementById("summaryModalTitle");
  const list = document.getElementById("summaryList");

  let rows = [];
  if (type === "persons") {
    kicker.textContent = "Jami shaxslar";
    title.textContent = "Shaxslar ro'yxati";
    rows = data.persons.map((person) => {
      const receivable = balanceFor(person.id, "receivable");
      const payable = balanceFor(person.id, "payable");
      const balance = receivable - payable;
      return { person, amount: balance, label: balance >= 0 ? "Umumiy balans" : "Umumiy qarz" };
    });
  } else {
    const receivable = type === "receivable";
    kicker.textContent = receivable ? "Mendan qarzdorlar" : "Men qarzdorman";
    title.textContent = receivable ? "Kimlar mendan qarzdor" : "Kimga men qarzdorman";
    rows = data.persons.map((person) => {
      const amount = balanceFor(person.id, type);
      return { person, amount, label: receivable ? "Mendan qarzdor" : "Men qarzdorman" };
    }).filter((row) => row.amount > 0);
  }

  list.innerHTML = rows.length ? rows.map(({ person, amount, label }) => `
    <div class="summary-person">
      <div class="person-avatar">${initials(person.name)}</div>
      <div class="summary-person-info">
        <strong>${escapeHtml(person.name)}</strong>
        <span>${escapeHtml(label)} · ${escapeHtml(person.phone || "Telefon yo'q")}</span>
      </div>
      <strong class="summary-amount">${formatMoney(amount)} UZS</strong>
    </div>
  `).join("") : `<div class="empty-state">Ma'lumot topilmadi</div>`;

  openModal("summaryModal");
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeModals();
});

render();
