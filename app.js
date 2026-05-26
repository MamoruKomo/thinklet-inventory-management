const STORAGE_KEY = "thinklet-inventory-management-state-v1";

const statusLabels = {
  pending: "未処理",
  approved: "承認済み",
  ordered: "発注済み",
  completed: "完了",
  rejected: "却下",
};

const initialInventory = [
  {
    code: "A4_PAPER",
    name: "A4コピー用紙",
    category: "事務用品",
    shelf: "プリンター横",
    stock: 2,
    threshold: 4,
    unit: "冊",
  },
  {
    code: "NITRILE_GLOVE_M",
    name: "ニトリル手袋 M",
    category: "実験消耗品",
    shelf: "実験台下の消耗品棚",
    stock: 1,
    threshold: 3,
    unit: "箱",
  },
  {
    code: "ETHANOL_WIPES",
    name: "アルコールシート",
    category: "衛生用品",
    shelf: "入口横の衛生用品棚",
    stock: 5,
    threshold: 4,
    unit: "個",
  },
  {
    code: "BATTERY_AA",
    name: "単三電池",
    category: "備品",
    shelf: "共用工具棚",
    stock: 6,
    threshold: 8,
    unit: "本",
  },
  {
    code: "PIPETTE_TIPS_200",
    name: "ピペットチップ 200uL",
    category: "実験消耗品",
    shelf: "試薬棚上段",
    stock: 2,
    threshold: 2,
    unit: "ラック",
  },
];

const initialRequests = [
  {
    id: crypto.randomUUID(),
    code: "A4_PAPER",
    quantity: 1,
    urgent: false,
    status: "pending",
    requestedAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
    requester: "THINKLET-01",
    location: "プリンター横",
    note: "棚の残りが少ないため補充",
  },
  {
    id: crypto.randomUUID(),
    code: "NITRILE_GLOVE_M",
    quantity: 2,
    urgent: true,
    status: "approved",
    requestedAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    requester: "THINKLET-02",
    location: "実験台A",
    note: "本日中に使用予定",
  },
];

let state = loadState();
importInventoryCheckFromUrl();

const elements = {
  inventoryList: document.querySelector("#inventoryList"),
  requestList: document.querySelector("#requestList"),
  checkList: document.querySelector("#checkList"),
  inventoryTemplate: document.querySelector("#inventoryTemplate"),
  requestTemplate: document.querySelector("#requestTemplate"),
  checkTemplate: document.querySelector("#checkTemplate"),
  searchInput: document.querySelector("#searchInput"),
  statusFilter: document.querySelector("#statusFilter"),
  seedRequestButton: document.querySelector("#seedRequestButton"),
  exportButton: document.querySelector("#exportButton"),
  resetButton: document.querySelector("#resetButton"),
  pendingCount: document.querySelector("#pendingCount"),
  urgentCount: document.querySelector("#urgentCount"),
  lowStockCount: document.querySelector("#lowStockCount"),
  orderedCount: document.querySelector("#orderedCount"),
  checkCount: document.querySelector("#checkCount"),
};

elements.searchInput.addEventListener("input", render);
elements.statusFilter.addEventListener("change", render);
elements.seedRequestButton.addEventListener("click", addDemoRequest);
elements.exportButton.addEventListener("click", exportCsv);
elements.resetButton.addEventListener("click", resetState);

render();

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    return {
      inventory: initialInventory,
      requests: initialRequests,
      inventoryChecks: [],
    };
  }

  try {
    const parsed = JSON.parse(saved);
    return {
      inventory: parsed.inventory ?? initialInventory,
      requests: parsed.requests ?? initialRequests,
      inventoryChecks: parsed.inventoryChecks ?? [],
    };
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return {
      inventory: initialInventory,
      requests: initialRequests,
      inventoryChecks: [],
    };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function render() {
  renderMetrics();
  renderInventory();
  renderInventoryChecks();
  renderRequests();
  saveState();
}

function renderMetrics() {
  elements.pendingCount.textContent = state.requests.filter((request) => request.status === "pending").length;
  elements.urgentCount.textContent = state.requests.filter(
    (request) => request.urgent && !["completed", "rejected"].includes(request.status),
  ).length;
  elements.lowStockCount.textContent = state.inventory.filter((item) => item.stock <= item.threshold).length;
  elements.orderedCount.textContent = state.requests.filter((request) => request.status === "ordered").length;
  elements.checkCount.textContent = state.inventoryChecks.length;
}

function renderInventory() {
  const query = elements.searchInput.value.trim().toLowerCase();
  const items = state.inventory.filter((item) => {
    const haystack = `${item.code} ${item.name} ${item.category} ${item.shelf}`.toLowerCase();
    return haystack.includes(query);
  });

  elements.inventoryList.replaceChildren();
  if (items.length === 0) {
    elements.inventoryList.append(emptyMessage("該当する備品がありません"));
    return;
  }

  for (const item of items) {
    const node = elements.inventoryTemplate.content.cloneNode(true);
    const article = node.querySelector(".inventory-item");
    const title = node.querySelector("h3");
    const meta = node.querySelector(".meta");
    const qr = node.querySelector(".qr");
    const pill = node.querySelector(".status-pill");
    const stock = node.querySelector(".stock-control strong");

    title.textContent = item.name;
    meta.textContent = `${item.category} / ${item.shelf} / 最低在庫 ${item.threshold}${item.unit}`;
    qr.textContent = `QR: SUPPLY:${item.code}`;
    stock.textContent = `${item.stock}${item.unit}`;

    const low = item.stock <= item.threshold;
    pill.textContent = low ? "在庫不足" : "通常";
    pill.classList.toggle("low", low);

    article.querySelector("[data-action='decrement']").addEventListener("click", () => adjustStock(item.code, -1));
    article.querySelector("[data-action='increment']").addEventListener("click", () => adjustStock(item.code, 1));

    elements.inventoryList.append(node);
  }
}

function renderRequests() {
  const filter = elements.statusFilter.value;
  const requests = state.requests
    .filter((request) => filter === "all" || request.status === filter)
    .sort((a, b) => new Date(b.requestedAt) - new Date(a.requestedAt));

  elements.requestList.replaceChildren();
  if (requests.length === 0) {
    elements.requestList.append(emptyMessage("表示する補充依頼がありません"));
    return;
  }

  for (const request of requests) {
    const item = findInventory(request.code);
    const node = elements.requestTemplate.content.cloneNode(true);
    const article = node.querySelector(".request-item");
    const title = node.querySelector("h3");
    const meta = node.querySelector(".meta");
    const note = node.querySelector(".note");
    const pill = node.querySelector(".status-pill");

    title.textContent = `${item?.name ?? request.code} x${request.quantity}`;
    meta.textContent = `${request.requester} / ${formatDate(request.requestedAt)} / ${request.location}`;
    note.textContent = request.note;
    pill.textContent = request.urgent ? `緊急 / ${statusLabels[request.status]}` : statusLabels[request.status];
    pill.className = `status-pill ${request.urgent ? "urgent" : request.status}`;

    article.querySelectorAll("[data-status]").forEach((button) => {
      button.disabled = request.status === button.dataset.status;
      button.addEventListener("click", () => updateRequestStatus(request.id, button.dataset.status));
    });

    elements.requestList.append(node);
  }
}

function renderInventoryChecks() {
  const checks = [...state.inventoryChecks]
    .sort((a, b) => new Date(b.checkedAt) - new Date(a.checkedAt))
    .slice(0, 6);

  elements.checkList.replaceChildren();
  if (checks.length === 0) {
    elements.checkList.append(emptyMessage("まだ在庫点検結果はありません"));
    return;
  }

  for (const check of checks) {
    const item = findInventory(check.code);
    const node = elements.checkTemplate.content.cloneNode(true);
    const title = node.querySelector("h3");
    const meta = node.querySelector(".meta");
    const note = node.querySelector(".note");

    title.textContent = `${item?.name ?? check.name ?? check.code}: ${check.observedCount}${item?.unit ?? "個"}`;
    meta.textContent = `${formatDate(check.checkedAt)} / ${check.shelfHint ?? item?.shelf ?? "場所未設定"} / ${check.source ?? "THINKLET"}`;
    note.textContent = check.visualLabel
      ? `カメラ確認: ${check.visualLabel} ${Math.round((check.visualConfidence ?? 0) * 100)}%`
      : "カメラ確認: ラベルなし";

    elements.checkList.append(node);
  }
}

function adjustStock(code, delta) {
  state.inventory = state.inventory.map((item) => {
    if (item.code !== code) {
      return item;
    }
    return {
      ...item,
      stock: Math.max(0, item.stock + delta),
    };
  });
  render();
}

function updateRequestStatus(id, status) {
  state.requests = state.requests.map((request) => {
    if (request.id !== id) {
      return request;
    }
    return {
      ...request,
      status,
    };
  });
  render();
}

function addDemoRequest() {
  const lowStockItems = state.inventory.filter((item) => item.stock <= item.threshold);
  const candidates = lowStockItems.length > 0 ? lowStockItems : state.inventory;
  const item = candidates[Math.floor(Math.random() * candidates.length)];

  state.requests.unshift({
    id: crypto.randomUUID(),
    code: item.code,
    quantity: 1,
    urgent: item.stock === 0,
    status: "pending",
    requestedAt: new Date().toISOString(),
    requester: "THINKLET-DEMO",
    location: item.shelf,
    note: "THINKLETから登録された補充依頼",
  });

  render();
}

function importInventoryCheckFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const rawPayload = params.get("inventoryCheck");
  if (!rawPayload) {
    return;
  }

  try {
    const payload = JSON.parse(rawPayload);
    applyInventoryCheckPayload(payload);
    params.delete("inventoryCheck");
    const nextQuery = params.toString();
    const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${window.location.hash}`;
    window.history.replaceState({}, "", nextUrl);
  } catch (error) {
    console.warn("Failed to import inventory check payload", error);
  }
}

function applyInventoryCheckPayload(payload) {
  if (payload?.type !== "inventory_check" || !payload.code || !Number.isFinite(Number(payload.observedCount))) {
    throw new Error("Invalid inventory check payload");
  }

  const observedCount = Math.max(0, Number(payload.observedCount));
  const checkedAt = payload.checkedAtMs ? new Date(Number(payload.checkedAtMs)).toISOString() : new Date().toISOString();

  ensureInventoryItem(payload, observedCount);
  state.inventory = state.inventory.map((item) => {
    if (item.code !== payload.code) {
      return item;
    }
    return {
      ...item,
      stock: observedCount,
    };
  });

  state.inventoryChecks.unshift({
    id: crypto.randomUUID(),
    code: payload.code,
    name: payload.name,
    category: payload.category,
    shelfHint: payload.shelfHint,
    observedCount,
    visualLabel: payload.visualLabel,
    visualConfidence: payload.visualConfidence,
    latitude: payload.latitude,
    longitude: payload.longitude,
    source: payload.source ?? "THINKLET",
    checkedAt,
  });

  const item = findInventory(payload.code);
  if (item && observedCount <= item.threshold) {
    addAutoReplenishmentRequest(item, observedCount, checkedAt);
  }
}

function ensureInventoryItem(payload, observedCount) {
  if (findInventory(payload.code)) {
    return;
  }

  state.inventory.push({
    code: payload.code,
    name: payload.name ?? payload.code,
    category: payload.category ?? "未登録備品",
    shelf: payload.shelfHint ?? "転送元で確認",
    stock: observedCount,
    threshold: 1,
    unit: "個",
  });
}

function addAutoReplenishmentRequest(item, observedCount, checkedAt) {
  const alreadyPending = state.requests.some(
    (request) => request.code === item.code && ["pending", "approved", "ordered"].includes(request.status),
  );
  if (alreadyPending) {
    return;
  }

  state.requests.unshift({
    id: crypto.randomUUID(),
    code: item.code,
    quantity: Math.max(1, item.threshold - observedCount + 1),
    urgent: observedCount === 0,
    status: "pending",
    requestedAt: checkedAt,
    requester: "THINKLET-CHECK",
    location: item.shelf,
    note: `在庫点検で${observedCount}${item.unit}を確認。最低在庫 ${item.threshold}${item.unit}を下回りました。`,
  });
}

function exportCsv() {
  const header = ["id", "code", "name", "quantity", "urgent", "status", "requestedAt", "requester", "location", "note"];
  const rows = state.requests.map((request) => {
    const item = findInventory(request.code);
    return [
      request.id,
      request.code,
      item?.name ?? "",
      request.quantity,
      request.urgent,
      statusLabels[request.status],
      request.requestedAt,
      request.requester,
      request.location,
      request.note,
    ];
  });

  const csv = [header, ...rows]
    .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `thinklet-replenishment-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function resetState() {
  state = {
    inventory: structuredClone(initialInventory),
    requests: structuredClone(initialRequests),
    inventoryChecks: [],
  };
  render();
}

function findInventory(code) {
  return state.inventory.find((item) => item.code === code);
}

function emptyMessage(message) {
  const element = document.createElement("p");
  element.className = "empty";
  element.textContent = message;
  return element;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("ja-JP", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
