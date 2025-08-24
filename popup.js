const STORAGE_KEY = "highlights";
const list = document.getElementById("list");
const clearAllBtn = document.getElementById("clearAll");

init();

async function init() {
  await render();

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[STORAGE_KEY]) {
      renderFrom(changes[STORAGE_KEY].newValue || []);
    }
  });

  clearAllBtn.addEventListener("click", async () => {
    if (confirm("Delete ALL saved highlights?")) {
      await chrome.storage.local.set({ [STORAGE_KEY]: [] });
    }
  });

  list.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const action = btn.dataset.action;
    const id = btn.dataset.id;
    const url = btn.dataset.url;

    if (action === "delete") {
      await deleteById(id);
    } else if (action === "open") {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  });
}

async function render() {
  const res = await chrome.storage.local.get({ [STORAGE_KEY]: [] });
  renderFrom(res[STORAGE_KEY]);
}

function renderFrom(items) {
  if (!Array.isArray(items) || items.length === 0) {
    list.innerHTML = emptyState();
    return;
  }
  list.innerHTML = items.map(cardHTML).join("");
}

function cardHTML(item) {
  const when = new Date(item.timestamp).toLocaleString();
  const u = safeURL(item.url);
  const host = u ? u.hostname : "";
  const title = escapeHTML(item.title || host || "Untitled page");

  return `
    <article class="card" data-id="${item.id}">
      <div class="text">
        “${escapeHTML(item.text)}”
        <div class="meta">
          <span title="${escapeHTML(item.url)}">${title}</span>
          <span>•</span>
          <span>${when}</span>
          ${host ? `<span>•</span><span>${escapeHTML(host)}</span>` : ""}
        </div>
      </div>
      <div class="actions">
        <button class="btn" data-action="open" data-url="${escapeAttr(item.url)}">Open</button>
        <button class="btn" data-action="delete" data-id="${escapeAttr(item.id)}">Delete</button>
      </div>
    </article>
  `;
}

function emptyState() {
  return `
    <div style="padding:14px;color:#666;font-size:13px;">
      No highlights yet. Select some text on a page and click <b>Save</b> in the little bubble.
    </div>
  `;
}

async function deleteById(id) {
  const res = await chrome.storage.local.get({ [STORAGE_KEY]: [] });
  const next = res[STORAGE_KEY].filter(x => x.id !== id);
  await chrome.storage.local.set({ [STORAGE_KEY]: next });
}

function escapeHTML(s = "") {
  return s.replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}
function escapeAttr(s = "") {
  return escapeHTML(s).replace(/`/g, "&#96;");
}
function safeURL(u) {
  try { return new URL(u); } catch { return null; }
}
