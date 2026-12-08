/* Glaze 新标签页 —— 搜索与快捷入口 */

const SEARCH_URL = "https://www.bing.com/search?q=";
const KEY_SHORTCUTS = "glaze.shortcuts";
const MAX_SHORTCUTS = 14; // 7 列 × 2 行

const DEFAULT_SHORTCUTS = [
  { name: "智慧珞珈", url: "https://zhlj.whu.edu.cn" },
  { name: "希冀", url: "https://course.educg.net" },
  { name: "GitHub", url: "https://github.com" },
  { name: "DeepSeek", url: "https://chat.deepseek.com" },
  { name: "ChatGPT", url: "https://chatgpt.com" },
  { name: "AutoDL", url: "https://www.autodl.com" },
  { name: "CivitAI", url: "https://civitai.com" },
  { name: "bilibili", url: "https://www.bilibili.com" },
  { name: "抖音", url: "https://www.douyin.com" },
];

const el = {
  form: document.getElementById("searchForm"),
  input: document.getElementById("q"),
  shortcuts: document.getElementById("shortcuts"),
  menu: document.getElementById("tileMenu"),
  editor: document.getElementById("editor"),
  editorForm: document.getElementById("editorForm"),
  editorTitle: document.getElementById("editorTitle"),
  editName: document.getElementById("editName"),
  editUrl: document.getElementById("editUrl"),
  editError: document.getElementById("editError"),
  editCancel: document.getElementById("editCancel"),
  editSave: document.getElementById("editSave"),
};

const state = {
  shortcuts: [],
  editingId: null,
  menuId: null,
};

const hasChromeStorage = () =>
  typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;

const store = {
  async get(key, fallback) {
    if (hasChromeStorage()) {
      const got = await chrome.storage.local.get(key);
      return got && got[key] !== undefined ? got[key] : fallback;
    }
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  async set(key, value) {
    if (hasChromeStorage()) {
      await chrome.storage.local.set({ [key]: value });
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* 存储不可用时仅本次有效 */
    }
  },
};

/* ---------------- 图标 ---------------- */

const inExtension = () =>
  typeof chrome !== "undefined" && !!chrome.runtime && !!chrome.runtime.getURL;

function faviconSources(url) {
  if (inExtension()) {
    // size=32 配合 2 倍缩放，让 Chrome 返回 64px 的图，缩到 26px 后不发糊
    return [
      chrome.runtime.getURL("/_favicon/") +
        "?pageUrl=" +
        encodeURIComponent(url) +
        "&size=32&scaleFactor=2x",
    ];
  }
  // 直接用文件打开时的预览模式：不走第三方图标服务（国内不可达，会把页面卡住）
  try {
    const origin = new URL(url).origin;
    return [`${origin}/apple-touch-icon.png`, `${origin}/favicon.ico`];
  } catch {
    return [];
  }
}
function initialOf(name) {
  const first = Array.from((name || "?").trim())[0] || "?";
  return first.toUpperCase();
}

function colorOf(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 360;
  }
  return `hsl(${hash} 50% 48%)`;
}

function makeBadge(shortcut) {
  const badge = document.createElement("span");
  badge.className = "badge";
  badge.textContent = initialOf(shortcut.name);
  badge.style.backgroundColor = colorOf(shortcut.name + shortcut.url);
  return badge;
}

const pageLoaded = new Promise((resolve) => {
  if (document.readyState === "complete") resolve();
  else window.addEventListener("load", () => resolve(), { once: true });
});

// Chrome 图标库里可能只有 16/32px 的小图，放大就糊。
// 这类站点再向站点自己申请一次 apple-touch-icon（通常 180px），拿到就用它替换。
function maybeUpgradeIcon(img, shortcut, markUpgraded) {
  if (!img.complete || !img.naturalWidth) return;
  if (img.naturalWidth >= 96) return;

  let origin;
  try {
    origin = new URL(shortcut.url).origin;
  } catch {
    return;
  }

  const probe = new Image();
  probe.decoding = "async";
  const timer = setTimeout(() => {
    probe.onload = null;
    probe.onerror = null;
    probe.src = "";
  }, 2500);

  probe.onload = () => {
    clearTimeout(timer);
    if (probe.naturalWidth < 64) return;
    markUpgraded();
    img.src = probe.src;
  };
  probe.onerror = () => clearTimeout(timer);
  probe.src = `${origin}/apple-touch-icon.png`;
}

function paintIcon(icon, shortcut) {
  let badge = null;
  const showBadge = () => {
    if (badge) return;
    badge = makeBadge(shortcut);
    icon.prepend(badge);
  };

  // 扩展里图标来自 Chrome 本地缓存，很快，先不铺首字母，取不到再退
  const isExtension = inExtension();
  if (!isExtension) showBadge();

  const sources = faviconSources(shortcut.url);
  if (!sources.length) {
    showBadge();
    return;
  }

  const img = document.createElement("img");
  img.alt = "";
  img.decoding = "async";
  let index = 0;
  let upgraded = false;

  const tryNext = () => {
    if (index >= sources.length) {
      img.remove();
      showBadge();
      return;
    }
    img.src = sources[index];
    index += 1;
  };

  img.addEventListener("load", () => {
    if (badge) {
      badge.remove();
      badge = null;
    }
    if (isExtension) {
      pageLoaded.then(() =>
        setTimeout(() => {
          maybeUpgradeIcon(img, shortcut, () => {
            upgraded = true;
          });
        }, 150),
      );
    }
  });

  img.addEventListener("error", () => {
    if (upgraded) return;
    tryNext();
  });

  const start = () => {
    if (!icon.isConnected) return;
    icon.append(img);
    tryNext();
    // 预览模式下别让图标请求拖住页面，超时就退回首字母
    setTimeout(() => {
      if (img.isConnected && (!img.complete || img.naturalWidth === 0)) {
        img.remove();
        showBadge();
      }
    }, 4000);
  };

  if (isExtension) {
    icon.append(img);
    tryNext();
  } else if (document.readyState === "complete") {
    setTimeout(start, 0);
  } else {
    window.addEventListener("load", () => setTimeout(start, 0), { once: true });
  }
}
/* ---------------- 渲染 ---------------- */

function buildTile(shortcut) {
  const tile = document.createElement("a");
  tile.className = "tile";
  tile.href = shortcut.url;
  tile.title = shortcut.name;
  tile.dataset.id = shortcut.id;

  const icon = document.createElement("span");
  icon.className = "tile-icon";
  paintIcon(icon, shortcut);

  const label = document.createElement("span");
  label.className = "tile-label";
  label.textContent = shortcut.name;

  const more = document.createElement("button");
  more.type = "button";
  more.className = "tile-more";
  more.setAttribute("aria-label", `管理 ${shortcut.name}`);
  more.innerHTML =
    '<svg viewBox="0 0 24 24" width="16" height="16"><circle cx="12" cy="5.4" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="18.6" r="1.6" fill="currentColor"/></svg>';
  more.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    showMenu(shortcut.id, more);
  });

  tile.append(icon, label, more);
  return tile;
}

function buildAddTile() {
  const tile = document.createElement("button");
  tile.type = "button";
  tile.className = "tile tile-add";
  tile.innerHTML =
    '<span class="tile-icon"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></span>' +
    '<span class="tile-label">添加快捷方式</span>';
  tile.addEventListener("click", () => openEditor(null));
  return tile;
}

function render() {
  const frag = document.createDocumentFragment();
  state.shortcuts.forEach((shortcut) => frag.append(buildTile(shortcut)));
  if (state.shortcuts.length < MAX_SHORTCUTS) {
    frag.append(buildAddTile());
  }
  el.shortcuts.replaceChildren(frag);
}

/* ---------------- 悬浮菜单 ---------------- */

function showMenu(id, anchor) {
  state.menuId = id;
  el.menu.hidden = false;
  const box = anchor.getBoundingClientRect();
  const width = el.menu.offsetWidth;
  const height = el.menu.offsetHeight;
  const left = Math.max(8, Math.min(box.right - width + 12, window.innerWidth - width - 8));
  let top = box.bottom + 4;
  if (top + height > window.innerHeight - 8) top = box.top - height - 4;
  el.menu.style.left = `${left}px`;
  el.menu.style.top = `${Math.max(8, top)}px`;
}

function hideMenu() {
  el.menu.hidden = true;
  state.menuId = null;
}

el.menu.addEventListener("click", (event) => {
  const act = event.target.closest("button")?.dataset.act;
  if (!act || !state.menuId) return;
  const id = state.menuId;
  hideMenu();
  if (act === "edit") {
    const target = state.shortcuts.find((item) => item.id === id);
    if (target) openEditor(target);
  }
  if (act === "remove") {
    state.shortcuts = state.shortcuts.filter((item) => item.id !== id);
    store.set(KEY_SHORTCUTS, state.shortcuts);
    render();
  }
});

document.addEventListener(
  "click",
  (event) => {
    if (el.menu.hidden) return;
    if (el.menu.contains(event.target)) return;
    if (event.target.closest(".tile-more")) return;
    hideMenu();
  },
  true,
);

document.addEventListener("scroll", hideMenu, true);
window.addEventListener("resize", hideMenu);

/* ---------------- 添加 / 编辑弹窗 ---------------- */

function openEditor(shortcut) {
  state.editingId = shortcut ? shortcut.id : null;
  el.editorTitle.textContent = shortcut ? "编辑快捷方式" : "添加快捷方式";
  el.editName.value = shortcut ? shortcut.name : "";
  el.editUrl.value = shortcut ? shortcut.url : "";
  el.editError.hidden = true;
  el.editor.showModal();
  el.editName.focus();
  el.editName.select();
}

function normalizeUrl(raw) {
  const text = raw.trim();
  if (!text) return null;
  const withScheme = /^(https?:\/\/|file:\/\/)/i.test(text) ? text : `https://${text}`;
  try {
    const parsed = new URL(withScheme);
    if (!parsed.hostname) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

el.editorForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = el.editName.value.trim();
  const url = normalizeUrl(el.editUrl.value);
  if (!url) {
    el.editError.hidden = false;
    el.editUrl.focus();
    return;
  }
  const finalName = name || new URL(url).hostname.replace(/^www\./, "");

  if (state.editingId) {
    const target = state.shortcuts.find((item) => item.id === state.editingId);
    if (target) {
      target.name = finalName;
      target.url = url;
    }
  } else {
    state.shortcuts.push({ id: crypto.randomUUID(), name: finalName, url });
  }

  await store.set(KEY_SHORTCUTS, state.shortcuts);
  state.editingId = null;
  el.editor.close();
  render();
});

el.editCancel.addEventListener("click", () => {
  state.editingId = null;
  el.editor.close();
});

el.editor.addEventListener("close", () => {
  state.editingId = null;
});

/* ---------------- 长按拖动排序 ---------------- */

const LONG_PRESS_MS = 420;
const MOVE_TOLERANCE = 8;

let drag = null;
let suppressClick = false;

function cancelDrag() {
  if (!drag) return;
  clearTimeout(drag.timer);
  if (drag.active) {
    drag.tile.classList.remove("dragging");
    document.body.classList.remove("is-dragging");
    try {
      drag.tile.releasePointerCapture(drag.pointerId);
    } catch {
      /* 指针已释放 */
    }
  }
  drag = null;
}

el.shortcuts.addEventListener(
  "click",
  (event) => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
  },
  true,
);

el.shortcuts.addEventListener("dragstart", (event) => event.preventDefault());

el.shortcuts.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  const tile = event.target.closest(".tile");
  if (!tile || tile.classList.contains("tile-add")) return;
  if (event.target.closest(".tile-more")) return;
  if (drag) return;

  drag = {
    tile,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    active: false,
    timer: 0,
  };

  drag.timer = setTimeout(() => {
    if (!drag) return;
    drag.active = true;
    suppressClick = true;
    drag.tile.classList.add("dragging");
    document.body.classList.add("is-dragging");
    hideMenu();
    try {
      drag.tile.setPointerCapture(drag.pointerId);
    } catch {
      /* 部分环境不支持捕获，靠窗口事件兜底 */
    }
  }, LONG_PRESS_MS);
});

window.addEventListener(
  "pointermove",
  (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;

    if (!drag.active) {
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (Math.hypot(dx, dy) > MOVE_TOLERANCE) cancelDrag();
      return;
    }

    event.preventDefault();
    moveDragged(event.clientX, event.clientY);
  },
  { passive: false },
);

function moveDragged(x, y) {
  if (!drag) return;
  const tile = drag.tile;
  const addTile = el.shortcuts.querySelector(".tile-add");
  const siblings = Array.from(el.shortcuts.children).filter(
    (node) => node.classList.contains("tile") && node !== tile && node !== addTile,
  );

  let before = null;
  for (const node of siblings) {
    const rect = node.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    if (y < cy - rect.height / 4 || (Math.abs(y - cy) <= rect.height / 4 && x < cx)) {
      before = node;
      break;
    }
  }

  if (before) {
    el.shortcuts.insertBefore(tile, before);
  } else if (addTile) {
    el.shortcuts.insertBefore(tile, addTile);
  } else {
    el.shortcuts.append(tile);
  }
}

function commitOrder() {
  const ids = Array.from(el.shortcuts.querySelectorAll(".tile[data-id]")).map(
    (node) => node.dataset.id,
  );
  const byId = new Map(state.shortcuts.map((item) => [item.id, item]));
  const next = ids.map((id) => byId.get(id)).filter(Boolean);
  if (!next.length) return;
  state.shortcuts = next;
  store.set(KEY_SHORTCUTS, state.shortcuts);
}

function endDrag(commit) {
  if (!drag) return;
  clearTimeout(drag.timer);
  const active = drag.active;
  const tile = drag.tile;
  const pointerId = drag.pointerId;
  drag = null;

  if (active) {
    tile.classList.remove("dragging");
    document.body.classList.remove("is-dragging");
    try {
      tile.releasePointerCapture(pointerId);
    } catch {
      /* 忽略 */
    }
    if (commit) commitOrder();
  }

  if (suppressClick) {
    setTimeout(() => {
      suppressClick = false;
    }, 400);
  }
}

window.addEventListener("pointerup", () => endDrag(true));
window.addEventListener("pointercancel", () => endDrag(true));
/* ---------------- 搜索 ---------------- */

function looksLikeHost(text) {
  if (/\s/.test(text)) return false;
  if (/^localhost(:\d+)?(\/.*)?$/i.test(text)) return true;
  return /^[^\s/?#.]+\.[^\s/?#]+(:\d+)?([/?#].*)?$/.test(text);
}

function navigate(raw) {
  const text = raw.trim();
  if (!text) return;
  let target;
  if (/^(https?:\/\/|file:\/\/)/i.test(text)) {
    target = text;
  } else if (looksLikeHost(text)) {
    target = `https://${text}`;
  } else {
    target = SEARCH_URL + encodeURIComponent(text);
  }
  window.location.href = target;
}

el.form.addEventListener("submit", (event) => {
  event.preventDefault();
  navigate(el.input.value);
});

document.addEventListener("keydown", (event) => {
  if (el.editor.open) return;

  if (event.key === "Escape") {
    hideMenu();
    if (document.activeElement === el.input) {
      if (el.input.value) {
        event.preventDefault();
        el.input.value = "";
      } else {
        el.input.blur();
      }
    }
    return;
  }

  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
  if (document.activeElement === el.input) return;
  if (event.key.length !== 1 || event.key === " ") return;

  event.preventDefault();
  el.input.focus();
  el.input.value += event.key;
});

/* ---------------- 启动 ---------------- */

(async function init() {
  let saved = await store.get(KEY_SHORTCUTS, null);
  if (!Array.isArray(saved)) {
    saved = DEFAULT_SHORTCUTS.map((item) => ({
      id: crypto.randomUUID(),
      name: item.name,
      url: item.url,
    }));
    store.set(KEY_SHORTCUTS, saved);
  }
  state.shortcuts = saved;
  render();
})();
