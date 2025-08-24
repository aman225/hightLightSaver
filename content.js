(() => {
  const STORAGE_KEY = "highlights";

  let bubbleHost = null;     
  let currentRect = null;   
  let visible = false;       

  const debounce = (fn, delay = 100) => {
    let t = null;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), delay);
    };
  };

  function createBubble() {
    if (bubbleHost) return bubbleHost;

    bubbleHost = document.createElement("div");
    bubbleHost.style.position = "absolute";
    bubbleHost.style.zIndex = "2147483647";
    bubbleHost.style.left = "0px";
    bubbleHost.style.top = "0px";
    bubbleHost.style.pointerEvents = "auto";

    const shadow = bubbleHost.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
      .bubble {
        font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif;
        font-size: 12px;
        color: #111;
        background: #fff;
        border: 1px solid rgba(0,0,0,0.15);
        border-radius: 10px;
        box-shadow: 0 6px 18px rgba(0,0,0,0.12);
        padding: 8px 10px;
        display: flex;
        align-items: center;
        gap: 8px;
        user-select: none;
      }
      .title {
        font-weight: 600;
        white-space: nowrap;
      }
      .btn {
        border: 1px solid rgba(0,0,0,0.15);
        background: #f8f8f8;
        border-radius: 8px;
        padding: 4px 8px;
        cursor: pointer;
      }
      .btn:hover { filter: brightness(0.97); }
      .btn.primary {
        background: #111;
        color: #fff;
        border-color: #111;
      }
.btn.secondary {
  background: #f8f8f8;  
  color: #000;          
  border-color: rgba(0,0,0,0.15);
}
.btn.secondary:hover {
  background: #eaeaea;   
      .saved {
        font-weight: 600;
        color: #0a7;
      }
    `;

    const wrap = document.createElement("div");
    wrap.className = "bubble";
    wrap.innerHTML = `
      <span class="title">Save highlight?</span>
      <button class="btn primary" id="save">Save</button>
      <button class="btn secondary" id="cancel">Cancel</button>
    `;

    shadow.append(style, wrap);
    document.documentElement.appendChild(bubbleHost);

    shadow.getElementById("save").addEventListener("click", onSaveClicked);
    shadow.getElementById("cancel").addEventListener("click", hideBubble);

    return bubbleHost;
  }

  function positionBubble(rect) {
    if (!bubbleHost || !rect) return;
    if (!bubbleHost.isConnected) document.documentElement.appendChild(bubbleHost);

    requestAnimationFrame(() => {
      const bubbleWidth = bubbleHost.offsetWidth || 160;
      const pageX = window.scrollX || window.pageXOffset;
      const pageY = window.scrollY || window.pageYOffset;

      const top = pageY + rect.bottom + 6; // 6px below selection
      const left = pageX + (rect.left + rect.right) / 2 - bubbleWidth / 2;

      bubbleHost.style.top = `${Math.max(0, top)}px`;
      bubbleHost.style.left = `${Math.max(0, left)}px`;
    });
  }

  function hideBubble() {
    if (!bubbleHost) return;
    bubbleHost.style.display = "none";
    visible = false;
    currentRect = null;
  }

  function showBubble(rect) {
    createBubble();
    bubbleHost.style.display = "block";
    visible = true;
    currentRect = rect;
    positionBubble(rect);
  }

  function getSelectionData() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return null;
    const text = (sel.toString() || "").trim();
    if (!text) return null;

    let range;
    try {
      range = sel.getRangeAt(0);
    } catch {
      return null;
    }
    const rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) return null;

    return { text, rect };
  }

  async function onSaveClicked() {
    const data = getSelectionData();
    if (!data) return hideBubble();

    const { text } = data;
    const item = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      text,
      url: location.href,
      title: document.title || "",
      timestamp: new Date().toISOString()
    };

    try {
      const existing = await chrome.storage.local.get({ [STORAGE_KEY]: [] });
      const updated = [item, ...existing[STORAGE_KEY]];
      await chrome.storage.local.set({ [STORAGE_KEY]: updated });

      const shadow = bubbleHost.shadowRoot;
      const titleEl = shadow.querySelector(".title");
      titleEl.textContent = "Saved!";
      titleEl.classList.add("saved");

      setTimeout(() => {
        hideBubble();
        titleEl.textContent = "Save highlight?";
        titleEl.classList.remove("saved");
        const sel = window.getSelection();
        if (sel && sel.removeAllRanges) sel.removeAllRanges();
      }, 600);
    } catch (e) {
      console.warn("Highlight save failed:", e);
      hideBubble();
    }
  }

  const onSelectionChange = debounce(() => {
    const data = getSelectionData();
    if (!data) return hideBubble();
    showBubble(data.rect);
  }, 80);

  document.addEventListener("mouseup", onSelectionChange, true);
  document.addEventListener("keyup", onSelectionChange, true);
  document.addEventListener("selectionchange", onSelectionChange, true);

  window.addEventListener("scroll", () => visible && hideBubble(), { passive: true });
  document.addEventListener("mousedown", (evt) => {
    if (!visible || !bubbleHost) return;
    if (bubbleHost.contains(evt.target)) return;
    hideBubble();
  }, true);
})();
