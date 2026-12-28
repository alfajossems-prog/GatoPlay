
/* === ENVÍO DE SUBTÍTULOS GATO CMS A PLAYERACTIVITY === */
function __gatoSendSub(titleHint) {
  try {
    if (!window.AndroidBridge || typeof window.AndroidBridge.setSubtitleUrl !== "function") return;
    let subUrl = "";
    const hint = String(titleHint || "").toLowerCase().trim();
    const list = (typeof catalogItems !== "undefined" && Array.isArray(catalogItems)) ? catalogItems : [];

    // 1) Buscar primero en currentActiveItem (película o episodio)
    const cur = (typeof currentActiveItem !== "undefined" && currentActiveItem) ? currentActiveItem : null;
    if (cur) {
      if (cur.type === "series" && Array.isArray(cur.seasons)) {
        for (const s of cur.seasons) {
          const sNum = s.season || s.season_number || 1;
          for (const e of (s.episodes || [])) {
            const eNum = e.episode || e.episode_number || 1;
            const tag = ("t" + sNum + " e" + eNum).toLowerCase();
            if (hint.includes(tag) && (e.subtitle || e.subUrl || e.subtitles)) {
              subUrl = e.subtitle || e.subUrl || (Array.isArray(e.subtitles) ? e.subtitles[0] : e.subtitles) || "";
              break;
            }
          }
          if (subUrl) break;
        }
      }
      if (!subUrl) subUrl = cur.subtitle || cur.subUrl || (Array.isArray(cur.subtitles) ? cur.subtitles[0] : cur.subtitles) || "";
    }

    // 2) Respaldo buscando por título en catalogItems
    if (!subUrl && hint) {
      const found = list.find(c => hint.includes(String(c.title || "").toLowerCase().trim()));
      if (found) subUrl = found.subtitle || found.subUrl || (Array.isArray(found.subtitles) ? found.subtitles[0] : found.subtitles) || "";
    }

    window.AndroidBridge.setSubtitleUrl(String(subUrl || "").trim());
  } catch (_) {}
}

const STORAGE_KEY = "gatoplay_catalog_db";
const GATO_MASTER_KEY_15 = "GP9482716350492";
const GATO_WEB_JSON_URL = "https://raw.githubusercontent.com/alfajossems-prog/GatoPlay/main/catalogo.json";
const GATO_DB_JSON_URL = "https://raw.githubusercontent.com/alfajossems-prog/gatoplay-db/main/catalogo.json";
const isAndroidApp = typeof window.AndroidBridge !== "undefined";

const ICO_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="none" style="flex-shrink:0;"><path d="M7.2 4.7a1.5 1.5 0 0 1 2.3-1.3l10.2 7.1a1.8 1.8 0 0 1 0 3L9.5 20.6a1.5 1.5 0 0 1-2.3-1.3V4.7Z"/></svg>';
const ICO_DL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M12 3v13"/><polyline points="7 11 12 16 17 11"/><line x1="5" y1="21" x2="19" y2="21"/></svg>';
const ICO_PLUS = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" style="flex-shrink:0;"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
const ICO_CHECK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><polyline points="20 6 9 17 4 12"/></svg>';
const ICO_INFO = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
const ICO_TRASH = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
const ICO_FOLDER = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';
const ICO_STAR = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" stroke="none" style="flex-shrink:0;"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

let catalogItems = [];
let siteConfig = { hero_mode: "recent", hero_count: 5, hero_timer: 5000 };
let currentActiveItem = null;
let selectedServerIndex = 0;
let currentFilterMode = "all";
let downloadsPollTimer = null;
let openedSeriesFolderTitle = null;
let heroAutoTimer = null;
let lastMergedCatalogLoadedAt = 0;
let renderSearchResults = null;

let allLocalFiles = [];
let currentVlcTab = "video";
let localPlaylists = JSON.parse(localStorage.getItem("gatoplay_vlc_playlists") || "[]");
let favIds = JSON.parse(localStorage.getItem("gatoplay_fav_ids") || "[]");
let continueWatchingList = JSON.parse(localStorage.getItem("gatoplay_continue_watching") || "[]");

window.FALLBACK_POSTER = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600"><rect width="400" height="600" fill="#0b0e14"/><circle cx="200" cy="260" r="46" fill="#151a24" stroke="#00c2ff" stroke-width="3"/><polygon points="188,238 226,260 188,282" fill="#00c2ff"/><text x="200" y="345" fill="#94a3b8" font-family="sans-serif" font-size="18" font-weight="bold" text-anchor="middle">GATO PLAY</text></svg>'
);

function escapeHtml(str) { return String(str || "").replace(/[&<>"']/g, s => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[s])); }
function escapeQuotes(str) { return String(str || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, "&quot;"); }

function resolveCatalogKeyOrUrl(inputVal) {
    const v = String(inputVal || "").trim();
    if (!v) return "";
    if (v === GATO_MASTER_KEY_15 || (!v.startsWith("http") && v.length === 15)) return GATO_DB_JSON_URL;
    return v;
}

function extractCleanVideoUrl(rawInput) {
    if (!rawInput) return "";
    let s = String(rawInput).trim();
    const iframeMatch = s.match(/src\s*=\s*["']([^"']+)["']/i);
    if (iframeMatch && iframeMatch[1]) s = iframeMatch[1].trim();
    if (s.startsWith("//")) s = "https:" + s;
    return s;
}

function getAllItemUrls(item) {
    if (!item) return [];
    const list = [];
    const servers = item.servers || item.links || [];
    if (Array.isArray(servers)) {
        servers.forEach(srv => {
            const raw = typeof srv === "string" ? srv : (srv ? (srv.url || srv.link || srv.src || "") : "");
            const clean = extractCleanVideoUrl(raw);
            if (clean && !list.includes(clean)) list.push(clean);
        });
    }
    ["url", "video_url", "stream_url"].forEach(k => {
        if (item[k]) {
            const clean = extractCleanVideoUrl(item[k]);
            if (clean && !list.includes(clean)) list.push(clean);
        }
    });
    return list;
}

function getPrimaryItemUrl(item, srvIdx) {
    const all = getAllItemUrls(item);
    return all.length ? (all[srvIdx || 0] || all[0]) : "";
}

const GENRE_CANONICAL_ALIASES = {
    "accion": "action",
    "action": "action",
    "aventura": "adventure",
    "adventure": "adventure",
    "animacion": "animation",
    "animation": "animation",
    "comedia": "comedy",
    "comedy": "comedy",
    "crimen": "crime",
    "crime": "crime",
    "documental": "documentary",
    "documentary": "documentary",
    "drama": "drama",
    "familia": "family",
    "family": "family",
    "fantasia": "fantasy",
    "fantasy": "fantasy",
    "historia": "history",
    "history": "history",
    "terror": "horror",
    "horror": "horror",
    "musica": "music",
    "music": "music",
    "misterio": "mystery",
    "mystery": "mystery",
    "romance": "romance",
    "ciencia ficcion": "scifi",
    "science fiction": "scifi",
    "sci fi": "scifi",
    "scifi": "scifi",
    "pelicula de tv": "tv_movie",
    "tv movie": "tv_movie",
    "suspenso": "thriller",
    "thriller": "thriller",
    "belica": "war",
    "guerra": "war",
    "war": "war",
    "western": "western",
    "accion y aventura": "action_adventure",
    "action & adventure": "action_adventure",
    "action and adventure": "action_adventure",
    "infantil": "kids",
    "kids": "kids",
    "sci-fi y fantasia": "scifi_fantasy",
    "sci fi y fantasia": "scifi_fantasy",
    "sci-fi & fantasy": "scifi_fantasy",
    "sci fi & fantasy": "scifi_fantasy",
    "sci-fi and fantasy": "scifi_fantasy",
    "guerra y politica": "war_politics",
    "war & politics": "war_politics",
    "war and politics": "war_politics"
};

function canonicalGenreKey(genreName) {
    const base = String(genreName || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
    if (!base) return "";
    return GENRE_CANONICAL_ALIASES[base] || base;
}

async function syncDisabledGenresFromConfig() {
    try {
        const res = await fetch("https://gato-uploader.josseanm.workers.dev/app-config?t=" + Date.now(), {
            cache: "no-store",
            headers: Object.assign(
        { "X-Gato-Client": "GP-APP-9482716350492-PRO" },
        (window.AndroidBridge && typeof window.AndroidBridge.getAppSignatureHash === "function" && window.AndroidBridge.getAppSignatureHash())
          ? { "X-App-Signature": window.AndroidBridge.getAppSignatureHash() }
          : {}
      )
        });
        if (!res.ok) return;
        const cfg = await res.json();
        const list = Array.isArray(cfg.disabled_genres) ? cfg.disabled_genres : [];
        const prev = localStorage.getItem("gatoplay_disabled_genres") || "[]";
        const next = JSON.stringify(list);
        localStorage.setItem("gatoplay_disabled_genres", next);
        if (prev !== next) {
            if (typeof renderCurrentStreamView === "function" && Array.isArray(catalogItems) && catalogItems.length) {
                renderCurrentStreamView();
            }
            if (typeof gsRenderGenres === "function") gsRenderGenres();
            if (typeof gsRenderResults === "function" && document.getElementById("view-search")?.classList.contains("active")) {
                gsRenderResults();
            }
        }
    } catch (_) {}
}

function isGenreDisabledInApp(genreName) {
    const targetKey = canonicalGenreKey(genreName);
    if (!targetKey) return false;
    try {
        const direct = JSON.parse(localStorage.getItem("gatoplay_disabled_genres") || "null");
        if (Array.isArray(direct) && direct.some(g => canonicalGenreKey(g) === targetKey)) {
            return true;
        }
        const rawCache = localStorage.getItem("monetization_config_cache");
        if (rawCache) {
            const parsed = JSON.parse(rawCache);
            const list = Array.isArray(parsed.disabled_genres)
                ? parsed.disabled_genres
                : (parsed.data && Array.isArray(parsed.data.disabled_genres) ? parsed.data.disabled_genres : []);
            if (list.some(g => canonicalGenreKey(g) === targetKey)) {
                return true;
            }
        }
    } catch (_) {}
    return false;
}

function normalizeGenresArray(item, disabledGenresCache) {
    let raw = item ? item.genres : null;
    let out = [];
    if (Array.isArray(raw)) {
        raw.forEach(s => String(s).split(",").forEach(sub => {
            const c = sub.trim();
            if (c && !["estreno", "destacado", "movie", "serie"].includes(c.toLowerCase()) && !out.includes(c)) out.push(c);
        }));
    } else if (typeof raw === "string" && raw.trim()) {
        raw.split(",").forEach(sub => {
            const c = sub.trim();
            if (c && !["estreno", "destacado", "movie", "serie"].includes(c.toLowerCase()) && !out.includes(c)) out.push(c);
        });
    }
    if (Array.isArray(disabledGenresCache) && disabledGenresCache.length) {
        const cacheKeys = new Set(disabledGenresCache.map(canonicalGenreKey).filter(Boolean));
        out = out.filter(g => !cacheKeys.has(canonicalGenreKey(g)));
    } else {
        out = out.filter(g => !isGenreDisabledInApp(g));
    }
    if (!out.length && item) {
        const t = String(item.title || "").toLowerCase();
        if (t.includes("minions") || t.includes("toy story") || t.includes("moana") || t.includes("cars")) return ["Animación", "Aventura", "Comedia"];
        if (t.includes("breaking") || t.includes("verity") || t.includes("nadie")) return ["Drama", "Crimen", "Suspenso"];
        return [item.type === "series" ? "Drama" : "Acción", "Aventura"];
    }
    return out;
}

function gatoImgUrl(rawUrl, variant) {
    const u = String(rawUrl || "").trim();
    if (!u) return window.FALLBACK_POSTER || "";
    const full = u.startsWith("/") ? ("https://image.tmdb.org/t/p/w780" + u) : u;
    if (!full.includes("image.tmdb.org/t/p/")) return full;
    const isLarge = window.innerWidth >= 900;
    const target = variant === "hero" ? "w1280" : (isLarge ? "w500" : "w342");
    return full.replace(/\/t\/p\/(original|w\d+)\//, `/t/p/${target}/`);
}

function readPersistentCatalogCache() {
    try {
        if (isAndroidApp && window.AndroidBridge && typeof window.AndroidBridge.getCatalogCacheJson === "function") {
            const nativeRaw = window.AndroidBridge.getCatalogCacheJson();
            if (nativeRaw && nativeRaw.length > 2) return nativeRaw;
        }
    } catch (e) {}
    try {
        return localStorage.getItem(STORAGE_KEY) || "";
    } catch (e) {
        return "";
    }
}

function writePersistentCatalogCache(rawJson) {
    if (!rawJson || rawJson.length <= 2) return;
    try {
        if (isAndroidApp && window.AndroidBridge && typeof window.AndroidBridge.saveCatalogCacheJson === "function") {
            window.AndroidBridge.saveCatalogCacheJson(rawJson);
        }
    } catch (e) {}
    try {
        localStorage.setItem(STORAGE_KEY, rawJson);
    } catch (e) {}
}

let _lastPrefetchedCatalogSig = "";
function scheduleCatalogImagePrefetch(items) {
    if (!isAndroidApp || !window.AndroidBridge || typeof window.AndroidBridge.prefetchImagesJson !== "function") return;
    if (!Array.isArray(items) || !items.length) return;

    const urls = [];
    const seen = new Set();
    const pushUrl = (u) => {
        if (u && u.startsWith("http") && !seen.has(u)) {
            seen.add(u);
            urls.push(u);
        }
    };

    items.slice(0, 12).forEach(it => pushUrl(gatoImgUrl(it.backdrop || it.poster, "hero")));
    items.forEach(it => pushUrl(gatoImgUrl(it.poster || it.backdrop, "poster")));

    const sig = urls.slice(0, 30).join("|");
    if (!urls.length || sig === _lastPrefetchedCatalogSig) return;
    _lastPrefetchedCatalogSig = sig;

    setTimeout(() => {
        try {
            window.AndroidBridge.prefetchImagesJson(JSON.stringify(urls.slice(0, 200)));
        } catch (e) {}
    }, 250);
}

document.addEventListener("DOMContentLoaded", function() {
    const slider = document.getElementById("heroSlider");
    if (slider) {
        slider.addEventListener("scroll", function() {
            const w = slider.clientWidth || 1;
            const dots = document.querySelectorAll(".hero-dot");
            if (!dots.length) return;
            let rawIdx = Math.round(slider.scrollLeft / w) - 1;
            let cleanIdx = ((rawIdx % dots.length) + dots.length) % dots.length;
            dots.forEach((d, i) => d.classList.toggle("active", i === cleanIdx));
        });
    }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) syncNativePlaybackProgress(); });
    window.addEventListener("focus", syncNativePlaybackProgress);
    scanLocalMediaFromBridge();

    let savedApi = localStorage.getItem("gato_saved_api") || "";
    if (!savedApi && isAndroidApp && window.AndroidBridge.getSavedApiUrl) savedApi = window.AndroidBridge.getSavedApiUrl() || "";

    const cached = readPersistentCatalogCache();
    if (cached) {
        try {
            processCatalogData(JSON.parse(cached));
            scheduleCatalogImagePrefetch(catalogItems);
        } catch (e) {}
    }

    const resolved = resolveCatalogKeyOrUrl(savedApi);
    if (resolved && resolved.startsWith("http")) {
        const displayKey = localStorage.getItem("gato_saved_key_display") || savedApi;
        if (document.getElementById("vlcApiUrlInput")) document.getElementById("vlcApiUrlInput").value = displayKey;
        if (document.getElementById("apiInputBox")) document.getElementById("apiInputBox").value = displayKey;
        if (isAndroidApp && window.AndroidBridge.saveApiUrl && savedApi !== resolved) window.AndroidBridge.saveApiUrl(resolved);
        activateStreamUiMode();
        fetchMergedCloudCatalog(resolved);
    } else {
        activateStreamUiMode();
        fetchMergedCloudCatalog("");
    }
});


/* === PANTALLA DE CARGA CON PROGRESO REAL + RENDER POR LOTES === */
window.GatoLoader = (function () {
  let activeId = 0;
  let visible = false;
  let curPct = 0;
  let delayTimer = null;
  let hideTimer = null;

  function els() {
    return {
      ov: document.getElementById("gatoRealLoader"),
      txt: document.getElementById("gatoRealLoaderText"),
      fill: document.getElementById("gatoRealLoaderFill"),
    };
  }

  function applyFill(pct) {
    const { fill } = els();
    if (fill) fill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
  }

  return {
    begin(label = "Cargando...", opts = {}) {
      const id = ++activeId;
      const delayMs = Number.isFinite(opts.delayMs) ? opts.delayMs : 150;
      const translucent = Boolean(opts.translucent);
      if (delayTimer) { clearTimeout(delayTimer); delayTimer = null; }
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
      curPct = Math.max(0, Math.min(95, Number(opts.initialPct || 0)));

      const showNow = () => {
        if (id !== activeId) return;
        const { ov, txt } = els();
        if (!ov) return;
        if (txt) txt.textContent = label || "Cargando...";
        ov.classList.toggle("is-translucent", translucent);
        ov.classList.remove("hidden");
        visible = true;
        applyFill(curPct);
      };

      if (delayMs <= 0) {
        showNow();
      } else {
        delayTimer = setTimeout(showNow, delayMs);
      }
      return id;
    },
    progress(id, pct, label) {
      if (id !== activeId) return;
      const clean = Math.max(curPct, Math.min(99, Number(pct || 0)));
      curPct = clean;
      if (!visible) return;
      const { txt } = els();
      if (label && txt) txt.textContent = label;
      applyFill(curPct);
    },
    done(id) {
      if (id !== activeId) return;
      if (delayTimer) { clearTimeout(delayTimer); delayTimer = null; }
      if (!visible) return;
      curPct = 100;
      applyFill(100);
      hideTimer = setTimeout(() => {
        if (id !== activeId) return;
        const { ov } = els();
        if (ov) ov.classList.add("hidden");
        visible = false;
        curPct = 0;
        applyFill(0);
      }, 140);
    },
  };
})();

const _gatoGridObservers = new WeakMap();

function disconnectProgressiveGrid(gridEl) {
  if (!gridEl) return;
  const prev = _gatoGridObservers.get(gridEl);
  if (prev) {
    try { prev.disconnect(); } catch (_) {}
    _gatoGridObservers.delete(gridEl);
  }
}

function mountProgressiveNodeGrid(gridEl, items, buildNode, batchSize = 48) {
  if (!gridEl) return;
  disconnectProgressiveGrid(gridEl);
  gridEl.innerHTML = "";
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return;

  let offset = 0;
  let sentinel = null;

  const appendBatch = () => {
    if (offset >= list.length) {
      disconnectProgressiveGrid(gridEl);
      if (sentinel && sentinel.parentNode) sentinel.remove();
      return;
    }
    const end = Math.min(offset + batchSize, list.length);
    const frag = document.createDocumentFragment();
    for (let i = offset; i < end; i++) {
      const node = buildNode(list[i], i);
      if (node) frag.appendChild(node);
    }
    offset = end;
    if (sentinel && sentinel.parentNode === gridEl) {
      gridEl.insertBefore(frag, sentinel);
    } else {
      gridEl.appendChild(frag);
    }
    if (offset >= list.length) {
      disconnectProgressiveGrid(gridEl);
      if (sentinel && sentinel.parentNode) sentinel.remove();
    }
  };

  appendBatch();

  if (offset < list.length) {
    sentinel = document.createElement("div");
    sentinel.className = "gato-batch-sentinel";
    sentinel.setAttribute("aria-hidden", "true");
    gridEl.appendChild(sentinel);
    if (typeof IntersectionObserver === "function") {
      const obs = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          appendBatch();
        }
      }, { rootMargin: "600px 0px" });
      obs.observe(sentinel);
      _gatoGridObservers.set(gridEl, obs);
    } else {
      while (offset < list.length) appendBatch();
    }
  }
}

function mountProgressiveHtmlGrid(gridEl, items, buildHtml, batchSize = 48) {
  const tpl = document.createElement("template");
  mountProgressiveNodeGrid(gridEl, items, (item, idx) => {
    tpl.innerHTML = String(buildHtml(item, idx) || "").trim();
    return tpl.content.firstElementChild;
  }, batchSize);
}


/* === ADMINISTRADOR DE PERFILES (MAX 3, NUBE D1 + MOTOR DE RECOMENDACIONES) === */
window.GatoProfiles = (function () {
  const WORKER_BASE = "https://gato-uploader.josseanm.workers.dev";
  const CACHE_KEY_PREFIX = "gatoplay_profiles_cache_v1_";
  const ACTIVE_KEY_PREFIX = "gatoplay_active_profile_v1_";
  const MAX_PROFILES = 3;

  const AVATARS = {
    cat_cyan: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="gpAvCatBg" cx="50%" cy="35%" r="70%"><stop offset="0%" stop-color="#196E88"/><stop offset="100%" stop-color="#0B1822"/></radialGradient></defs><rect width="120" height="120" fill="url(#gpAvCatBg)"/><path d="M32 45 L38 22 L54 35 Q60 33 66 35 L82 22 L88 45 Q95 56 93 70 C90 88 76 98 60 98 C44 98 30 88 27 70 Q25 56 32 45 Z" fill="#38BDF8"/><circle cx="48" cy="64" r="6" fill="#08121A"/><circle cx="72" cy="64" r="6" fill="#08121A"/><circle cx="50" cy="62" r="2" fill="#FFFFFF"/><circle cx="74" cy="62" r="2" fill="#FFFFFF"/><path d="M55 74 L60 79 L65 74 Z" fill="#08121A"/><path d="M51 82 Q60 88 69 82" fill="none" stroke="#08121A" stroke-width="3" stroke-linecap="round"/></svg>`,
    classic: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#232730"/><circle cx="60" cy="46" r="19" fill="none" stroke="#F8FAFC" stroke-width="4.5"/><path d="M24 106 C28 80 42 71 60 71 C78 71 92 80 96 106" fill="none" stroke="#F8FAFC" stroke-width="4.5" stroke-linecap="round"/></svg>`,
    kids: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#121826"/><g fill="none" stroke-width="4" stroke-linecap="round" opacity="0.58"><circle cx="24" cy="24" r="12" stroke="#38BDF8"/><circle cx="96" cy="26" r="14" stroke="#6366F1"/><path d="M12 88 Q28 70 44 88 T76 88 T108 88" stroke="#10B981"/><path d="M18 46 Q40 28 60 44 T102 42" stroke="#F59E0B"/><circle cx="28" cy="96" r="9" stroke="#F472B6"/><circle cx="92" cy="94" r="11" stroke="#38BDF8"/></g><text x="60" y="68" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="27" font-weight="800" letter-spacing="-0.5">niños</text></svg>`,
    cub: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="gpAvCubBg" cx="50%" cy="35%" r="70%"><stop offset="0%" stop-color="#3B2D1F"/><stop offset="100%" stop-color="#151316"/></radialGradient></defs><rect width="120" height="120" fill="url(#gpAvCubBg)"/><circle cx="34" cy="36" r="12" fill="#E6B472"/><circle cx="34" cy="36" r="6" fill="#5E3D22"/><circle cx="86" cy="36" r="12" fill="#E6B472"/><circle cx="86" cy="36" r="6" fill="#5E3D22"/><ellipse cx="60" cy="64" rx="34" ry="32" fill="#F0C68C"/><ellipse cx="60" cy="76" rx="18" ry="13" fill="#FFF3DC"/><circle cx="47" cy="59" r="5" fill="#1F1610"/><circle cx="73" cy="59" r="5" fill="#1F1610"/><circle cx="48.5" cy="57.5" r="1.8" fill="#FFFFFF"/><circle cx="74.5" cy="57.5" r="1.8" fill="#FFFFFF"/><path d="M47 64 Q44 74 48 80" fill="none" stroke="#2D1E12" stroke-width="2.6" stroke-linecap="round"/><path d="M73 64 Q76 74 72 80" fill="none" stroke="#2D1E12" stroke-width="2.6" stroke-linecap="round"/><path d="M54 71 Q60 68 66 71 L60 77 Z" fill="#3B2316"/></svg>`,
    cinema: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#131B26"/><rect x="26" y="42" width="68" height="46" rx="8" fill="#14748E"/><path d="M26 42 L94 42 L90 28 L30 28 Z" fill="#38BDF8"/><path d="M42 28 L50 42 M62 28 L70 42 M80 28 L88 42" stroke="#0B131C" stroke-width="5"/><polygon points="60,53 63.5,61 72,61.8 65.5,67.5 67.5,76 60,71.5 52.5,76 54.5,67.5 48,61.8 56.5,61" fill="#F8FAFC"/></svg>`,
    astro: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#0F172A"/><circle cx="24" cy="28" r="2" fill="#38BDF8"/><circle cx="96" cy="34" r="2.2" fill="#F8FAFC"/><circle cx="88" cy="92" r="1.8" fill="#38BDF8"/><circle cx="60" cy="60" r="32" fill="#E2E8F0"/><rect x="38" y="46" width="44" height="26" rx="13" fill="#0B1320"/><path d="M46 53 Q54 49 62 53" fill="none" stroke="#38BDF8" stroke-width="3.5" stroke-linecap="round"/></svg>`,
    fox: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#1B1921"/><polygon points="28,30 50,48 30,66" fill="#EA580C"/><polygon points="92,30 70,48 90,66" fill="#EA580C"/><polygon points="28,58 60,94 92,58 76,40 44,40" fill="#F97316"/><polygon points="40,70 60,94 80,70 60,64" fill="#FFF7ED"/><circle cx="48" cy="58" r="4.5" fill="#18181B"/><circle cx="72" cy="58" r="4.5" fill="#18181B"/><circle cx="60" cy="76" r="4.5" fill="#18181B"/></svg>`,
    neon: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="gpAvNeon" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0E5A6F"/><stop offset="55%" stop-color="#1D4ED8"/><stop offset="100%" stop-color="#0F172A"/></linearGradient></defs><rect width="120" height="120" fill="url(#gpAvNeon)"/><circle cx="60" cy="60" r="34" fill="none" stroke="#38BDF8" stroke-width="5"/><polygon points="52,44 78,60 52,76" fill="#FFFFFF"/></svg>`,
  };

  const AVATAR_KEYS = Object.keys(AVATARS);
  const PENCIL_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"></path></svg>`;
  const PLUS_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;

  let state = {
    email: "",
    token: "",
    profiles: [],
    activeId: "",
    manageMode: false,
    editingId: "",
    selectedAvatar: "cat_cyan",
    dirty: false,
    syncTimer: null,
    bootstrappedEmail: "",
    gateShownForEmail: "",
  };

  function normKey(str) {
    return String(str || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function avatarSvg(key) {
    return AVATARS[key] || AVATARS.cat_cyan;
  }

  function getSessionCreds() {
    const s = window._accountSession;
    if (!s || s.logged_in === false) return null;
    const email = String(s.email || (s.user && s.user.email) || "").trim().toLowerCase();
    const token = String(s.session_token || s.token || "").trim();
    const name = String(s.name || (s.user && s.user.name) || "").trim();
    if (!email) return null;
    return { email, token, name };
  }

  function saveLocalCache() {
    if (!state.email) return;
    try {
      localStorage.setItem(CACHE_KEY_PREFIX + state.email, JSON.stringify(state.profiles));
      if (state.activeId) localStorage.setItem(ACTIVE_KEY_PREFIX + state.email, state.activeId);
    } catch (_) {}
  }

  function loadLocalCache(email) {
    try {
      const raw = localStorage.getItem(CACHE_KEY_PREFIX + email);
      const arr = raw ? JSON.parse(raw) : [];
      const act = localStorage.getItem(ACTIVE_KEY_PREFIX + email) || "";
      return { profiles: Array.isArray(arr) ? arr : [], activeId: act };
    } catch (_) {
      return { profiles: [], activeId: "" };
    }
  }

  function getActiveProfile() {
    if (!state.email || !state.profiles.length) return null;
    return state.profiles.find((p) => p.id === state.activeId) || state.profiles[0] || null;
  }

  function getItemGenresNormalized(item) {
    if (!item) return [];
    const raw = typeof normalizeGenresArray === "function"
      ? normalizeGenresArray(item)
      : (Array.isArray(item.genres) ? item.genres : String(item.genres || item.genre || "").split(","));
    return Array.from(new Set(raw.map((g) => normKey(g)).filter(Boolean)));
  }

  function isKidsSafeItem(item) {
    if (!item) return false;
    const gs = getItemGenresNormalized(item);
    if (!gs.length) return false;
    const blocked = ["terror", "horror", "crimen", "crime", "suspense", "thriller", "belica", "guerra", "misterio", "erotico"];
    if (gs.some((g) => blocked.some((b) => g.includes(b)))) return false;
    const allowed = ["animacion", "familia", "infantil", "kids", "aventura", "fantasia", "comedia", "musical"];
    return gs.some((g) => allowed.some((a) => g.includes(a)));
  }

  function applyActiveProfileToApp(shouldRender = true) {
    const prof = getActiveProfile();
    updateProfileUiBadges();
    if (!prof) return;

    continueWatchingList = Array.isArray(prof.progress) ? prof.progress.map((x) => ({ ...x })) : [];
    favIds = Array.isArray(prof.favs) ? prof.favs.map((x) => String(x)) : [];

    try {
      localStorage.setItem("gatoplay_continue_watching", JSON.stringify(continueWatchingList));
      localStorage.setItem("gatoplay_fav_ids", JSON.stringify(favIds));
      const posMap = JSON.parse(localStorage.getItem("gatoplay_native_positions_map") || "{}");
      let touchedPos = false;
      continueWatchingList.forEach((entry) => {
        const key = entry.lastTitle || entry.title || "";
        if (key && Number(entry.progress || 0) > 0 && !posMap[key]) {
          posMap[key] = {
            progress: Number(entry.progress || 0),
            remainingText: entry.remainingText || "",
            positionMs: Number(entry.positionMs || 0),
          };
          touchedPos = true;
        }
      });
      if (touchedPos) localStorage.setItem("gatoplay_native_positions_map", JSON.stringify(posMap));
    } catch (_) {}

    if (shouldRender && typeof renderCurrentStreamView === "function" && Array.isArray(catalogItems) && catalogItems.length) {
      renderCurrentStreamView();
    }
  }

  function updateProfileUiBadges() {
    const creds = getSessionCreds();
    const prof = getActiveProfile();
    const hdrBtn = document.getElementById("btnHeaderProfile");
    const cfgCard = document.getElementById("settingsProfilesCard");
    const cfgAv = document.getElementById("cfgActiveProfAvatar");
    const cfgName = document.getElementById("cfgActiveProfName");
    const cfgHint = document.getElementById("cfgActiveProfHint");

    const show = Boolean(creds && prof);
    if (hdrBtn) {
      hdrBtn.classList.toggle("hidden", !show);
      if (show) {
        hdrBtn.innerHTML = avatarSvg(prof.avatar);
        hdrBtn.title = prof.name;
      }
    }
    if (cfgCard) {
      cfgCard.classList.toggle("hidden", !show);
      if (show) {
        if (cfgAv) cfgAv.innerHTML = avatarSvg(prof.avatar);
        if (cfgName) cfgName.textContent = prof.name + (prof.is_kids ? " • Niños" : "");
        if (cfgHint) {
          const count = state.profiles.length;
          cfgHint.textContent = `${count} de ${MAX_PROFILES} perfiles • Progreso y gustos en la nube`;
        }
      }
    }
  }

  async function apiCall(path, payload = null, opts = {}) {
    if (!state.token) return null;
    const res = await fetch(WORKER_BASE + path, {
      method: payload ? "POST" : "GET",
      keepalive: Boolean(opts.keepalive),
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + state.token,
        "X-Gato-Client": "GP-APP-9482716350492-PRO",
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, status: res.status, error: (data && data.error) || "Error de conexión" };
    return data;
  }

  function flushCloudSync(keepalive = false) {
    if (state.syncTimer) {
      clearTimeout(state.syncTimer);
      state.syncTimer = null;
    }
    if (!state.dirty) return;
    const prof = getActiveProfile();
    if (!prof || !state.token) return;
    state.dirty = false;
    saveLocalCache();
    apiCall("/auth/profiles/sync", {
      id: prof.id,
      progress: Array.isArray(prof.progress) ? prof.progress.slice(0, 40) : [],
      favs: Array.isArray(prof.favs) ? prof.favs.slice(0, 150) : [],
      tastes: prof.tastes || {},
    }, { keepalive }).catch(() => {
      state.dirty = true;
    });
  }

  function scheduleCloudSync(delayMs = 1800) {
    if (!state.email || !getActiveProfile()) return;
    state.dirty = true;
    saveLocalCache();
    if (state.syncTimer) clearTimeout(state.syncTimer);
    state.syncTimer = setTimeout(() => flushCloudSync(false), delayMs);
  }

  function recordTasteForItem(item, weight = 3) {
    const prof = getActiveProfile();
    if (!prof || !item) return;
    if (!prof.tastes || typeof prof.tastes !== "object") prof.tastes = {};
    const totalW = Object.values(prof.tastes).reduce((acc, v) => acc + Number(v || 0), 0);
    if (totalW > 180) {
      Object.keys(prof.tastes).forEach((k) => {
        prof.tastes[k] = Math.round(Number(prof.tastes[k] || 0) * 0.85 * 10) / 10;
        if (prof.tastes[k] < 0.5) delete prof.tastes[k];
      });
    }
    const genres = getItemGenresNormalized(item);
    genres.forEach((g) => {
      prof.tastes[g] = Math.round((Number(prof.tastes[g] || 0) + weight) * 10) / 10;
    });
    scheduleCloudSync(1500);
  }

  function renderGateGrid() {
    const titleEl = document.getElementById("gpProfGateTitle");
    const subEl = document.getElementById("gpProfSubtitle");
    const grid = document.getElementById("gpProfGrid");
    const primaryBtn = document.getElementById("gpProfPrimaryBtn");
    if (!grid) return;

    if (titleEl) titleEl.textContent = state.manageMode ? "Administra los perfiles" : "¿Quién está viendo?";
    if (subEl) {
      subEl.textContent = state.manageMode
        ? `Crea hasta ${MAX_PROFILES} perfiles independientes para tu cuenta`
        : "Tu progreso y recomendaciones se guardan por perfil";
    }
    if (primaryBtn) {
      primaryBtn.textContent = state.manageMode ? "Listo" : "Administrar perfiles";
      primaryBtn.classList.toggle("is-done", state.manageMode);
    }

    grid.innerHTML = "";
    state.profiles.slice(0, MAX_PROFILES).forEach((prof) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gp-prof-item" + (prof.id === state.activeId && !state.manageMode ? " is-active" : "");
      btn.innerHTML =
        `<div class="gp-prof-circle-wrap">` +
          `<div class="gp-prof-circle">${avatarSvg(prof.avatar)}</div>` +
          (state.manageMode ? `<span class="gp-prof-edit-badge" aria-hidden="true">${PENCIL_SVG}</span>` : "") +
        `</div>` +
        `<span class="gp-prof-label"></span>` +
        (prof.is_kids ? `<span class="gp-prof-kids-tag">Niños</span>` : "");
      btn.querySelector(".gp-prof-label").textContent = prof.name;
      btn.addEventListener("click", () => {
        if (state.manageMode) {
          openEditor(prof);
        } else {
          selectProfile(prof.id, true);
        }
      });
      grid.appendChild(btn);
    });

    if (state.profiles.length < MAX_PROFILES) {
      const addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "gp-prof-item";
      addBtn.innerHTML =
        `<div class="gp-prof-circle-wrap">` +
          `<div class="gp-prof-circle gp-prof-add-circle">${PLUS_SVG}</div>` +
        `</div>` +
        `<span class="gp-prof-label">Nuevo perfil</span>`;
      addBtn.addEventListener("click", () => openEditor(null));
      grid.appendChild(addBtn);
    }
  }

  function openGate(manageMode = false) {
    if (!getSessionCreds()) return;
    state.manageMode = Boolean(manageMode);
    renderGateGrid();
    const modal = document.getElementById("profileGateModal");
    if (modal) {
      modal.classList.remove("hidden");
      const firstBtn = modal.querySelector(".gp-prof-item");
      if (firstBtn && document.body.classList.contains("tv-mode")) {
        setTimeout(() => { try { firstBtn.focus(); } catch (_) {} }, 50);
      }
    }
  }

  function closeGate() {
    const modal = document.getElementById("profileGateModal");
    if (modal) modal.classList.add("hidden");
  }

  function selectProfile(profileId, closeAfter = true) {
    if (state.dirty) flushCloudSync(false);
    const exists = state.profiles.some((p) => p.id === profileId);
    if (!exists) return;
    state.activeId = profileId;
    saveLocalCache();
    applyActiveProfileToApp(true);
    if (closeAfter) closeGate();
  }

  function renderAvatarPicker() {
    const wrap = document.getElementById("gpProfAvatarPicker");
    const prev = document.getElementById("gpProfEditorPreview");
    if (prev) prev.innerHTML = avatarSvg(state.selectedAvatar);
    if (!wrap) return;
    wrap.innerHTML = "";
    AVATAR_KEYS.forEach((key) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gp-avatar-opt" + (state.selectedAvatar === key ? " is-selected" : "");
      b.innerHTML = avatarSvg(key);
      b.addEventListener("click", () => {
        state.selectedAvatar = key;
        const kidsChk = document.getElementById("gpProfKidsToggle");
        if (kidsChk && key === "kids") kidsChk.checked = true;
        renderAvatarPicker();
      });
      wrap.appendChild(b);
    });
  }

  function showEditorErr(msg) {
    const el = document.getElementById("gpProfEditorErr");
    if (!el) return;
    if (!msg) {
      el.classList.add("hidden");
      el.textContent = "";
    } else {
      el.textContent = msg;
      el.classList.remove("hidden");
    }
  }

  function openEditor(profileObj) {
    const isEdit = Boolean(profileObj && profileObj.id);
    if (!isEdit && state.profiles.length >= MAX_PROFILES) return;
    state.editingId = isEdit ? profileObj.id : "";
    state.selectedAvatar = isEdit ? (profileObj.avatar || "cat_cyan") : AVATAR_KEYS[state.profiles.length % AVATAR_KEYS.length];

    const titleEl = document.getElementById("gpProfEditorTitle");
    const inp = document.getElementById("gpProfNameInput");
    const kids = document.getElementById("gpProfKidsToggle");
    const delBtn = document.getElementById("gpProfDeleteBtn");
    if (titleEl) titleEl.textContent = isEdit ? "Editar perfil" : "Nuevo perfil";
    if (inp) inp.value = isEdit ? (profileObj.name || "") : "";
    if (kids) kids.checked = isEdit ? Boolean(profileObj.is_kids) : false;
    if (delBtn) delBtn.classList.toggle("hidden", !(isEdit && state.profiles.length > 1));
    showEditorErr("");
    renderAvatarPicker();

    const modal = document.getElementById("profileEditorModal");
    if (modal) modal.classList.remove("hidden");
    if (inp) setTimeout(() => { try { inp.focus(); } catch (_) {} }, 60);
  }

  function closeEditor() {
    const modal = document.getElementById("profileEditorModal");
    if (modal) modal.classList.add("hidden");
  }

  async function saveEditingProfile() {
    const inp = document.getElementById("gpProfNameInput");
    const kids = document.getElementById("gpProfKidsToggle");
    const saveBtn = document.getElementById("gpProfSaveBtn");
    const name = String(inp && inp.value || "").trim();
    if (!name) {
      showEditorErr("Escribe un nombre para el perfil.");
      return;
    }
    const isKids = Boolean(kids && kids.checked);
    const avatar = state.selectedAvatar || (isKids ? "kids" : "cat_cyan");

    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "Guardando..."; }
    showEditorErr("");

    try {
      const res = await apiCall("/auth/profiles/save", {
        id: state.editingId || "",
        name,
        avatar,
        is_kids: isKids,
      });
      if (res && res.ok && Array.isArray(res.profiles)) {
        state.profiles = res.profiles;
        if (!state.activeId && res.profile) state.activeId = res.profile.id;
      } else if (res && res.error && res.status && res.status !== 404) {
        showEditorErr(res.error);
        return;
      } else {
        if (state.editingId) {
          const target = state.profiles.find((x) => x.id === state.editingId);
          if (target) { target.name = name; target.avatar = avatar; target.is_kids = isKids; }
        } else if (state.profiles.length < MAX_PROFILES) {
          state.profiles.push({
            id: "p_" + Date.now().toString(36),
            name,
            avatar,
            is_kids: isKids,
            progress: [],
            favs: [],
            tastes: {},
            updated_at: Date.now(),
          });
        }
      }
      saveLocalCache();
      updateProfileUiBadges();
      renderGateGrid();
      closeEditor();
      applyActiveProfileToApp(true);
    } finally {
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = "Guardar"; }
    }
  }

  async function deleteEditingProfile() {
    if (!state.editingId || state.profiles.length <= 1) return;
    const delId = state.editingId;
    const res = await apiCall("/auth/profiles/delete", { id: delId });
    if (res && res.ok && Array.isArray(res.profiles)) {
      state.profiles = res.profiles;
    } else {
      state.profiles = state.profiles.filter((p) => p.id !== delId);
    }
    if (state.activeId === delId && state.profiles.length) {
      state.activeId = state.profiles[0].id;
    }
    saveLocalCache();
    updateProfileUiBadges();
    renderGateGrid();
    closeEditor();
    applyActiveProfileToApp(true);
  }

  async function initForSession(forceOpenGate = false) {
    const creds = getSessionCreds();
    if (!creds) {
      onLogout();
      return;
    }
    const emailChanged = state.email !== creds.email;
    state.email = creds.email;
    state.token = creds.token;

    if (emailChanged || !state.profiles.length) {
      const cached = loadLocalCache(creds.email);
      if (cached.profiles.length) {
        state.profiles = cached.profiles.slice(0, MAX_PROFILES);
        state.activeId = cached.activeId || state.profiles[0].id;
        applyActiveProfileToApp(true);
      } else {
        const fallbackName = (creds.name || creds.email.split("@")[0] || "Principal").slice(0, 22);
        state.profiles = [{
          id: "p_main",
          name: fallbackName,
          avatar: "cat_cyan",
          is_kids: false,
          progress: Array.isArray(continueWatchingList) ? continueWatchingList.slice(0, 40) : [],
          favs: Array.isArray(favIds) ? favIds.slice(0, 150) : [],
          tastes: {},
          updated_at: Date.now(),
        }];
        state.activeId = "p_main";
        saveLocalCache();
        updateProfileUiBadges();
      }
    }

    if (state.bootstrappedEmail !== creds.email || forceOpenGate) {
      state.bootstrappedEmail = creds.email;
      const res = await apiCall("/auth/profiles/list", { default_name: creds.name || creds.email.split("@")[0] });
      if (res && res.ok && Array.isArray(res.profiles) && res.profiles.length) {
        if (res.profiles.length === 1 && !res.profiles[0].progress.length && continueWatchingList.length) {
          res.profiles[0].progress = continueWatchingList.slice(0, 40);
          res.profiles[0].favs = Array.isArray(favIds) ? favIds.slice(0, 150) : [];
          state.dirty = true;
        }
        state.profiles = res.profiles.slice(0, MAX_PROFILES);
        if (!state.profiles.some((p) => p.id === state.activeId)) {
          state.activeId = state.profiles[0].id;
        }
        saveLocalCache();
        applyActiveProfileToApp(true);
        if (state.dirty) scheduleCloudSync(600);
      }

      if (forceOpenGate || (state.profiles.length > 1 && state.gateShownForEmail !== creds.email)) {
        state.gateShownForEmail = creds.email;
        openGate(false);
      }
    }
  }

  function onLogout() {
    if (state.syncTimer) { clearTimeout(state.syncTimer); state.syncTimer = null; }
    state.email = "";
    state.token = "";
    state.profiles = [];
    state.activeId = "";
    state.dirty = false;
    state.bootstrappedEmail = "";
    state.gateShownForEmail = "";
    closeEditor();
    closeGate();
    updateProfileUiBadges();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && state.dirty) flushCloudSync(true);
  });
  window.addEventListener("pagehide", () => {
    if (state.dirty) flushCloudSync(true);
  });

  return {
    initForSession,
    onLogout,
    openGate,
    closeGate,
    openEditor,
    closeEditor,
    saveEditingProfile,
    deleteEditingProfile,
    updateProfileUiBadges,
    onGatePrimaryAction() {
      if (state.manageMode) {
        state.manageMode = false;
        closeGate();
      } else {
        state.manageMode = true;
        renderGateGrid();
      }
    },
    getActiveProfile,
    filterCatalogForProfile(items) {
      const prof = getActiveProfile();
      if (!prof || !prof.is_kids) return items;
      return (Array.isArray(items) ? items : []).filter(isKidsSafeItem);
    },
    onPlaybackStarted(item) {
      const prof = getActiveProfile();
      if (!prof) return;
      prof.progress = Array.isArray(continueWatchingList) ? continueWatchingList.slice(0, 40) : [];
      if (item) recordTasteForItem(item, 3);
      else scheduleCloudSync(1500);
    },
    onProgressUpdated() {
      const prof = getActiveProfile();
      if (!prof) return;
      prof.progress = Array.isArray(continueWatchingList) ? continueWatchingList.slice(0, 40) : [];
      scheduleCloudSync(2500);
    },
    onFavsChanged(addedItem) {
      const prof = getActiveProfile();
      if (!prof) return;
      prof.favs = Array.isArray(favIds) ? favIds.slice(0, 150) : [];
      if (addedItem) recordTasteForItem(addedItem, 1.5);
      else scheduleCloudSync(1500);
    },
    getRecommendedGroup(items, filterMode) {
      const prof = getActiveProfile();
      if (!prof || !prof.tastes || !Object.keys(prof.tastes).length) return null;
      const tastes = prof.tastes;
      const finishedIds = new Set(
        (prof.progress || []).filter((e) => Number(e.progress || 0) >= 88).map((e) => String(e.id))
      );
      const scored = [];
      (Array.isArray(items) ? items : []).forEach((item) => {
        if (finishedIds.has(String(item.id))) return;
        const gs = getItemGenresNormalized(item);
        let score = 0;
        gs.forEach((g) => {
          if (tastes[g]) score += Number(tastes[g]);
        });
        if (score > 0) {
          score += (parseFloat(item.rating || 0) || 0) * 0.25;
          scored.push({ item, score });
        }
      });
      if (scored.length < 4) return null;
      scored.sort((a, b) => b.score - a.score);
      return {
        key: `rec_${filterMode}_${prof.id}`,
        title: "Recomendado para ti",
        list: scored.slice(0, 24).map((x) => x.item),
      };
    },
    orderGenreKeysByTaste(sortedGenreKeys, fallbackShuffleFn) {
      const prof = getActiveProfile();
      if (!prof || !prof.tastes || !Object.keys(prof.tastes).length) {
        return fallbackShuffleFn(sortedGenreKeys, "genres_order");
      }
      const tastes = prof.tastes;
      const preferred = [];
      const rest = [];
      sortedGenreKeys.forEach((k) => {
        const w = Number(tastes[k] || 0);
        if (w > 0) preferred.push({ k, w });
        else rest.push(k);
      });
      preferred.sort((a, b) => b.w - a.w);
      return preferred.map((x) => x.k).concat(fallbackShuffleFn(rest, "genres_order"));
    },
    prioritizeHeroItems(items) {
      const prof = getActiveProfile();
      if (!prof || !prof.tastes || !Object.keys(prof.tastes).length) return items;
      const tastes = prof.tastes;
      const scored = (Array.isArray(items) ? items : []).map((it, idx) => {
        const gs = getItemGenresNormalized(it);
        const w = gs.reduce((acc, g) => acc + Number(tastes[g] || 0), 0);
        return { it, w, idx };
      });
      if (!scored.some((x) => x.w >= 3)) return items;
      scored.sort((a, b) => b.w - a.w || a.idx - b.idx);
      return scored.map((x) => x.it);
    },
  };
})();

let isFetchingMergedCatalog = false;

async function fetchMergedCloudCatalog(primaryUrl) {
  if (isFetchingMergedCatalog) return false;
  isFetchingMergedCatalog = true;
  const isColdCatalogLoad = !Array.isArray(catalogItems) || catalogItems.length === 0;
  const loaderId = isColdCatalogLoad
    ? window.GatoLoader.begin("Cargando...", { delayMs: 140, translucent: false, initialPct: 6 })
    : 0;
  try {
    const freshUrl = `https://gato-uploader.josseanm.workers.dev/catalogo?_ts=${Date.now()}`;
    const r = await fetch(freshUrl, {
      method: "GET",
      cache: "no-store",
      headers: { "X-Gato-Client": "GP-APP-9482716350492-PRO" }
    });
    if (!r.ok) return false;
    let loadedData = null;
    if (loaderId && r.body && typeof r.body.getReader === "function") {
      const totalBytes = parseInt(r.headers.get("content-length") || "0", 10) || 0;
      const reader = r.body.getReader();
      const chunks = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.byteLength;
          const pct = totalBytes > 0
            ? Math.round(8 + (received / totalBytes) * 80)
            : Math.round(8 + 78 * (1 - Math.exp(-received / 650000)));
          window.GatoLoader.progress(loaderId, pct);
        }
      }
      const merged = new Uint8Array(received);
      let pos = 0;
      for (const ch of chunks) { merged.set(ch, pos); pos += ch.byteLength; }
      window.GatoLoader.progress(loaderId, 92);
      loadedData = JSON.parse(new TextDecoder("utf-8").decode(merged));
    } else {
      loadedData = await r.json();
    }
    const list = Array.isArray(loadedData) ? loadedData : (loadedData.items || loadedData.movies || []);
    if (list.length > 0) {
      const finalData = Array.isArray(loadedData)
        ? { site_config: { hero_mode: "recent", hero_count: 5, hero_timer: 5000 }, items: loadedData }
        : Object.assign({ site_config: { hero_mode: "recent", hero_count: 5, hero_timer: 5000 } }, loadedData, { items: list });
      const serialized = JSON.stringify(finalData);
      const prevSerialized = readPersistentCatalogCache();
      const firstIdChanged = !Array.isArray(catalogItems) || catalogItems.length === 0 || String(catalogItems[0]?.id) !== String(list[0]?.id);
      writePersistentCatalogCache(serialized);
      if (serialized !== prevSerialized || firstIdChanged) {
        processCatalogData(finalData);
      }
      scheduleCatalogImagePrefetch(catalogItems);
      lastMergedCatalogLoadedAt = Date.now();
      return true;
    }
  } catch (e) {
  } finally {
    isFetchingMergedCatalog = false;
    if (loaderId) window.GatoLoader.done(loaderId);
  }
  return false;
}

function syncNativePlaybackProgress() {
    if (!isAndroidApp || !window.AndroidBridge.getPlaybackSyncJson) return;
    try {
        const map = JSON.parse(window.AndroidBridge.getPlaybackSyncJson() || "{}");
        localStorage.setItem("gatoplay_native_positions_map", JSON.stringify(map));
        let changed = false;
        continueWatchingList.forEach(entry => {
            const key = entry.lastTitle || entry.title || "";
            if (map[key]) { entry.progress = map[key].progress || entry.progress; entry.remainingText = map[key].remainingText || entry.remainingText; changed = true; }
        });
        if (changed) {
            localStorage.setItem("gatoplay_continue_watching", JSON.stringify(continueWatchingList));
            if (window.GatoProfiles) window.GatoProfiles.onProgressUpdated();
        }
        let activeSubset = catalogItems;
        if (currentFilterMode === "movie") activeSubset = catalogItems.filter(i => i.type !== "series");
        else if (currentFilterMode === "series") activeSubset = catalogItems.filter(i => i.type === "series");
        renderContinueWatching(activeSubset);
        if (currentActiveItem && currentActiveItem.type === "series" && !document.getElementById("detailModal").classList.contains("hidden")) renderSelectedSeason();
    } catch (e) {}
}

function getEpisodeSavedProgress(fullEpTitle, epTag, seriesTitle) {
    try {
        const map = JSON.parse(localStorage.getItem("gatoplay_native_positions_map") || "{}");
        if (map[fullEpTitle] && map[fullEpTitle].progress) return Number(map[fullEpTitle].progress);
        const altKey = seriesTitle + " - " + epTag;
        if (map[altKey] && map[altKey].progress) return Number(map[altKey].progress);
        const cw = continueWatchingList.find(x => x.lastTitle === fullEpTitle || (String(x.title) === String(seriesTitle) && x.epLabel === epTag));
        return cw ? Number(cw.progress || 0) : 0;
    } catch (e) { return 0; }
}

function activateStreamUiMode() {
    document.body.className = "stream-mode";
    document.getElementById("header-vlc")?.classList.add("hidden");
    document.getElementById("header-stream").classList.remove("hidden");
    document.getElementById("dock-vlc-bar")?.classList.add("hidden");
    document.getElementById("dock-stream-bar").classList.remove("hidden");
    document.getElementById("view-more").classList.add("hidden");
    switchDock("stream");
}

function scanLocalMediaFromBridge() {
    if (isAndroidApp && window.AndroidBridge.getLocalVideos) {
        try { allLocalFiles = JSON.parse(window.AndroidBridge.getLocalVideos() || "[]"); } catch (e) { allLocalFiles = []; }
    }
}
function loadDeviceVideos() { scanLocalMediaFromBridge(); renderVlcCurrentTab(); }

function switchVlcTab(tab) {
    currentVlcTab = tab;
    ["video", "audio", "explore", "playlists", "more"].forEach(t => { const b = document.getElementById("vtab-" + t); if (b) b.classList.toggle("active", t === tab); });
    document.getElementById("view-stream").classList.add("hidden");
    document.getElementById("view-downloads").classList.add("hidden");

    if (tab === "more") {
        document.getElementById("view-local")?.classList.add("hidden");
        document.getElementById("view-more").classList.remove("hidden");
        document.getElementById("vlcApiUrlInput").value = localStorage.getItem("gato_saved_key_display") || localStorage.getItem("gato_saved_api") || "";
        return;
    }
    document.getElementById("view-more").classList.add("hidden");
    document.getElementById("view-local")?.classList.remove("hidden");
    renderVlcCurrentTab();
}

function renderVlcCurrentTab() {
    const box = document.getElementById("localVideosContainer");
    const emptyState = document.getElementById("emptyLocalState");
    if (currentVlcTab === "video") {
        const videos = allLocalFiles.filter(f => f.mediaType !== "audio");
        if (!videos.length) { emptyState.classList.remove("hidden"); box.innerHTML = ""; return; }
        emptyState.classList.add("hidden");
        box.innerHTML = videos.map(v => createLocalMediaRowHtml(v)).join("");
    } else if (currentVlcTab === "audio") {
        const audios = allLocalFiles.filter(f => f.mediaType === "audio");
        if (!audios.length) { emptyState.classList.remove("hidden"); box.innerHTML = ""; return; }
        emptyState.classList.add("hidden");
        box.innerHTML = audios.map(a => createLocalMediaRowHtml(a)).join("");
    } else if (currentVlcTab === "explore") {
        emptyState.classList.add("hidden"); renderExploreFoldersView();
    } else if (currentVlcTab === "playlists") {
        emptyState.classList.add("hidden"); renderLocalPlaylistsView();
    }
}

function createLocalMediaRowHtml(fileObj) {
    return `<div class="srv-row" style="cursor:pointer;">
        <div class="srv-meta" style="flex:1;" onclick="playLocalFile('${escapeQuotes(fileObj.uri)}', '${escapeQuotes(fileObj.title)}')">
            <h4>${escapeHtml(fileObj.title)}</h4>
            <p>${escapeHtml(fileObj.format || "MEDIA")} • ${escapeHtml(fileObj.duration || "00:00")} • ${escapeHtml(fileObj.size || "")}</p>
        </div>
        <div class="action-pair">
            <button class="btn-dl-sm" onclick="promptAddFileToPlaylist('${escapeQuotes(fileObj.uri)}', '${escapeQuotes(fileObj.title)}')">${ICO_PLUS}</button>
            <button class="btn-play-sm" onclick="playLocalFile('${escapeQuotes(fileObj.uri)}', '${escapeQuotes(fileObj.title)}')">${ICO_PLAY}</button>
        </div>
    </div>`;
}

function _normExactTitle(raw) {
    return String(raw || "")
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/\(\s*(19|20)\d{2}\s*\)/g, " ")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function _sendCleanPlaybackMeta(activeObj, title, epLabel) {
    if (!isAndroidApp || !window.AndroidBridge || typeof window.AndroidBridge.setPlaybackMetaJson !== "function") return;
    try {
        const genresList = activeObj ? normalizeGenresArray(activeObj).slice(0, 3) : [];
        const logoUrl = activeObj ? String(activeObj.logo || activeObj._resolvedLogo || "").trim() : "";
        const cleanTitle = activeObj ? String(activeObj.title || title || "").trim() : String(title || "").trim();
        window.AndroidBridge.setPlaybackMetaJson(JSON.stringify({
            id: activeObj ? String(activeObj.id || activeObj.tmdb_id || "").trim() : "",
            poster: activeObj ? String(activeObj.poster || activeObj.backdrop || "").trim() : "",
            type: activeObj ? String(activeObj.type || (epLabel ? "series" : "movie")).trim() : (epLabel ? "series" : "movie"),
            title: cleanTitle,
            epLabel: String(epLabel || ""),
            logo: logoUrl,
            year: activeObj ? String(activeObj.year || activeObj.release_date || "").slice(0, 4) : "",
            rating: activeObj && activeObj.rating ? String(activeObj.rating) : "",
            quality: activeObj && activeObj.quality ? String(activeObj.quality) : "1080p",
            language: activeObj && activeObj.language ? String(activeObj.language) : "LATINO",
            genres: genresList.join(" • "),
            synopsis: activeObj ? String(activeObj.synopsis || "") : ""
        }));
    } catch (e) {}
}

function playLocalFile(uri, title) {
    if (isAndroidApp && window.AndroidBridge.playDirectVideo) {
        const rawTitle = String(title || "").trim();
        const epMatch = rawTitle.match(/^(.*?)\s*-\s*(T\d+\s*E\d+.*)$/i);
        const baseTitle = epMatch ? epMatch[1].trim() : rawTitle;
        const epLabel = epMatch ? epMatch[2].trim() : "";
        const normBase = _normExactTitle(baseTitle);
        const matchedObj = (Array.isArray(catalogItems) && normBase)
            ? catalogItems.find(c => _normExactTitle(c.title || "") === normBase) || null
            : null;
        _sendCleanPlaybackMeta(matchedObj, baseTitle, epLabel);
        __gatoSendSub(rawTitle, matchedObj, epLabel);
        window.AndroidBridge.playDirectVideo(uri, rawTitle, "", "");
    } else {
        window.open(uri, "_blank");
    }
}

function renderExploreFoldersView() {
    const box = document.getElementById("localVideosContainer");
    const foldersMap = {};
    allLocalFiles.forEach(f => { const folder = f.folder || "Almacenamiento Interno"; if (!foldersMap[folder]) foldersMap[folder] = []; foldersMap[folder].push(f); });
    const folderNames = Object.keys(foldersMap);
    let html = `<div class="settings-card" style="margin:0 0 10px 0;"><h3>Explorador de Carpetas</h3><button class="btn-surface" style="width:100%;" onclick="loadDeviceVideos()">Actualizar Carpetas</button></div>`;
    if (!folderNames.length) { box.innerHTML = html + `<div class="settings-card" style="margin:0; text-align:center;"><p style="margin:0;">Sin carpetas multimedia detectadas.</p></div>`; return; }
    html += folderNames.map(fName => `<div class="srv-row" style="cursor:pointer;" onclick="openSingleFolderView('${escapeQuotes(fName)}')"><div class="srv-meta" style="display:flex; align-items:center; gap:10px;">${ICO_FOLDER}<div><h4>${escapeHtml(fName)}</h4><p>${foldersMap[fName].length} archivo(s)</p></div></div><button class="btn-play-sm">Abrir</button></div>`).join("");
    box.innerHTML = html;
}

function openSingleFolderView(folderName) {
    const box = document.getElementById("localVideosContainer");
    const files = allLocalFiles.filter(f => (f.folder || "Almacenamiento Interno") === folderName);
    box.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;"><h4 style="color:#fff; font-size:15px;">${escapeHtml(folderName)}</h4><button class="btn-surface" style="padding:6px 12px; font-size:12px;" onclick="renderExploreFoldersView()">Volver</button></div>` + files.map(f => createLocalMediaRowHtml(f)).join("");
}

function renderLocalPlaylistsView() {
    const box = document.getElementById("localVideosContainer");
    let html = `<div class="settings-card" style="margin:0 0 12px 0;"><h3>Listas de Reproducción</h3><div style="display:flex; gap:8px; margin-top:8px;"><input type="text" id="newPlaylistNameInput" class="admin-input" placeholder="Nombre de la nueva lista..."><button class="btn-cyan" onclick="createNewLocalPlaylist()">Crear</button></div></div>`;
    if (!localPlaylists.length) { box.innerHTML = html + `<div class="settings-card" style="margin:0; text-align:center;"><p style="margin:0;">Aún no tienes listas creadas.</p></div>`; return; }
    html += localPlaylists.map((pl, idx) => {
        const itemsHtml = (pl.items || []).length ? pl.items.map((item, iIdx) => `<div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-top:1px solid rgba(255,255,255,0.06);"><span style="font-size:12.5px; color:#e2e8f0; cursor:pointer;" onclick="playLocalFile('${escapeQuotes(item.uri)}', '${escapeQuotes(item.title)}')">${escapeHtml(item.title)}</span><button class="btn-del-sm" style="padding:4px 8px;" onclick="removeTrackFromPlaylist(${idx}, ${iIdx})">✕</button></div>`).join("") : `<p style="font-size:11.5px; color:#64748b; margin-top:6px;">Lista vacía.</p>`;
        return `<div class="settings-card" style="margin:0 0 10px 0;"><div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;"><h4 style="color:#a78bfa; font-size:14.5px;">${escapeHtml(pl.name)} (${(pl.items || []).length})</h4><button class="btn-del-sm" onclick="deleteLocalPlaylist(${idx})">${ICO_TRASH}</button></div>${itemsHtml}</div>`;
    }).join("");
    box.innerHTML = html;
}

function createNewLocalPlaylist() {
    const input = document.getElementById("newPlaylistNameInput");
    const name = (input ? input.value : "").trim();
    if (!name) return;
    localPlaylists.push({ name, items: [] });
    localStorage.setItem("gatoplay_vlc_playlists", JSON.stringify(localPlaylists));
    renderLocalPlaylistsView();
}

function deleteLocalPlaylist(idx) { localPlaylists.splice(idx, 1); localStorage.setItem("gatoplay_vlc_playlists", JSON.stringify(localPlaylists)); renderLocalPlaylistsView(); }
function removeTrackFromPlaylist(plIdx, trackIdx) { if (!localPlaylists[plIdx]) return; localPlaylists[plIdx].items.splice(trackIdx, 1); localStorage.setItem("gatoplay_vlc_playlists", JSON.stringify(localPlaylists)); renderLocalPlaylistsView(); }
function promptAddFileToPlaylist(uri, title) {
    if (!localPlaylists.length) localPlaylists.push({ name: "Mis Favoritos", items: [{ uri, title }] });
    else localPlaylists[0].items.push({ uri, title });
    localStorage.setItem("gatoplay_vlc_playlists", JSON.stringify(localPlaylists));
    alert(`Agregado a "${localPlaylists[0].name}"`);
}

function toggleVlcSearch() { const box = document.getElementById("vlcSearchBox"); box.classList.toggle("hidden"); if (!box.classList.contains("hidden")) document.getElementById("vlcSearchInput")?.focus(); }
function clearVlcSearchInput() { const input = document.getElementById("vlcSearchInput"); if (input) { input.value = ""; input.blur(); } renderVlcCurrentTab(); document.getElementById("vlcSearchBox")?.classList.add("hidden"); }
function filterLocalMedia(q) {
    const query = (q || "").toLowerCase().trim();
    const box = document.getElementById("localVideosContainer");
    const emptyState = document.getElementById("emptyLocalState");
    if (!query) { renderVlcCurrentTab(); return; }
    const filtered = allLocalFiles.filter(v => (v.title || "").toLowerCase().includes(query));
    if (!filtered.length) { emptyState.classList.remove("hidden"); { const _el = document.getElementById("vlcEmptyText"); if (_el) _el.textContent = `Sin resultados locales para "${q}".`; } box.innerHTML = ""; return; }
    emptyState.classList.add("hidden");
    box.innerHTML = filtered.map(v => createLocalMediaRowHtml(v)).join("");
}

function openApiConfig() {
    document.getElementById("apiConfigModal").classList.remove("hidden");
    if (typeof renderAccountCard === "function") renderAccountCard();
    if (typeof updateDownloadQualitySettingsSummary === "function") updateDownloadQualitySettingsSummary();
    if (typeof updateStreamQualitySettingsSummary === "function") updateStreamQualitySettingsSummary();
    document.getElementById("apiInputBox").value = localStorage.getItem("gato_saved_key_display") || localStorage.getItem("gato_saved_api") || "";
}

function saveApiFromSettings(inputId) {
    const rawVal = (document.getElementById(inputId) ? document.getElementById(inputId).value : "").trim();
    const resolvedUrl = resolveCatalogKeyOrUrl(rawVal);
    if (!resolvedUrl) return alert("Inserte su Llave de 15 dígitos o URL válida.");
    localStorage.setItem("gato_saved_key_display", rawVal);
    localStorage.setItem("gato_saved_api", resolvedUrl);
    document.getElementById("apiConfigModal").classList.add("hidden");
    activateStreamUiMode();
    if (isAndroidApp && window.AndroidBridge.saveApiUrl) window.AndroidBridge.saveApiUrl(resolvedUrl);
    fetchMergedCloudCatalog(resolvedUrl);
}

function clearApiConfig() {
    localStorage.removeItem(STORAGE_KEY); localStorage.removeItem("gato_saved_api"); localStorage.removeItem("gato_saved_key_display");
    catalogItems = [];
    if (isAndroidApp && window.AndroidBridge.saveApiUrl) window.AndroidBridge.saveApiUrl("");
    document.getElementById("apiConfigModal").classList.add("hidden");
    activateVlcUiMode();
}

let extractorBannerTimer = null;
window.onExtractorStatus = function(msg) {
    const b = document.getElementById("extractorBanner");
    const txt = document.getElementById("extractorMsg");
    if (!b || !txt) return;
    txt.textContent = msg;
    b.classList.remove("hidden");
    if (extractorBannerTimer) clearTimeout(extractorBannerTimer);
    extractorBannerTimer = setTimeout(() => { b.classList.add("hidden"); }, 2500);
};

window.onCatalogLoaded = function(jsonStr, err) {
    if (err || !jsonStr) return;
    try {
        const parsed = JSON.parse(jsonStr);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        processCatalogData(parsed);
    } catch (e) {}
};

function processCatalogData(data) {
    if (data && data.site_config) siteConfig = Object.assign({ hero_mode: "recent", hero_count: 5, hero_timer: 5000 }, data.site_config);
    catalogItems = Array.isArray(data) ? data : (data.items || data.movies || data.peliculas || []);
    renderCurrentStreamView();

    const detailModal = document.getElementById("detailModal");
    if (currentActiveItem && detailModal && !detailModal.classList.contains("hidden")) {
        const updatedItem = catalogItems.find(i => String(i.id) === String(currentActiveItem.id));
        if (updatedItem) openDetailModal(updatedItem.id);
    }
}

function renderCurrentStreamView() {
    const emptyBox = document.getElementById("emptyCatalogState");
    const heroWrap = document.getElementById("heroCarouselWrap");
    const cwRow = document.getElementById("continueWatchingRow");
    const carousels = document.getElementById("carouselsContainer");
    const gridWrap = document.getElementById("filteredGridWrap");

    if (!catalogItems.length) {
        emptyBox.classList.remove("hidden"); heroWrap.classList.add("hidden"); cwRow.classList.add("hidden"); carousels.innerHTML = ""; gridWrap.classList.add("hidden"); return;
    }
    emptyBox.classList.add("hidden");

    if (currentFilterMode === "favs") currentFilterMode = "all";

    let subset = catalogItems;
    if (currentFilterMode === "movie") subset = catalogItems.filter(i => i.type !== "series");
    else if (currentFilterMode === "series") subset = catalogItems.filter(i => i.type === "series");

    gridWrap.classList.add("hidden");
    carousels.classList.remove("hidden");
    if (window.GatoProfiles) subset = window.GatoProfiles.filterCatalogForProfile(subset);
    renderHeroCarousel(window.GatoProfiles ? window.GatoProfiles.prioritizeHeroItems(subset) : subset);
    renderContinueWatching(subset);
    renderCategoryCarousels(subset, currentFilterMode);
}

function renderHeroCarousel(items) {
    const wrap = document.getElementById("heroCarouselWrap");
    const slider = document.getElementById("heroSlider");
    const dotsBox = document.getElementById("heroDots");

    if (!items.length) { wrap.classList.add("hidden"); return; }
    const maxCount = Math.max(1, Math.min(10, Number(siteConfig.hero_count || 5)));
    const heroMode = siteConfig.hero_mode || "recent";
    const heroYearCfg = String(siteConfig.hero_year || "current");
    const targetYear = heroYearCfg === "current" ? String(new Date().getFullYear()) : heroYearCfg;

    const itemMatchesYear = (i, yr) => String(i.year || i.release_date || "").trim().startsWith(yr);
    const getTmdbKey = (i) => {
        const raw = String(i.tmdb_id || i.id || "").trim();
        const m = raw.match(/(\d+)$/);
        return m ? ("tmdb_" + m[1]) : raw;
    };

    let pool = items;
    if (heroMode === "premiere") {
        const byYear = items.filter(i => itemMatchesYear(i, targetYear));
        if (byYear.length) pool = byYear;
    } else if (heroMode === "tmdb_top") {
        const rankedIds = Array.isArray(siteConfig.hero_tmdb_ids) ? siteConfig.hero_tmdb_ids.map(String) : [];
        const byKey = new Map();
        items.forEach(i => {
            byKey.set(String(i.id), i);
            byKey.set(getTmdbKey(i), i);
        });
        const picked = [];
        const usedIds = new Set();
        rankedIds.forEach(rk => {
            const found = byKey.get(rk);
            if (found && !usedIds.has(String(found.id))) {
                usedIds.add(String(found.id));
                picked.push(found);
            }
        });
        const sameYearRest = items
            .filter(i => !usedIds.has(String(i.id)) && itemMatchesYear(i, targetYear))
            .sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0));
        sameYearRest.forEach(i => {
            usedIds.add(String(i.id));
            picked.push(i);
        });
        if (picked.length) {
            pool = picked;
        } else {
            pool = items.slice().sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0));
        }
    } else if (heroMode === "featured") {
        const feat = items.filter(i => i.featured === true || Number(i.rating || 0) >= 7.5);
        if (feat.length) pool = feat;
    }
    const heroList = pool.slice(0, maxCount);
    wrap.classList.remove("hidden");

    const buildSlideHtml = (item, idx) => {
        const typeLabel = (item.type === "series" ? "SERIE" : "PELÍCULA") + " • TOP #" + (idx + 1);
        const gArr = normalizeGenresArray(item);
        const heroMeta = [...(gArr.length ? gArr.slice(0, 3) : ["Estreno", "Destacado"]), ...(item.year ? [String(item.year).slice(0, 4)] : [])];
        const genresTags = heroMeta.map(g => `<span>${escapeHtml(g)}</span>`).join('<span class="hero-dot-sep">•</span>');
        const inFav = favIds.includes(String(item.id));
        return `<div class="hero-slide" data-hero-id="${escapeHtml(String(item.id))}" style="background-image: url('${escapeHtml(gatoImgUrl(item.backdrop || item.poster, "hero"))}');" onclick="openDetailModal('${escapeQuotes(item.id)}')">
            <div class="hero-slide-gradient">
                <span class="hero-type-pill">${typeLabel}</span>
                <h2 class="hero-slide-title">${escapeHtml(item.title)}</h2>
                <div class="hero-genres-row">${genresTags}</div>
                <div class="hero-quick-actions" onclick="event.stopPropagation()">
                    <button class="hero-side-btn" onclick="toggleFavFromHero('${escapeQuotes(item.id)}')"><span class="icon-circle">${inFav ? ICO_CHECK : ICO_PLUS}</span><span>Favoritos</span></button>
                    <button class="hero-play-main" onclick="quickPlayFromHero('${escapeQuotes(item.id)}')">${ICO_PLAY}<span>Reproducir</span></button>
                    <button class="hero-side-btn" onclick="openDetailModal('${escapeQuotes(item.id)}')"><span class="icon-circle">${ICO_INFO}</span><span>Info</span></button>
                </div>
            </div>
        </div>`;
    };

    let slidesHtml = "";
    if (heroList.length > 1) slidesHtml += buildSlideHtml(heroList[heroList.length - 1], heroList.length - 1);
    heroList.forEach((item, idx) => { slidesHtml += buildSlideHtml(item, idx); });
    if (heroList.length > 1) slidesHtml += buildSlideHtml(heroList[0], 0);

    slider.innerHTML = slidesHtml;
    applyTmdbLogosToHero(heroList);
    if (heroList.length > 1) {
        setTimeout(() => { slider.scrollTo({ left: slider.clientWidth, behavior: "auto" }); }, 20);
    }
    dotsBox.innerHTML = heroList.map((_, idx) => `<span class="hero-dot ${idx === 0 ? "active" : ""}" onclick="scrollToHeroSlide(${heroList.length > 1 ? idx + 1 : idx})"></span>`).join("");

    if (heroAutoTimer) clearInterval(heroAutoTimer);
    const intervalMs = siteConfig.hero_timer !== undefined ? Number(siteConfig.hero_timer) : 5000;

    const restartHeroTimer = () => {
        if (heroAutoTimer) clearInterval(heroAutoTimer);
        if (heroList.length > 1 && intervalMs > 0) {
            heroAutoTimer = setInterval(() => {
                if (!slider.clientWidth) return;
                const nextIdx = Math.round(slider.scrollLeft / slider.clientWidth) + 1;
                slider.scrollTo({ left: slider.clientWidth * nextIdx, behavior: "smooth" });
                if (nextIdx >= heroList.length + 1) {
                    setTimeout(() => { slider.scrollTo({ left: slider.clientWidth, behavior: "auto" }); }, 480);
                }
            }, intervalMs);
        }
    };

    window._restartHeroAutoTimer = restartHeroTimer;
    slider.ontouchstart = () => { if (heroAutoTimer) clearInterval(heroAutoTimer); };
    slider.onpointerdown = () => { if (heroAutoTimer) clearInterval(heroAutoTimer); };
    slider.ontouchend = () => restartHeroTimer();
    slider.onpointerup = () => restartHeroTimer();
    slider.ontouchcancel = () => restartHeroTimer();

    restartHeroTimer();
}

function scrollToHeroSlide(index) {
    const slider = document.getElementById("heroSlider");
    if (slider) slider.scrollTo({ left: slider.clientWidth * index, behavior: "smooth" });
    if (typeof window._restartHeroAutoTimer === "function") window._restartHeroAutoTimer();
}

function toggleFavFromHero(itemId) {
    const id = String(itemId);
    const wasFav = favIds.includes(id);
    if (wasFav) favIds = favIds.filter(x => x !== id); else favIds.push(id);
    localStorage.setItem("gatoplay_fav_ids", JSON.stringify(favIds));
    if (window.GatoProfiles) window.GatoProfiles.onFavsChanged(!wasFav ? catalogItems.find(x => String(x.id) === id) : null);
    renderCurrentStreamView();
}

function quickPlayFromHero(itemId) {
    const item = catalogItems.find(i => String(i.id) === String(itemId));
    if (!item) return;
    if (item.type === "series" && item.seasons && item.seasons[0] && item.seasons[0].episodes && item.seasons[0].episodes[0]) {
        const epUrl = getPrimaryItemUrl(item.seasons[0].episodes[0], 0);
        if (epUrl) { runStreamOrDownload(epUrl, item.title + " - T1 E1", "PLAY", item, "T1 E1", getAllItemUrls(item.seasons[0].episodes[0])); return; }
    }
    const mainUrl = getPrimaryItemUrl(item, 0);
    if (mainUrl) { runStreamOrDownload(mainUrl, item.title, "PLAY", item, "", getAllItemUrls(item)); return; }
    openDetailModal(item.id);
}

function renderContinueWatching(currentSubset) {
    const row = document.getElementById("continueWatchingRow");
    const scroller = document.getElementById("continueWatchingScroller");
    const gridWrap = document.getElementById("filteredGridWrap");
    if (gridWrap && !gridWrap.classList.contains("hidden")) {
        row.classList.add("hidden");
        return;
    }
    const subsetIds = new Set(currentSubset.map(i => String(i.id)));
    const validCw = continueWatchingList.map(entry => {
        const item = catalogItems.find(i => String(i.id) === String(entry.id));
        return item && subsetIds.has(String(item.id)) ? { item, entry } : null;
    }).filter(Boolean);

    if (!validCw.length) { row.classList.add("hidden"); return; }
    row.classList.remove("hidden");
    scroller.innerHTML = validCw.map(({item, entry}) => {
        const subtitle = entry.epLabel ? (entry.epLabel + " • " + (entry.remainingText || "En curso")) : (entry.remainingText || "En curso");
        return `<div class="cw-card" onclick="resumeFromContinueWatching('${escapeQuotes(item.id)}')">
            <div class="cw-thumb cw-thumb-cinema">
                <img src="${escapeHtml(item.backdrop || item.poster || window.FALLBACK_POSTER)}" onerror="this.src=window.FALLBACK_POSTER">
                <div class="cw-cinema-grad"></div>
                <div class="cw-cinema-title">${escapeHtml(item.title || "")}</div>
                <div class="cw-progress-track"><div class="cw-progress-bar" style="width:${entry.progress || 15}%"></div></div>
            </div>
            <div class="cw-meta-row">
                <span class="cw-meta-text">${escapeHtml(subtitle)}</span>
                <button class="cw-remove-btn" onclick="event.stopPropagation(); removeContinueWatching('${escapeQuotes(item.id)}')">✕</button>
            </div>
        </div>`;
    }).join("");
}

function saveToContinueWatching(item, epLabel, streamUrl, streamTitle) {
    if (!item) return;
    const prev = continueWatchingList.find(x => String(x.id) === String(item.id));
    continueWatchingList = continueWatchingList.filter(x => String(x.id) !== String(item.id));
    continueWatchingList.unshift({
        id: item.id, title: item.title, epLabel: epLabel || "", remainingText: prev ? prev.remainingText : "En curso",
        progress: prev ? prev.progress : 15, lastUrl: streamUrl || "", lastTitle: streamTitle || item.title
    });
    localStorage.setItem("gatoplay_continue_watching", JSON.stringify(continueWatchingList));
    if (window.GatoProfiles) window.GatoProfiles.onPlaybackStarted(item);
    renderCurrentStreamView();
}

function resumeFromContinueWatching(itemId) {
    openDetailModal(itemId);
}

function removeContinueWatching(itemId) {
    continueWatchingList = continueWatchingList.filter(x => String(x.id) !== String(itemId));
    localStorage.setItem("gatoplay_continue_watching", JSON.stringify(continueWatchingList));
    if (window.GatoProfiles) window.GatoProfiles.onProgressUpdated();
    renderCurrentStreamView();
}

const CAROUSEL_MAX_ITEMS = 20;
let currentCarouselGroupsMap = {};

function createSeeAllCardHtml(groupKey, totalCount) {
    const escKey = escapeQuotes(groupKey);
    return `<div class="media-card see-all-card" onclick="openCarouselGroupAll('${escKey}')">` +
        `<div class="card-poster see-all-poster">` +
        `<div class="see-all-icon-circle">` +
        `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>` +
        `</div>` +
        `<span class="see-all-label">Ver todos</span>` +
        
        `</div>` +
        `</div>`;
}

let savedCarouselViewState = null;

function openCarouselGroupAll(groupKey) {
    const keyStr = String(groupKey || "");
    const group = currentCarouselGroupsMap[keyStr];
    if (!group || !Array.isArray(group.list)) return;

    const safeSelKey = (window.CSS && typeof CSS.escape === "function") ? CSS.escape(keyStr) : keyStr.replace(/"/g, '\"');
    const rowEl = document.querySelector(`#carouselsContainer .catalog-row[data-group-key="${safeSelKey}"]`);
    const scrollerEl = rowEl ? rowEl.querySelector(".row-scroller") : null;
    savedCarouselViewState = {
        groupKey: keyStr,
        filterMode: currentFilterMode,
        scrollY: window.scrollY || document.documentElement.scrollTop || 0,
        scrollLeft: scrollerEl ? scrollerEl.scrollLeft : 0
    };

    closeModal();
    switchDock("stream");
    document.getElementById("heroCarouselWrap").classList.add("hidden");
    document.getElementById("continueWatchingRow").classList.add("hidden");
    document.getElementById("carouselsContainer").classList.add("hidden");
    document.getElementById("filteredGridWrap").classList.remove("hidden");
    document.getElementById("filteredTitle").textContent = group.title;
    mountProgressiveHtmlGrid(document.getElementById("filteredGrid"), group.list, i => createCardHtml(i, Boolean(group.isFavRow)), 48);
    window.scrollTo({ top: 0, behavior: "auto" });
}

function closeFilteredGridToCarousels() {
    const gridWrap = document.getElementById("filteredGridWrap");
    const carousels = document.getElementById("carouselsContainer");
    const heroWrap = document.getElementById("heroCarouselWrap");
    const slider = document.getElementById("heroSlider");

  disconnectProgressiveGrid(document.getElementById("filteredGrid"));
    if (gridWrap) gridWrap.classList.add("hidden");
    if (carousels) carousels.classList.remove("hidden");
    if (heroWrap && slider && slider.children.length > 0) {
        heroWrap.classList.remove("hidden");
    }

    let subset = catalogItems;
    if (currentFilterMode === "movie") subset = catalogItems.filter(i => i.type !== "series");
    else if (currentFilterMode === "series") subset = catalogItems.filter(i => i.type === "series");
    renderContinueWatching(subset);

    const snap = savedCarouselViewState;
    savedCarouselViewState = null;
    requestAnimationFrame(() => {
        if (snap && snap.filterMode === currentFilterMode) {
            window.scrollTo({ top: snap.scrollY, behavior: "auto" });
            const safeSelKey = (window.CSS && typeof CSS.escape === "function") ? CSS.escape(snap.groupKey) : snap.groupKey.replace(/"/g, '\"');
            const rowEl = document.querySelector(`#carouselsContainer .catalog-row[data-group-key="${safeSelKey}"]`);
            const scrollerEl = rowEl ? rowEl.querySelector(".row-scroller") : null;
            if (scrollerEl && snap.scrollLeft > 0) {
                scrollerEl.scrollLeft = snap.scrollLeft;
            }
        }
    });
}

function renderCategoryCarousels(items, filterMode) {
    const container = document.getElementById("carouselsContainer");
    if (!items.length) { container.innerHTML = ""; return; }

    const topRated = [...items].sort((a, b) => parseFloat(b.rating || 0) - parseFloat(a.rating || 0)).slice(0, 10);
    const top10Html = topRated.length ? `<div class="catalog-row"><div class="row-header"><h3>Top 10 ${filterMode === "movie" ? "Películas" : (filterMode === "series" ? "Series" : "en Gato Play")} hoy <span class="row-chevron">›</span></h3></div><div class="row-scroller" style="overflow-y:hidden; padding-right:16px;">${topRated.map((item, idx) => createTop10CardHtml(item, idx + 1)).join("")}</div></div>` : "";

    // Recién agregados siempre en orden real de ingreso (nunca pasa por dailySeededShuffle)
    const recentItemsOrdered = items.slice();
    const groups = [];
    if (filterMode === "movie") groups.push({ key: "recent_movie", title: "Películas recién agregadas", list: recentItemsOrdered });
    else if (filterMode === "series") groups.push({ key: "recent_series", title: "Series recién agregadas", list: recentItemsOrdered });
    else groups.push({ key: "recent_all", title: "Recién agregados", list: recentItemsOrdered });

    if (filterMode === "all") {
        const favList = favIds
            .slice()
            .reverse()
            .map(fid => catalogItems.find(i => String(i.id) === String(fid)))
            .filter(Boolean);
        if (favList.length > 0) {
            groups.push({ key: "favs_all", title: "Favoritos", list: favList, isFavRow: true });
        }
    }

    if (window.GatoProfiles) {
        const recGroup = window.GatoProfiles.getRecommendedGroup(items, filterMode);
        if (recGroup) groups.push(recGroup);
    }

    const nowDate = new Date();
    const dayKey24h = `${nowDate.getFullYear()}-${nowDate.getMonth() + 1}-${nowDate.getDate()}`;
    const dailySeededShuffle = (arr, saltKey) => {
        const a = [...arr];
        const seedStr = `${dayKey24h}:${filterMode}:${saltKey}`;
        let seed = 2166136261 >>> 0;
        for (let k = 0; k < seedStr.length; k++) {
            seed ^= seedStr.charCodeAt(k);
            seed = Math.imul(seed, 16777619) >>> 0;
        }
        const nextRand = () => {
            seed = (seed + 0x6D2B79F5) >>> 0;
            let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(nextRand() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    };

    const normGenreKey = (s) => String(s || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const genreMap = {};
    items.forEach(item => {
        const seenInItem = new Set();
        normalizeGenresArray(item).forEach(gName => {
            const key = normGenreKey(gName);
            if (!key || seenInItem.has(key)) return;
            seenInItem.add(key);
            if (!genreMap[key]) genreMap[key] = { label: gName, list: [] };
            genreMap[key].list.push(item);
        });
    });
    const sortedGenreKeys = Object.keys(genreMap).sort();
    const orderedGenreKeys = window.GatoProfiles
        ? window.GatoProfiles.orderGenreKeysByTaste(sortedGenreKeys, dailySeededShuffle)
        : dailySeededShuffle(sortedGenreKeys, "genres_order");
    orderedGenreKeys.forEach(key => {
        const entry = genreMap[key];
        if (entry && entry.list.length > 0) {
            const gName = entry.label;
            groups.push({
                key: `genre_${filterMode}_${key}`,
                title: filterMode === "movie" ? `Películas de ${gName}` : (filterMode === "series" ? `Series de ${gName}` : gName),
                list: dailySeededShuffle(entry.list, `genre:${key}`)
            });
        }
    });

    currentCarouselGroupsMap = {};
    const rowsHtml = groups.filter(g => g.list && g.list.length > 0).map(g => {
        currentCarouselGroupsMap[g.key] = g;
        const limitedItems = g.list.slice(0, CAROUSEL_MAX_ITEMS);
        const cardsHtml = limitedItems.map(i => createCardHtml(i, Boolean(g.isFavRow))).join("");
        const seeAllHtml = createSeeAllCardHtml(g.key, g.list.length);
        const escKey = escapeQuotes(g.key);
        return `<div class="catalog-row" data-group-key="${escapeHtml(g.key)}">` +
            `<div class="row-header" style="cursor:pointer;" onclick="openCarouselGroupAll('${escKey}')"><h3>${escapeHtml(g.title)} <span class="row-chevron">›</span></h3></div>` +
            `<div class="row-scroller" style="overflow-y:hidden;">${cardsHtml}${seeAllHtml}</div>` +
            `</div>`;
    }).join("");

    container.innerHTML = top10Html + rowsHtml;
    if (typeof window.renderHomeAdBanner === "function") window.renderHomeAdBanner();
}

let __favPressTimer = null;
let __favPressStartX = 0;
let __favPressStartY = 0;
let __favLongPressFired = false;
let __favPendingRemoveId = "";

function startFavCardPress(e, itemId, el) {
    __favLongPressFired = false;
    if (__favPressTimer) clearTimeout(__favPressTimer);
    if (e && e.touches && e.touches[0]) {
        __favPressStartX = e.touches[0].clientX;
        __favPressStartY = e.touches[0].clientY;
    } else if (e) {
        __favPressStartX = e.clientX || 0;
        __favPressStartY = e.clientY || 0;
    }
    if (el) el.classList.add("is-pressing");
    __favPressTimer = setTimeout(() => {
        __favPressTimer = null;
        __favLongPressFired = true;
        if (el) el.classList.remove("is-pressing");
        if (navigator.vibrate) {
            try { navigator.vibrate(25); } catch (_) {}
        }
        openFavContextMenu(itemId);
    }, 480);
}

function moveFavCardPress(e, el) {
    if (!__favPressTimer) return;
    const pt = (e && e.touches && e.touches[0]) ? e.touches[0] : e;
    if (!pt) return;
    if (Math.abs(pt.clientX - __favPressStartX) > 10 || Math.abs(pt.clientY - __favPressStartY) > 10) {
        cancelFavCardPress(el);
    }
}

function cancelFavCardPress(el) {
    if (__favPressTimer) {
        clearTimeout(__favPressTimer);
        __favPressTimer = null;
    }
    if (el) el.classList.remove("is-pressing");
}

function handleFavCardClick(e, itemId) {
    if (__favLongPressFired) {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        __favLongPressFired = false;
        return;
    }
    openDetailModal(itemId);
}

function openFavContextMenu(itemId) {
    const id = String(itemId || "");
    const item = catalogItems.find(i => String(i.id) === id);
    const modal = document.getElementById("favContextModal");
    const sheet = document.getElementById("favContextSheet");
    if (!item || !modal) return;
    __favPendingRemoveId = id;
    const titleEl = document.getElementById("favCtxTitle");
    const posterEl = document.getElementById("favCtxPoster");
    if (titleEl) titleEl.textContent = item.title || "Título";
    if (posterEl) {
        posterEl.src = item.poster || window.FALLBACK_POSTER;
        posterEl.onerror = function() { this.src = window.FALLBACK_POSTER; };
    }
    if (sheet) sheet.style.transform = "";
    modal.classList.remove("hidden");
    requestAnimationFrame(() => {
        modal.classList.add("is-open");
    });
}

function closeFavContextMenu() {
    const modal = document.getElementById("favContextModal");
    const sheet = document.getElementById("favContextSheet");
    __favPendingRemoveId = null;
    if (!modal || modal.classList.contains("hidden")) return;
    modal.classList.remove("is-open");
    setTimeout(() => {
        modal.classList.add("hidden");
        if (sheet) sheet.style.transform = "";
    }, 230);
}

function confirmRemoveFromFavs() {
    if (!__favPendingRemoveId) return;
    const targetId = String(__favPendingRemoveId);
    favIds = favIds.filter(x => String(x) !== targetId);
    localStorage.setItem("gatoplay_fav_ids", JSON.stringify(favIds));
    closeFavContextMenu();
    renderCurrentStreamView();
}

function createCardHtml(item, isFavCard = false) {
    const escId = escapeQuotes(item.id);
    const posterHtml = `<div class="card-poster"><img src="${escapeHtml(gatoImgUrl(item.poster || item.backdrop, "poster"))}" loading="lazy" decoding="async" draggable="false" onerror="this.src=window.FALLBACK_POSTER"></div>`;
    if (!isFavCard) {
        return `<div class="media-card" onclick="openDetailModal('${escId}')">${posterHtml}</div>`;
    }
    return `<div class="media-card fav-carousel-card" ontouchstart="startFavCardPress(event, '${escId}', this)" ontouchmove="moveFavCardPress(event, this)" ontouchend="cancelFavCardPress(this)" ontouchcancel="cancelFavCardPress(this)" onmousedown="startFavCardPress(event, '${escId}', this)" onmouseup="cancelFavCardPress(this)" onmouseleave="cancelFavCardPress(this)" oncontextmenu="event.preventDefault(); cancelFavCardPress(this); openFavContextMenu('${escId}'); return false;" onclick="handleFavCardClick(event, '${escId}')">${posterHtml}</div>`;
}
function createTop10CardHtml(item, rankNum) {
    const rankStr = String(rankNum).padStart(2, "0");
    const posterUrl = escapeHtml(gatoImgUrl(item.poster || item.backdrop, "poster"));
    return `
        <div class="gato-glass-top10-card" onclick="openDetailModal('${escapeQuotes(item.id)}')">
            <div class="gato-glass-poster-wrap">
                <img src="${posterUrl}" alt="${escapeHtml(item.title || "")}" loading="lazy" onerror="this.src=window.FALLBACK_POSTER">
                <div class="gato-glass-strip">
                    <span class="gato-glass-rank">TOP ${rankStr}</span>
                </div>
            </div>
        </div>
    `;
}

const RAIL_DOCK_BY_FILTER = { all: "dock-stream", movie: "dock-movies", series: "dock-series" };

function setRailCurrent(dockId) {
    document.querySelectorAll("#dock-stream-bar .dock-btn").forEach(b => b.classList.toggle("rail-current", b.id === dockId));
}

function filterTopMenu(filterType, btnEl) {
    if (typeof closeModal === "function") closeModal();
    const sBox = document.getElementById("streamSearchWrap");
    const sInput = document.getElementById("globalSearch");
    if (sBox) sBox.classList.add("hidden");
    if (sInput) { sInput.value = ""; sInput.blur(); }

    document.querySelectorAll(".top-pill").forEach(b => b.classList.remove("active"));
    if (btnEl) btnEl.classList.add("active");
    currentFilterMode = filterType;

    ["stream", "local", "downloads", "search"].forEach(v => {
        const el = document.getElementById("view-" + v);
        const btn = document.getElementById("dock-" + v);
        if (el) el.classList.add("hidden");
        if (btn) btn.classList.remove("active");
    });
    document.getElementById("view-more").classList.add("hidden");
    const hdrStream = document.getElementById("header-stream");
    if (hdrStream) hdrStream.classList.remove("hidden");
    document.getElementById("view-stream").classList.remove("hidden");
    document.querySelectorAll("#dock-stream-bar .dock-btn").forEach(b => b.classList.remove("active"));
    const homeDock = document.getElementById("dock-stream");
    if (homeDock) {
        homeDock.classList.remove("hidden");
        homeDock.classList.toggle("active", filterType === "all");
    }
    if (typeof syncStreamHeaderScroll === "function") syncStreamHeaderScroll();
    setRailCurrent(RAIL_DOCK_BY_FILTER[filterType] || "dock-stream");
    renderCurrentStreamView();
}

function formatMovieDuration(raw) {
    if (raw === null || raw === undefined) return "";
    const s = String(raw).trim();
    if (!s || s === "0") return "";
    if (/[a-zA-Z]/.test(s)) return s;
    const mins = parseInt(s, 10);
    if (!Number.isFinite(mins) || mins <= 0) return "";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

async function applyDetailDuration(item) {
    const el = document.getElementById("mStatDuration");
    if (!el) return;
    if (!item || item.type === "series") {
        el.textContent = "";
        el.style.display = "none";
        return;
    }
    const direct = formatMovieDuration(item.duration || item.runtime || item.duracion);
    if (direct) {
        el.textContent = "• " + direct;
        el.style.display = "inline";
        return;
    }
    el.textContent = "";
    el.style.display = "none";

    const key = (typeof TMDB_API_KEY !== "undefined" && TMDB_API_KEY)
        ? TMDB_API_KEY
        : ((typeof TMDB_KEY !== "undefined" && TMDB_KEY)
            ? TMDB_KEY
            : (localStorage.getItem("tmdb_api_key") || "a62e8cfd975bb03190263788e2ba9a89"));
    if (!key) return;

    try {
        let tmdbId = null;
        const rawId = String(item.tmdb_id || item.id || "").trim();
        const m = rawId.match(/^(?:tmdb_)?(\d+)$/i);
        if (m) tmdbId = m[1];

        if (!tmdbId && item.title) {
            const yParam = item.year ? `&year=${encodeURIComponent(String(item.year).slice(0, 4))}` : "";
            const sRes = await fetch(`https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(key)}&language=es-MX&query=${encodeURIComponent(item.title)}${yParam}`);
            if (sRes.ok) {
                const sData = await sRes.json();
                if (sData.results && sData.results.length) tmdbId = sData.results[0].id;
            }
        }
        if (!tmdbId) return;

        const res = await fetch(`https://api.themoviedb.org/3/movie/${tmdbId}?api_key=${encodeURIComponent(key)}&language=es-MX`);
        if (!res.ok) return;
        const d = await res.json();
        const fmt = formatMovieDuration(d.runtime);
        if (fmt) {
            item.runtime = d.runtime;
            if (currentActiveItem && String(currentActiveItem.id) === String(item.id)) {
                el.textContent = "• " + fmt;
                el.style.display = "inline";
            }
        }
    } catch (_) {}
}

function renderRatingRingHtml(ratingVal) {
    const num = parseFloat(String(ratingVal || "0").replace(",", "."));
    const pct = Number.isFinite(num)
        ? Math.max(0, Math.min(100, Math.round(num <= 10 ? num * 10 : num)))
        : 0;
    const r = 14;
    const c = +(2 * Math.PI * r).toFixed(2);
    const offset = +(c * (1 - pct / 100)).toFixed(2);
    return `<svg class="rating-ring-svg" viewBox="0 0 34 34" aria-hidden="true">` +
        `<circle class="rating-ring-track" cx="17" cy="17" r="${r}"></circle>` +
        `<circle class="rating-ring-fill" cx="17" cy="17" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${offset}"></circle>` +
        `</svg><span class="rating-ring-val">${pct}<sup>%</sup></span>`;
}

function openDetailModal(itemId) {
    if (typeof window.renderDetailAdBanner === "function") window.renderDetailAdBanner();
    if (typeof stopHeroTrailer === 'function') stopHeroTrailer();
    const item = catalogItems.find(i => String(i.id) === String(itemId));
    if (!item) return;
    currentActiveItem = item;
    selectedServerIndex = 0;

    const isSeries = item.type === "series";
    document.getElementById("mHeroBackdrop").style.backgroundImage = `url('${item.backdrop || item.poster || window.FALLBACK_POSTER}')`;
    const mTitleEl = document.getElementById("mTitle"); mTitleEl.classList.remove("has-logo"); mTitleEl.textContent = item.title;
    applyTmdbLogoToDetail(item);
    document.getElementById("mStatYear").textContent = item.year || "2026";
    applyDetailDuration(item);
    document.getElementById("mStatLang").textContent = item.language || "LATINO";
    document.getElementById("mStatRating").innerHTML = renderRatingRingHtml(item.rating || "8.5");

    const genresArr = normalizeGenresArray(item);
    document.getElementById("mGenresLine").innerHTML = genresArr.map(g => `<span class="genre-chip-hbo" style="cursor:pointer;" onclick="filterByGenreClicked('${escapeQuotes(g)}')">${escapeHtml(g)}</span>`).join("");

    document.getElementById("mSynopsis").textContent = item.synopsis || "Sin descripción disponible.";
    renderDetailCast(item);
    document.getElementById("mDetailType").textContent = isSeries ? "SERIE" : "PELÍCULA";
    document.getElementById("mDetailLang").textContent = item.language || "LATINO";
    document.getElementById("mDetailQuality").textContent = item.quality || "1080p";
    document.getElementById("mDetailGenres").textContent = genresArr.join(", ");

    const favBtn = document.getElementById("mBtnFav");
    const isFav = favIds.includes(String(item.id));
    favBtn.innerHTML = (isFav ? ICO_CHECK : ICO_PLUS) + ` <span>${isFav ? "En Favoritos" : "Favoritos"}</span>`;
    favBtn.title = isFav ? "Quitar de Favoritos" : "Añadir a Favoritos";
    favBtn.setAttribute("aria-label", favBtn.title);
    favBtn.onclick = function() {
        if (favIds.includes(String(item.id))) favIds = favIds.filter(id => id !== String(item.id)); else favIds.push(String(item.id));
        localStorage.setItem("gatoplay_fav_ids", JSON.stringify(favIds));
        const added = favIds.includes(String(item.id));
        favBtn.innerHTML = (added ? ICO_CHECK : ICO_PLUS) + ` <span>${added ? "En Favoritos" : "Favoritos"}</span>`;
        favBtn.title = added ? "Quitar de Favoritos" : "Añadir a Favoritos";
        favBtn.setAttribute("aria-label", favBtn.title);
        renderCurrentStreamView();
    };

    setupCleanPlaybackButtons(item);
    setupContinueAndRestartUI(item);

    const tabEp = document.getElementById("tabBtnEpisodes");
    if (isSeries) {
        tabEp.classList.remove("hidden");
        setupSeasonPicker(item, 0);
        renderSelectedSeason();
    } else {
        tabEp.classList.add("hidden");
    }

    renderRelatedMovies(item);
    switchModalTab(isSeries ? "episodes" : "related");
    document.getElementById("detailModal").classList.remove("hidden");
    document.getElementById("detailModal").scrollTop = 0;
    updateSynopsisToggle();
}
function _castToText(v) {
    if (!v) return "";
    const arr = Array.isArray(v) ? v : String(v).split(",");
    return arr.map(x => (x && typeof x === "object") ? (x.name || x.original_name || "") : String(x)).map(s => s.trim()).filter(Boolean).slice(0, 8).join(", ");
}
function renderDetailCast(item) {
    const block = document.getElementById("mCastBlock");
    const el = document.getElementById("mCast");
    if (!block || !el) return;
    const cast = _castToText(item.cast || item.actors);
    const director = _castToText(item.director);
    const parts = [];
    if (cast) parts.push(cast);
    if (director) parts.push("Dirección: " + director);
    el.textContent = parts.join(" · ");
    block.classList.toggle("hidden", parts.length === 0);
}
function updateSynopsisToggle() {
    const syn = document.getElementById("mSynopsis");
    const more = document.getElementById("mSynopsisMore");
    if (!syn || !more) return;
    syn.classList.remove("expanded");
    more.textContent = "Ver más";
    more.classList.add("hidden");
    requestAnimationFrame(() => {
        if (syn.scrollHeight > syn.clientHeight + 1) more.classList.remove("hidden");
    });
}
function toggleSynopsis() {
    const syn = document.getElementById("mSynopsis");
    const more = document.getElementById("mSynopsisMore");
    if (!syn || !more) return;
    const open = syn.classList.toggle("expanded");
    more.textContent = open ? "Ver menos" : "Ver más";
}
function filterByGenreClicked(genreName) {
    closeModal();
    switchDock("stream");
    const targetKey = canonicalGenreKey(genreName);
    let baseList = catalogItems;
    if (currentFilterMode === "movie") baseList = catalogItems.filter(i => i.type !== "series");
    else if (currentFilterMode === "series") baseList = catalogItems.filter(i => i.type === "series");
    const matched = baseList.filter(i => normalizeGenresArray(i).some(g => canonicalGenreKey(g) === targetKey));
    document.getElementById("heroCarouselWrap").classList.add("hidden");
    document.getElementById("continueWatchingRow").classList.add("hidden");
    document.getElementById("carouselsContainer").classList.add("hidden");
    document.getElementById("filteredGridWrap").classList.remove("hidden");
    document.getElementById("filteredTitle").textContent = genreName;
    mountProgressiveHtmlGrid(document.getElementById("filteredGrid"), matched, i => createCardHtml(i), 48);
    window.scrollTo({ top: 0, behavior: "auto" });
}

function checkIfTitleIsOffline(titleStr) {
    if (!isAndroidApp || !window.AndroidBridge.getLocalOfflineUriIfExists) return "";
    try { return window.AndroidBridge.getLocalOfflineUriIfExists(String(titleStr || "")) || ""; } catch (e) { return ""; }
}


function _normDlTitle(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function getLiveDownloadsSnapshot() {
    if (!isAndroidApp || !window.AndroidBridge || !window.AndroidBridge.getDownloadedMovies) return [];
    try {
        const parsed = JSON.parse(window.AndroidBridge.getDownloadedMovies() || "[]");
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function getEpisodeRealDownloadState(fullEpTitle, shortEpTitle, snapshot) {
    const list = Array.isArray(snapshot) ? snapshot : getLiveDownloadsSnapshot();
    const nFull = _normDlTitle(fullEpTitle);
    const nShort = _normDlTitle(shortEpTitle);

    const match = list.find(d => {
        const nt = _normDlTitle(d && d.title);
        if (!nt) return false;
        return nt === nFull || nt === nShort || (nShort && nt.includes(nShort));
    });

    if (match) {
        const st = String(match.status || "").toUpperCase();
        if (st === "COMPLETED") return { state: "COMPLETED", uri: match.uri || match.path || "" };
        if (st === "DOWNLOADING" || st === "QUEUED" || st === "PENDING") return { state: "DOWNLOADING", uri: "", progress: Number(match.progress || 0) };
        if (st === "PAUSED") return { state: "PAUSED", uri: "" };
    }

    // Respaldo solo si no aparece como activo/pausado en la lista en vivo
    const offlineUri = checkIfTitleIsOffline(fullEpTitle) || checkIfTitleIsOffline(shortEpTitle);
    if (offlineUri) return { state: "COMPLETED", uri: offlineUri };
    return { state: "NONE", uri: "" };
}

function getSeriesSeasonDownloadStats(item, seasonObj) {
    const eps = (seasonObj && Array.isArray(seasonObj.episodes)) ? seasonObj.episodes : [];
    const sNum = seasonObj ? (seasonObj.season || seasonObj.season_number || 1) : 1;
    const snapshot = getLiveDownloadsSnapshot();

    let completed = 0;
    let downloading = 0;
    const pendingList = [];

    eps.forEach((ep, idx) => {
        const eNum = ep.episode || ep.episode_number || (idx + 1);
        const epTag = `T${sNum} E${eNum}`;
        const fullEpTitle = item.title + " - " + epTag + (ep.title ? (" " + ep.title) : "");
        const shortEpTitle = item.title + " - " + epTag;
        const allUrls = sortUrlsByPriority(getAllItemUrls(ep), "DOWNLOAD");
        const firstUrl = allUrls[0] || "";
        const st = getEpisodeRealDownloadState(fullEpTitle, shortEpTitle, snapshot);

        if (st.state === "COMPLETED") {
            completed++;
        } else if (st.state === "DOWNLOADING") {
            downloading++;
        } else if (firstUrl) {
            pendingList.push({ firstUrl, fullEpTitle, epTag, allUrls });
        }
    });

    return { sNum, total: eps.length, completed, downloading, pendingList };
}

function enqueueSeasonDownload(item, seasonObj, skipQualityPrompt) {
    if (!skipQualityPrompt && shouldPromptDownloadQuality()) {
        openDownloadQualitySheet("download", () => enqueueSeasonDownload(item, seasonObj, true));
        return;
    }
    const stats = getSeriesSeasonDownloadStats(item, seasonObj);
    if (!stats.pendingList.length) {
        switchDock("downloads");
        closeModal();
        return;
    }

    // Encolar cada episodio pendiente escalonado respetando la calidad elegida
    stats.pendingList.forEach((epTask, i) => {
        setTimeout(() => {
            const epUrls = Array.isArray(epTask.allUrls) && epTask.allUrls.length ? epTask.allUrls : [epTask.firstUrl];
            const chosenUrl = epUrls[0] || epTask.firstUrl;
            if (isAndroidApp && window.AndroidBridge && window.AndroidBridge.setBackupServersJson) {
                window.AndroidBridge.setBackupServersJson(JSON.stringify(epUrls));
            }
            if (isAndroidApp && window.AndroidBridge && window.AndroidBridge.setPendingDownloadMeta) {
                window.AndroidBridge.setPendingDownloadMeta(JSON.stringify({
                    sourceUrl: chosenUrl,
                    poster: item.poster || item.backdrop || "",
                    backdrop: item.backdrop || item.poster || "",
                    isSeries: true,
                    seriesId: String(item.id || ""),
                    seriesTitle: String(item.title || ""),
                    epLabel: epTask.epTag
                }));
            }
            if (typeof __gatoSendSub === "function") {
                __gatoSendSub(epTask.fullEpTitle, item, epTask.epTag);
            }
            if (isAndroidApp && window.AndroidBridge && window.AndroidBridge.processRemoteServer) {
                window.AndroidBridge.processRemoteServer(chosenUrl, epTask.fullEpTitle, "DOWNLOAD");
            }
        }, i * 500);
    });

    closeModal();
    setTimeout(() => switchDock("downloads"), 600);
}

function updateSeriesMainDownloadButton(item) {
    const dlBtn = document.getElementById("mBtnMainDownload");
    if (!dlBtn || !item || item.type !== "series") return;

    const dd = document.getElementById("seasonDropdown");
    const sIdx = dd ? Number(dd.value || 0) : 0;
    const seasonObj = (item.seasons && item.seasons[sIdx]) ? item.seasons[sIdx] : (item.seasons && item.seasons[0] ? item.seasons[0] : null);
    if (!seasonObj) return;

    const stats = getSeriesSeasonDownloadStats(item, seasonObj);
    if (stats.total > 0 && stats.completed === stats.total) {
        dlBtn.innerHTML = ICO_CHECK + ` <span>Temporada ${stats.sNum} descargada</span>`;
        dlBtn.title = `Temporada ${stats.sNum} descargada`;
        dlBtn.setAttribute("aria-label", dlBtn.title);
        dlBtn.onclick = function() { switchDock("downloads"); closeModal(); };
    } else if (stats.downloading > 0) {
        dlBtn.innerHTML = ICO_DL + ` <span>Descargando T${stats.sNum} (${stats.completed}/${stats.total})</span>`;
        dlBtn.title = `Descargando temporada ${stats.sNum}: ${stats.completed} de ${stats.total}`;
        dlBtn.setAttribute("aria-label", dlBtn.title);
        dlBtn.onclick = function() { switchDock("downloads"); closeModal(); };
    } else if (stats.completed > 0 && stats.pendingList.length > 0) {
        dlBtn.innerHTML = ICO_DL + ` <span>Descargar T${stats.sNum} (${stats.pendingList.length} rest.)</span>`;
        dlBtn.title = `Descargar ${stats.pendingList.length} episodios restantes de la temporada ${stats.sNum}`;
        dlBtn.setAttribute("aria-label", dlBtn.title);
        dlBtn.onclick = function() { enqueueSeasonDownload(item, seasonObj); };
    } else {
        dlBtn.innerHTML = ICO_DL + ` <span>Descargar Temporada ${stats.sNum}</span>`;
        dlBtn.title = `Descargar temporada ${stats.sNum} (${stats.total} episodios)`;
        dlBtn.setAttribute("aria-label", dlBtn.title);
        dlBtn.onclick = function() { enqueueSeasonDownload(item, seasonObj); };
    }
}

function setupCleanPlaybackButtons(item) {
    const isSeries = item.type === "series";
    const playBtn = document.getElementById("mBtnMainPlay");
    const dlBtn = document.getElementById("mBtnMainDownload");
    const optsBar = document.getElementById("mCleanOptionsBar");
    if (optsBar) optsBar.classList.add("hidden");

    if (isSeries) {
        const s0 = item.seasons && item.seasons[0] ? item.seasons[0] : null;
        let targetEp = s0 && s0.episodes && s0.episodes[0] ? s0.episodes[0] : null;
        let targetSeasonNum = s0 ? (s0.season || s0.season_number || 1) : 1;
        let targetEpNum = targetEp ? (targetEp.episode || targetEp.episode_number || 1) : 1;
        let isResuming = false;

        const cachedMap = JSON.parse(localStorage.getItem("gatoplay_native_positions_map") || "{}");
        let bestMatchTag = "T" + targetSeasonNum + " E" + targetEpNum;

        if (item.seasons) {
            item.seasons.forEach(s => {
                const sNum = s.season || s.season_number || 1;
                (s.episodes || []).forEach(e => {
                    const eNum = e.episode || e.episode_number || 1;
                    const tag = "T" + sNum + " E" + eNum;
                    const entry = cachedMap[item.title + " - " + tag + (e.title ? (" " + e.title) : "")] || cachedMap[item.title + " - " + tag];
                    if (entry && entry.progress > 0 && entry.progress < 100) {
                        targetSeasonNum = sNum; targetEpNum = eNum; targetEp = e; bestMatchTag = tag; isResuming = true;
                    }
                });
            });
        }

        const allEpUrls = getAllItemUrls(targetEp);
        const firstUrl = allEpUrls[0] || "";
        const fullEpTitle = item.title + " - " + bestMatchTag + (targetEp && targetEp.title ? (" " + targetEp.title) : "");
        const localOfflineUri = checkIfTitleIsOffline(fullEpTitle) || checkIfTitleIsOffline(item.title + " - " + bestMatchTag);
        
        playBtn.innerHTML = ICO_PLAY + ` <span>${isResuming ? "Continuar" : "Reproducir"} ${bestMatchTag}${localOfflineUri ? " (Offline)" : ""}</span>`;
        playBtn.onclick = function() {
            if (localOfflineUri) playLocalFile(localOfflineUri, fullEpTitle);
            else if (firstUrl) runStreamOrDownload(firstUrl, fullEpTitle, "PLAY", item, bestMatchTag, allEpUrls);
        };

        updateSeriesMainDownloadButton(item);
        const _ddSeason = document.getElementById("seasonDropdown");
        if (_ddSeason) _ddSeason.addEventListener("change", () => updateSeriesMainDownloadButton(item));
    } else {
        const allMovieUrls = getAllItemUrls(item);
        const resolvedUrl = allMovieUrls[0] || "";
        const localOfflineUri = checkIfTitleIsOffline(item.title);

        playBtn.innerHTML = ICO_PLAY + ` <span>${localOfflineUri ? "Reproducir (Offline)" : "Reproducir"}</span>`;
        playBtn.onclick = function() {
            if (localOfflineUri) playLocalFile(localOfflineUri, item.title);
            else if (resolvedUrl) runStreamOrDownload(resolvedUrl, item.title, "PLAY", item, "", allMovieUrls);
            else alert("Este título aún no tiene enlaces disponibles.");
        };

        if (localOfflineUri) {
            dlBtn.innerHTML = ICO_CHECK + ` <span>Descargado</span>`;
            dlBtn.title = "Descargado en el dispositivo";
            dlBtn.setAttribute("aria-label", dlBtn.title);
            dlBtn.onclick = function() { switchDock("downloads"); closeModal(); };
        } else {
            dlBtn.innerHTML = ICO_DL + ` <span>Descargar</span>`;
            dlBtn.title = "Descargar";
            dlBtn.setAttribute("aria-label", dlBtn.title);
            dlBtn.onclick = function() {
                if (resolvedUrl) runStreamOrDownload(resolvedUrl, item.title, "DOWNLOAD", item, "", allMovieUrls);
                else alert("Este título aún no tiene enlaces disponibles.");
            };
        }
    }

    if (typeof window.refreshCastUiState === "function") window.refreshCastUiState();
}

const GATO_TMDB_SEASON_CACHE_KEY = "gato_tmdb_season_cache_v1";
const _gatoTmdbSeasonInflight = new Set();

function _readTmdbSeasonStore() {
    try { return JSON.parse(localStorage.getItem(GATO_TMDB_SEASON_CACHE_KEY) || "{}"); } catch (_) { return {}; }
}

function _writeTmdbSeasonStore(store) {
    try {
        const keys = Object.keys(store);
        if (keys.length > 60) {
            keys.sort((a, b) => (store[a].ts || 0) - (store[b].ts || 0))
                .slice(0, keys.length - 60)
                .forEach(k => delete store[k]);
        }
        localStorage.setItem(GATO_TMDB_SEASON_CACHE_KEY, JSON.stringify(store));
    } catch (_) {}
}

function getTmdbSeasonMetaCached(tmdbId, seasonNum) {
    if (!tmdbId) return null;
    const store = _readTmdbSeasonStore();
    const entry = store[`${tmdbId}_s${seasonNum}`];
    if (!entry || !entry.episodes) return null;
    if (Date.now() - (entry.ts || 0) > 7 * 24 * 3600 * 1000) return null;
    return entry.episodes;
}

function gatoFormatEpisodeRuntime(mins) {
    const m = parseInt(mins, 10);
    if (!Number.isFinite(m) || m <= 0) return "";
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem > 0 ? `${h}h ${rem}min` : `${h}h`;
}

async function resolveSeriesTmdbId(item) {
    if (!item) return "";
    if (item._resolvedTvTmdbId) return item._resolvedTvTmdbId;
    const rawId = String(item.tmdb_id || item.id || "").trim();
    const m = rawId.match(/^(?:tmdb_|tv_)?(\d+)$/i);
    if (m) {
        item._resolvedTvTmdbId = m[1];
        return m[1];
    }
    const apiKey = (localStorage.getItem("tmdb_api_key") || (typeof GATO_TMDB_TRAILER_KEY !== "undefined" ? GATO_TMDB_TRAILER_KEY : "") || "a62e8cfd975bb03190263788e2ba9a89").trim();
    if (!apiKey || !item.title) return "";
    try {
        const yParam = item.year ? `&first_air_date_year=${encodeURIComponent(String(item.year).slice(0, 4))}` : "";
        const res = await fetch(`https://api.themoviedb.org/3/search/tv?api_key=${encodeURIComponent(apiKey)}&language=es-MX&query=${encodeURIComponent(item.title)}${yParam}`);
        if (!res.ok) return "";
        const data = await res.json();
        const hit = data && Array.isArray(data.results) ? data.results[0] : null;
        if (hit && hit.id) {
            item._resolvedTvTmdbId = String(hit.id);
            return item._resolvedTvTmdbId;
        }
    } catch (_) {}
    return "";
}

async function fetchTmdbSeasonEpisodes(item, seasonNum) {
    const tmdbId = await resolveSeriesTmdbId(item);
    if (!tmdbId) return;
    const cacheKey = `${tmdbId}_s${seasonNum}`;
    if (getTmdbSeasonMetaCached(tmdbId, seasonNum) || _gatoTmdbSeasonInflight.has(cacheKey)) return;

    const apiKey = (localStorage.getItem("tmdb_api_key") || (typeof GATO_TMDB_TRAILER_KEY !== "undefined" ? GATO_TMDB_TRAILER_KEY : "") || "a62e8cfd975bb03190263788e2ba9a89").trim();
    if (!apiKey) return;

    _gatoTmdbSeasonInflight.add(cacheKey);
    try {
        const res = await fetch(`https://api.themoviedb.org/3/tv/${encodeURIComponent(tmdbId)}/season/${encodeURIComponent(seasonNum)}?api_key=${encodeURIComponent(apiKey)}&language=es-MX`);
        if (!res.ok) return;
        const data = await res.json();
        const eps = Array.isArray(data.episodes) ? data.episodes : [];
        if (!eps.length) return;

        let enMap = {};
        const needsEnFallback = eps.some(e => !String(e.overview || "").trim() || !e.still_path);
        if (needsEnFallback) {
            try {
                const enRes = await fetch(`https://api.themoviedb.org/3/tv/${encodeURIComponent(tmdbId)}/season/${encodeURIComponent(seasonNum)}?api_key=${encodeURIComponent(apiKey)}&language=en-US`);
                if (enRes.ok) {
                    const enData = await enRes.json();
                    (Array.isArray(enData.episodes) ? enData.episodes : []).forEach(enEp => {
                        enMap[Number(enEp.episode_number)] = enEp;
                    });
                }
            } catch (_) {}
        }

        const mapped = {};
        eps.forEach(ep => {
            const num = Number(ep.episode_number);
            if (!Number.isFinite(num)) return;
            const enEp = enMap[num] || {};
            const stillPath = ep.still_path || enEp.still_path || "";
            mapped[num] = {
                name: String(ep.name || enEp.name || "").trim(),
                overview: String(ep.overview || enEp.overview || "").trim(),
                still: stillPath ? `https://image.tmdb.org/t/p/w500${stillPath}` : "",
                runtime: ep.runtime || enEp.runtime || 0,
                air_date: String(ep.air_date || enEp.air_date || "").trim(),
                rating: ep.vote_average ? Number(ep.vote_average).toFixed(1) : ""
            };
        });

        const store = _readTmdbSeasonStore();
        store[cacheKey] = { ts: Date.now(), episodes: mapped };
        _writeTmdbSeasonStore(store);

        if (currentActiveItem && String(currentActiveItem.id) === String(item.id)) {
            renderSelectedSeason();
        }
    } catch (_) {
    } finally {
        _gatoTmdbSeasonInflight.delete(cacheKey);
    }
}

function toggleEpisodeCardExpand(cardEl) {
    if (!cardEl) return;
    cardEl.classList.toggle("is-expanded");
}

function setupSeasonPicker(item, initialIdx) {
    const dd = document.getElementById("seasonDropdown");
    const label = document.getElementById("seasonTriggerLabel");
    const seasons = (item && Array.isArray(item.seasons)) ? item.seasons : [];
    const safeIdx = (initialIdx >= 0 && initialIdx < seasons.length) ? initialIdx : 0;
    if (dd) dd.value = String(safeIdx);
    const activeSeason = seasons[safeIdx];
    const sNum = activeSeason ? (activeSeason.season || activeSeason.season_number || (safeIdx + 1)) : 1;
    if (label) label.textContent = `Temporada ${sNum}`;
}

function openSeasonSheet() {
    if (!currentActiveItem || !Array.isArray(currentActiveItem.seasons) || !currentActiveItem.seasons.length) return;
    const overlay = document.getElementById("gatoSeasonSheetOverlay");
    const sheet = document.getElementById("gatoSeasonSheet");
    const titleEl = document.getElementById("gatoSeasonSeriesTitle");
    const listEl = document.getElementById("gatoSeasonOptionsList");
    const dd = document.getElementById("seasonDropdown");
    const btn = document.getElementById("seasonPickerBtn");
    if (!overlay || !listEl) return;

    const currentIdx = dd ? Number(dd.value || 0) : 0;
    if (titleEl) titleEl.textContent = currentActiveItem.title || "Seleccionar temporada";

    const checkSvg = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';

    listEl.innerHTML = currentActiveItem.seasons.map((s, idx) => {
        const sNum = s.season || s.season_number || (idx + 1);
        const epCount = Array.isArray(s.episodes) ? s.episodes.length : 0;
        const isActive = idx === currentIdx;
        const epText = epCount > 0 ? `<span class="gato-season-opt-sub">${epCount} ${epCount === 1 ? "ep." : "eps."}</span>` : "";
        return `<button type="button" class="gato-season-opt${isActive ? " active" : ""}" role="option" aria-selected="${isActive}" onclick="selectSeasonFromSheet(${idx})">
            <span class="gato-season-opt-info"><span>Temporada ${sNum}</span>${epText}</span>
            ${isActive ? `<span class="gato-season-opt-check">${checkSvg}</span>` : ""}
        </button>`;
    }).join("");

    if (sheet) sheet.style.transform = "";
    overlay.classList.remove("hidden");
    if (btn) btn.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => {
        overlay.classList.add("is-open");
        const activeBtn = listEl.querySelector(".gato-season-opt.active");
        if (activeBtn) activeBtn.scrollIntoView({ block: "nearest" });
    });
}

function closeSeasonSheet() {
    const overlay = document.getElementById("gatoSeasonSheetOverlay");
    const sheet = document.getElementById("gatoSeasonSheet");
    const btn = document.getElementById("seasonPickerBtn");
    if (!overlay || overlay.classList.contains("hidden")) return;
    overlay.classList.remove("is-open");
    if (btn) btn.setAttribute("aria-expanded", "false");
    setTimeout(() => {
        overlay.classList.add("hidden");
        if (sheet) sheet.style.transform = "";
    }, 230);
    if (window.GatoTvNav && typeof window.GatoTvNav.restoreFocus === "function") {
        window.GatoTvNav.restoreFocus();
    }
}

function selectSeasonFromSheet(idx) {
    const dd = document.getElementById("seasonDropdown");
    const label = document.getElementById("seasonTriggerLabel");
    const seasons = (currentActiveItem && Array.isArray(currentActiveItem.seasons)) ? currentActiveItem.seasons : [];
    const safeIdx = (idx >= 0 && idx < seasons.length) ? idx : 0;
    const season = seasons[safeIdx];
    const sNum = season ? (season.season || season.season_number || (safeIdx + 1)) : (safeIdx + 1);

    if (dd) {
        dd.value = String(safeIdx);
        dd.dispatchEvent(new Event("change"));
    }
    if (label) label.textContent = `Temporada ${sNum}`;
    renderSelectedSeason();
    closeSeasonSheet();
}

(function initGatoBottomSheetGestures() {
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            closeSeasonSheet();
            closeFavContextMenu();
        }
    });
    let activeSheet = null;
    let startY = 0;
    let deltaY = 0;
    document.addEventListener("touchstart", (e) => {
        const sheet = e.target.closest(".gato-bottom-sheet");
        if (!sheet) return;
        const list = sheet.querySelector(".gato-sheet-list");
        if (list && list.contains(e.target) && list.scrollTop > 0) {
            activeSheet = null;
            startY = 0;
            return;
        }
        activeSheet = sheet;
        startY = e.touches[0].clientY;
        deltaY = 0;
        activeSheet.style.transition = "none";
    }, { passive: true });
    document.addEventListener("touchmove", (e) => {
        if (!startY || !activeSheet) return;
        deltaY = e.touches[0].clientY - startY;
        if (deltaY > 0) activeSheet.style.transform = `translateY(${deltaY}px)`;
    }, { passive: true });
    document.addEventListener("touchend", () => {
        if (!startY || !activeSheet) return;
        activeSheet.style.transition = "";
        if (deltaY > 75) {
            if (activeSheet.id === "favContextSheet") closeFavContextMenu();
            else closeSeasonSheet();
        } else {
            activeSheet.style.transform = "";
        }
        activeSheet = null;
        startY = 0;
        deltaY = 0;
    }, { passive: true });
})();

function renderSelectedSeason() {
    if (!currentActiveItem || !currentActiveItem.seasons) return;
    const idx = Number(document.getElementById("seasonDropdown").value || 0);
    const season = currentActiveItem.seasons[idx];
    if (!season) return;
    const sNum = season.season || season.season_number || (idx + 1);
    const labelEl = document.getElementById("seasonTriggerLabel");
    if (labelEl) labelEl.textContent = `Temporada ${sNum}`;
    const episodes = Array.isArray(season.episodes) ? season.episodes : [];

    const countBadge = document.getElementById("seasonCountBadge");
    if (countBadge) {
        countBadge.textContent = episodes.length === 1 ? "1 episodio" : `${episodes.length} episodios`;
    }

    const rawId = String(currentActiveItem._resolvedTvTmdbId || currentActiveItem.tmdb_id || currentActiveItem.id || "").trim();
    const idMatch = rawId.match(/^(?:tmdb_|tv_)?(\d+)$/i);
    const tmdbId = idMatch ? idMatch[1] : "";
    const tmdbSeasonMap = tmdbId ? getTmdbSeasonMetaCached(tmdbId, sNum) : null;
    if (!tmdbSeasonMap) {
        fetchTmdbSeasonEpisodes(currentActiveItem, sNum);
    }

    const listEl = document.getElementById("mEpisodesList");
    const prevScrollLeft = listEl.scrollLeft || 0;
    let firstActiveCardIdx = -1;

    listEl.innerHTML = episodes.map((ep, eIdx) => {
        const eNum = Number(ep.episode || ep.episode_number || (eIdx + 1));
        const tmdbEp = (tmdbSeasonMap && tmdbSeasonMap[eNum]) ? tmdbSeasonMap[eNum] : null;
        const allEpUrls = getAllItemUrls(ep);
        const epUrl = allEpUrls[0] || "";
        const epTag = "T" + sNum + " E" + eNum;

        const rawCatalogTitle = String(ep.title || "").trim();
        const isGenericCatalogTitle = !rawCatalogTitle || /^episodio\s*\d+$/i.test(rawCatalogTitle) || /^episode\s*\d+$/i.test(rawCatalogTitle);
        const displayEpTitle = (tmdbEp && tmdbEp.name && (isGenericCatalogTitle || !/^episodio\s*\d+$/i.test(tmdbEp.name)))
            ? tmdbEp.name
            : (rawCatalogTitle || (tmdbEp && tmdbEp.name) || ("Episodio " + eNum));

        const fullEpTitle = currentActiveItem.title + " - " + epTag + (displayEpTitle ? (" " + displayEpTitle) : "");
        const progPct = getEpisodeSavedProgress(fullEpTitle, epTag, currentActiveItem.title);
        if (firstActiveCardIdx === -1 && progPct > 0 && progPct < 95) {
            firstActiveCardIdx = eIdx;
        }

        const _epDlState = getEpisodeRealDownloadState(fullEpTitle, currentActiveItem.title + " - " + epTag);
        const _epDlBtnHtml = _epDlState.state === "COMPLETED"
            ? `<button class="ep-tv-dl-btn ep-dl-done" title="Disponible offline" aria-label="Disponible offline" onclick="event.stopPropagation(); switchDock('downloads'); closeModal();">${ICO_CHECK}</button>`
            : (_epDlState.state === "DOWNLOADING"
                ? `<button class="ep-tv-dl-btn ep-dl-active" title="Descargando ${_epDlState.progress || 0}%" onclick="event.stopPropagation(); switchDock('downloads'); closeModal();">${_epDlState.progress || 0}%</button>`
                : `<button class="ep-tv-dl-btn" title="Descargar episodio" aria-label="Descargar episodio" onclick="event.stopPropagation(); runStreamOrDownload('${escapeQuotes(epUrl)}', '${escapeQuotes(fullEpTitle)}', 'DOWNLOAD', currentActiveItem, '${escapeQuotes(epTag)}', ${JSON.stringify(allEpUrls).replace(/"/g, "'")})">${ICO_DL}</button>`);

        const epThumbUrl = (tmdbEp && tmdbEp.still) || ep.still || ep.image || ep.thumb || currentActiveItem.backdrop || currentActiveItem.poster || "";
        const epSynopsis = (tmdbEp && tmdbEp.overview) || ep.synopsis || ep.overview || "Sin sinopsis disponible para este episodio.";
        const runtimeLabel = gatoFormatEpisodeRuntime((tmdbEp && tmdbEp.runtime) || ep.runtime || ep.duration) || "Reproducir";
        const extraParts = [];
        if (tmdbEp && tmdbEp.air_date) extraParts.push("Estreno: " + tmdbEp.air_date);
        if (tmdbEp && tmdbEp.rating && tmdbEp.rating !== "0.0") extraParts.push("TMDB ★ " + tmdbEp.rating);
        const extraMetaHtml = extraParts.length ? `<div class="ep-tv-extra-meta">${escapeHtml(extraParts.join(" • "))}</div>` : "";

        const kickerStatusHtml = progPct >= 95
            ? `<span class="ep-tv-kicker-status is-done">• VISTO</span>`
            : (progPct > 0 ? `<span class="ep-tv-kicker-status">• ${progPct}%</span>` : "");

        const offlineBadgeHtml = _epDlState.state === "COMPLETED"
            ? `<span class="ep-tv-pill is-offline">OFFLINE</span>`
            : (_epDlState.state === "DOWNLOADING"
                ? `<span class="ep-tv-pill">BAJANDO ${_epDlState.progress || 0}%</span>`
                : "");

        const thumbProgHtml = progPct > 0
            ? `<div class="ep-tv-prog"><div class="ep-tv-prog-fill" style="width:${Math.min(100, progPct)}%;"></div></div>`
            : "";

        return `<article class="ep-tv-card" tabindex="0" onclick="runStreamOrDownload('${escapeQuotes(epUrl)}', '${escapeQuotes(fullEpTitle)}', 'PLAY', currentActiveItem, '${escapeQuotes(epTag)}', ${JSON.stringify(allEpUrls).replace(/"/g, "'")})">
            <div class="ep-tv-media">
                ${epThumbUrl ? `<img src="${escapeHtml(epThumbUrl)}" loading="lazy" alt="">` : ""}
                <div class="ep-tv-badges">
                    ${offlineBadgeHtml}
                    <span class="ep-tv-pill">${escapeHtml(currentActiveItem.quality || "1080p")}</span>
                </div>
                <div class="ep-tv-kicker">
                    <span>EPISODIO ${eNum}</span>
                    ${kickerStatusHtml}
                </div>
                ${thumbProgHtml}
            </div>
            <div class="ep-tv-body">
                <h4 class="ep-tv-title">${escapeHtml(displayEpTitle)}</h4>
                <p class="ep-tv-synopsis" onclick="event.stopPropagation(); toggleEpisodeCardExpand(this.closest('.ep-tv-card'));">${escapeHtml(epSynopsis)}</p>
                ${extraMetaHtml}
                <div class="ep-tv-footer">
                    <span class="ep-tv-runtime">${ICO_PLAY}<span>${escapeHtml(runtimeLabel)}</span></span>
                    <div class="ep-tv-actions">
                        ${_epDlBtnHtml}
                        <button class="ep-tv-more-btn" title="Ver detalles del episodio" aria-label="Ver detalles del episodio" onclick="event.stopPropagation(); toggleEpisodeCardExpand(this.closest('.ep-tv-card'));">
                            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>
                        </button>
                    </div>
                </div>
            </div>
        </article>`;
    }).join("");

    if (prevScrollLeft > 0) {
        listEl.scrollLeft = prevScrollLeft;
    } else if (firstActiveCardIdx > 0) {
        requestAnimationFrame(() => {
            const targetCard = listEl.children[firstActiveCardIdx];
            if (targetCard) listEl.scrollTo({ left: Math.max(0, targetCard.offsetLeft - 4), behavior: "smooth" });
        });
    }
}

function renderRelatedMovies(item) {
    const scroller = document.getElementById("mRelatedScroller");
    const myGenres = normalizeGenresArray(item).map(g => g.toLowerCase());
    const titleWords = String(item.title || "").toLowerCase().split(/\s+/).filter(w => w.length > 3);

    const scored = catalogItems.filter(other => String(other.id) !== String(item.id)).map(other => {
        let score = 0;
        if (other.type === item.type) score += 3;
        const otherGenres = normalizeGenresArray(other).map(g => g.toLowerCase());
        otherGenres.forEach(g => { if (myGenres.includes(g)) score += 5; });
        const otherTitle = String(other.title || "").toLowerCase();
        titleWords.forEach(w => { if (otherTitle.includes(w)) score += 8; });
        return { item: other, score };
    }).sort((a, b) => b.score - a.score);

    const matchedOnly = scored.filter(x => x.score > 0).map(x => x.item);
    const finalRelated = matchedOnly.length > 0 ? matchedOnly : scored.map(x => x.item);
    scroller.innerHTML = finalRelated.slice(0, 10).map(rel => createCardHtml(rel)).join("");
}

function switchModalTab(tabName) {
    ["episodes", "related", "details"].forEach(t => {
        const panel = document.getElementById("modalTab" + t.charAt(0).toUpperCase() + t.slice(1));
        const btn = document.getElementById("tabBtn" + t.charAt(0).toUpperCase() + t.slice(1));
        if (panel) panel.classList.toggle("hidden", t !== tabName);
        if (btn) btn.classList.toggle("active", t === tabName);
    });
}

function closeModal() {
    if (typeof stopHeroTrailer === 'function') stopHeroTrailer();
    const modal = document.getElementById("detailModal");
    if (!modal || modal.classList.contains("hidden")) return;
    modal.classList.add("closing");
    setTimeout(() => {
        modal.classList.add("hidden");
        modal.classList.remove("closing");
    }, 280);

    __gatoPendingCastPlayFromDetail = false;
    if (typeof window.refreshCastUiState === "function") window.refreshCastUiState();
}

function computeAndSendNextEpisode(seriesItem, currentEpTag) {
    if (!isAndroidApp || !window.AndroidBridge.setNextEpisodeMeta) return;
    if (!seriesItem || seriesItem.type !== "series" || !seriesItem.seasons) { window.AndroidBridge.setNextEpisodeMeta("{}"); if (window.AndroidBridge.setSeriesEpisodesJson) window.AndroidBridge.setSeriesEpisodesJson("[]"); return; }
    const flatList = [];
    seriesItem.seasons.forEach((s, sIdx) => {
        const sNum = s.season || s.season_number || (sIdx + 1);
        (s.episodes || []).forEach((ep, eIdx) => {
            const eNum = ep.episode || ep.episode_number || (eIdx + 1);
            const tag = "T" + sNum + " E" + eNum;
            const u = getPrimaryItemUrl(ep, 0);
            if (u) flatList.push({ tag, url: u, title: seriesItem.title + " - " + tag + (ep.title ? (" " + ep.title) : "") });
        });
    });
    if (window.AndroidBridge.setSeriesEpisodesJson) window.AndroidBridge.setSeriesEpisodesJson(JSON.stringify(flatList));
    const idx = flatList.findIndex(x => x.tag === currentEpTag);
    if (idx >= 0 && idx < flatList.length - 1) window.AndroidBridge.setNextEpisodeMeta(JSON.stringify(flatList[idx + 1]));
    else window.AndroidBridge.setNextEpisodeMeta("{}");
}

function resetMainPlayButtonState() {
    if (currentActiveItem && !document.getElementById("detailModal").classList.contains("hidden")) {
        setupCleanPlaybackButtons(currentActiveItem);
    }
}

window.addEventListener("focus", function() {
    resetMainPlayButtonState();
    if (Date.now() - lastMergedCatalogLoadedAt >= 15000) {
        fetchMergedCloudCatalog(resolveCatalogKeyOrUrl(localStorage.getItem("gato_saved_api") || ""));
    }
});
document.addEventListener("visibilitychange", function() {
    if (!document.hidden) {
        resetMainPlayButtonState();
        if (Date.now() - lastMergedCatalogLoadedAt >= 15000) {
            fetchMergedCloudCatalog(resolveCatalogKeyOrUrl(localStorage.getItem("gato_saved_api") || ""));
        }
    }
});

function getPixeldrainQuotaState() {
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.getPixeldrainQuotaJson === "function") {
      return JSON.parse(window.AndroidBridge.getPixeldrainQuotaJson() || "{}");
    }
  } catch (_) {}
  return { canPlay: true, canDownload: true };
}

function getUserTier() {
    try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getUserTier === "function") {
            const t = String(window.AndroidBridge.getUserTier() || "").trim().toLowerCase();
            if (t === "standard" || t === "premium" || t === "free") return t;
        }
    } catch (_) {}
    if (window._accountTier === "standard" || window._accountTier === "premium") return window._accountTier;
    return window._accountPremium ? "premium" : "free";
}

function isTopPremium() {
    return getUserTier() === "premium";
}

function isUserPremium() {
    return getUserTier() !== "free";
}

const DL_QUALITY_KEY = "gato_dl_quality";
const DL_DONT_ASK_KEY = "gato_dl_dont_ask";
const STREAM_QUALITY_KEY = "gato_stream_quality";
const STREAM_DONT_ASK_KEY = "gato_stream_dont_ask";
let __dlqMode = "settings";
let __dlqDraftQuality = "good";
let __dlqPendingCallback = null;

function getEffectiveDownloadQuality() {
    const saved = localStorage.getItem(DL_QUALITY_KEY) || "good";
    if (saved === "excellent" && isUserPremium()) return "excellent";
    return "good";
}

function shouldPromptDownloadQuality() {
    return localStorage.getItem(DL_DONT_ASK_KEY) !== "1";
}

let __streamManualOverrideQuality = "";
let __streamManualOverrideTs = 0;

function canUseExcellentStream() {
    return getUserTier() !== "free";
}

function getSavedStreamQualityRaw() {
    const saved = String(localStorage.getItem(STREAM_QUALITY_KEY) || "good").toLowerCase();
    if (saved === "excellent") return canUseExcellentStream() ? "excellent" : "good";
    if (saved === "regular") return "regular";
    return "good";
}

function hasActiveManualSlowOverride() {
    if (!__streamManualOverrideQuality || !__streamManualOverrideTs) return false;
    if ((Date.now() - __streamManualOverrideTs) > 10 * 60 * 1000) {
        __streamManualOverrideQuality = "";
        __streamManualOverrideTs = 0;
        return false;
    }
    if (__streamManualOverrideQuality === "excellent" && !canUseExcellentStream()) return false;
    return true;
}

function syncStreamQualityToAndroid(quality, manualHigherOnSlow) {
    try {
        if (window.AndroidBridge && typeof window.AndroidBridge.setSelectedStreamQuality === "function") {
            window.AndroidBridge.setSelectedStreamQuality(String(quality || "good"), !!manualHigherOnSlow);
        }
    } catch (_) {}
}

function getEffectiveStreamQuality() {
    const saved = getSavedStreamQualityRaw();
    const slowNet = (typeof isSlowNetworkDetected === "function") && isSlowNetworkDetected();
    if (slowNet) {
        if (hasActiveManualSlowOverride()) return __streamManualOverrideQuality;
        return "regular";
    }
    return saved;
}

function shouldPromptStreamQuality() {
    return localStorage.getItem(STREAM_DONT_ASK_KEY) !== "1";
}

function syncCfgDlQualityAccordionState() {
    const isPrem = isUserPremium();
    const q = getEffectiveDownloadQuality();
    const dontAsk = !shouldPromptDownloadQuality();

    const optExc = document.getElementById("cfgDlOptExcellent");
    const optGood = document.getElementById("cfgDlOptGood");
    const badge = document.getElementById("cfgDlPremiumBadge");
    const notice = document.getElementById("cfgDlPremiumNotice");
    const sw = document.getElementById("cfgDlDontAskSwitch");

    if (optExc) {
        optExc.classList.toggle("is-selected", q === "excellent");
        optExc.classList.toggle("is-locked", !isPrem);
    }
    if (optGood) {
        optGood.classList.toggle("is-selected", q !== "excellent");
    }
    if (badge) {
        badge.textContent = isPrem ? "PREMIUM" : "SOLO PREMIUM";
    }
    if (notice && isPrem) {
        notice.classList.add("hidden");
    }
    if (sw) {
        sw.checked = dontAsk;
    }
}

function updateDownloadQualitySettingsSummary() {
    const el = document.getElementById("cfgDlQualitySummary");
    const q = getEffectiveDownloadQuality();
    const ask = shouldPromptDownloadQuality();
    if (el) {
        const qText = q === "excellent" ? "Excelente (1.5 GB/h)" : "Buena (0.40 GB/h)";
        el.textContent = `${qText} • ${ask ? "Preguntar siempre" : "Sin preguntar"}`;
    }
    syncCfgDlQualityAccordionState();
}

function syncCfgStreamQualityAccordionState() {
    const allowExc = canUseExcellentStream();
    const slowNet = (typeof isSlowNetworkDetected === "function") && isSlowNetworkDetected();
    const q = getEffectiveStreamQuality();
    const dontAsk = !shouldPromptStreamQuality();

    const optExc = document.getElementById("cfgStreamOptExcellent");
    const optGood = document.getElementById("cfgStreamOptGood");
    const optReg = document.getElementById("cfgStreamOptRegular");
    const excBadge = document.getElementById("cfgStreamExcellentBadge");
    const regBadge = document.getElementById("cfgStreamRegularBadge");
    const slowNotice = document.getElementById("cfgStreamSlowNotice");
    const slowDesc = document.getElementById("cfgStreamSlowNoticeDesc");
    const planNotice = document.getElementById("cfgStreamPlanNotice");
    const sw = document.getElementById("cfgStreamDontAskSwitch");

    if (optExc) {
        optExc.classList.toggle("is-selected", q === "excellent");
        optExc.classList.toggle("is-locked", !allowExc);
    }
    if (excBadge) {
        excBadge.classList.toggle("hidden", allowExc);
        if (!allowExc) excBadge.textContent = "ESTÁNDAR / PREMIUM";
    }
    if (optGood) {
        optGood.classList.toggle("is-selected", q === "good");
    }
    if (optReg) {
        optReg.classList.toggle("is-selected", q === "regular");
    }
    if (regBadge) {
        regBadge.classList.toggle("hidden", !slowNet);
    }
    if (slowNotice) {
        slowNotice.classList.toggle("hidden", !slowNet);
    }
    if (slowDesc && slowNet) {
        slowDesc.innerHTML = q === "regular"
            ? "Se activó automáticamente la calidad <b>Regular</b> para evitar cortes durante la reproducción."
            : "Conexión lenta detectada. Si notas pausas, te recomendaremos cambiar a calidad <b>Regular</b>.";
    }
    if (planNotice && allowExc) {
        planNotice.classList.add("hidden");
    }
    if (sw) {
        sw.checked = dontAsk;
    }
}

function updateStreamQualitySettingsSummary() {
    const el = document.getElementById("cfgStreamQualitySummary");
    const slowNet = (typeof isSlowNetworkDetected === "function") && isSlowNetworkDetected();
    const q = getEffectiveStreamQuality();
    const ask = shouldPromptStreamQuality();
    if (el) {
        const qText = q === "excellent"
            ? "Excelente (1.5 GB/h)"
            : (q === "regular"
                ? (slowNet ? "Regular (Red lenta)" : "Regular (Ahorro)")
                : "Buena (0.40 GB/h)");
        el.textContent = `${qText} • ${ask ? "Preguntar siempre" : "Sin preguntar"}`;
    }
    syncCfgStreamQualityAccordionState();
}

setTimeout(() => {
    try { updateStreamQualitySettingsSummary(); } catch (_) {}
}, 2600);

window.toggleCfgDlQualityPanel = function () {
    const body = document.getElementById("cfgDlQualityBody");
    const chev = document.getElementById("cfgDlQualityChevron");
    if (!body) return;
    const willOpen = body.classList.contains("hidden");
    body.classList.toggle("hidden", !willOpen);
    if (chev) chev.classList.toggle("open", willOpen);
    if (willOpen) {
        const notice = document.getElementById("cfgDlPremiumNotice");
        if (notice) notice.classList.add("hidden");
        syncCfgDlQualityAccordionState();
    }
};

window.selectCfgDlQualityOption = function (quality) {
    const notice = document.getElementById("cfgDlPremiumNotice");
    if (quality === "excellent" && !isUserPremium()) {
        localStorage.setItem(DL_QUALITY_KEY, "good");
        if (notice) notice.classList.remove("hidden");
        updateDownloadQualitySettingsSummary();
        return;
    }
    const finalQ = quality === "excellent" ? "excellent" : "good";
    localStorage.setItem(DL_QUALITY_KEY, finalQ);
    if (notice) notice.classList.add("hidden");
    updateDownloadQualitySettingsSummary();
};

window.onCfgDontAskToggle = function (checked) {
    localStorage.setItem(DL_DONT_ASK_KEY, checked ? "1" : "0");
    updateDownloadQualitySettingsSummary();
};

window.toggleCfgStreamQualityPanel = function () {
    const body = document.getElementById("cfgStreamQualityBody");
    const chev = document.getElementById("cfgStreamQualityChevron");
    if (!body) return;
    const willOpen = body.classList.contains("hidden");
    body.classList.toggle("hidden", !willOpen);
    if (chev) chev.classList.toggle("open", willOpen);
    if (willOpen) {
        syncCfgStreamQualityAccordionState();
    }
};

window.selectCfgStreamQualityOption = function (quality) {
    const planNotice = document.getElementById("cfgStreamPlanNotice");
    const allowExc = canUseExcellentStream();
    if (quality === "excellent" && !allowExc) {
        if (planNotice) planNotice.classList.remove("hidden");
        syncCfgStreamQualityAccordionState();
        return;
    }
    if (planNotice) planNotice.classList.add("hidden");
    const finalQ = (quality === "excellent" && allowExc)
        ? "excellent"
        : (quality === "regular" ? "regular" : "good");
    localStorage.setItem(STREAM_QUALITY_KEY, finalQ);
    const slowNet = (typeof isSlowNetworkDetected === "function") && isSlowNetworkDetected();
    if (slowNet && finalQ !== "regular") {
        __streamManualOverrideQuality = finalQ;
        __streamManualOverrideTs = Date.now();
        syncStreamQualityToAndroid(finalQ, true);
    } else {
        __streamManualOverrideQuality = "";
        __streamManualOverrideTs = 0;
        syncStreamQualityToAndroid(finalQ, false);
    }
    updateStreamQualitySettingsSummary();
};

window.onCfgStreamDontAskToggle = function (checked) {
    localStorage.setItem(STREAM_DONT_ASK_KEY, checked ? "1" : "0");
    updateStreamQualitySettingsSummary();
};

function _renderDownloadQualitySheetState() {
    const isStream = __dlqMode === "stream";
    const isPrem = isUserPremium();
    const allowExcellent = isStream ? canUseExcellentStream() : isPrem;
    const slowNet = isStream && (typeof isSlowNetworkDetected === "function") && isSlowNetworkDetected();

    if (!allowExcellent && __dlqDraftQuality === "excellent") {
        __dlqDraftQuality = slowNet ? "regular" : "good";
    }
    if (!isStream && __dlqDraftQuality === "regular") {
        __dlqDraftQuality = "good";
    }

    const optExc = document.getElementById("dlqOptExcellent");
    const optGood = document.getElementById("dlqOptGood");
    const optReg = document.getElementById("dlqOptRegular");
    const badge = document.getElementById("dlqPremiumBadge");
    const regBadge = document.getElementById("dlqRegularBadge");
    const slowNotice = document.getElementById("dlqSlowNotice");
    const slowDesc = document.getElementById("dlqSlowNoticeDesc");

    if (optExc) {
        optExc.classList.toggle("is-selected", __dlqDraftQuality === "excellent");
        optExc.classList.toggle("is-locked", !allowExcellent);
    }
    if (optGood) {
        optGood.classList.toggle("is-selected", __dlqDraftQuality === "good");
    }
    if (optReg) {
        optReg.classList.toggle("hidden", !isStream);
        optReg.classList.toggle("is-selected", isStream && __dlqDraftQuality === "regular");
    }
    if (regBadge) {
        regBadge.classList.toggle("hidden", !slowNet);
    }
    if (badge) {
        if (isStream) {
            badge.classList.toggle("hidden", allowExcellent);
            badge.textContent = "ESTÁNDAR / PREMIUM";
        } else {
            badge.classList.remove("hidden");
            badge.textContent = isPrem ? "PREMIUM" : "SOLO PREMIUM";
        }
    }
    if (slowNotice) {
        slowNotice.classList.toggle("hidden", !slowNet);
    }
    if (slowDesc && slowNet) {
        if (__dlqDraftQuality === "regular") {
            slowDesc.innerHTML = "Este título se reproducirá en calidad <b>Regular</b> para evitar interrupciones.";
        } else {
            slowDesc.innerHTML = "Conexión lenta detectada. Si la reproducción se detiene, podrás cambiar a calidad <b>Regular</b>.";
        }
    }
}

function openDownloadQualitySheet(mode = "settings", onConfirm = null) {
    __dlqMode = mode;
    const isStream = mode === "stream";
    __dlqPendingCallback = typeof onConfirm === "function" ? onConfirm : null;

    const slowNet = isStream && (typeof isSlowNetworkDetected === "function") && isSlowNetworkDetected();
    if (isStream) {
        __dlqDraftQuality = slowNet ? "regular" : getSavedStreamQualityRaw();
    } else {
        __dlqDraftQuality = getEffectiveDownloadQuality();
    }

    const overlay = document.getElementById("gatoDlQualityOverlay");
    const sheet = document.getElementById("gatoDlQualitySheet");
    const titleEl = document.getElementById("dlqSheetTitle");
    const sub = document.getElementById("dlqSheetSubtitle");
    const excDesc = document.getElementById("dlqOptExcellentDesc");
    const goodDesc = document.getElementById("dlqOptGoodDesc");
    const chk = document.getElementById("dlqDontAskCheck");
    const chkLbl = document.getElementById("dlqDontAskLabel");
    const chkSub = document.getElementById("dlqDontAskSub");
    const confirmBtn = document.getElementById("dlqConfirmBtn");
    const notice = document.getElementById("dlqPremiumNotice");
    const noticeText = document.getElementById("dlqPremiumNoticeText");
    if (!overlay) return;

    if (notice) notice.classList.add("hidden");
    if (noticeText) {
        noticeText.innerHTML = isStream
            ? "La calidad <b>Excelente</b> está disponible para planes <b>Estándar</b> y <b>Premium</b>."
            : "La calidad <b>Excelente</b> es exclusiva para usuarios <b>Premium</b>.";
    }
    if (titleEl) titleEl.textContent = isStream ? "Calidad de transmisión" : "Calidad de descarga";
    if (excDesc) {
        excDesc.textContent = isStream
            ? "1 hora de video usa un máximo de 1.5 GB de datos"
            : "1 hora de video usa un máximo de 1.5 GB de datos y almacenamiento";
    }
    if (goodDesc) {
        goodDesc.textContent = isStream
            ? "1 hora de video usa alrededor de 0.40 GB de datos"
            : "1 hora de video usa alrededor de 0.40 GB de datos y almacenamiento";
    }
    if (chk) {
        chk.checked = localStorage.getItem(isStream ? STREAM_DONT_ASK_KEY : DL_DONT_ASK_KEY) === "1";
    }
    if (chkLbl) chkLbl.textContent = "No volver a preguntar";
    if (chkSub) {
        chkSub.textContent = isStream
            ? "Usar esta calidad en tus próximas reproducciones"
            : "Usar esta calidad en tus próximas descargas";
    }
    if (sub) {
        sub.textContent = isStream
            ? (slowNet ? "Ajuste automático activado por conexión lenta" : "Selecciona la calidad para esta reproducción")
            : (mode === "download"
                ? "Selecciona la calidad para esta descarga"
                : "Elige tu calidad predeterminada de descarga");
    }
    if (confirmBtn) {
        confirmBtn.textContent = isStream
            ? "Reproducir"
            : (mode === "download" ? "Descargar" : "Guardar");
    }

    _renderDownloadQualitySheetState();

    if (sheet) sheet.style.transform = "";
    overlay.classList.remove("hidden");
    requestAnimationFrame(() => {
        overlay.classList.add("is-open");
    });
    if (window.GatoTvNav && typeof window.GatoTvNav.focusModal === "function") {
        window.GatoTvNav.focusModal(overlay);
    }
}

function closeDownloadQualitySheet() {
    const overlay = document.getElementById("gatoDlQualityOverlay");
    const sheet = document.getElementById("gatoDlQualitySheet");
    __dlqPendingCallback = null;
    if (!overlay || overlay.classList.contains("hidden")) return;
    overlay.classList.remove("is-open");
    setTimeout(() => {
        overlay.classList.add("hidden");
        if (sheet) sheet.style.transform = "";
    }, 230);
}

function selectDownloadQualityOption(quality) {
    const isStream = __dlqMode === "stream";
    const notice = document.getElementById("dlqPremiumNotice");
    const noticeText = document.getElementById("dlqPremiumNoticeText");
    const allowExc = isStream ? canUseExcellentStream() : isUserPremium();

    if (quality === "excellent" && !allowExc) {
        if (noticeText) {
            noticeText.innerHTML = isStream
                ? "La calidad <b>Excelente</b> está disponible para planes <b>Estándar</b> y <b>Premium</b>."
                : "La calidad <b>Excelente</b> es exclusiva para usuarios <b>Premium</b>.";
        }
        if (notice) notice.classList.remove("hidden");
        _renderDownloadQualitySheetState();
        return;
    }

    if (isStream) {
        __dlqDraftQuality = quality === "excellent"
            ? "excellent"
            : (quality === "regular" ? "regular" : "good");
    } else {
        __dlqDraftQuality = quality === "excellent" ? "excellent" : "good";
    }
    if (notice) notice.classList.add("hidden");
    _renderDownloadQualitySheetState();
}

function confirmDownloadQualitySheet() {
    const isStream = __dlqMode === "stream";
    const chk = document.getElementById("dlqDontAskCheck");
    if (isStream) {
        const allowExc = canUseExcellentStream();
        const slowNet = (typeof isSlowNetworkDetected === "function") && isSlowNetworkDetected();
        const finalQuality = (__dlqDraftQuality === "excellent" && allowExc)
            ? "excellent"
            : (__dlqDraftQuality === "regular" ? "regular" : "good");

        // Guardar preferencia de usuario sin pisar su calidad normal cuando es auto-regular por red lenta
        if (!(slowNet && finalQuality === "regular")) {
            localStorage.setItem(STREAM_QUALITY_KEY, finalQuality);
        }
        localStorage.setItem(STREAM_DONT_ASK_KEY, chk && chk.checked ? "1" : "0");

        if (slowNet && finalQuality !== "regular") {
            __streamManualOverrideQuality = finalQuality;
            __streamManualOverrideTs = Date.now();
            syncStreamQualityToAndroid(finalQuality, true);
        } else {
            __streamManualOverrideQuality = "";
            __streamManualOverrideTs = 0;
            syncStreamQualityToAndroid(finalQuality, false);
        }
        updateStreamQualitySettingsSummary();
    } else {
        const finalQuality = (__dlqDraftQuality === "excellent" && isUserPremium()) ? "excellent" : "good";
        localStorage.setItem(DL_QUALITY_KEY, finalQuality);
        localStorage.setItem(DL_DONT_ASK_KEY, chk && chk.checked ? "1" : "0");
        updateDownloadQualitySettingsSummary();
    }

    const cb = __dlqPendingCallback;
    closeDownloadQualitySheet();
    if (typeof cb === "function") {
        setTimeout(() => cb(), 120);
    }
}

function _classifyServerUrl(url) {
    const u = String(url || "").toLowerCase();
    return {
        isPd: u.includes("pixeldrain."),
        isBc: u.includes("burstcloud."),
        isVk: u.includes("vkvideo.") || u.includes("vk.com") || u.includes("vk.ru"),
        isSt: u.includes("streamtape.") || u.includes("tapecontent."),
        isVoe: u.includes("voe."),
        isMd: u.includes("mixdrop.") || u.includes("mxdrop."),
        isDood: u.includes("dood.") || u.includes("playmogo")
    };
}

function _resolveActiveQuality(isDl, qualityOverride) {
    if (isDl) {
        if (qualityOverride === "excellent" && isUserPremium()) return "excellent";
        if (qualityOverride === "good") return "good";
        return getEffectiveDownloadQuality();
    }
    if (qualityOverride === "excellent" && canUseExcellentStream()) return "excellent";
    if (qualityOverride === "regular") return "regular";
    if (qualityOverride === "good") return "good";
    return getEffectiveStreamQuality();
}

function isSlowNetworkDetected() {
    try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getNetworkSpeedTier === "function") {
            const t = String(window.AndroidBridge.getNetworkSpeedTier() || "").toLowerCase();
            if (t === "slow") return true;
            if (t === "good") return false;
        }
    } catch (_) {}
    try {
        const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        if (c && typeof c.downlink === "number" && c.downlink > 0 && c.downlink < 6.5) return true;
    } catch (_) {}
    return false;
}

function getServerPriorityRank(url, action, qualityOverride) {
    const isDl = String(action || "").toUpperCase() === "DOWNLOAD";
    const pd = getPixeldrainQuotaState();
    const s = _classifyServerUrl(url);
    const tier = getUserTier();
    const isPaid = tier !== "free";
    const topPrem = tier === "premium";
    const activeQuality = _resolveActiveQuality(isDl, qualityOverride);

    if (isDl) {
        if (topPrem && activeQuality === "excellent") {
            if (s.isPd) return pd.canDownload ? 1 : 90;
            if (s.isSt) return 2;
            if (s.isBc) return 3;
            if (s.isVk) return 4;
            if (s.isVoe) return 5;
            if (s.isMd) return 6;
            if (s.isDood) return 7;
            return 8;
        }
        if (tier === "standard") {
            if (s.isSt) return 1;
            if (s.isBc) return 2;
            if (s.isVk) return 3;
            if (s.isVoe) return 4;
            if (s.isMd) return 5;
            if (s.isDood) return 6;
            if (s.isPd) return 99;
            return 8;
        }
        if (s.isSt) return 1;
        if (s.isVoe) return 2;
        if (s.isMd) return 3;
        if (s.isDood) return 4;
        if (s.isPd || s.isBc || s.isVk) return 99;
        return 8;
    }

    // Reproducción (Stream)
    // 1) Calidad Regular (automática en red lenta o elegida manualmente): VOE adaptativo -> Streamtape
    if (activeQuality === "regular") {
        if (s.isVoe) return 1;
        if (s.isSt) return 2;
        if (s.isMd) return 3;
        if (s.isDood) return 4;
        if (s.isVk) return 5;
        if (s.isBc) return 19;
        if (s.isPd) return pd.canPlay ? 20 : 90;
        return 6;
    }

    // 2) Plan Gratis (nunca Excelente; Pixeldrain/BurstCloud solo como rescate si no hay otros)
    if (!isPaid) {
        if (s.isSt) return 1;
        if (s.isVoe) return 2;
        if (s.isVk) return 3;
        if (s.isMd) return 4;
        if (s.isDood) return 5;
        if (s.isBc) return 90;
        if (s.isPd) return pd.canPlay ? 91 : 95;
        return 6;
    }

    // 3) Calidad Buena en planes de pago
    if (activeQuality === "good") {
        if (s.isSt) return 1;
        if (s.isVoe) return 2;
        if (s.isVk) return 3;
        if (s.isMd) return 4;
        if (s.isDood) return 5;
        if (s.isBc) return 19;
        if (s.isPd) return (topPrem && pd.canPlay) ? 20 : 90;
        return 6;
    }

    // 4) Calidad Excelente en Premium: máximo bitrate disponible
    if (topPrem) {
        if (s.isPd) return pd.canPlay ? 1 : 90;
        if (s.isBc) return 2;
        if (s.isVk) return 3;
        if (s.isVoe) return 4;
        if (s.isSt) return 5;
        if (s.isMd) return 6;
        if (s.isDood) return 7;
        return 8;
    }

    // 5) Calidad Excelente en Estándar: BurstCloud -> VK -> VOE -> Streamtape
    if (s.isBc) return 1;
    if (s.isVk) return 2;
    if (s.isVoe) return 3;
    if (s.isSt) return 4;
    if (s.isMd) return 5;
    if (s.isDood) return 6;
    if (s.isPd) return pd.canPlay ? 90 : 95;
    return 7;
}

function sortUrlsByPriority(urls, action, qualityOverride) {
    const clean = [];
    (Array.isArray(urls) ? urls : []).forEach(u => {
        const c = extractCleanVideoUrl(u);
        if (c && !clean.includes(c)) clean.push(c);
    });
    const isDl = String(action || "").toUpperCase() === "DOWNLOAD";
    const tier = getUserTier();
    const topPrem = tier === "premium";
    const activeQuality = _resolveActiveQuality(isDl, qualityOverride);
    const pd = getPixeldrainQuotaState();
    const pdAllowed = isDl ? (topPrem && pd.canDownload) : pd.canPlay;

    if (!isDl) {
        const slowNet = isSlowNetworkDetected();
        syncStreamQualityToAndroid(activeQuality, slowNet && activeQuality !== "regular");
    }

    let pool = clean.slice();

    if (isDl) {
        if (tier === "free" || activeQuality !== "excellent") {
            const nonHigh = pool.filter(u => {
                const s = _classifyServerUrl(u);
                return !s.isPd && !s.isVk && !s.isBc;
            });
            if (nonHigh.length) pool = nonHigh;
        } else if (!topPrem) {
            const nonPd = pool.filter(u => !_classifyServerUrl(u).isPd);
            if (nonPd.length) pool = nonPd;
        }
    } else {
        // Free bloquea Pixeldrain/BurstCloud; Estándar bloquea Pixeldrain.
        // Regla de rescate: si el título SOLO existe en esos servidores, reproduce igual sin importar el plan.
        if (tier === "free") {
            const freePool = pool.filter(u => {
                const s = _classifyServerUrl(u);
                return !s.isPd && !s.isBc;
            });
            if (freePool.length) pool = freePool;
        } else if (tier === "standard") {
            const stdPool = pool.filter(u => !_classifyServerUrl(u).isPd);
            if (stdPool.length) pool = stdPool;
        }
    }

    if (!pdAllowed) {
        const withoutPd = pool.filter(u => !_classifyServerUrl(u).isPd);
        if (withoutPd.length) pool = withoutPd;
    }

    return pool.sort((a, b) => getServerPriorityRank(a, action, activeQuality) - getServerPriorityRank(b, action, activeQuality));
}

function _findLocalOfflineUri(title, activeObj, epLabel) {
    if (!isAndroidApp || !window.AndroidBridge || typeof window.AndroidBridge.getLocalOfflineUriIfExists !== "function") {
        return "";
    }
    const candidates = [];
    if (title) candidates.push(String(title).trim());
    if (!epLabel && activeObj && activeObj.title) {
        const baseTitle = String(activeObj.title).trim();
        if (baseTitle && !candidates.includes(baseTitle)) candidates.push(baseTitle);
    }
    for (let i = 0; i < candidates.length; i++) {
        try {
            const uri = String(window.AndroidBridge.getLocalOfflineUriIfExists(candidates[i]) || "").trim();
            if (uri && (uri.startsWith("file://") || uri.startsWith("content://"))) {
                return uri;
            }
        } catch (_) {}
    }
    return "";
}

function runStreamOrDownload(rawUrl, title, action, itemObj, epLabel, backupUrlsArray, skipQualityPrompt) {
    const activeObj = itemObj || currentActiveItem;

    if (action === "PLAY") {
        const rawStr = String(rawUrl || "").trim();
        const rawLow = rawStr.toLowerCase();
        const isAlreadyLocal = rawLow.startsWith("file://") || rawLow.startsWith("content://");
        const offlineUri = isAlreadyLocal ? rawStr : _findLocalOfflineUri(title, activeObj, epLabel);
        if (offlineUri) {
            if (activeObj) {
                saveToContinueWatching(activeObj, epLabel || "", offlineUri, title);
                computeAndSendNextEpisode(activeObj, epLabel || "");
            }
            _sendCleanPlaybackMeta(activeObj, title, epLabel);
            if (typeof __gatoSendSub === "function") { try { __gatoSendSub(title, activeObj, epLabel); } catch (e) {} }
            if (isAndroidApp && typeof window.AndroidBridge.playDirectVideo === "function") {
                window.AndroidBridge.playDirectVideo(offlineUri, title, "", "");
                return;
            }
        }
    }

    if (action === "DOWNLOAD" && !skipQualityPrompt && shouldPromptDownloadQuality()) {
        openDownloadQualitySheet("download", () => {
            runStreamOrDownload(rawUrl, title, action, itemObj, epLabel, backupUrlsArray, true);
        });
        return;
    }

    if (action === "PLAY" && !skipQualityPrompt && shouldPromptStreamQuality()) {
        openDownloadQualitySheet("stream", () => {
            runStreamOrDownload(rawUrl, title, action, itemObj, epLabel, backupUrlsArray, true);
        });
        return;
    }

    const rawPool = Array.isArray(backupUrlsArray) && backupUrlsArray.length
        ? backupUrlsArray.slice()
        : (activeObj ? getAllItemUrls(activeObj) : []);
    if (rawUrl) rawPool.push(rawUrl);
    const prioritizedUrls = sortUrlsByPriority(rawPool, action);
    const url = prioritizedUrls[0] || extractCleanVideoUrl(rawUrl);
    if (!url) { alert("El enlace de este título está vacío."); return; }
    if (action === "PLAY" && activeObj) {
        saveToContinueWatching(activeObj, epLabel || "", url, title);
        computeAndSendNextEpisode(activeObj, epLabel || "");
        const playBtn = document.getElementById("mBtnMainPlay");
        if (playBtn && !document.getElementById("detailModal").classList.contains("hidden")) {
            playBtn.innerHTML = '<span>Cargando reproducción...</span>';
            setTimeout(resetMainPlayButtonState, 4500);
        }
    }

    const allUrls = prioritizedUrls.length ? prioritizedUrls : [url];
    if (isAndroidApp && window.AndroidBridge.setBackupServersJson) window.AndroidBridge.setBackupServersJson(JSON.stringify(allUrls));

    if (action === "DOWNLOAD" && isAndroidApp && window.AndroidBridge.setPendingDownloadMeta && activeObj) {
        window.AndroidBridge.setPendingDownloadMeta(JSON.stringify({
            title: String(title || activeObj.title || ""),
            sourceUrl: url, poster: activeObj.poster || activeObj.backdrop || "", backdrop: activeObj.backdrop || activeObj.poster || "",
            isSeries: activeObj.type === "series" || Boolean(epLabel), seriesId: String(activeObj.id || ""), seriesTitle: String(activeObj.title || title), epLabel: epLabel || ""
        }));
    }

    if (action === "DOWNLOAD") closeModal();

    if (isAndroidApp && window.AndroidBridge.processRemoteServer) {
        if (action === "PLAY") _sendCleanPlaybackMeta(activeObj, title, epLabel);
        if (typeof __gatoSendSub === "function") { try { __gatoSendSub(title, activeObj, epLabel); } catch(e){} }
        if (action === "PLAY") notifyKeepAliveWatch(activeObj, title);
    window.AndroidBridge.processRemoteServer(url, title, action);
        if (action === "DOWNLOAD") setTimeout(() => switchDock("downloads"), 600);
    } else { window.open(url, "_blank"); }
}

function notifyKeepAliveWatch(activeObj, fallbackTitle) {
  try {
    const rawId = activeObj && activeObj.id ? String(activeObj.id).trim() : (activeObj && activeObj.tmdb_id ? String(activeObj.tmdb_id).trim() : "");
    const rawTitle = activeObj && activeObj.title ? String(activeObj.title).trim() : String(fallbackTitle ? fallbackTitle : "").trim();
    const key = rawId ? rawId : rawTitle;
    if (!key) return;
    const lsKey = "gp_ka_w_" + key;
    const nowMs = Date.now();
    const saved = localStorage.getItem(lsKey);
    const lastMs = saved ? Number(saved) : 0;
    if ((nowMs - lastMs) < 86400000) return;
    localStorage.setItem(lsKey, String(nowMs));
    fetch("https://gato-uploader.josseanm.workers.dev/keepalive/watch", {
      method: "POST",
      keepalive: true,
      headers: {
        "Content-Type": "application/json",
        "X-Gato-Client": "GP-APP-9482716350492-PRO"
      },
      body: JSON.stringify({ id: rawId, title: rawTitle })
    }).catch(function () {});
  } catch (e) {}
}

function switchDock(viewName) {
    if (typeof closeModal === "function") closeModal();
    const extBanner = document.getElementById("extractorBanner");
    if (extBanner) extBanner.classList.add("hidden");
    const sBox = document.getElementById("streamSearchWrap");
    const sInput = document.getElementById("globalSearch");
    if (sBox) sBox.classList.add("hidden");
    if (sInput) { sInput.value = ""; sInput.blur(); }

    ["stream", "local", "downloads", "search"].forEach(v => {
        const el = document.getElementById("view-" + v);
        if (el) el.classList.add("hidden");
    });
    document.querySelectorAll("#dock-stream-bar .dock-btn").forEach(b => {
        b.classList.remove("active");
        if (b.id === "dock-stream") b.classList.remove("hidden");
    });
    document.getElementById("view-more").classList.add("hidden");
    const targetView = document.getElementById("view-" + viewName);
    if (targetView) {
        targetView.classList.remove("hidden", "tab-enter");
        void targetView.offsetWidth;
        targetView.classList.add("tab-enter");
    }
    const hdrStream = document.getElementById("header-stream");
    if (hdrStream) hdrStream.classList.toggle("hidden", viewName !== "stream");
    if (typeof syncStreamHeaderScroll === "function") syncStreamHeaderScroll();
    const activeBtn = document.getElementById("dock-" + viewName);
    if (activeBtn) activeBtn.classList.add("active");
    setRailCurrent("dock-" + viewName);

    if (viewName === "search") {
        if (typeof renderSearchResults === "function") renderSearchResults();
        window.scrollTo(0, 0);
        return;
    }
    const viewSearch = document.getElementById("view-search");
    const dockSearch = document.getElementById("dock-search");
    if (viewSearch) viewSearch.classList.add("hidden");
    if (dockSearch) dockSearch.classList.remove("active");

    if (viewName === "stream") {
        stopDownloadsPolling();
        currentFilterMode = "all";
        document.querySelectorAll(".top-pill").forEach(b => b.classList.remove("active"));
        const pillAll = document.getElementById("pill-all");
        if (pillAll) pillAll.classList.add("active");
        renderCurrentStreamView();
        window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (viewName === "downloads") {
        openedSeriesFolderTitle = null; loadOfflineDownloads(); startDownloadsPolling();
    } else { stopDownloadsPolling(); }
}

function toggleStreamSearch() {
    const box = document.getElementById("streamSearchWrap");
    box.classList.toggle("hidden");
    if (!box.classList.contains("hidden")) document.getElementById("globalSearch").focus();
}

function clearStreamSearchInput() {
    const input = document.getElementById("globalSearch");
    const box = document.getElementById("streamSearchWrap");
    if (input) { input.value = ""; input.blur(); }
    if (box) box.classList.add("hidden");
    onSearchInput("");
}

function _gatoNormSearch(str) {
    return String(str || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function _gatoExtractCastList(item) {
    const raw = item && (item.cast || item.actors || []);
    if (Array.isArray(raw)) {
        return raw.map(c => (typeof c === "string" ? c : (c && (c.name || c.original_name) || ""))).filter(Boolean);
    }
    return String(raw || "").split(/[,•|\/]+/).map(s => s.trim()).filter(Boolean);
}

function _gatoExtractAltTitles(item) {
    const out = [];
    if (!item) return out;
    [item.original_title, item.original_name, item.english_title].forEach(v => {
        if (v && String(v).trim()) out.push(String(v).trim());
    });
    const rawAlt = item.alt_titles || item.alternative_titles || item.search_titles || [];
    if (Array.isArray(rawAlt)) {
        rawAlt.forEach(t => {
            const s = typeof t === "string" ? t : (t && (t.title || t.name) || "");
            if (s && s.trim()) out.push(s.trim());
        });
    } else if (typeof rawAlt === "string" && rawAlt.trim()) {
        rawAlt.split(/[|•;]+/).forEach(s => { if (s.trim()) out.push(s.trim()); });
    }
    return out;
}

function _gatoScoreSearchItem(item, nq, tokens) {
    if (!nq) return 1;
    const mainTitle = _gatoNormSearch(item.title || item.name || "");
    const altTitles = _gatoExtractAltTitles(item).map(_gatoNormSearch).filter(Boolean);
    const castNames = _gatoExtractCastList(item).map(_gatoNormSearch).filter(Boolean);
    const genreStr = _gatoNormSearch(Array.isArray(item.genres) ? item.genres.join(" ") : (item.genres || item.genre || ""));
    const yearStr = _gatoNormSearch(item.year || "");

    const matchAllTokens = (text) => tokens.length > 1 && tokens.every(tk => text.includes(tk));

    if (mainTitle === nq) return 1000;
    if (mainTitle.startsWith(nq)) return 850;
    if (mainTitle.includes(nq)) return 750;
    if (matchAllTokens(mainTitle)) return 700;

    for (const alt of altTitles) {
        if (alt === nq) return 680;
        if (alt.startsWith(nq)) return 640;
        if (alt.includes(nq) || matchAllTokens(alt)) return 600;
    }

    for (const actor of castNames) {
        if (actor === nq) return 520;
        if (actor.startsWith(nq) || actor.includes(nq) || matchAllTokens(actor)) return 480;
    }
    const castJoined = castNames.join(" ");
    if (castJoined && (castJoined.includes(nq) || matchAllTokens(castJoined))) return 440;

    if (genreStr.includes(nq) || (yearStr && yearStr.includes(nq))) return 260;

    const combined = [mainTitle, ...altTitles, castJoined, genreStr, yearStr].join(" ");
    if (matchAllTokens(combined)) return 220;

    return 0;
}

function onSearchInput(q) {
    const nq = _gatoNormSearch(q);
    if (!nq) { renderCurrentStreamView(); return; }
    const tokens = nq.split(" ").filter(Boolean);
    document.getElementById("heroCarouselWrap").classList.add("hidden");
    document.getElementById("continueWatchingRow").classList.add("hidden");
    document.getElementById("carouselsContainer").classList.add("hidden");
    const wrap = document.getElementById("filteredGridWrap");
    wrap.classList.remove("hidden");
    document.getElementById("filteredTitle").textContent = 'Resultados para "' + q + '"';
    const matched = catalogItems
        .map(i => ({ item: i, score: _gatoScoreSearchItem(i, nq, tokens) }))
        .filter(x => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map(x => x.item);
    mountProgressiveHtmlGrid(document.getElementById("filteredGrid"), matched, i => createCardHtml(i), 48);
}

function startDownloadsPolling() { stopDownloadsPolling(); downloadsPollTimer = setInterval(loadOfflineDownloads, 1500); }
function stopDownloadsPolling() { if (downloadsPollTimer) { clearInterval(downloadsPollTimer); downloadsPollTimer = null; } }
function closeDownloadedSeriesFolder() { openedSeriesFolderTitle = null; document.getElementById("btnBackToDownloadsRoot").classList.add("hidden"); loadOfflineDownloads(); }
function openDownloadedSeriesFolder(seriesTitle) { openedSeriesFolderTitle = seriesTitle; document.getElementById("btnBackToDownloadsRoot").classList.remove("hidden"); loadOfflineDownloads(); }

function formatTotalSeriesSize(episodes) {
    let totalMb = 0;
    episodes.forEach(ep => {
        const b = Number(ep.rawBytes || ep.totalBytes || 0);
        if (b > 0) totalMb += b / (1024 * 1024);
    });
    if (totalMb <= 0) return "";
    if (totalMb >= 1024) return " • " + (totalMb / 1024).toFixed(2) + " GB";
    return " • " + totalMb.toFixed(1) + " MB";
}

function loadOfflineDownloads() {
    const box = document.getElementById("offlineVideosContainer");
    if (!isAndroidApp || !window.AndroidBridge.getDownloadedMovies) return;
    let list = [];
    try { list = JSON.parse(window.AndroidBridge.getDownloadedMovies() || "[]"); } catch (e) {}

    if (!list.length) {
        document.getElementById("btnBackToDownloadsRoot").classList.add("hidden");
        box.innerHTML = '<div style="text-align:center; padding:45px 20px; color:#64748b;"><p style="font-size:13.5px;">Tus películas y episodios descargados aparecerán aquí para verlos sin conexión.</p></div>';
        return;
    }

    if (openedSeriesFolderTitle) {
        document.getElementById("btnBackToDownloadsRoot").classList.remove("hidden");
        const eps = list.filter(item => { const sTitle = item.seriesTitle || (item.title ? item.title.split(" - T")[0] : ""); return sTitle === openedSeriesFolderTitle; });
        box.innerHTML = eps.map(ep => renderDownloadCardItem(ep)).join("");
        return;
    }

    document.getElementById("btnBackToDownloadsRoot").classList.add("hidden");
    const seriesGroups = {};
    const moviesList = [];

    list.forEach(item => {
        if (item.isSeries || (item.title && item.title.match(/ - T\d+ E\d+/i))) {
            const sTitle = item.seriesTitle || item.title.split(" - T")[0];
            if (!seriesGroups[sTitle]) {
                const foundCat = catalogItems.find(c => String(c.title || "").toLowerCase() === sTitle.toLowerCase());
                seriesGroups[sTitle] = { seriesTitle: sTitle, thumb: item.poster || item.backdrop || (foundCat ? (foundCat.backdrop || foundCat.poster) : ""), episodes: [] };
            }
            seriesGroups[sTitle].episodes.push(item);
        } else { moviesList.push(item); }
    });

    let html = "";

    // Resumen superior de almacenamiento offline
    const totalSizeLabel = typeof formatTotalSeriesSize === "function" ? formatTotalSeriesSize(list) : "";
    const activeDownloads = list.filter(i => String(i.status || "").toUpperCase() === "DOWNLOADING");
    const completedCount = list.filter(i => String(i.status || "").toUpperCase() === "COMPLETED").length;

    html = `<div class="dl-summary-bar">
        <div>
            <div class="dl-summary-title">Mis Descargas</div>
            <div class="dl-summary-sub">${completedCount} ${completedCount === 1 ? "archivo listo" : "archivos listos"}${totalSizeLabel}</div>
        </div>
        ${activeDownloads.length > 0 ? `<span class="dl-live-pill">● ${activeDownloads.length} en curso</span>` : ``}
    </div>` + html;

    // Carpetas de Series agrupadas
    const seriesKeys = Object.keys(seriesGroups);
    if (seriesKeys.length > 0) {
        html += `<div class="dl-section-label">Series</div>`;
        seriesKeys.forEach(sTitle => {
            const grp = seriesGroups[sTitle];
            const count = grp.episodes.length;
            const activeDl = grp.episodes.find(e => String(e.status || "").toUpperCase() === "DOWNLOADING");
            const allDone = count > 0 && grp.episodes.every(e => String(e.status || "").toUpperCase() === "COMPLETED");
            const sizeLabel = typeof formatTotalSeriesSize === "function" ? formatTotalSeriesSize(grp.episodes) : "";
            const statusSub = activeDl
                ? `<span style="color:#38bdf8; font-weight:700;">Descargando ${activeDl.progress || 0}%</span>${activeDl.eta ? " • " + escapeHtml(activeDl.eta) : ""}`
                : `<span style="color:${allDone ? "#10b981" : "#94a3b8"}; font-weight:600;">${count} ${count === 1 ? "episodio" : "episodios"}</span>${sizeLabel}`;

            html += `<div class="dl-item-card dl-series-folder" style="cursor:pointer;" onclick="openDownloadedSeriesFolder('${escapeQuotes(sTitle)}')">
                <div class="dl-thumb-wrap">${allDone ? '<div class="dl-play-overlay">▶</div>' : ''}<img src="${escapeHtml(grp.thumb || window.FALLBACK_POSTER)}" onerror="this.src=window.FALLBACK_POSTER"></div>
                <div class="dl-info">
                    <h6>${escapeHtml(sTitle)}</h6>
                    <div class="dl-sub-meta">${statusSub}</div>
                    ${activeDl ? `<div class="dl-prog-track"><div class="dl-prog-bar" style="width:${activeDl.progress || 2}%"></div></div>` : ""}
                </div>
                <span class="dl-chevron-pill">${count} cap ›</span>
            </div>`;
        });
    }

    const activeMovies = moviesList.filter(m => {
        const st = String(m.status || "").toUpperCase();
        return st === "DOWNLOADING" || st === "PENDING";
    });
    const otherMovies = moviesList.filter(m => {
        const st = String(m.status || "").toUpperCase();
        return st !== "DOWNLOADING" && st !== "PENDING";
    });
    let moviesHtml = "";
    if (activeMovies.length > 0) {
        moviesHtml += '<div class="dl-section-label">Descargando ahora</div>' + activeMovies.map(m => renderDownloadCardItem(m)).join("");
    }
    if (otherMovies.length > 0) {
        moviesHtml += (activeMovies.length > 0 ? '<div class="dl-section-label">Descargadas</div>' : '') + otherMovies.map(m => renderDownloadCardItem(m)).join("");
    }
    html = buildDownloadsStorageBarHtml() + moviesHtml + html;
    box.innerHTML = html;
}


function buildDownloadsStorageBarHtml() {
    try {
        if (!isAndroidApp || !window.AndroidBridge || !window.AndroidBridge.getDownloadsStorageInfo) return "";
        const info = JSON.parse(window.AndroidBridge.getDownloadsStorageInfo() || "{}");
        const used = Number(info.usedBytes || 0);
        const free = Number(info.freeBytes || 0);
        const total = Number(info.totalBytes || 1);
        const fmt = (b) => b >= 1073741824 ? (b / 1073741824).toFixed(2) + " GB" : (b / 1048576).toFixed(0) + " MB";
        const pct = Math.min(100, Math.max(used > 0 ? 3 : 0, Math.round((used / total) * 100)));
        return "";
    } catch (e) { return ""; }
}

function showGatoConfirmModal(message, onConfirm) {
    let overlay = document.getElementById("gatoConfirmOverlay");
    if (overlay) overlay.remove();
    overlay = document.createElement("div");
    overlay.id = "gatoConfirmOverlay";
    overlay.className = "gato-confirm-overlay";
    overlay.innerHTML = `
        <div class="gato-confirm-box">
            <div class="gato-confirm-title">Eliminar descarga</div>
            <div class="gato-confirm-msg">${escapeHtml(message)}</div>
            <div class="gato-confirm-actions">
                <button type="button" class="gato-confirm-cancel" id="gatoConfirmCancel">Cancelar</button>
                <button type="button" class="gato-confirm-ok" id="gatoConfirmOk">Eliminar</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    const close = () => { if (overlay && overlay.parentNode) overlay.remove(); };
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
    document.getElementById("gatoConfirmCancel").onclick = close;
    document.getElementById("gatoConfirmOk").onclick = () => { close(); if (onConfirm) onConfirm(); };
}

function deleteOfflineVideo(pathOrId, title) {
    showGatoConfirmModal("¿Eliminar \"" + (title || "esta descarga") + "\" del dispositivo?", function () {
        try {
            if (isAndroidApp && window.AndroidBridge && window.AndroidBridge.deleteDownloadedMovie) {
                window.AndroidBridge.deleteDownloadedMovie(pathOrId);
            }
        } catch (e) {}
        setTimeout(function () {
            if (typeof loadOfflineDownloads === "function") loadOfflineDownloads();
            if (typeof loadDownloadedMovies === "function") loadDownloadedMovies();
        }, 300);
    });
}

function pauseDownloadItem(pathOrTitle) {
    if (isAndroidApp && window.AndroidBridge && window.AndroidBridge.pauseDownloadedMovie) {
        window.AndroidBridge.pauseDownloadedMovie(pathOrTitle);
        setTimeout(() => { if (typeof loadDownloadedMovies === "function") loadDownloadedMovies(); }, 350);
    }
}

function renderDownloadCardItem(v) {
    const prog = Number(v.progress || 0);
    const status = v.status || "COMPLETED";
    const isCompleted = status === "COMPLETED" || prog >= 100;
    const isFailed = status === "FAILED";

    const _dlBase = String(v.seriesTitle || v.title || "").replace(/\s*-\s*T\d+\s*E\d+.*$/i, ""); const _vt = _normExactTitle(_dlBase); const foundCat = _vt ? catalogItems.find(c => _normExactTitle(c.title || "") === _vt) : null;
    const thumbUrl = v.poster || v.backdrop || (foundCat ? (foundCat.backdrop || foundCat.poster) : "") || window.FALLBACK_POSTER;

    let cleanHeading = v.title || "Video";
    let epBadge = "";
    const epMatch = cleanHeading.match(/^(.*?)\s*-\s*(T\d+\s*E\d+.*)$/i);
    if (epMatch) { cleanHeading = epMatch[2]; epBadge = epMatch[1]; }

    const isQueued = (v.status === "QUEUED");
            let statusLineHtml = "";
            if (isCompleted) {
                statusLineHtml = `<div class="dl-sub-meta"><span>Descargado</span><span>•</span><span>${escapeHtml(v.size || "")}</span></div>`;
            } else if (isQueued) {
                statusLineHtml = `<div class="dl-sub-meta"><span style="color:#38bdf8; font-weight:700;">En espera (en cola)</span></div><div class="dl-prog-track"><div class="dl-prog-bar" style="width:${Math.max(2, prog)}%; background:#0E5A6F;"></div></div>`;
            } else if (isFailed) {
                statusLineHtml = `<div class="dl-sub-meta"><span style="color:#38bdf8; font-weight:700;">En pausa (${prog}%)</span><span>•</span><span>${escapeHtml(v.size || "")}</span></div><div class="dl-prog-track"><div class="dl-prog-bar" style="width:${prog}%; background:#14748E;"></div></div>`;
            } else {
                const rightMeta = [v.speed, v.eta].filter(Boolean).join(" • ");
                statusLineHtml = `<div class="dl-sub-meta"><span>${escapeHtml(v.size || "Descargando...")}</span></div><div class="dl-live-stats"><span>${prog}%</span><span>${escapeHtml(rightMeta || "Calculando tiempo...")}</span></div><div class="dl-prog-track"><div class="dl-prog-bar" style="width:${Math.max(2, prog)}%;"></div></div>`;
            }

            const playTrigger = isCompleted
                ? `playLocalFile('${escapeQuotes(v.uri)}', '${escapeQuotes(v.title)}')`
                : (isFailed
                    ? `if(isAndroidApp) window.AndroidBridge.processRemoteServer('${escapeQuotes(v.sourceUrl || "")}', '${escapeQuotes(v.title)}', 'DOWNLOAD')`
                    : "");

            const pauseTrigger = `pauseDownloadItem('${escapeQuotes(v.filePath || v.uri || v.title)}')`;

            const icoPauseMin = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1.5"/><rect x="14" y="4" width="4" height="16" rx="1.5"/></svg>`;
            const icoResumeMin = `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v14l11-7-11-7z"/></svg>`;
            const rightActionBtn = isFailed
                ? `<button class="dl-icon-btn dl-btn-resume" title="Reanudar" onclick="${playTrigger}">${icoResumeMin}</button>`
                : ((!isCompleted && !isQueued)
                    ? `<button class="dl-icon-btn dl-btn-pause" title="Pausar" onclick="event.stopPropagation(); ${pauseTrigger}">${icoPauseMin}</button>`
                    : "");

            return `<div class="dl-item-card">
                <div class="dl-thumb-wrap" style="cursor:pointer;" onclick="${playTrigger}">
                    <img src="${escapeHtml(thumbUrl)}" onerror="this.src=window.FALLBACK_POSTER">
                    ${isCompleted ? `<div class="dl-thumb-overlay"><div class="dl-thumb-play-circle">${ICO_PLAY}</div></div>` : ""}
                </div>
                <div class="dl-info" style="cursor:pointer;" onclick="${playTrigger}">
                    <div class="dl-title">${escapeHtml(cleanHeading)}${epBadge ? ` <span class="dl-ep-badge">${escapeHtml(epBadge)}</span>` : ""}</div>
                    ${statusLineHtml}
                </div>
                <div class="dl-actions">
                    ${rightActionBtn}
                    <button class="dl-del-btn" title="Eliminar" onclick="deleteOfflineVideo('${escapeQuotes(v.filePath || v.uri || v.title)}', '${escapeQuotes(v.title)}')">${ICO_TRASH}</button>
                </div>
            </div>`;
}

(function () {
  let gsActiveGenre = "";
  let gsExpandedGenres = false;

  const gsTmdbQueryCache = new Map();
  let gsTmdbTimer = null;
  let gsSearchSeq = 0;

  function gsNormalize(str) {
    return _gatoNormSearch(str);
  }

  function gsExtractTmdbNum(item) {
    const raw = String((item && (item.tmdb_id || item.id)) || "").trim();
    const m = raw.match(/(\d+)$/);
    return m ? m[1] : "";
  }

  async function gsFetchTmdbCatalogMatches(rawQuery, nq, seq) {
    const apiKey = (localStorage.getItem("tmdb_api_key") || (typeof GATO_TMDB_TRAILER_KEY !== "undefined" ? GATO_TMDB_TRAILER_KEY : "") || "").trim();
    if (!apiKey) {
      gsTmdbQueryCache.set(nq, []);
      return;
    }
    const items = gsGetItems();
    const catalogByNum = new Map();
    items.forEach(it => {
      const num = gsExtractTmdbNum(it);
      if (num) {
        if (!catalogByNum.has(num)) catalogByNum.set(num, []);
        catalogByNum.get(num).push(String(it.id));
      }
    });
    if (!catalogByNum.size) {
      gsTmdbQueryCache.set(nq, []);
      return;
    }

    const foundCatalogIds = [];
    const seenCat = new Set();
    const registerTmdbNum = (numVal) => {
      const ids = catalogByNum.get(String(numVal || ""));
      if (!ids) return;
      ids.forEach(cid => {
        if (!seenCat.has(cid)) {
          seenCat.add(cid);
          foundCatalogIds.push(cid);
        }
      });
    };

    try {
      const multiUrl = `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(apiKey)}&include_adult=false&language=es-MX&query=${encodeURIComponent(rawQuery)}`;
      const res = await fetch(multiUrl);
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data.results) ? data.results : [];
        const personIds = [];
        list.forEach(r => {
          if (!r) return;
          if (r.media_type === "movie" || r.media_type === "tv") {
            registerTmdbNum(r.id);
          } else if (r.media_type === "person") {
            if (Array.isArray(r.known_for)) {
              r.known_for.forEach(kf => registerTmdbNum(kf && kf.id));
            }
            if (personIds.length < 3 && r.id) personIds.push(r.id);
          }
        });

        if (personIds.length) {
          const creditCalls = personIds.map(pid =>
            fetch(`https://api.themoviedb.org/3/person/${pid}/combined_credits?api_key=${encodeURIComponent(apiKey)}&language=es-MX`)
              .then(r => r.ok ? r.json() : null)
              .catch(() => null)
          );
          const creditsList = await Promise.all(creditCalls);
          creditsList.forEach(cd => {
            if (!cd) return;
            const castArr = Array.isArray(cd.cast) ? cd.cast : [];
            castArr.sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));
            castArr.forEach(c => registerTmdbNum(c && c.id));
          });
        }
      }
    } catch (_) {}

    gsTmdbQueryCache.set(nq, foundCatalogIds);
    if (seq === gsSearchSeq) {
      gsRenderResults(true);
    }
  }

  function gsGetItems() {
    if (typeof catalogItems !== "undefined" && Array.isArray(catalogItems)) return catalogItems;
    if (Array.isArray(window.catalogItems)) return window.catalogItems;
    return [];
  }

  function gsPosterUrl(url) {
    return gatoImgUrl(url, "poster");
  }

  function gsOpenItem(item) {
    if (!item) return;
    if (typeof openDetailModal === "function") openDetailModal(item.id);
    else if (typeof window.openDetailModal === "function") window.openDetailModal(item.id);
  }

  function gsCollectGenres() {
    const counts = new Map();
    gsGetItems().forEach((item) => {
      const raw = Array.isArray(item.genres)
        ? item.genres
        : String(item.genres || item.genre || "").split(/[,•|\/]+/);
      raw.forEach((g) => {
        const clean = String(g || "").trim();
        if (!clean || isGenreDisabledInApp(clean)) return;
        const key = gsNormalize(clean);
        if (!counts.has(key)) counts.set(key, { label: clean, count: 0 });
        counts.get(key).count += 1;
      });
    });
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "es"))
      .map((x) => x.label);
  }

  function gsRenderGenres() {
    const grid = document.getElementById("gsGenresGrid");
    const moreBtn = document.getElementById("gsGenresMoreBtn");
    if (!grid) return;

    const collected = gsCollectGenres().filter(
      (g) => !isGenreDisabledInApp(g) && gsNormalize(g) !== "todos"
    );
    const genres = isGenreDisabledInApp("Todos") ? collected : ["Todos", ...collected];
    grid.innerHTML = "";

    const visible = gsExpandedGenres ? genres : genres.slice(0, 6);
    visible.forEach((gLabel) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gs-genre-card";
      btn.textContent = gLabel;
      btn.addEventListener("click", () => {
        gsActiveGenre = gLabel;
        gsResetTodosFilters();
        const inp = document.getElementById("gsInput");
        if (inp) { inp.value = ""; inp.blur(); }
        gsRenderResults();
      });
      grid.appendChild(btn);
    });

    if (moreBtn) {
      if (genres.length > 6) {
        moreBtn.classList.remove("hidden");
        moreBtn.textContent = gsExpandedGenres ? "Ver menos" : "Ver más";
      } else {
        moreBtn.classList.add("hidden");
      }
    }
  }

  let gsFilterYear = "";
  let gsFilterRating = 0;
  let gsFilterSort = "default";

  function gsItemYear(item) {
    const m = String(item && item.year || "").match(/\d{4}/);
    return m ? parseInt(m[0], 10) : 0;
  }

  function gsItemRating(item) {
    const v = parseFloat(item && (item.rating ?? item.vote_average ?? 0));
    return Number.isFinite(v) ? v : 0;
  }

  function gsYearPresetLabel(val) {
    if (!val) return "Año";
    if (val === "recent") return "Estrenos";
    if (val === "2020s") return "2020s";
    if (val === "2010s") return "2010s";
    if (val === "2000s") return "2000s";
    if (val === "classic") return "Clásicos";
    return String(val);
  }

  function gsRatingPresetLabel(minVal, sortVal) {
    if (minVal > 0) return `★ ${minVal}+`;
    if (sortVal === "rating_desc") return "★ Top";
    if (sortVal === "year_desc") return "Recientes";
    return "Calificación";
  }

  function gsSyncFilterPills(showBar) {
    const bar = document.getElementById("gsTodosFilters");
    const yBtn = document.getElementById("gsFilterYearBtn");
    const yLbl = document.getElementById("gsFilterYearLabel");
    const rBtn = document.getElementById("gsFilterRatingBtn");
    const rLbl = document.getElementById("gsFilterRatingLabel");
    const cBtn = document.getElementById("gsFilterClearBtn");
    if (bar) bar.classList.toggle("hidden", !showBar);
    if (!showBar) {
      gsCloseFilterSheet();
      return;
    }
    const yActive = Boolean(gsFilterYear);
    const rActive = Boolean(gsFilterRating > 0 || gsFilterSort !== "default");
    if (yBtn) yBtn.classList.toggle("is-active", yActive);
    if (yLbl) yLbl.textContent = gsYearPresetLabel(gsFilterYear);
    if (rBtn) rBtn.classList.toggle("is-active", rActive);
    if (rLbl) rLbl.textContent = gsRatingPresetLabel(gsFilterRating, gsFilterSort);
    if (cBtn) cBtn.classList.toggle("hidden", !(yActive || rActive));
  }

  function gsResetTodosFilters() {
    gsFilterYear = "";
    gsFilterRating = 0;
    gsFilterSort = "default";
    gsCloseFilterSheet();
  }

  function gsCloseFilterSheet() {
    const ov = document.getElementById("gsFilterSheet");
    if (ov) ov.classList.add("hidden");
  }

  function gsOpenFilterSheet(mode) {
    const ov = document.getElementById("gsFilterSheet");
    const titleEl = document.getElementById("gsSheetTitle");
    const bodyEl = document.getElementById("gsSheetBody");
    if (!ov || !titleEl || !bodyEl) return;
    bodyEl.innerHTML = "";

    const makeChip = (label, selected, onTap) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gs-sheet-chip" + (selected ? " is-selected" : "");
      b.textContent = label;
      b.addEventListener("click", () => {
        onTap();
        gsCloseFilterSheet();
        gsRenderResults();
      });
      return b;
    };

    if (mode === "year") {
      titleEl.textContent = "Filtrar por año";
      const lbl1 = document.createElement("div");
      lbl1.className = "gs-sheet-group-lbl";
      lbl1.textContent = "Época";
      bodyEl.appendChild(lbl1);

      const quickWrap = document.createElement("div");
      quickWrap.className = "gs-sheet-chips";
      [
        ["", "Todos los años"],
        ["recent", "Estrenos (últimos 2 años)"],
        ["2020s", "2020 – Actual"],
        ["2010s", "2010 – 2019"],
        ["2000s", "2000 – 2009"],
        ["classic", "Clásicos (<2000)"],
      ].forEach(([val, lbl]) => {
        quickWrap.appendChild(makeChip(lbl, gsFilterYear === val, () => { gsFilterYear = val; }));
      });
      bodyEl.appendChild(quickWrap);

      const yearsSet = new Set();
      gsGetItems().forEach((it) => {
        const y = gsItemYear(it);
        if (y >= 1950 && y <= 2030) yearsSet.add(y);
      });
      const years = Array.from(yearsSet).sort((a, b) => b - a);
      if (years.length) {
        const lbl2 = document.createElement("div");
        lbl2.className = "gs-sheet-group-lbl";
        lbl2.textContent = "Año exacto";
        bodyEl.appendChild(lbl2);
        const grid = document.createElement("div");
        grid.className = "gs-sheet-years-grid";
        years.forEach((y) => {
          const ys = String(y);
          grid.appendChild(makeChip(ys, gsFilterYear === ys, () => { gsFilterYear = ys; }));
        });
        bodyEl.appendChild(grid);
      }
    } else {
      titleEl.textContent = "Calificación y orden";
      const lbl1 = document.createElement("div");
      lbl1.className = "gs-sheet-group-lbl";
      lbl1.textContent = "Puntuación mínima TMDB";
      bodyEl.appendChild(lbl1);

      const rWrap = document.createElement("div");
      rWrap.className = "gs-sheet-chips";
      [
        [0, "Todas"],
        [8.5, "★ 8.5+ Excelentes"],
        [8, "★ 8.0+ Muy buenas"],
        [7, "★ 7.0+ Recomendadas"],
        [6, "★ 6.0+ Populares"],
      ].forEach(([val, lbl]) => {
        rWrap.appendChild(makeChip(lbl, gsFilterRating === val, () => { gsFilterRating = val; }));
      });
      bodyEl.appendChild(rWrap);

      const lbl2 = document.createElement("div");
      lbl2.className = "gs-sheet-group-lbl";
      lbl2.textContent = "Ordenar por";
      bodyEl.appendChild(lbl2);

      const sWrap = document.createElement("div");
      sWrap.className = "gs-sheet-chips";
      [
        ["default", "Destacados"],
        ["rating_desc", "Mejor calificación"],
        ["year_desc", "Más recientes"],
      ].forEach(([val, lbl]) => {
        sWrap.appendChild(makeChip(lbl, gsFilterSort === val, () => { gsFilterSort = val; }));
      });
      bodyEl.appendChild(sWrap);
    }

    bodyEl.scrollTop = 0;
    ov.classList.remove("hidden");
  }

  function gsRenderResults(fromTmdbCallback = false) {
    const input = document.getElementById("gsInput");
    const clearBtn = document.getElementById("gsClearBtn");
    const genresSec = document.getElementById("gsGenresSection");
    const resSec = document.getElementById("gsResultsSection");
    const resetBtn = document.getElementById("gsResetFilterBtn");
    const resTitle = document.getElementById("gsResultsTitle");
    const resGrid = document.getElementById("gsResultsGrid");
    const emptyEl = document.getElementById("gsEmpty");

    const q = input ? String(input.value || "").trim() : "";
    const hasFilter = Boolean(q || gsActiveGenre);
    if (clearBtn) clearBtn.classList.toggle("hidden", !hasFilter);

    if (!hasFilter) {
      if (gsTmdbTimer) { clearTimeout(gsTmdbTimer); gsTmdbTimer = null; }
      gsSearchSeq += 1;
      if (genresSec) genresSec.classList.remove("hidden");
      if (resSec) resSec.classList.add("hidden");
      if (resetBtn) resetBtn.classList.add("hidden");
      gsSyncFilterPills(false);
      gsRenderGenres();
      return;
    }

    if (genresSec) genresSec.classList.add("hidden");
    if (resSec) resSec.classList.remove("hidden");
    if (resetBtn) resetBtn.classList.remove("hidden");

    const nq = gsNormalize(q);
    const tokens = nq ? nq.split(" ").filter(Boolean) : [];
    const ng = gsNormalize(gsActiveGenre);
    const isAllGenres = ng === "todos";
    const tmdbIdsForQuery = (nq && gsTmdbQueryCache.has(nq)) ? gsTmdbQueryCache.get(nq) : null;
    const tmdbRankMap = new Map();
    if (Array.isArray(tmdbIdsForQuery)) {
      tmdbIdsForQuery.forEach((cid, idx) => tmdbRankMap.set(String(cid), idx));
    }

    const isTodosTab = Boolean(isAllGenres && !nq);
    gsSyncFilterPills(isTodosTab);
    const curYear = new Date().getFullYear();

    const scored = [];
    gsGetItems().forEach((item) => {
      const genreStr = gsNormalize(Array.isArray(item.genres) ? item.genres.join(" ") : (item.genres || item.genre || ""));
      const okGenre = !ng || isAllGenres || genreStr.includes(ng);
      if (!okGenre) return;

      if (isTodosTab) {
        if (gsFilterYear) {
          const y = gsItemYear(item);
          let okYear = true;
          if (gsFilterYear === "recent") okYear = y >= curYear - 1;
          else if (gsFilterYear === "2020s") okYear = y >= 2020;
          else if (gsFilterYear === "2010s") okYear = y >= 2010 && y <= 2019;
          else if (gsFilterYear === "2000s") okYear = y >= 2000 && y <= 2009;
          else if (gsFilterYear === "classic") okYear = y > 0 && y < 2000;
          else okYear = String(y) === gsFilterYear;
          if (!okYear) return;
        }
        if (gsFilterRating > 0 && gsItemRating(item) < gsFilterRating) return;
      }

      if (!nq) {
        scored.push({ item, score: 1 });
        return;
      }

      let score = _gatoScoreSearchItem(item, nq, tokens);
      const tRank = tmdbRankMap.get(String(item.id));
      if (tRank !== undefined) {
        score = Math.max(score, 560 - Math.min(200, tRank * 3));
      }
      if (score > 0) scored.push({ item, score });
    });

    if (nq) {
      scored.sort((a, b) => b.score - a.score || gsItemRating(b.item) - gsItemRating(a.item));
    } else if (isTodosTab && (gsFilterSort === "rating_desc" || (gsFilterRating > 0 && gsFilterSort === "default"))) {
      scored.sort((a, b) => gsItemRating(b.item) - gsItemRating(a.item) || gsItemYear(b.item) - gsItemYear(a.item));
    } else if (isTodosTab && gsFilterSort === "year_desc") {
      scored.sort((a, b) => gsItemYear(b.item) - gsItemYear(a.item) || gsItemRating(b.item) - gsItemRating(a.item));
    }
    const matches = scored.map(x => x.item);

    const willQueryTmdb = Boolean(!fromTmdbCallback && nq && nq.length >= 3 && !ng && !gsTmdbQueryCache.has(nq));
    if (willQueryTmdb) {
      if (gsTmdbTimer) clearTimeout(gsTmdbTimer);
      const mySeq = ++gsSearchSeq;
      gsTmdbTimer = setTimeout(() => {
        gsFetchTmdbCatalogMatches(q, nq, mySeq);
      }, 320);
    }

    if (resTitle) {
      resTitle.textContent = gsActiveGenre ? gsActiveGenre : "Resultados";
    }

    if (!resGrid) return;
    disconnectProgressiveGrid(resGrid);
    resGrid.innerHTML = "";
    if (!matches.length) {
      if (emptyEl) {
        emptyEl.textContent = willQueryTmdb
          ? "Buscando por idioma original, regiones y reparto..."
          : (isTodosTab && (gsFilterYear || gsFilterRating > 0)
              ? "No encontramos títulos con esos filtros."
              : "No encontramos títulos con esa búsqueda.");
        emptyEl.classList.remove("hidden");
      }
      return;
    }
    if (emptyEl) {
      emptyEl.textContent = "No encontramos títulos con esa búsqueda.";
      emptyEl.classList.add("hidden");
    }

    mountProgressiveNodeGrid(resGrid, matches, (item) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "gs-poster-card";

      const img = document.createElement("img");
      img.className = "gs-poster-img";
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = item.title || "";
      img.src = gsPosterUrl(item.poster || item.image || item.backdrop || "");
      img.onerror = function () { if (window.FALLBACK_POSTER) this.src = window.FALLBACK_POSTER; };

      const meta = document.createElement("div");
      meta.className = "gs-poster-meta";

      const t = document.createElement("div");
      t.className = "gs-poster-title";
      t.textContent = item.title || "Sin título";

      const sub = document.createElement("div");
      sub.className = "gs-poster-sub";
      const kind = item.type === "series" ? "Serie" : "Película";
      const rVal = gsItemRating(item);
      const metaParts = [kind];
      if (item.year) metaParts.push(String(item.year));
      if (isTodosTab && rVal > 0) metaParts.push(`★ ${rVal.toFixed(1)}`);
      sub.textContent = metaParts.join(" • ");

      meta.appendChild(t);
      meta.appendChild(sub);
      card.appendChild(img);
      card.appendChild(meta);
      card.addEventListener("click", () => gsOpenItem(item));
      return card;
    }, 48);
  }

  function gsResetSearch() {
    gsActiveGenre = "";
    gsResetTodosFilters();
    const inp = document.getElementById("gsInput");
    if (inp) inp.value = "";
    gsRenderResults();
  }

  renderSearchResults = gsRenderResults;
  window.toggleStreamSearch = function () {
    window.switchDock("search");
  };

  document.addEventListener("DOMContentLoaded", () => {
    const inp = document.getElementById("gsInput");
    const clearBtn = document.getElementById("gsClearBtn");
    const moreBtn = document.getElementById("gsGenresMoreBtn");
    const resetBtn = document.getElementById("gsResetFilterBtn");

    if (inp) {
      inp.addEventListener("input", () => {
        if (inp.value.trim()) gsActiveGenre = "";
        gsRenderResults();
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Escape") gsResetSearch();
      });
    }
    if (clearBtn) clearBtn.addEventListener("click", () => { gsResetSearch(); if (inp) inp.focus(); });
    if (resetBtn) resetBtn.addEventListener("click", gsResetSearch);
    const yBtn = document.getElementById("gsFilterYearBtn");
    const rBtn = document.getElementById("gsFilterRatingBtn");
    const fClr = document.getElementById("gsFilterClearBtn");
    const shOv = document.getElementById("gsFilterSheet");
    const shCl = document.getElementById("gsSheetCloseBtn");
    if (yBtn) yBtn.addEventListener("click", () => gsOpenFilterSheet("year"));
    if (rBtn) rBtn.addEventListener("click", () => gsOpenFilterSheet("rating"));
    if (fClr) fClr.addEventListener("click", () => { gsResetTodosFilters(); gsRenderResults(); });
    if (shCl) shCl.addEventListener("click", gsCloseFilterSheet);
    if (shOv) shOv.addEventListener("click", (e) => { if (e.target === shOv) gsCloseFilterSheet(); });
    if (moreBtn) moreBtn.addEventListener("click", () => { gsExpandedGenres = !gsExpandedGenres; gsRenderGenres(); });
  });
})();
/* === FIN VISTA DEDICADA DE BUSCAR === */

/* === VERSIÓN EN CONFIGURACIÓN === */
document.addEventListener("DOMContentLoaded", () => {
  const el = document.getElementById("appVersionText");
  if (!el) return;
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.getAppVersion === "function") {
      el.textContent = window.AndroidBridge.getAppVersion() || "v1.0.0";
    }
  } catch (_) {}
});


function setupContinueAndRestartUI(item) {
    const modal = document.getElementById("detailModal");
    if (modal) modal.classList.remove("closing");

    const playBtn = document.getElementById("mBtnMainPlay");
    const restartBtn = document.getElementById("mBtnRestart");
    if (!playBtn || !restartBtn || !item) return;

    const cachedMap = JSON.parse(localStorage.getItem("gatoplay_native_positions_map") || "{}");
    const cwEntry = (typeof continueWatchingList !== "undefined" && Array.isArray(continueWatchingList))
        ? continueWatchingList.find(x => String(x.id) === String(item.id))
        : null;

    let hasProgress = false;
    let activeTitle = item.title || "";
    const isSeries = item.type === "series";

    if (isSeries) {
        if (item.seasons) {
            item.seasons.forEach(s => {
                const sNum = s.season || s.season_number || 1;
                (s.episodes || []).forEach(e => {
                    const eNum = e.episode || e.episode_number || 1;
                    const tag = "T" + sNum + " E" + eNum;
                    const fullT = item.title + " - " + tag + (e.title ? (" " + e.title) : "");
                    const shortT = item.title + " - " + tag;
                    const entry = cachedMap[fullT] || cachedMap[shortT];
                    if (entry && entry.progress > 0 && entry.progress < 100) {
                        hasProgress = true;
                        activeTitle = cachedMap[fullT] ? fullT : shortT;
                    }
                });
            });
        }
        if (!hasProgress && cwEntry) {
            hasProgress = true;
            activeTitle = cwEntry.lastTitle || item.title;
        }
    } else {
        const movieEntry = cachedMap[item.title];
        if ((movieEntry && movieEntry.progress > 0 && movieEntry.progress < 100) || cwEntry) {
            hasProgress = true;
            activeTitle = (cwEntry && cwEntry.lastTitle) ? cwEntry.lastTitle : item.title;
        }
    }

    
    let progWrap = document.getElementById("detailProgressWrap");
    if (!progWrap && playBtn.parentElement) {
        progWrap = document.createElement("div");
        progWrap.id = "detailProgressWrap";
        progWrap.className = "detail-progress-wrap hidden";
        playBtn.parentElement.insertBefore(progWrap, playBtn);
    }
    let progressPct = 0;
    if (cachedMap[activeTitle] && cachedMap[activeTitle].progress) {
        progressPct = Math.min(100, Math.round(cachedMap[activeTitle].progress));
    } else if (cachedMap[item.title] && cachedMap[item.title].progress) {
        progressPct = Math.min(100, Math.round(cachedMap[item.title].progress));
    }
    if (progWrap) {
        if (hasProgress && progressPct > 0 && progressPct < 100) {
            progWrap.innerHTML = `<div class="detail-progress-label"><span>En curso</span><span>${progressPct}% visto</span></div><div class="detail-progress-track"><div class="detail-progress-fill" style="width:${progressPct}%;"></div></div>`;
            progWrap.classList.remove("hidden");
        } else {
            progWrap.classList.add("hidden");
        }
    }

    if (!hasProgress) {
        restartBtn.classList.add("hidden");
        restartBtn.onclick = null;
        return;
    }

    if (!isSeries) {
        const isOffline = playBtn.textContent && playBtn.textContent.includes("Offline");
        playBtn.innerHTML = (typeof ICO_PLAY !== "undefined" ? ICO_PLAY : "▶") +
            ` <span>Continuar viendo${isOffline ? " (Offline)" : ""}</span>`;
    }

    restartBtn.title = "Reiniciar desde el principio";
    restartBtn.setAttribute("aria-label", restartBtn.title);
    restartBtn.classList.remove("hidden");
    restartBtn.onclick = function () {
        try {
            if (window.AndroidBridge && typeof window.AndroidBridge.resetPlaybackPosition === "function") {
                window.AndroidBridge.resetPlaybackPosition(activeTitle, item.title || "");
            }
        } catch (e) {}

        try {
            const map = JSON.parse(localStorage.getItem("gatoplay_native_positions_map") || "{}");
            delete map[activeTitle];
            if (item.title) delete map[item.title];
            localStorage.setItem("gatoplay_native_positions_map", JSON.stringify(map));
        } catch (e) {}

        restartBtn.classList.add("hidden");
        if (typeof playBtn.onclick === "function") {
            playBtn.onclick();
        }
    };
}


// Manejador nativo del gesto Atrás (Android móvil y control remoto TV)
window.handleNativeBack = function () {
    const reportOverlay = document.getElementById("reportModalOverlay");
    if (reportOverlay && !reportOverlay.classList.contains("hidden")) {
        if (typeof closeReportModal === "function") closeReportModal();
        else {
            reportOverlay.classList.remove("open");
            reportOverlay.classList.add("hidden");
        }
        return "HANDLED";
    }

    const reportModal = document.getElementById("reportModal");
    if (reportModal && !reportModal.classList.contains("hidden")) {
        if (typeof closeReportModal === "function") closeReportModal();
        else reportModal.classList.add("hidden");
        return "HANDLED";
    }

    const cfgModal = document.getElementById("apiConfigModal");
    if (cfgModal && !cfgModal.classList.contains("hidden")) {
        cfgModal.classList.add("hidden");
        return "HANDLED";
    }

    const detailModal = document.getElementById("detailModal");
    if (detailModal && !detailModal.classList.contains("hidden")) {
        if (typeof closeModal === "function") closeModal();
        else detailModal.classList.add("hidden");
        return "HANDLED";
    }

    const streamView = document.getElementById("view-stream");
    if (streamView && !streamView.classList.contains("hidden")) {
        const gridWrap = document.getElementById("filteredGridWrap");
        if (gridWrap && !gridWrap.classList.contains("hidden")) {
            closeFilteredGridToCarousels();
            return "HANDLED";
        }
    }

    const searchView = document.getElementById("view-search");
    if (searchView && !searchView.classList.contains("hidden")) {
        const gsInp = document.getElementById("gsInput");
        const hasSearchFilter = Boolean((gsInp && gsInp.value.trim()) || (typeof gsActiveGenre !== "undefined" && gsActiveGenre));
        if (hasSearchFilter) {
            if (typeof gsActiveGenre !== "undefined") gsActiveGenre = "";
            if (gsInp) gsInp.value = "";
            if (typeof gsRenderResults === "function") gsRenderResults();
            return "HANDLED";
        }
    }

    if (streamView && streamView.classList.contains("hidden")) {
        if (typeof switchDock === "function") {
            switchDock("stream");
        } else {
            ["view-downloads", "view-more", "view-search"].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.classList.add("hidden");
            });
            streamView.classList.remove("hidden");
        }
        return "HANDLED";
    }

    return "EXIT";
};

(function () {
    /* GATO_DL_PREMIUM_MINIMAL_CSS */
    if (document.getElementById("gato-dl-minimal-style")) return;
    const st = document.createElement("style");
    st.id = "gato-dl-minimal-style";
    st.textContent = `
        .dl-storage-bar { display: none !important; }
        #downloadsList, .dl-list-wrap { display: flex !important; flex-direction: column !important; }
        .dl-summary-bar { order: -10 !important;  margin-top: 0 !important; margin-bottom: 14px !important; }
        .dl-item-card { display: flex !important; align-items: center !important; gap: 12px !important; }
        .dl-info { flex: 1 1 auto !important; min-width: 0 !important; }
        .dl-live-stats { display: flex !important; justify-content: space-between !important; align-items: center !important; gap: 8px !important; font-size: 11px !important; margin-top: 4px !important; white-space: nowrap !important; }
        .dl-actions { display: flex !important; align-items: center !important; gap: 8px !important; flex-shrink: 0 !important; }
        .dl-icon-btn, .dl-del-btn {
            width: 34px !important; height: 34px !important; border-radius: 50% !important;
            display: inline-flex !important; align-items: center !important; justify-content: center !important;
            padding: 0 !important; margin: 0 !important; cursor: pointer !important;
            background: rgba(255,255,255,0.06) !important;
            border: 1px solid rgba(255,255,255,0.12) !important;
            color: rgba(255,255,255,0.82) !important;
            transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease !important;
        }
        .dl-icon-btn:active, .dl-del-btn:active { transform: scale(0.92) !important; }
        .dl-btn-resume { color: #38bdf8 !important; border-color: rgba(56,189,248,0.35) !important; background: rgba(56,189,248,0.12) !important; }
        .dl-del-btn { color: rgba(255,255,255,0.62) !important; }
        .dl-del-btn svg { width: 15px !important; height: 15px !important; stroke: currentColor !important; fill: none !important; }
    `;
    document.head.appendChild(st);
})();


/* === MÓDULO LIMPIO: REPORTES Y SUBTÍTULOS === */
let _selectedReportReason = "";
let _reportTargetMeta = null;

window.showGatoDialog = function (message, type = "ok") {
  const overlay = document.getElementById("gatoDialogOverlay");
  const iconEl = document.getElementById("gatoDialogIcon");
  const msgEl = document.getElementById("gatoDialogMsg");
  if (!overlay || !msgEl) return;
  const isWarn = type === "!" || type === "warn" || type === "error";
  if (iconEl) {
    iconEl.classList.toggle("warn", isWarn);
    iconEl.innerHTML = isWarn ? "!" : "&#10003;";
  }
  msgEl.textContent = String(message || "");
  overlay.classList.add("open");
};

window.closeGatoDialog = function () {
  const overlay = document.getElementById("gatoDialogOverlay");
  if (overlay) overlay.classList.remove("open");
};

function _collectReportUrls(item, epLabel) {
  const out = [];
  const pushUrl = (u) => {
    const clean = String(u || "").trim();
    if (clean && /^https?:\/\//i.test(clean) && !out.includes(clean)) out.push(clean);
  };
  if (!item || typeof item !== "object") return out;

  if (epLabel && Array.isArray(item.seasons)) {
    const mEp = String(epLabel).match(/T(\d+)\s*E(\d+)/i);
    if (mEp) {
      const sNum = Number(mEp[1]);
      const eNum = Number(mEp[2]);
      const sObj = item.seasons.find((s) => Number(s.season || s.number) === sNum);
      const eObj = sObj && Array.isArray(sObj.episodes)
        ? sObj.episodes.find((e) => Number(e.episode || e.number) === eNum)
        : null;
      if (eObj) {
        pushUrl(eObj.url);
        pushUrl(eObj.url2);
        pushUrl(eObj.url3);
        pushUrl(eObj.url4);
        if (Array.isArray(eObj.servers)) eObj.servers.forEach((sv) => pushUrl(sv && (sv.url || sv)));
      }
    }
  }

  pushUrl(item.url);
  pushUrl(item.url2);
  pushUrl(item.url3);
  pushUrl(item.url4);
  if (Array.isArray(item.servers)) item.servers.forEach((sv) => pushUrl(sv && (sv.url || sv)));
  return out.slice(0, 12);
}

window.openReportModal = function (epLabelArg) {
  const overlay = document.getElementById("gatoReportOverlay");
  if (!overlay) return;
  _selectedReportReason = "";
  const item = (typeof currentActiveItem !== "undefined" && currentActiveItem) ? currentActiveItem : null;
  const baseTitle = item && item.title
    ? String(item.title).trim()
    : (document.getElementById("mTitle")?.textContent || "Título actual").trim();
  const epLabel = typeof epLabelArg === "string" ? epLabelArg.trim() : "";
  const fullLabel = epLabel ? `${baseTitle} (${epLabel})` : baseTitle;

  _reportTargetMeta = {
    title_id: item ? String(item.id || item.tmdb_id || "") : "",
    tmdb_id: item ? String(item.tmdb_id || item.id || "") : "",
    media_type: item ? String(item.type || item.media_type || (Array.isArray(item.seasons) ? "series" : "movie")) : "movie",
    title: baseTitle,
    ep_label: epLabel,
    urls: _collectReportUrls(item, epLabel)
  };

  const nameEl = document.getElementById("reportMovieName");
  if (nameEl) nameEl.textContent = fullLabel;

  overlay.querySelectorAll(".dlq-option").forEach((b) => b.classList.remove("is-selected"));
  const noteEl = document.getElementById("reportNoteInput");
  if (noteEl) noteEl.value = "";
  const sendBtn = document.getElementById("btnSendReport");
  if (sendBtn) {
    sendBtn.disabled = false;
    sendBtn.textContent = "Enviar reporte";
  }

  const optsList = document.getElementById("reportOptsList");
  if (optsList) optsList.scrollTop = 0;
  const sheet = document.getElementById("gatoReportSheet");
  if (sheet) sheet.style.transform = "";
  overlay.classList.remove("hidden");
  requestAnimationFrame(() => {
    overlay.classList.add("is-open");
  });
};

window.closeReportModal = function () {
  const overlay = document.getElementById("gatoReportOverlay");
  if (!overlay || overlay.classList.contains("hidden")) return;
  overlay.classList.remove("is-open");
  setTimeout(() => {
    overlay.classList.add("hidden");
  }, 240);
};

window.selectReportReason = function (btn, reason) {
  _selectedReportReason = reason || "";
  const list = document.getElementById("reportOptsList");
  if (list) list.querySelectorAll(".dlq-option").forEach((b) => b.classList.remove("is-selected"));
  if (btn) btn.classList.add("is-selected");
};

window.submitReport = async function () {
  if (!_selectedReportReason) {
    window.showGatoDialog("Selecciona un motivo del problema.", "warn");
    return;
  }
  const meta = _reportTargetMeta || {};
  const title = meta.title || document.getElementById("reportMovieName")?.textContent || "Título";
  const note = document.getElementById("reportNoteInput")?.value?.trim() || "";
  const sendBtn = document.getElementById("btnSendReport");
  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.textContent = "Enviando...";
  }

  let deviceId = "";
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.getDeviceId === "function") {
      deviceId = String(window.AndroidBridge.getDeviceId() || "");
    }
    if (!deviceId) deviceId = localStorage.getItem("gato_device_id") || "";
  } catch (_) {}

  const payload = {
    title_id: meta.title_id || "",
    tmdb_id: meta.tmdb_id || "",
    media_type: meta.media_type || "movie",
    title,
    ep_label: meta.ep_label || "",
    reason: _selectedReportReason,
    note,
    urls: Array.isArray(meta.urls) ? meta.urls : [],
    device_id: deviceId
  };

  try {
    const reports = JSON.parse(localStorage.getItem("gatoplay_user_reports") || "[]");
    reports.unshift({ ...payload, date: new Date().toISOString() });
    localStorage.setItem("gatoplay_user_reports", JSON.stringify(reports.slice(0, 30)));
  } catch (_) {}

  try {
    await fetch("https://gato-uploader.josseanm.workers.dev/report", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Gato-Client": "GP-APP-9482716350492-PRO"
      },
      body: JSON.stringify(payload)
    });
  } catch (_) {}

  if (sendBtn) {
    sendBtn.disabled = false;
    sendBtn.textContent = "Enviar reporte";
  }
  window.closeReportModal();
  setTimeout(() => {
    window.showGatoDialog("Reporte enviado. ¡Gracias por avisarnos!", "ok");
  }, 150);
};
window.submitGatoReport = window.submitReport;

function updateSubtitleUI() {
  const txt = document.getElementById("cfgSubPreviewText");
  const sizeBtn = document.querySelector("#cfgSubSizePills .active");
  const colorBtn = document.querySelector("#cfgSubColorPills .active");
  const bgBtn = document.querySelector("#cfgSubBgPills .active");

  if (txt) {
    const sizes = ["12px", "14px", "17px"];
    const colors = ["#FFFFFF", "#FACC15", "#38BDF8"];
    const sizeIdx = Number(sizeBtn?.dataset.idx ?? 1);
    const colorIdx = Number(colorBtn?.dataset.idx ?? 0);
    const bgIdx = Number(bgBtn?.dataset.idx ?? 1);
    txt.style.fontSize = sizes[sizeIdx] || "14px";
    txt.style.color = colors[colorIdx] || "#FFFFFF";
    txt.style.background = bgIdx === 2 ? "rgba(0,0,0,0.82)" : "transparent";
    txt.style.textShadow = bgIdx === 1 ? "0 2px 4px rgba(0,0,0,0.95)" : "none";
  }

  const sum = document.getElementById("cfgSubSummary");
  if (sum) {
    const s = sizeBtn?.textContent || "Medio";
    const c = colorBtn?.textContent || "Blanco";
    const b = bgBtn?.textContent || "Sombra";
    sum.textContent = `${s} • ${c} • ${b}`;
  }
}

window.toggleCfgSubPanel = function () {
  const body = document.getElementById("cfgSubBody");
  const chev = document.getElementById("cfgSubChevron");
  if (!body) return;
  const willOpen = body.classList.contains("hidden");
  body.classList.toggle("hidden", !willOpen);
  if (chev) chev.classList.toggle("open", willOpen);
};

window.updateCfgGestSummary = function () {
  const v = document.getElementById("cfgGestVol")?.checked !== false;
  const b = document.getElementById("cfgGestBright")?.checked !== false;
  const s = document.getElementById("cfgGestSeek")?.checked !== false;
  const parts = [];
  if (v) parts.push("Volumen");
  if (b) parts.push("Brillo");
  if (s) parts.push("Adelantar");
  const el = document.getElementById("cfgGestSummary");
  if (el) el.textContent = parts.length ? parts.join(" • ") : "Desactivados";
};

window.syncCfgGestSwitches = function () {
  try {
    let settings = {};
    if (window.AndroidBridge && typeof window.AndroidBridge.getAppSettingsJson === "function") {
      settings = JSON.parse(window.AndroidBridge.getAppSettingsJson() || "{}");
    }
    const map = [
      ["cfgGestVol", "gesture_vol_enabled"],
      ["cfgGestBright", "gesture_bright_enabled"],
      ["cfgGestSeek", "gesture_seek_enabled"]
    ];
    map.forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const raw = settings[key] !== undefined ? settings[key] : localStorage.getItem("cfg_" + key);
      el.checked = raw === null || raw === undefined ? true : (raw === true || raw === "true");
    });
    window.updateCfgGestSummary();
  } catch (_) {}
};

window.toggleCfgGestPanel = function () {
  const body = document.getElementById("cfgGestBody");
  const chev = document.getElementById("cfgGestChevron");
  if (!body) return;
  const opening = body.classList.contains("hidden");
  body.classList.toggle("hidden", !opening);
  if (chev) chev.style.transform = opening ? "rotate(180deg)" : "";
  if (opening) window.syncCfgGestSwitches();
};

document.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => window.syncCfgGestSwitches(), 250);
});

window.onCfgToggle = function (key, isChecked) {
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.saveAppSetting === "function") {
      window.AndroidBridge.saveAppSetting(String(key), isChecked ? "true" : "false");
    localStorage.setItem("cfg_" + String(key), isChecked ? "true" : "false");
    if (String(key).startsWith("gesture_")) window.updateCfgGestSummary();
    }
  } catch (_) {}
};

window.onCfgSubPill = function (key, idx, btnEl) {
  const group = btnEl ? btnEl.parentElement : null;
  if (group) {
    group.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
    btnEl.classList.add("active");
  }
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.saveAppSetting === "function") {
      window.AndroidBridge.saveAppSetting(String(key), String(idx));
    }
  } catch (_) {}
  updateSubtitleUI();
};

document.addEventListener("DOMContentLoaded", () => {
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.getAppSettings === "function") {
      const cfg = JSON.parse(window.AndroidBridge.getAppSettings() || "{}");
      const wifiEl = document.getElementById("cfgWifiOnly");
      const subEl = document.getElementById("cfgOfflineSubs");
      if (wifiEl && cfg.wifi_only_dl !== undefined) wifiEl.checked = Boolean(cfg.wifi_only_dl);
      if (subEl && cfg.offline_subs_dl !== undefined) subEl.checked = Boolean(cfg.offline_subs_dl);

      const applyIdx = (wrapId, val) => {
        const wrap = document.getElementById(wrapId);
        if (!wrap || val === undefined || val === null) return;
        wrap.querySelectorAll("button").forEach((b) => {
          b.classList.toggle("active", String(b.dataset.idx) === String(val));
        });
      };
      applyIdx("cfgSubSizePills", cfg.sub_size_idx);
      applyIdx("cfgSubColorPills", cfg.sub_color_idx);
      applyIdx("cfgSubBgPills", cfg.sub_bg_idx);
    }
  } catch (_) {}
  updateSubtitleUI();
});

/* === PULL TO REFRESH === */
(function () {
  let startY = 0, pulling = false, refreshing = false;
  window.addEventListener("touchstart", (e) => {
    const detail = document.getElementById("detailModal");
    const stream = document.getElementById("view-stream");
    const inHome = stream && !stream.classList.contains("hidden");
    const modalClosed = !detail || detail.classList.contains("hidden");
    if (!refreshing && inHome && modalClosed && window.scrollY <= 5) {
      startY = e.touches[0].clientY;
      pulling = true;
    }
  }, { passive: true });

  window.addEventListener("touchmove", (e) => {
    if (!pulling || refreshing) return;
    const diff = e.touches[0].clientY - startY;
    const ind = document.getElementById("ptrIndicator");
    const txt = document.getElementById("ptrText");
    if (diff > 35 && window.scrollY <= 5) {
      if (ind) ind.classList.add("visible");
      if (txt) txt.textContent = diff > 95 ? "Suelta para actualizar..." : "Desliza para actualizar...";
    }
  }, { passive: true });

  window.addEventListener("touchend", async (e) => {
    if (!pulling || refreshing) return;
    pulling = false;
    const diff = (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientY : startY) - startY;
    const ind = document.getElementById("ptrIndicator");
    const txt = document.getElementById("ptrText");
    if (diff > 95 && window.scrollY <= 5) {
      refreshing = true;
      if (txt) txt.textContent = "Actualizando...";
      try {
        if (typeof loadCatalog === "function") await loadCatalog(true);
        else if (typeof fetchCatalog === "function") await fetchCatalog(true);
      } catch (_) {}
      if (txt) txt.textContent = "Actualizado";
      setTimeout(() => {
        if (ind) ind.classList.remove("visible");
        refreshing = false;
      }, 850);
    } else if (ind) {
      ind.classList.remove("visible");
    }
  }, { passive: true });
})();

// --- TRÁILER INTEGRADO EN PORTADA (ESTILO NETFLIX/PRIME) ---
const GATO_TMDB_TRAILER_KEY = "a62e8cfd975bb03190263788e2ba9a89";
const GATO_HERO_BG_ID = "mHeroBackdrop";
let _heroTrailerActive = false;

function _getHeroBannerContainer() {
    if (GATO_HERO_BG_ID) {
        const el = document.getElementById(GATO_HERO_BG_ID);
        if (el) return el.tagName === "IMG" ? el.parentElement : el;
    }
    const modal = document.getElementById("detailModal")
        || document.getElementById("movieModal")
        || document.querySelector(".prime-modal, .detail-modal");
    if (!modal) return null;
    const candidates = modal.querySelectorAll("div, header, section");
    for (const c of candidates) {
        if (c.style && c.style.backgroundImage && c.style.backgroundImage.includes("url(")) {
            return c;
        }
    }
    return null;
}

const TRAILER_ICO_PLAY = '<svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><g transform="translate(12 12) rotate(-45) scale(0.88) translate(-12 -12)"><path fill-rule="evenodd" d="M2.2 3.6H21.8V7.4H2.2Z M2.2 16.6H21.8V20.4H2.2Z M4.6 7.0H6.3V17.0H4.6Z M17.7 7.0H19.4V17.0H17.7Z M3.8 4.55H6.0V6.45H3.8Z M7.35 4.55H9.55V6.45H7.35Z M10.9 4.55H13.1V6.45H10.9Z M14.45 4.55H16.65V6.45H14.45Z M18.0 4.55H20.2V6.45H18.0Z M3.8 17.55H6.0V19.45H3.8Z M7.35 17.55H9.55V19.45H7.35Z M10.9 17.55H13.1V19.45H10.9Z M14.45 17.55H16.65V19.45H14.45Z M18.0 17.55H20.2V19.45H18.0Z"/></g></svg>';
const TRAILER_ICO_CLOSE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';

function _setTrailerBtnLabel(text) {
    const btn = document.getElementById("mBtnTrailer");
    if (!btn) return;
    const raw = String(text).replace(/&#\d+;\s*/g, "");
    const open = String(text).indexOf("&#10005;") === 0;
    btn.innerHTML = (open ? TRAILER_ICO_CLOSE : TRAILER_ICO_PLAY) + "<span>" + raw + "</span>";
    btn.title = raw;
    btn.setAttribute("aria-label", raw);
}

function stopHeroTrailer() {
    const old = document.getElementById("heroTrailerLayer");
    if (old) old.remove();
    const dm = document.getElementById("detailModal");
    if (dm) dm.classList.remove("trailer-on");
    _heroTrailerActive = false;
    _setTrailerBtnLabel("&#9654; Tráiler");
}

function _scoreTrailerVideo(v) {
    let score = 0;
    const name = String(v.name || "").toLowerCase();
    const lang = String(v.iso_639_1 || "").toLowerCase();
    const region = String(v.iso_3166_1 || "").toUpperCase();

    if (v.type === "Trailer") score += 40;
    else if (v.type === "Teaser") score += 20;
    if (v.official) score += 15;

    if (lang === "es") {
        score += 100;
        if (region === "MX") score += 60;
        else if (["AR", "CO", "CL", "PE", "US", "419"].includes(region)) score += 45;
        else if (region === "ES") score += 10;
    }

    if (/latino|doblado|español latino/.test(name)) score += 80;
    if (/subtitulad|sub\.?\s*esp|vose/.test(name)) score -= 45;
    if (/castellano|españa/.test(name)) score -= 25;

    return score;
}

async function toggleHeroTrailer() {
    if (_heroTrailerActive) {
        stopHeroTrailer();
        return;
    }

    const container = _getHeroBannerContainer();
    if (!container) return;

    const item = (typeof currentActiveItem !== "undefined" && currentActiveItem)
        || (typeof currentModalItem !== "undefined" && currentModalItem)
        || null;
    const rawTitle = (item && (item.title || item.name))
        || document.getElementById("mTitle")?.textContent?.trim()
        || "";

    const apiKey = (localStorage.getItem("tmdb_api_key") || GATO_TMDB_TRAILER_KEY || "").trim();
    if (!apiKey) return;

    _heroTrailerActive = true;
    _setTrailerBtnLabel("Cargando...");

    try {
        let endpoint = _isSeriesMediaItem(item) ? "tv" : "movie";
        let tmdbId = null;

        if (item && item.id) {
            const m = String(item.id).match(/^(?:tmdb_)?(\d+)$/i);
            if (m) tmdbId = m[1];
        }
        if (!tmdbId && rawTitle) {
            const sUrl = `https://api.themoviedb.org/3/search/${endpoint}?api_key=${encodeURIComponent(apiKey)}&language=es-MX&query=${encodeURIComponent(rawTitle)}`;
            const sRes = await fetch(sUrl);
            const sData = await sRes.json();
            if (sData.results && sData.results.length) tmdbId = sData.results[0].id;
        }
        if (!tmdbId || !_heroTrailerActive) {
            stopHeroTrailer();
            return;
        }

        const vUrl = `https://api.themoviedb.org/3/${endpoint}/${tmdbId}/videos?api_key=${encodeURIComponent(apiKey)}&include_video_language=es-MX,es,en,null`;
        const vRes = await fetch(vUrl);
        const vData = await vRes.json();
        const videos = (vData && Array.isArray(vData.results)) ? vData.results : [];

        if (!_heroTrailerActive) return;

        const yt = videos.filter(v => v.site === "YouTube" && v.key);
        yt.sort((a, b) => _scoreTrailerVideo(b) - _scoreTrailerVideo(a));
        const pick = yt[0];

        if (!pick) {
            _heroTrailerActive = false;
            _setTrailerBtnLabel("Sin tráiler");
            setTimeout(() => { if (!_heroTrailerActive) _setTrailerBtnLabel("&#9654; Tráiler"); }, 1800);
            return;
        }

        if (getComputedStyle(container).position === "static") {
            container.style.position = "relative";
        }

        let layer = document.getElementById("heroTrailerLayer");
        if (layer) layer.remove();

        layer = document.createElement("div");
        layer.id = "heroTrailerLayer";
        layer.className = "hero-trailer-layer";
        layer.innerHTML = `<iframe id="heroTrailerFrame" class="hero-trailer-frame" src="https://alfajossems-prog.github.io/GatoPlay/trailer.html?v=${encodeURIComponent(pick.key)}" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
        const dmodal = document.getElementById("detailModal");
        if (dmodal) dmodal.classList.add("trailer-on");
        container.insertBefore(layer, container.firstChild);

        _setTrailerBtnLabel("&#10005; Cerrar tráiler");
    } catch (_) {
        stopHeroTrailer();
    }
}

// --- TMDB LOGOS ES-MX Y BACKDROPS ---
const GATO_TMDB_LOGO_CACHE_KEY = "gato_tmdb_logo_cache_v3";

function _isSeriesMediaItem(item) {
    if (!item) return false;
    const t = String(item.type || item.tipo || "").trim().toLowerCase();
    return t.includes("ser") || t === "tv" || (Array.isArray(item.seasons) && item.seasons.length > 0);
}

function _readLogoCache() {
    try { return JSON.parse(localStorage.getItem(GATO_TMDB_LOGO_CACHE_KEY) || "{}"); } catch (_) { return {}; }
}

function _writeLogoCache(c) {
    try { localStorage.setItem(GATO_TMDB_LOGO_CACHE_KEY, JSON.stringify(c)); } catch (_) {}
}

async function fetchTmdbLogoEs(item) {
    if (!item) return null;
    const apiKey = (localStorage.getItem("tmdb_api_key") || (typeof GATO_TMDB_TRAILER_KEY !== "undefined" ? GATO_TMDB_TRAILER_KEY : "") || "").trim();
    if (!apiKey) return null;

    const endpoint = _isSeriesMediaItem(item) ? "tv" : "movie";
    const baseKey = String(item.id || item.title || "").trim().toLowerCase();
    if (!baseKey) return null;
    const cacheKey = `${endpoint}:${baseKey}`;

    const cache = _readLogoCache();
    if (cache[cacheKey] && (Date.now() - (cache[cacheKey].ts || 0) < 7 * 86400000)) {
        return cache[cacheKey];
    }

    try {
        let tmdbId = null;
        if (item.id) {
            const idMatch = String(item.id).match(/^(?:tmdb_)?(\d+)$/i);
            if (idMatch) tmdbId = idMatch[1];
        }
        if (!tmdbId && item.title) {
            const q = String(item.title).trim();
            const sRes = await fetch(`https://api.themoviedb.org/3/search/${endpoint}?api_key=${encodeURIComponent(apiKey)}&language=es-MX&query=${encodeURIComponent(q)}`);
            const sData = await sRes.json();
            if (Array.isArray(sData.results) && sData.results.length) {
                const yr = String(item.year || "").trim();
                const exact = yr ? sData.results.find(r => String(r.release_date || r.first_air_date || "").startsWith(yr)) : null;
                tmdbId = (exact || sData.results[0]).id;
            }
        }
        if (!tmdbId) return null;

        const iRes = await fetch(`https://api.themoviedb.org/3/${endpoint}/${tmdbId}/images?api_key=${encodeURIComponent(apiKey)}&include_image_language=es,en,null`);
        const iData = await iRes.json();

        const logos = Array.isArray(iData.logos) ? iData.logos.slice() : [];
        logos.sort((a, b) => {
            const rank = (l) => (l.iso_639_1 === "es" ? 300 : l.iso_639_1 === "en" ? 100 : 10) + Number(l.vote_average || 0) * 5;
            return rank(b) - rank(a);
        });

        const bestLogo = logos[0]?.file_path ? `https://image.tmdb.org/t/p/w500${logos[0].file_path}` : "";
        const backdrops = Array.isArray(iData.backdrops) ? iData.backdrops : [];
        const cleanBd = backdrops.find(b => !b.iso_639_1) || backdrops[0];
        const bestBackdrop = cleanBd?.file_path ? `https://image.tmdb.org/t/p/w1280${cleanBd.file_path}` : "";

        const entry = { logo: bestLogo, backdrop: bestBackdrop, ts: Date.now() };
        cache[cacheKey] = entry;
        _writeLogoCache(cache);
        return entry;
    } catch (_) {
        return null;
    }
}

function _fitLogoToVisualArea(img, isHero) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const ratio = img.naturalWidth / img.naturalHeight;
    const vw = Math.min(window.innerWidth || 390, 520);
    const maxW = isHero ? Math.min(268, Math.round(vw * 0.72)) : Math.min(248, Math.round(vw * 0.66));
    const maxH = isHero ? 94 : 82;
    const targetArea = isHero ? 14800 : 12600;

    let h = Math.sqrt(targetArea / ratio);
    let w = h * ratio;

    if (w > maxW) {
        w = maxW;
        h = w / ratio;
    }
    if (h > maxH) {
        h = maxH;
        w = h * ratio;
    }

    const minH = isHero ? 42 : 36;
    if (h < minH) {
        const scaleUp = Math.min(minH / h, maxW / w);
        w *= scaleUp;
        h *= scaleUp;
    }

    img.style.width = `${Math.round(w)}px`;
    img.style.height = `${Math.round(h)}px`;
    img.style.maxWidth = `${maxW}px`;
    img.style.maxHeight = `${maxH}px`;
}

function _renderLogoImg(el, logoUrl, titleText, isHero) {
    if (!el || !logoUrl) return;
    el.removeAttribute("style");
    el.classList.add("has-logo");
    el.textContent = "";

    const img = document.createElement("img");
    img.className = isHero ? "hero-logo-img" : "detail-logo-img";
    img.alt = titleText || "";
    img.decoding = "async";

    const applyFit = () => _fitLogoToVisualArea(img, isHero);
    img.onload = applyFit;
    img.onerror = () => {
        el.classList.remove("has-logo");
        el.textContent = titleText || "";
    };

    img.src = logoUrl;
    el.appendChild(img);
    if (img.complete && img.naturalWidth > 0) applyFit();
}

function _paintHeroSlideArt(itemId, titleText, logoUrl, backdropUrl) {
    const slides = document.querySelectorAll(`.hero-slide[data-hero-id="${CSS.escape(String(itemId))}"]`);
    slides.forEach(slide => {
        if (backdropUrl) slide.style.backgroundImage = `url('${backdropUrl}')`;
        if (logoUrl) _renderLogoImg(slide.querySelector(".hero-slide-title"), logoUrl, titleText, true);
    });
}

function applyTmdbLogosToHero(heroList) {
    if (!Array.isArray(heroList) || !heroList.length) return;
    heroList.forEach(item => {
        const customLogo = String(item.logo || "").trim();
        const customBackdrop = String(item.backdrop || "").trim();
        if (customLogo) _paintHeroSlideArt(item.id, item.title || "", customLogo, "");
        if (customLogo && customBackdrop) return;

        fetchTmdbLogoEs(item).then(art => {
            if (!art) return;
            if (art.logo) item._resolvedLogo = art.logo;
            _paintHeroSlideArt(
                item.id,
                item.title || "",
                customLogo ? "" : art.logo,
                customBackdrop ? "" : art.backdrop
            );
        });
    });
}

function applyTmdbLogoToDetail(item) {
    if (!item) return;
    const targetId = String(item.id);
    const customLogo = String(item.logo || "").trim();
    const customBackdrop = String(item.backdrop || "").trim();

    if (customLogo) {
        _renderLogoImg(document.getElementById("mTitle"), customLogo, item.title || "", false);
    }
    if (customLogo && customBackdrop) return;

    fetchTmdbLogoEs(item).then(art => {
        if (!art) return;
        if (art.logo) item._resolvedLogo = art.logo;
        if (!currentActiveItem || String(currentActiveItem.id) !== targetId) return;
        if (art.logo && window.AndroidBridge && typeof window.AndroidBridge.updatePlaybackLogoUrl === "function") {
            try { window.AndroidBridge.updatePlaybackLogoUrl(art.logo, String(item.title || "")); } catch (e) {}
        }
        if (!customBackdrop && art.backdrop) {
            const bg = document.getElementById("mHeroBackdrop");
            if (bg) bg.style.backgroundImage = `url('${art.backdrop}')`;
        }
        if (!customLogo && art.logo) {
            _renderLogoImg(document.getElementById("mTitle"), art.logo, item.title || "", false);
        }
    });
}



// Sincronizar géneros ocultos desde app_config.json al iniciar
syncDisabledGenresFromConfig();


/* === CUENTAS Y PREMIUM === */
window._accountSession = null;
window._accountPremium = false;
window._accountDaysLeft = 0;

function _syncAccountStateFromBridge() {
    try {
        const sessionJson = window.AndroidBridge ? window.AndroidBridge.getUserSessionJson() : "";
        const parsed = sessionJson ? JSON.parse(sessionJson) : null;
        window._accountSession = (parsed && parsed.logged_in !== false && (parsed.user || parsed.email)) ? parsed : null;
        window._accountTier = (parsed && parsed.tier) ? String(parsed.tier).toLowerCase() : getUserTier();
    } catch (_) {
        window._accountSession = null;
    }
    try {
        window._accountPremium = window.AndroidBridge ? !!window.AndroidBridge.isPremiumActive() : false;
    } catch (_) {
        window._accountPremium = false;
    }
    let days = 0;
    try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getAccountRemainingDays === "function") {
            days = Math.max(0, parseInt(window.AndroidBridge.getAccountRemainingDays() || "0", 10) || 0);
        }
    } catch (_) {}
    if (days <= 0 && window._accountSession) {
        const sDays = parseInt(window._accountSession.days_left || "0", 10) || 0;
        const expMs = Number(window._accountSession.expires_at) || 0;
        if (sDays > 0) days = sDays;
        else if (window._accountSession.is_premium && expMs > Date.now()) {
            days = Math.max(1, Math.ceil((expMs - Date.now()) / 86400000));
        }
    }
    window._accountDaysLeft = days;
}

function _getAccountUser() {
    const s = window._accountSession;
    if (!s) return null;
    if (s.user && (s.user.email || s.user.name)) return s.user;
    if (s.email) return { name: s.name || s.email.split("@")[0], email: s.email };
    return null;
}

function _setAccountMsg(text, kind) {
    const msg = document.getElementById("authModalMsg");
    if (!msg) return;
    msg.classList.remove("visible", "is-error", "is-ok");
    if (!text) {
        msg.textContent = "";
        return;
    }
    msg.textContent = text;
    msg.classList.add("visible");
    if (kind === "error") msg.classList.add("is-error");
    else if (kind === "ok") msg.classList.add("is-ok");
}

function _renderAccountScreenContent(defaultTab) {
    const loggedOut = document.getElementById("authLoggedOutBox");
    const loggedIn = document.getElementById("authLoggedInBox");
    const topBadge = document.getElementById("accTopPlanBadge");
    const user = _getAccountUser();

    if (user) {
        if (loggedOut) loggedOut.classList.add("hidden");
        if (loggedIn) loggedIn.classList.remove("hidden");

        const displayName = (user.name || user.email || "Usuario").trim();
        const initials = displayName.split(/\s+/).slice(0, 2).map(p => p[0] || "").join("").toUpperCase() || "G";
        const avatarEl = document.getElementById("authAvatarInitials");
        const nameEl = document.getElementById("authAccountName");
        const emailEl = document.getElementById("authAccountEmail");
        const planCard = document.getElementById("accPlanCard");
        const planEl = document.getElementById("authAccountPlan");
        const planSubEl = document.getElementById("authAccountPlanSub");
        const perkAds = document.getElementById("accPerkAds");
        const perkServers = document.getElementById("accPerkServers");
        const deviceEl = document.getElementById("authDeviceCount");
        const slot1 = document.getElementById("accDevSlot1");
        const slot2 = document.getElementById("accDevSlot2");

        if (avatarEl) avatarEl.textContent = initials;
        if (nameEl) nameEl.textContent = displayName;
        if (emailEl) emailEl.textContent = user.email || "";

        const isPrem = !!window._accountPremium;
        const days = window._accountDaysLeft;
        if (planCard) planCard.classList.toggle("is-premium", isPrem);
        if (topBadge) {
            topBadge.textContent = isPrem ? "Premium" : "Gratis";
            topBadge.classList.toggle("is-premium", isPrem);
        }
        const activeTier = getUserTier();
        if (planEl) planEl.textContent = activeTier === "premium" ? "Plan Premium" : (activeTier === "standard" ? "Plan Estándar" : "Plan Gratis");
        if (planSubEl) {
            if (activeTier !== "free") {
                const tName = activeTier === "standard" ? "Estándar" : "Premium";
                planSubEl.textContent = days > 0
                    ? (days === 1 ? "1 día restante · Plan " + tName : days + " días restantes · Plan " + tName)
                    : "Acceso " + tName + " activo";
            } else {
                planSubEl.textContent = "Con anuncios · 3 descargas";
            }
        }
        if (perkAds) perkAds.textContent = isPrem ? "Cero anuncios" : "Con anuncios";
        if (perkServers) perkServers.textContent = isPrem ? "Servidores VIP + Descargas" : "Servidores estándar";

        const devCount = Math.min(2, Math.max(1, parseInt(window._accountSession?.devices_count || 1, 10) || 1));
        if (deviceEl) deviceEl.textContent = devCount + " / 2";
        if (slot1) slot1.classList.toggle("active", devCount >= 1);
        if (slot2) slot2.classList.toggle("active", devCount >= 2);
    } else {
        if (loggedIn) loggedIn.classList.add("hidden");
        if (loggedOut) loggedOut.classList.remove("hidden");
        if (topBadge) {
            topBadge.textContent = "Invitado";
            topBadge.classList.remove("is-premium");
        }
        if (defaultTab) window.switchAuthTab(defaultTab);
    }
}

window.renderAccountCard = function () {
    _syncAccountStateFromBridge();
    if (typeof window.applyDynamicPricingUi === "function") window.applyDynamicPricingUi();
    if (typeof window.syncPlansCarouselUi === "function") window.syncPlansCarouselUi();
    const card = document.getElementById("settingsAccountCard");
    if (!card) return;
    const titleEl = document.getElementById("accountCardTitle");
    const planEl = document.getElementById("accountCardPlan");
    const user = _getAccountUser();
    const curTier = getUserTier();
    if (window.GatoProfiles) window.GatoProfiles.updateProfileUiBadges();
    if (!user) {
        if (titleEl) titleEl.textContent = "Invitado";
        if (planEl) planEl.textContent = curTier === "premium" ? "PREMIUM PROMOCIONAL" : (curTier === "standard" ? "ESTÁNDAR ACTIVO" : "Plan Gratis");
        return;
    }
    if (titleEl) titleEl.textContent = user.name || user.email || "Cuenta";
    if (planEl) {
        if (curTier !== "free") {
            const tLabel = curTier === "standard" ? "ESTÁNDAR ACTIVO" : "PREMIUM ACTIVO";
            planEl.textContent = window._accountDaysLeft > 0
                ? tLabel + " (" + window._accountDaysLeft + " días)"
                : tLabel;
        } else {
            planEl.textContent = "PLAN GRATIS";
        }
    }
};

let __tvLinkPollTimer = null;
let __tvLinkTickTimer = null;
let __tvLinkCurrentCode = "";
let __tvLinkExpiresAt = 0;

function _isTvModeForAccount() {
    try {
        if (document.body.classList.contains("tv-mode")) return true;
        if (window.AndroidBridge && typeof window.AndroidBridge.isTvDevice === "function" && window.AndroidBridge.isTvDevice()) return true;
    } catch (_) {}
    return false;
}

function _setTvLinkUiStatus(text, tone) {
    const el = document.getElementById("tvLinkStatusPill");
    if (!el) return;
    el.textContent = text || "";
    el.classList.remove("is-ok", "is-err");
    if (tone === "ok") el.classList.add("is-ok");
    else if (tone === "err") el.classList.add("is-err");
}

function _setMobileTvLinkMsg(text, tone) {
    const el = document.getElementById("authTvLinkMsg");
    if (!el) return;
    el.classList.remove("hidden", "is-ok", "is-error", "is-info");
    if (!text) {
        el.classList.add("hidden");
        el.textContent = "";
        return;
    }
    el.textContent = text;
    el.classList.add(tone === "ok" ? "is-ok" : (tone === "error" ? "is-error" : "is-info"));
}

function stopTvQuickLinkPolling() {
    if (__tvLinkPollTimer) { clearInterval(__tvLinkPollTimer); __tvLinkPollTimer = null; }
    if (__tvLinkTickTimer) { clearInterval(__tvLinkTickTimer); __tvLinkTickTimer = null; }
}

function _updateTvLinkCountdown() {
    const tEl = document.getElementById("tvLinkTimerText");
    if (!tEl) return;
    if (!__tvLinkExpiresAt) { tEl.textContent = "--:--"; return; }
    const rem = Math.max(0, Math.ceil((__tvLinkExpiresAt - Date.now()) / 1000));
    const m = String(Math.floor(rem / 60)).padStart(2, "0");
    const s = String(rem % 60).padStart(2, "0");
    tEl.textContent = rem > 0 ? `Expira en ${m}:${s}` : "Expirado";
    if (rem <= 0 && __tvLinkCurrentCode) {
        stopTvQuickLinkPolling();
        _setTvLinkUiStatus("Código expirado · Genera uno nuevo", "err");
    }
}

window.showTvQuickLoginView = function () {
    const quick = document.getElementById("authTvQuickBox");
    const classic = document.getElementById("authClassicContainer");
    if (quick) quick.classList.remove("hidden");
    if (classic) classic.classList.add("hidden");
    _setAccountMsg("");
    window.startTvQuickLinkSession(false);
    const modal = document.getElementById("accountAuthModal");
    if (modal && window.GatoTvNav && typeof window.GatoTvNav.focusModal === "function") {
        setTimeout(() => window.GatoTvNav.focusModal(modal), 60);
    }
};

window.showClassicAuthView = function (tab) {
    stopTvQuickLinkPolling();
    const quick = document.getElementById("authTvQuickBox");
    const classic = document.getElementById("authClassicContainer");
    if (quick) quick.classList.add("hidden");
    if (classic) classic.classList.remove("hidden");
    window.switchAuthTab(tab || "login");
    const modal = document.getElementById("accountAuthModal");
    if (modal && window.GatoTvNav && typeof window.GatoTvNav.focusModal === "function") {
        setTimeout(() => window.GatoTvNav.focusModal(modal), 60);
    }
};

window.startTvQuickLinkSession = function (forceNew) {
    if (!forceNew && __tvLinkCurrentCode && __tvLinkExpiresAt > Date.now() + 25000) {
        if (!__tvLinkPollTimer) {
            __tvLinkPollTimer = setInterval(() => {
                if (__tvLinkCurrentCode && window.AndroidBridge && typeof window.AndroidBridge.pollTvLinkStatus === "function") {
                    window.AndroidBridge.pollTvLinkStatus(__tvLinkCurrentCode);
                }
            }, 3000);
        }
        if (!__tvLinkTickTimer) __tvLinkTickTimer = setInterval(_updateTvLinkCountdown, 1000);
        _updateTvLinkCountdown();
        return;
    }
    stopTvQuickLinkPolling();
    __tvLinkCurrentCode = "";
    __tvLinkExpiresAt = 0;
    const qrWrap = document.getElementById("tvLinkQrWrap");
    const codeEl = document.getElementById("tvLinkCodeDisplay");
    if (qrWrap) qrWrap.innerHTML = '<div class="tv-link-qr-loading">Generando QR...</div>';
    if (codeEl) codeEl.textContent = "--- ---";
    _setTvLinkUiStatus("Generando código...", "");
    _updateTvLinkCountdown();
    if (window.AndroidBridge && typeof window.AndroidBridge.createTvLinkSession === "function") {
        window.AndroidBridge.createTvLinkSession();
    } else {
        _setTvLinkUiStatus("Disponible en la app Android TV", "err");
    }
};

window.onTvLinkCreated = function (rawJson) {
    let data = null;
    try { data = JSON.parse(rawJson || "{}"); } catch (_) {}
    if (!data || !data.ok || !data.code) {
        _setTvLinkUiStatus((data && data.message) || "No se pudo crear el código. Reintenta.", "err");
        return;
    }
    __tvLinkCurrentCode = String(data.code).trim().toUpperCase();
    __tvLinkExpiresAt = Number(data.expires_at) || (Date.now() + 300000);
    const fmt = data.formatted_code || (__tvLinkCurrentCode.slice(0, 3) + "-" + __tvLinkCurrentCode.slice(3));
    const codeEl = document.getElementById("tvLinkCodeDisplay");
    const qrWrap = document.getElementById("tvLinkQrWrap");
    if (codeEl) codeEl.textContent = fmt;
    if (qrWrap) {
        const targetUrl = data.qr_url || ("https://gato-uploader.josseanm.workers.dev/tv?c=" + __tvLinkCurrentCode);
        if (window.GatoQR && typeof window.GatoQR.toSvg === "function") {
            qrWrap.innerHTML = window.GatoQR.toSvg(targetUrl, 4);
        } else {
            qrWrap.innerHTML = `<div class="tv-link-qr-loading">${fmt}</div>`;
        }
    }
    _setTvLinkUiStatus("Esperando autorización...", "");
    _updateTvLinkCountdown();
    stopTvQuickLinkPolling();
    __tvLinkTickTimer = setInterval(_updateTvLinkCountdown, 1000);
    __tvLinkPollTimer = setInterval(() => {
        const modal = document.getElementById("accountAuthModal");
        if (!modal || modal.classList.contains("hidden")) {
            stopTvQuickLinkPolling();
            return;
        }
        if (__tvLinkCurrentCode && window.AndroidBridge && typeof window.AndroidBridge.pollTvLinkStatus === "function") {
            window.AndroidBridge.pollTvLinkStatus(__tvLinkCurrentCode);
        }
    }, 3000);
};

window.onTvLinkStatus = function (rawJson) {
    let data = null;
    try { data = JSON.parse(rawJson || "{}"); } catch (_) {}
    if (!data) return;
    if (data.status === "expired") {
        stopTvQuickLinkPolling();
        __tvLinkCurrentCode = "";
        __tvLinkExpiresAt = 0;
        _updateTvLinkCountdown();
        _setTvLinkUiStatus("Código expirado · Genera uno nuevo", "err");
        return;
    }
    if (data.status === "approved") {
        stopTvQuickLinkPolling();
        __tvLinkCurrentCode = "";
        __tvLinkExpiresAt = 0;
        _setTvLinkUiStatus("¡TV vinculada! Sincronizando cuenta...", "ok");
        if (typeof window.onAccountAuthResult === "function") {
            window.onAccountAuthResult("login", true, "TV vinculada y sincronizada correctamente.");
        }
        try {
            if (window.GatoProfiles) {
                if (typeof window.GatoProfiles.syncFromCloud === "function") window.GatoProfiles.syncFromCloud(true);
                else if (typeof window.GatoProfiles.refresh === "function") window.GatoProfiles.refresh(true);
                else if (typeof window.GatoProfiles.load === "function") window.GatoProfiles.load(true);
            }
        } catch (_) {}
        setTimeout(() => {
            try { if (typeof updateStreamQualitySettingsSummary === "function") updateStreamQualitySettingsSummary(); } catch (_) {}
        }, 350);
    }
};

window.submitApproveTvLink = function (forceReplace) {
    const inp = document.getElementById("authTvLinkInput");
    const btn = document.getElementById("btnApproveTvLink");
    const btnForce = document.getElementById("btnApproveTvForce");
    const raw = String(inp ? inp.value : "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (raw.length !== 6) {
        _setMobileTvLinkMsg("Ingresa el código completo de 6 caracteres que ves en tu TV.", "error");
        return;
    }
    if (btnForce) btnForce.classList.add("hidden");
    if (btn) btn.disabled = true;
    _setMobileTvLinkMsg("Autorizando televisor...", "info");
    if (window.AndroidBridge && typeof window.AndroidBridge.approveTvLinkCode === "function") {
        window.AndroidBridge.approveTvLinkCode(raw, !!forceReplace);
    } else {
        if (btn) btn.disabled = false;
        _setMobileTvLinkMsg("Función disponible desde la app GatoPlay.", "error");
    }
};

window.onTvLinkApproveResult = function (ok, msg, limitReached) {
    const btn = document.getElementById("btnApproveTvLink");
    const btnForce = document.getElementById("btnApproveTvForce");
    const inp = document.getElementById("authTvLinkInput");
    if (btn) btn.disabled = false;
    if (ok) {
        if (inp) inp.value = "";
        if (btnForce) btnForce.classList.add("hidden");
        _setMobileTvLinkMsg(msg || "TV vinculada correctamente.", "ok");
        try {
            if (window.AndroidBridge && typeof window.AndroidBridge.refreshAccountStatus === "function") {
                window.AndroidBridge.refreshAccountStatus();
            }
        } catch (_) {}
    } else {
        _setMobileTvLinkMsg(msg || "No se pudo vincular la TV.", "error");
        if (btnForce) btnForce.classList.toggle("hidden", !limitReached);
    }
};

window.handleIncomingTvLinkCode = function (rawCode) {
    const clean = String(rawCode || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (clean.length !== 6) return;
    const fmt = clean.slice(0, 3) + "-" + clean.slice(3);
    _syncAccountStateFromBridge();
    const user = _getAccountUser();
    if (!user) {
        window._pendingTvLinkAfterLogin = clean;
        window.openAccountModal("login");
        _setAccountMsg("Inicia sesión en tu cuenta para vincular tu TV (" + fmt + ").", "info");
        return;
    }
    window.openAccountModal("login");
    const inp = document.getElementById("authTvLinkInput");
    if (inp) {
        inp.value = fmt;
        try { inp.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (_) {}
    }
    _setMobileTvLinkMsg("Código " + fmt + " listo. Toca «Vincular TV» para autorizar tu televisor.", "info");
};

window.openAccountModal = function (defaultTab) {
    const modal = document.getElementById("accountAuthModal");
    const btnForce = document.getElementById("btnForceReplaceDevice");
    const btnTvForce = document.getElementById("btnApproveTvForce");
    if (!modal) return;
    _setAccountMsg("");
    _setMobileTvLinkMsg("");
    if (btnForce) btnForce.classList.add("hidden");
    if (btnTvForce) btnTvForce.classList.add("hidden");
    _syncAccountStateFromBridge();
    _renderAccountScreenContent(defaultTab || "login");
    modal.classList.remove("hidden");
    modal.scrollTop = 0;

    const user = _getAccountUser();
    const quick = document.getElementById("authTvQuickBox");
    const classic = document.getElementById("authClassicContainer");
    if (!user && _isTvModeForAccount() && defaultTab !== "register" && defaultTab !== "password") {
        if (quick) quick.classList.remove("hidden");
        if (classic) classic.classList.add("hidden");
        window.startTvQuickLinkSession(false);
    } else {
        stopTvQuickLinkPolling();
        if (quick) quick.classList.add("hidden");
        if (classic) classic.classList.remove("hidden");
    }

    if (window.GatoTvNav && typeof window.GatoTvNav.focusModal === "function") {
        setTimeout(() => window.GatoTvNav.focusModal(modal), 80);
    }
};

window.closeAccountModal = function () {
    stopTvQuickLinkPolling();
    const modal = document.getElementById("accountAuthModal");
    if (modal) modal.classList.add("hidden");
};

window.switchAuthTab = function (tab) {
    const buttons = document.querySelectorAll("#accountAuthModal .auth-tab-btn");
    buttons.forEach(button => button.classList.toggle("active", button.id === (tab === "login" ? "authLoginTab" : "authRegisterTab")));
    const loginForm = document.getElementById("authLoginForm");
    const registerForm = document.getElementById("authRegisterForm");
    const btnForce = document.getElementById("btnForceReplaceDevice");
    if (loginForm) loginForm.classList.toggle("hidden", tab !== "login");
    if (registerForm) registerForm.classList.toggle("hidden", tab !== "register");
    if (btnForce) btnForce.classList.add("hidden");
    _setAccountMsg("");
};

window.toggleAuthPassword = function (inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const isHidden = input.type === "password";
    input.type = isHidden ? "text" : "password";
    if (btn) btn.style.color = isHidden ? "#38BDF8" : "#64748B";
};

window.submitAccountRegister = function () {
    const name = document.getElementById("authRegisterName")?.value?.trim() || "";
    const email = document.getElementById("authRegisterEmail")?.value?.trim() || "";
    const password = document.getElementById("authRegisterPassword")?.value || "";
    if (!name || !email || !password) {
        _setAccountMsg("Completa nombre, correo y contraseña.", "error");
        return;
    }
    _setAccountMsg("Creando tu cuenta...", "info");
    if (window.AndroidBridge && typeof window.AndroidBridge.registerUser === "function") {
        window.AndroidBridge.registerUser(name, email, password);
    }
};

window.submitAccountLogin = function (forceReplace) {
    const email = document.getElementById("authLoginEmail")?.value?.trim() || "";
    const password = document.getElementById("authLoginPassword")?.value || "";
    if (!email || !password) {
        _setAccountMsg("Ingresa tu correo y contraseña.", "error");
        return;
    }
    _setAccountMsg("Verificando credenciales...", "info");
    if (window.AndroidBridge && typeof window.AndroidBridge.loginUser === "function") {
        window.AndroidBridge.loginUser(email, password, !!forceReplace);
    }
};

window.submitAccountRedeem = function () {
    const codeInput = document.getElementById("authRedeemCode");
    const code = codeInput?.value?.trim().toUpperCase() || "";
    if (!code) {
        _setAccountMsg("Ingresa un código de activación válido.", "error");
        return;
    }
    _setAccountMsg("Validando código Premium...", "info");
    if (window.AndroidBridge && typeof window.AndroidBridge.redeemAccountCode === "function") {
        window.AndroidBridge.redeemAccountCode(code);
    }
};

window.submitAccountLogout = function () {
    _setAccountMsg("Cerrando sesión...", "info");
    if (window.AndroidBridge && typeof window.AndroidBridge.logoutUser === "function") {
        window.AndroidBridge.logoutUser();
    }
};

window.onAccountAuthResult = function (action, ok, msgText) {
    const btnForce = document.getElementById("btnForceReplaceDevice");
    if (!ok) {
        _setAccountMsg(msgText || "No se pudo completar la operación.", "error");
        if (action === "login" && msgText && msgText.includes("2 dispositivos")) {
            if (btnForce) btnForce.classList.remove("hidden");
        }
        return;
    }
    if (action === "login" || action === "register" || action === "redeem" || action === "status") {
        _syncAccountStateFromBridge();
        window.renderAccountCard();
        _renderAccountScreenContent();
        if (action === "redeem") {
            const codeInput = document.getElementById("authRedeemCode");
            if (codeInput) codeInput.value = "";
        }
        if (action !== "status") {
            _setAccountMsg(msgText || "Cambios guardados correctamente.", "ok");
        }
        if ((action === "login" || action === "register") && window._pendingTvLinkAfterLogin) {
            const pendTv = window._pendingTvLinkAfterLogin;
            window._pendingTvLinkAfterLogin = "";
            setTimeout(() => window.handleIncomingTvLinkCode(pendTv), 180);
        }
        if (action === "redeem" && window._accountPremium && typeof showPremiumWelcome === "function") {
            showPremiumWelcome();
        }
        if (action === "login" || action === "register" || action === "status") {
            if (window.GatoProfiles) window.GatoProfiles.initForSession(action === "login" || action === "register");
        }
        if ((action === "login" || action === "register") && window._pendingRedeemAfterLogin) {
            const pendingCode = window._pendingRedeemAfterLogin;
            window._pendingRedeemAfterLogin = "";
            setTimeout(function () { window.handleIncomingRedeemCode(pendingCode); }, 250);
        } else if ((action === "login" || action === "register") && window._pendingPromoAfterLogin) {
            window._pendingPromoAfterLogin = false;
            window.closeAccountModal();
            window.openPremiumSubscribeModal();
            setTimeout(function () { window.requestPromoBotFromUi(); }, 250);
        }
    } else if (action === "logout") {
        window._accountSession = null;
        window._accountPremium = false;
        window._accountDaysLeft = 0;
        if (window.GatoProfiles) window.GatoProfiles.onLogout();
        window.renderAccountCard();
        _renderAccountScreenContent("login");
        _setAccountMsg("Sesión cerrada correctamente.", "ok");
    }
};

window.addEventListener("DOMContentLoaded", function () {
    if (window.AndroidBridge && typeof window.AndroidBridge.refreshAccountStatus === "function") {
        try {
            const sessionJson = window.AndroidBridge.getUserSessionJson();
            if (sessionJson && sessionJson.trim()) {
                window.AndroidBridge.refreshAccountStatus();
                setTimeout(function () {
                    _syncAccountStateFromBridge();
                    if (window.GatoProfiles) window.GatoProfiles.initForSession(false);
                }, 450);
            }
        } catch (_) {}
    }
    window.renderAccountCard();
    if (window.AndroidBridge && typeof window.AndroidBridge.consumePendingDeepLinkCode === "function") {
        try {
            const dlCode = String(window.AndroidBridge.consumePendingDeepLinkCode() || "").trim();
        if (typeof window.AndroidBridge.consumePendingTvLinkCode === "function") {
            const tvCode = String(window.AndroidBridge.consumePendingTvLinkCode() || "").trim();
            if (tvCode && typeof window.handleIncomingTvLinkCode === "function") {
                setTimeout(() => window.handleIncomingTvLinkCode(tvCode), 500);
            }
        }
            if (dlCode) setTimeout(function () { window.handleIncomingRedeemCode(dlCode); }, 450);
            else setTimeout(function () { if (typeof window.maybeShowStartupOffer === "function") window.maybeShowStartupOffer(); }, 1300);
        } catch (_) {}
    }
});

function _getPromoConfigSafe() {
    try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getPromoConfigJson === "function") {
            return JSON.parse(window.AndroidBridge.getPromoConfigJson() || "{}");
        }
    } catch (_) {}
    return {};
}

function _computeEffectivePricing(cfg) {
    const c = cfg || _getPromoConfigSafe();
    const std1Base = Math.max(1, parseInt(c.price_std_1m, 10) || 29);
    const std3Base = Math.max(1, parseInt(c.price_std_3m, 10) || 69);
    const p1Base = Math.max(1, parseInt(c.price_1m, 10) || 59);
    const p3Base = Math.max(1, parseInt(c.price_3m, 10) || 139);
    const discOn = !!c.discount_enabled;
    const discPct = Math.max(0, Math.min(80, parseInt(c.discount_percent, 10) || 0));
    const endsRaw = String(c.discount_ends_at || "").trim();
    const endsMs = endsRaw ? Date.parse(endsRaw) : 0;
    const discActive = discOn && discPct > 0 && (!endsMs || isNaN(endsMs) || endsMs > Date.now());
    const discLabel = String(c.discount_label || "OFERTA ESPECIAL").trim();
    const apply = (v) => discActive ? Math.max(1, Math.round((v * (100 - discPct)) / 100)) : v;
    const std1 = apply(std1Base);
    const std3 = apply(std3Base);
    const p1 = apply(p1Base);
    const p3 = apply(p3Base);
    return {
        std1Base, std3Base, p1Base, p3Base,
        std1, std3, p1, p3,
        stdSave: Math.max(0, std1 * 3 - std3),
        premSave: Math.max(0, p1 * 3 - p3),
        discActive, discPct, discLabel,
        promoTier: String(c.promo_tier || "standard").toLowerCase() === "premium" ? "premium" : "standard"
    };
}

window._subModalSelectedTier = "premium";

function _setPlansTabVisual(tier) {
    document.querySelectorAll(".gp-plans-tab").forEach((b) => {
        b.classList.toggle("is-selected", b.dataset.planTab === tier);
    });
    document.querySelectorAll(".gp-plan-dot").forEach((d) => {
        d.classList.toggle("active", d.dataset.planDot === tier);
    });
}

window.scrollPlansCarouselTo = function (tier, instant) {
    const track = document.getElementById("gpPlansTrack");
    const card = track ? track.querySelector('[data-plan-card="' + tier + '"]') : null;
    _setPlansTabVisual(tier);
    if (track && card && track.scrollWidth > track.clientWidth + 8) {
        const left = card.offsetLeft - Math.max(0, (track.clientWidth - card.clientWidth) / 2);
        track.scrollTo({ left: Math.max(0, left), behavior: instant ? "auto" : "smooth" });
    }
};

window.syncPlansCarouselUi = function () {
    const curTier = getUserTier();
    ["free", "standard", "premium"].forEach((t) => {
        const card = document.querySelector('[data-plan-card="' + t + '"]');
        const activeTag = document.querySelector('[data-plan-active="' + t + '"]');
        const cta = document.querySelector('[data-plan-cta="' + t + '"]');
        const isCur = (t === curTier);
        if (card) card.classList.toggle("is-current", isCur);
        if (activeTag) activeTag.classList.toggle("hidden", !isCur);
        if (cta) {
            if (isCur) {
                cta.textContent = "Tu plan actual";
                cta.disabled = true;
            } else if (t === "free") {
                cta.textContent = "Plan base";
                cta.disabled = true;
            } else if (t === "standard") {
                cta.textContent = curTier === "premium" ? "Cambiar a Estándar" : "Elegir Estándar";
                cta.disabled = false;
            } else {
                cta.textContent = curTier === "standard" ? "Subir a Premium" : "Elegir Premium";
                cta.disabled = false;
            }
        }
    });

    const track = document.getElementById("gpPlansTrack");
    if (track && track.dataset.bound !== "1") {
        track.dataset.bound = "1";
        let tmr = null;
        track.addEventListener("scroll", function () {
            if (tmr) clearTimeout(tmr);
            tmr = setTimeout(function () {
                const center = track.scrollLeft + track.clientWidth / 2;
                let bestTier = "premium";
                let bestDist = Infinity;
                track.querySelectorAll(".gp-plan-card").forEach((c) => {
                    const cCenter = c.offsetLeft + c.clientWidth / 2;
                    const dist = Math.abs(cCenter - center);
                    if (dist < bestDist) {
                        bestDist = dist;
                        bestTier = c.dataset.planCard || bestTier;
                    }
                });
                _setPlansTabVisual(bestTier);
            }, 60);
        }, { passive: true });
    }
    window.scrollPlansCarouselTo(curTier, true);
};

window.selectSubModalTier = function (tier) {
    const t = tier === "standard" ? "standard" : "premium";
    window._subModalSelectedTier = t;
    const tabStd = document.getElementById("subTabStd");
    const tabPrem = document.getElementById("subTabPrem");
    if (tabStd) tabStd.classList.toggle("is-selected", t === "standard");
    if (tabPrem) tabPrem.classList.toggle("is-selected", t === "premium");
    if (typeof window.applyDynamicPricingUi === "function") window.applyDynamicPricingUi();
};

window.openPremiumSubscribeModal = function (initialTier) {
    const modal = document.getElementById("premiumSubscribeModal");
    if (!modal) return;
    const defaultTier = (initialTier === "standard" || initialTier === "premium")
        ? initialTier
        : "premium";
    window._subModalSelectedTier = defaultTier;
    window.selectSubModalTier(defaultTier);

    const cfg = _getPromoConfigSafe();
    const pr = _computeEffectivePricing(cfg);
    const promoBox = document.getElementById("premSubPromoBox");
    const promoTitle = document.getElementById("premSubPromoTitle");
    const statusEl = document.getElementById("premSubStatus");
    const btn = document.getElementById("btnRequestPromoBot");
    if (promoBox) promoBox.classList.toggle("hidden", !cfg.promo_bot_enabled);
    if (promoTitle) {
        promoTitle.textContent = "Obtén tu código " + (pr.promoTier === "standard" ? "Estándar" : "Premium") + " de 30 días en Telegram";
    }
    if (statusEl) { statusEl.textContent = ""; statusEl.classList.remove("err"); }
    if (btn) { btn.disabled = false; btn.textContent = "Solicitar código de 30 días en Telegram"; }
    modal.classList.remove("hidden");
};

window.closePremiumSubscribeModal = function () {
    const modal = document.getElementById("premiumSubscribeModal");
    if (modal) modal.classList.add("hidden");
};

window.openRedeemFromSubscribe = function () {
    window.closePremiumSubscribeModal();
    if (typeof window.openAccountModal === "function") window.openAccountModal("login");
    setTimeout(function () {
        const inp = document.getElementById("authRedeemCode");
        if (inp) inp.focus();
    }, 200);
};

window.openTelegramPlan = function (plan) {
    const cfg = _getPromoConfigSafe();
    const botUser = String(cfg.promo_bot_username || "").trim().replace(/^@/, "");
    const allowed = ["std_1m", "std_3m", "prem_1m", "prem_3m"];
    const key = allowed.includes(plan)
        ? plan
        : (plan === "3m" ? "prem_3m" : "prem_1m");
    const targetUrl = botUser
        ? ("https://t.me/" + botUser + "?start=buy_" + key)
        : String(cfg.premium_contact_url || "").trim();
    if (!targetUrl) {
        if (window.AndroidBridge && window.AndroidBridge.showToast) {
            window.AndroidBridge.showToast("Canal de compra aún no configurado.");
        }
        return;
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.openExternalUrl === "function") {
        window.AndroidBridge.openExternalUrl(targetUrl);
    } else {
        window.open(targetUrl, "_blank");
    }
};

window.requestPromoBotFromUi = function () {
    _syncAccountStateFromBridge();
    const user = _getAccountUser();
    if (!user) {
        window._pendingPromoAfterLogin = true;
        window.closePremiumSubscribeModal();
        if (typeof window.openAccountModal === "function") window.openAccountModal("register");
        _setAccountMsg("Crea tu cuenta o inicia sesión para recibir tu código de 30 días.", "info");
        return;
    }
    const statusEl = document.getElementById("premSubStatus");
    const btn = document.getElementById("btnRequestPromoBot");
    if (statusEl) { statusEl.textContent = "Verificando cuenta y dispositivo..."; statusEl.classList.remove("err"); }
    if (btn) { btn.disabled = true; btn.textContent = "Conectando..."; }
    if (window.AndroidBridge && typeof window.AndroidBridge.requestPromoBotLink === "function") {
        window.AndroidBridge.requestPromoBotLink();
    }
};

window.onPromoLinkResult = function (ok, msg, code, url) {
    const statusEl = document.getElementById("premSubStatus");
    const btn = document.getElementById("btnRequestPromoBot");
    if (btn) { btn.disabled = false; btn.textContent = "Solicitar código de 30 días en Telegram"; }
    if (!ok) {
        if (statusEl) {
            statusEl.textContent = msg || "No se pudo obtener el enlace.";
            statusEl.classList.add("err");
        }
        return;
    }
    if (code) {
        window.closePremiumSubscribeModal();
        window.handleIncomingRedeemCode(code);
        return;
    }
    if (statusEl) {
        statusEl.textContent = "Abriendo bot oficial en Telegram...";
        statusEl.classList.remove("err");
    }
    if (url && window.AndroidBridge && typeof window.AndroidBridge.openExternalUrl === "function") {
        window.AndroidBridge.openExternalUrl(url);
    }
};

window.handleIncomingRedeemCode = function (rawCode) {
    const code = String(rawCode || "").trim().toUpperCase();
    if (!code) return;
    _syncAccountStateFromBridge();
    const user = _getAccountUser();
    if (!user) {
        window._pendingRedeemAfterLogin = code;
        if (typeof window.openAccountModal === "function") window.openAccountModal("login");
        _setAccountMsg("Inicia sesión en tu cuenta para activar el código " + code, "info");
        return;
    }
    if (typeof window.openAccountModal === "function") window.openAccountModal("login");
    const inp = document.getElementById("authRedeemCode");
    if (inp) inp.value = code;
    if (typeof window.submitAccountRedeem === "function") window.submitAccountRedeem();
};

window.applyDynamicPricingUi = function () {
    const pr = _computeEffectivePricing(_getPromoConfigSafe());

    const elStd = document.getElementById("cfgStdPriceAmt");
    const elStdOld = document.getElementById("cfgStdOldPrice");
    const elPrem = document.getElementById("cfgPremPriceAmt");
    const elPremOld = document.getElementById("cfgPremOldPrice");
    const discChip = document.getElementById("cfgDiscountChip");
    if (elStd) elStd.textContent = String(pr.std1);
    if (elPrem) elPrem.textContent = String(pr.p1);
    if (elStdOld) {
        elStdOld.textContent = "$" + pr.std1Base;
        elStdOld.classList.toggle("hidden", !(pr.discActive && pr.std1 < pr.std1Base));
    }
    if (elPremOld) {
        elPremOld.textContent = "$" + pr.p1Base;
        elPremOld.classList.toggle("hidden", !(pr.discActive && pr.p1 < pr.p1Base));
    }
    if (discChip) {
        discChip.textContent = pr.discLabel + " -" + pr.discPct + "%";
        discChip.classList.toggle("hidden", !pr.discActive);
    }

    const isStd = window._subModalSelectedTier === "standard";
    const m1 = isStd ? pr.std1 : pr.p1;
    const m1Base = isStd ? pr.std1Base : pr.p1Base;
    const m3 = isStd ? pr.std3 : pr.p3;
    const m3Base = isStd ? pr.std3Base : pr.p3Base;
    const save = isStd ? pr.stdSave : pr.premSave;

    const subBanner = document.getElementById("subDiscountBanner");
    if (subBanner) {
        subBanner.textContent = pr.discLabel + " · -" + pr.discPct + "% aplicado hoy";
        subBanner.classList.toggle("hidden", !pr.discActive);
    }
    const t1 = document.getElementById("subPlan1mTitle");
    const t3 = document.getElementById("subPlan3mTitle");
    const d1 = document.getElementById("subPlan1mDesc");
    const d3 = document.getElementById("subPlan3mDesc");
    const el1m = document.getElementById("subPlan1mAmt");
    const el1mOld = document.getElementById("subPlan1mOld");
    const el3m = document.getElementById("subPlan3mAmt");
    const el3mOld = document.getElementById("subPlan3mOld");
    const elSave = document.getElementById("subPlan3mSave");
    const b1 = document.getElementById("subPlan1mBtn");
    const b3 = document.getElementById("subPlan3mBtn");

    if (t1) t1.textContent = isStd ? "ESTÁNDAR 1 MES" : "PREMIUM 1 MES";
    if (t3) t3.textContent = isStd ? "ESTÁNDAR 3 MESES" : "PREMIUM 3 MESES";
    if (d1) d1.textContent = isStd ? "30 días · 1 equipo · 10 descargas · Cast TV" : "30 días · 3 equipos · 15 descargas Turbo · Cast TV";
    if (d3) d3.textContent = isStd ? "90 días · 1 equipo · 10 descargas · Cast TV" : "90 días · 3 equipos · 15 descargas Turbo · Cast TV";
    if (el1m) el1m.textContent = String(m1);
    if (el3m) el3m.textContent = String(m3);
    if (el1mOld) {
        el1mOld.textContent = "$" + m1Base;
        el1mOld.classList.toggle("hidden", !(pr.discActive && m1 < m1Base));
    }
    if (el3mOld) {
        el3mOld.textContent = "$" + m3Base;
        el3mOld.classList.toggle("hidden", !(pr.discActive && m3 < m3Base));
    }
    if (elSave) {
        elSave.textContent = "-$" + save;
        elSave.style.display = save > 0 ? "" : "none";
    }
    if (b1) b1.setAttribute("onclick", isStd ? "openTelegramPlan('std_1m')" : "openTelegramPlan('prem_1m')");
    if (b3) b3.setAttribute("onclick", isStd ? "openTelegramPlan('std_3m')" : "openTelegramPlan('prem_3m')");
};

function _adMatchesAudience(audienceRaw, cfg, curTier) {
    const aud = String(audienceRaw || "free").trim().toLowerCase();
    const isFree = (curTier === "free") && !cfg.premium_for_all;
    if (aud === "all") return true;
    if (aud === "free_std") return curTier !== "premium";
    return isFree;
}

function _pickRotatedCampaign(list, storageKey) {
    if (!Array.isArray(list) || !list.length) return null;
    let idx = 0;
    try {
        idx = parseInt(localStorage.getItem(storageKey) || "0", 10) || 0;
        localStorage.setItem(storageKey, String((idx + 1) % list.length));
    } catch (_) {}
    return list[Math.abs(idx) % list.length];
}

function _buildBannerCardHtml(ad) {
    const imgUrl = String(ad.image || "").trim();
    const hasImg = /^https?:\/\//i.test(imgUrl);
    const title = escapeHtml(String(ad.title || "Disfruta GatoPlay sin anuncios"));
    const sub = escapeHtml(String(ad.subtitle || ""));
    const cta = escapeHtml(String(ad.cta || "Ver planes"));
    const url = escapeQuotes(String(ad.url || "").trim());
    return `
        <div class="gato-ad-banner-card">
            ${hasImg ? `<img class="gato-ad-banner-thumb" src="${escapeHtml(imgUrl)}" alt="" loading="lazy">` : ""}
            <div class="gato-ad-banner-body">
                <span class="gato-ad-banner-tag">PROMO · GATOPLAY</span>
                <p class="gato-ad-banner-title">${title}</p>
                ${sub ? `<p class="gato-ad-banner-sub">${sub}</p>` : ""}
            </div>
            <button type="button" class="gato-ad-banner-cta" onclick="handleInAppBannerCta('${url}')">${cta}</button>
        </div>
    `;
}

window.handleInAppBannerCta = function (rawUrl) {
    const customUrl = String(rawUrl || "").trim();
    if (/^https?:\/\//i.test(customUrl)) {
        if (window.AndroidBridge && typeof window.AndroidBridge.openExternalUrl === "function") {
            window.AndroidBridge.openExternalUrl(customUrl);
        } else {
            window.open(customUrl, "_blank");
        }
        return;
    }
    if (typeof window.openPremiumSubscribeModal === "function") {
        window.openPremiumSubscribeModal();
    }
};

window.renderHomeAdBanner = function () {
    const container = document.getElementById("carouselsContainer");
    if (!container) return;
    container.querySelectorAll('[data-gato-ad-banner="home"]').forEach(el => el.remove());

    _syncAccountStateFromBridge();
    const cfg = _getPromoConfigSafe();
    const curTier = getUserTier();
    const all = Array.isArray(cfg.ad_campaigns) ? cfg.ad_campaigns : [];
    const banners = all.filter(c =>
        c && c.enabled !== false &&
        String(c.type || "").toLowerCase() === "banner" &&
        ["home", "both"].includes(String(c.placement || "both").toLowerCase()) &&
        _adMatchesAudience(c.audience, cfg, curTier)
    );
    const chosen = _pickRotatedCampaign(banners, "gp_banner_rot_home");
    if (!chosen) return;

    const slot = document.createElement("div");
    slot.className = "gato-ad-banner-slot";
    slot.setAttribute("data-gato-ad-banner", "home");
    slot.innerHTML = _buildBannerCardHtml(chosen);

    const firstRow = container.querySelector(".catalog-row");
    if (firstRow && firstRow.nextSibling) {
        container.insertBefore(slot, firstRow.nextSibling);
    } else {
        container.prepend(slot);
    }
};

window.renderDetailAdBanner = function () {
    const slot = document.getElementById("detailAdBannerSlot");
    if (!slot) return;
    _syncAccountStateFromBridge();
    const cfg = _getPromoConfigSafe();
    const curTier = getUserTier();
    const all = Array.isArray(cfg.ad_campaigns) ? cfg.ad_campaigns : [];
    const banners = all.filter(c =>
        c && c.enabled !== false &&
        String(c.type || "").toLowerCase() === "banner" &&
        ["detail", "both"].includes(String(c.placement || "both").toLowerCase()) &&
        _adMatchesAudience(c.audience, cfg, curTier)
    );
    const chosen = _pickRotatedCampaign(banners, "gp_banner_rot_detail");
    if (!chosen) {
        slot.innerHTML = "";
        slot.classList.add("hidden");
        return;
    }
    slot.innerHTML = _buildBannerCardHtml(chosen);
    slot.classList.remove("hidden");
};

window.maybeShowStartupOffer = function () {
    _syncAccountStateFromBridge();
    if (typeof window.renderHomeAdBanner === "function") {
        window.renderHomeAdBanner();
    }
    const cfg = _getPromoConfigSafe();
    const curTier = getUserTier();

    let chosen = null;
    if (Array.isArray(cfg.ad_campaigns) && cfg.ad_campaigns.length > 0) {
        const startups = cfg.ad_campaigns.filter(c =>
            c && c.enabled !== false &&
            String(c.type || "").toLowerCase() === "startup" &&
            _adMatchesAudience(c.audience, cfg, curTier)
        );
        chosen = _pickRotatedCampaign(startups, "gp_startup_offer_idx");
        if (!chosen) return;
    } else {
        if (!cfg.startup_offer_enabled) return;
        if (!_adMatchesAudience(cfg.startup_offer_audience || "free", cfg, curTier)) return;
        chosen = {
            id: "startup_legacy",
            badge: cfg.startup_offer_badge || "OFERTA LIMITADA",
            cooldown_h: cfg.startup_offer_cooldown_h || 12,
            title: cfg.startup_offer_title || "Hazte Premium hoy",
            subtitle: cfg.startup_offer_desc || "",
            image: cfg.startup_offer_image || "",
            cta: cfg.startup_offer_cta || "Aprovechar oferta",
            url: cfg.startup_offer_url || ""
        };
    }

    const pr = _computeEffectivePricing(cfg);
    const sig = [chosen.id, chosen.title, chosen.image, chosen.url, pr.std1, pr.p1, pr.discPct].join("|");
    const cooldownMs = Math.max(1, parseInt(chosen.cooldown_h, 10) || 12) * 3600000;
    try {
        const lastSig = localStorage.getItem("gp_startup_offer_sig") || "";
        const lastTs = parseInt(localStorage.getItem("gp_startup_offer_ts") || "0", 10) || 0;
        if (lastSig === sig && Date.now() - lastTs < cooldownMs) return;
        localStorage.setItem("gp_startup_offer_sig", sig);
        localStorage.setItem("gp_startup_offer_ts", String(Date.now()));
    } catch (_) {}

    const modal = document.getElementById("startupOfferModal");
    if (!modal) return;
    const imgEl = document.getElementById("startupOfferImg");
    const badgeEl = document.getElementById("startupOfferBadge");
    const titleEl = document.getElementById("startupOfferTitle");
    const priceEl = document.getElementById("startupOfferPriceLine");
    const descEl = document.getElementById("startupOfferDesc");
    const ctaBtn = document.getElementById("startupOfferCtaBtn");

    const imgUrl = String(chosen.image || "").trim();
    if (imgEl) {
        if (/^https?:\/\//i.test(imgUrl)) {
            imgEl.src = imgUrl;
            imgEl.style.display = "block";
        } else {
            imgEl.removeAttribute("src");
            imgEl.style.display = "none";
        }
    }
    const startPrice = curTier === "standard" ? pr.p1 : pr.std1;
    const customUrl = String(chosen.url || "").trim();
    window.__activeStartupOfferUrl = customUrl;
    if (badgeEl) {
        badgeEl.textContent = pr.discActive
            ? (pr.discLabel + " -" + pr.discPct + "%")
            : String(chosen.badge || "OFERTA LIMITADA");
    }
    if (titleEl) titleEl.textContent = String(chosen.title || "Hazte Premium hoy");
    if (priceEl) {
        priceEl.textContent = "Desde $" + startPrice + " MXN / mes";
        priceEl.style.display = customUrl ? "none" : "";
    }
    if (descEl) descEl.textContent = String(chosen.subtitle || "");
    if (ctaBtn) ctaBtn.textContent = String(chosen.cta || "Aprovechar oferta");

    modal.classList.remove("hidden");
};

window.closeStartupOfferModal = function () {
    const modal = document.getElementById("startupOfferModal");
    if (modal) modal.classList.add("hidden");
};

window.handleStartupOfferCta = function () {
    const cfg = _getPromoConfigSafe();
    const customUrl = String(window.__activeStartupOfferUrl || cfg.startup_offer_url || "").trim();
    window.closeStartupOfferModal();
    if (/^https?:\/\//i.test(customUrl)) {
        if (window.AndroidBridge && typeof window.AndroidBridge.openExternalUrl === "function") {
            window.AndroidBridge.openExternalUrl(customUrl);
        } else {
            window.open(customUrl, "_blank");
        }
        return;
    }
    if (typeof window.openPremiumSubscribeModal === "function") {
        window.openPremiumSubscribeModal(getUserTier() === "standard" ? "premium" : "standard");
    }
};

// === GATO CAST PRO UI CONTROLLER ===
let __gatoCastState = { enabled: true, premium: false, connected: false, castingMedia: false };
let __gatoPendingCastPlayFromDetail = false;

function isRunningOnTvDevice() {
    try {
        if (window.AndroidBridge && typeof window.AndroidBridge.isTvDevice === "function") {
            return !!window.AndroidBridge.isTvDevice();
        }
    } catch (_) {}
    return false;
}

function _fmtCastTime(ms) {
    const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

window.syncDetailPlayButtonCastLabel = function () {
    const playBtn = document.getElementById("mBtnMainPlay");
    if (!playBtn) return;
    const span = playBtn.querySelector("span");
    const currentText = (span ? span.textContent : playBtn.textContent || "").trim();
    if (!currentText) return;
    const cleanBase = currentText.replace(/\s+en TV$/i, "").trim();
    const showTvLabel = !isRunningOnTvDevice() && Boolean(__gatoCastState && __gatoCastState.connected) && isUserPremium();
    const targetText = showTvLabel ? `${cleanBase} en TV` : cleanBase;

    if (span) {
        if (span.textContent !== targetText) span.textContent = targetText;
    } else if (playBtn.textContent.trim() !== targetText) {
        const prefix = playBtn.innerHTML.includes("▶") ? "▶ " : "";
        playBtn.textContent = prefix + targetText.replace(/^▶\s*/, "");
    }
};

window.refreshCastUiState = function () {
    if (isRunningOnTvDevice()) {
        ["btnHeaderCast", "btnDetailCast", "castMiniBar"].forEach((id) => {
            document.getElementById(id)?.classList.add("hidden");
        });
        __gatoCastState = { enabled: false, premium: false, connected: false, castingMedia: false };
        window.syncDetailPlayButtonCastLabel();
        return;
    }

    let st = __gatoCastState;
    try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getCastStateJson === "function") {
            const parsed = JSON.parse(window.AndroidBridge.getCastStateJson() || "{}");
            if (parsed && typeof parsed === "object") st = parsed;
        } else {
            st = Object.assign({}, st, { enabled: true, premium: isUserPremium() });
        }
    } catch (_) {}
    __gatoCastState = st;

    const enabled = st.enabled !== false;
    const isPrem = Boolean(st.premium || isUserPremium());
    const connected = Boolean(st.connected && isPrem);

    ["btnHeaderCast", "btnDetailCast"].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.toggle("hidden", !enabled);
        el.classList.toggle("cast-locked", !isPrem);
        el.classList.toggle("cast-connected", connected);
    });

    const detailEl = document.getElementById("detailModal");
    const isDetailOpen = Boolean(detailEl && !detailEl.classList.contains("hidden"));
    const mini = document.getElementById("castMiniBar");
    if (mini) {
        mini.classList.toggle("hidden", !connected);
        mini.classList.toggle("in-detail", isDetailOpen);
        if (connected) {
            if (!isDetailOpen) {
                const dockEl = document.getElementById("dock-stream")?.parentElement;
                if (dockEl && dockEl.offsetHeight > 0) {
                    const rect = dockEl.getBoundingClientRect();
                    if (rect.width > rect.height) {
                        const bottomPx = Math.max(94, Math.ceil(window.innerHeight - rect.top + 12));
                        mini.style.bottom = `${bottomPx}px`;
                    } else {
                        mini.style.bottom = "";
                    }
                } else {
                    mini.style.bottom = "";
                }
            } else {
                mini.style.bottom = "";
            }

            const titleEl = document.getElementById("castMiniTitle");
            const tvEl = document.getElementById("castMiniTv");
            const pBtn = document.getElementById("castMiniPlayBtn");
            const posterEl = document.getElementById("castMiniPoster");
            const iconEl = document.getElementById("castMiniIcon");
            const fillEl = document.getElementById("castMiniProgressFill");

            const tvName = st.tvName || "Smart TV";
            if (st.castingMedia && st.title) {
                if (titleEl) titleEl.textContent = st.title;
                if (tvEl) tvEl.textContent = `${st.paused ? "En pausa • " : ""}${tvName} • ${_fmtCastTime(st.positionMs)}`;
            } else {
                if (titleEl) titleEl.textContent = `Conectado a ${tvName}`;
                if (tvEl) tvEl.textContent = "Elige un título para reproducir";
            }

            if (posterEl && iconEl) {
                if (st.castingMedia && st.poster) {
                    if (posterEl.getAttribute("src") !== st.poster) posterEl.src = st.poster;
                    posterEl.classList.remove("hidden");
                    iconEl.classList.add("hidden");
                } else {
                    posterEl.classList.add("hidden");
                    iconEl.classList.remove("hidden");
                }
            }

            if (pBtn) {
                pBtn.classList.toggle("hidden", !st.castingMedia);
                pBtn.innerHTML = st.paused
                    ? '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>'
                    : '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
            }

            if (fillEl) {
                const pct = (st.castingMedia && st.durationMs > 0)
                    ? Math.min(100, Math.max(0, (st.positionMs / st.durationMs) * 100))
                    : 0;
                fillEl.style.width = `${pct.toFixed(1)}%`;
            }
        }
    }

    window.syncDetailPlayButtonCastLabel();

    const modal = document.getElementById("castDeviceModal");
    if (modal && !modal.classList.contains("hidden")) {
        _syncCastModalViews();
    }
};

window.onNativeCastStateChanged = function (jsonStr) {
    try {
        const parsed = typeof jsonStr === "string" ? JSON.parse(jsonStr) : jsonStr;
        if (parsed && typeof parsed === "object") __gatoCastState = parsed;
    } catch (_) {}
    window.refreshCastUiState();
};

window.handleCastButtonClick = function (source) {
    if (isRunningOnTvDevice()) return;
    window.refreshCastUiState();
    if (!isUserPremium()) {
        __gatoPendingCastPlayFromDetail = false;
        window.openCastPremiumModal();
        return;
    }
    if (__gatoCastState && __gatoCastState.connected) {
        __gatoPendingCastPlayFromDetail = false;
        window.openCastDeviceModal();
        return;
    }
    __gatoPendingCastPlayFromDetail = (source === "detail");
    window.openCastDeviceModal();
};

window.openCastPremiumModal = function () {
    document.getElementById("castPremiumModal")?.classList.remove("hidden");
};

window.closeCastPremiumModal = function () {
    document.getElementById("castPremiumModal")?.classList.add("hidden");
};

window.openCastDeviceModal = function () {
    const modal = document.getElementById("castDeviceModal");
    if (!modal) return;
    modal.classList.remove("hidden");
    _syncCastModalViews();
    if (!__gatoCastState.connected) {
        window.triggerCastDeviceScan();
    }
};

window.closeCastDeviceModal = function () {
    const modal = document.getElementById("castDeviceModal");
    if (modal) {
        modal.classList.add("hidden");
        modal.classList.remove("cast-fullscreen-mode");
    }
    document.getElementById("castRemoteEpsPanel")?.classList.add("hidden");
};

function _syncCastModalViews() {
    const st = __gatoCastState || {};
    const modal = document.getElementById("castDeviceModal");
    const scanView = document.getElementById("castModalScanView");
    const remView = document.getElementById("castModalRemoteView");
    if (!modal || !scanView || !remView) return;

    if (st.connected) {
        modal.classList.add("cast-fullscreen-mode");
        scanView.classList.add("hidden");
        remView.classList.remove("hidden");

        const badge = document.getElementById("castRemoteTvLabel");
        const mTitle = document.getElementById("castRemoteMediaTitle");
        const mSub = document.getElementById("castRemoteMediaSub");
        const chip = document.getElementById("castRemoteStateChip");
        const poster = document.getElementById("castRemotePoster");
        const hint = document.getElementById("castRemoteHint");
        const ctrls = document.getElementById("castRemoteMediaControls");

        if (badge) badge.textContent = String(st.tvName || "Smart TV").toUpperCase();
        if (mTitle) mTitle.textContent = st.castingMedia && st.title ? st.title : "Listo para transmitir";
        if (mSub) mSub.textContent = st.castingMedia
            ? (st.subtitle || "Reproduciendo en pantalla grande")
            : "Elige cualquier película o serie del catálogo";
        if (chip) chip.textContent = !st.castingMedia ? "CONECTADO" : (st.paused ? "EN PAUSA" : "REPRODUCIENDO");
        if (poster) {
            if (st.castingMedia && st.poster) {
                poster.src = st.poster;
                poster.classList.remove("hidden");
            } else {
                poster.classList.add("hidden");
            }
        }
        if (hint) hint.classList.toggle("hidden", Boolean(st.castingMedia));
        if (ctrls) ctrls.classList.toggle("hidden", !st.castingMedia);

        if (st.castingMedia) {
            const cur = document.getElementById("castCurTime");
            const dur = document.getElementById("castDurTime");
            const slider = document.getElementById("castSeekInput");
            const tBtn = document.getElementById("castRemoteToggleBtn");
            const vRow = document.getElementById("castVolControls");
            const vTxt = document.getElementById("castVolText");
            const mBtn = document.getElementById("castMuteBtn");
            const epsBtn = document.getElementById("castRemoteEpsBtn");
            const whBtn = document.getElementById("castRemoteWatchHereBtn");

            if (cur) cur.textContent = _fmtCastTime(st.positionMs);
            if (dur) dur.textContent = st.durationMs > 0 ? _fmtCastTime(st.durationMs) : "--:--";
            if (slider && st.durationMs > 0) {
                slider.value = String(Math.min(1000, Math.max(0, Math.round((st.positionMs / st.durationMs) * 1000))));
            }
            if (tBtn) tBtn.textContent = st.paused ? "▶" : "❚❚";
            if (vRow) vRow.classList.toggle("hidden", !st.hasVolume);
    const rokuCard = document.getElementById("castRokuPadCard");
    if (rokuCard) rokuCard.classList.toggle("hidden", !st.isRoku);
            if (vTxt) vTxt.textContent = st.muted ? "Silencio" : `${Number(st.volume || 0)}%`;
            if (mBtn) mBtn.textContent = st.muted ? "Activar" : "Silenciar";
            if (epsBtn) epsBtn.classList.toggle("hidden", !st.hasEpisodes);
            if (whBtn) whBtn.classList.toggle("hidden", !st.canWatchHere);
            const subCard = document.getElementById("castSubControls");
            const subBtn = document.getElementById("castSubToggleBtn");
            const subOff = document.getElementById("castSubOffsetText");
            if (subCard) subCard.classList.toggle("hidden", !st.hasSubtitles);
            if (subBtn) {
                subBtn.textContent = st.reloadingMedia ? "Aplicando..." : (st.subtitlesEnabled ? "CC: ON" : "CC: OFF");
                subBtn.classList.toggle("is-on", Boolean(st.subtitlesEnabled));
            }
            if (subOff) {
                const sec = Number(st.subtitleOffsetMs || 0) / 1000;
                subOff.textContent = sec === 0 ? "0.0s" : `${sec > 0 ? "+" : ""}${sec.toFixed(1)}s`;
            }
        }
    } else {
        modal.classList.remove("cast-fullscreen-mode");
        remView.classList.add("hidden");
        scanView.classList.remove("hidden");
    }
}

window.toggleCastRemoteEpisodes = function () {
    const panel = document.getElementById("castRemoteEpsPanel");
    if (!panel) return;
    if (!panel.classList.contains("hidden")) {
        panel.classList.add("hidden");
        return;
    }
    let eps = [];
    try {
        if (window.AndroidBridge && typeof window.AndroidBridge.getCastSeriesEpisodesJson === "function") {
            eps = JSON.parse(window.AndroidBridge.getCastSeriesEpisodesJson() || "[]");
        }
    } catch (_) {}
    panel.innerHTML = "";
    if (!Array.isArray(eps) || !eps.length) {
        panel.classList.add("hidden");
        return;
    }
    eps.forEach((ep, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        const isCur = __gatoCastState.subtitle && ep.tag && String(__gatoCastState.subtitle).toLowerCase() === String(ep.tag).toLowerCase();
        btn.className = "cast-ep-item" + (isCur ? " active" : "");
        btn.textContent = (isCur ? "▶ " : "") + (ep.title || ep.tag || `Episodio ${idx + 1}`);
        btn.onclick = () => {
            try {
                if (idx + 1 < eps.length && window.AndroidBridge.setNextEpisodeMeta) {
                    window.AndroidBridge.setNextEpisodeMeta(JSON.stringify(eps[idx + 1]));
                } else if (window.AndroidBridge.setNextEpisodeMeta) {
                    window.AndroidBridge.setNextEpisodeMeta("{}");
                }
                panel.classList.add("hidden");
                window.closeCastDeviceModal();
                window.AndroidBridge.processRemoteServer(ep.url, ep.title || ep.tag, "PLAY");
            } catch (_) {}
        };
        panel.appendChild(btn);
    });
    panel.classList.remove("hidden");
};

window.castWatchHereFromWeb = function () {
    window.closeCastDeviceModal();
    window.castUiAction("watch_here", 0);
};

window.triggerCastDeviceScan = function () {
    const statusEl = document.getElementById("castScanStatus");
    const listEl = document.getElementById("castDevicesList");
    if (statusEl) statusEl.textContent = "Buscando dispositivos disponibles en tu red Wi-Fi...";
    if (listEl) {
        listEl.innerHTML = "";
        const lastTv = __gatoCastState && __gatoCastState.lastTv;
        if (lastTv && lastTv.controlUrl) {
            listEl.appendChild(_buildCastTvBtn(lastTv, `${lastTv.name} (Última usada)`, "Conexión rápida • Control desde tu móvil", true));
        }
    }
    try {
        if (window.AndroidBridge && typeof window.AndroidBridge.scanCastDevices === "function") {
            window.AndroidBridge.scanCastDevices();
        }
    } catch (_) {}
};

function _buildCastTvBtn(tv, title, subtitle, accent) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "gato-cast-tv-card" + (accent ? " accent" : "");
    btn.innerHTML = `<strong>${String(title || "Smart TV").replace(/</g, "&lt;")}</strong><span>${String(subtitle || "").replace(/</g, "&lt;")}</span>`;
    btn.onclick = () => {
        try {
            const shouldAutoPlay = __gatoPendingCastPlayFromDetail;
            __gatoPendingCastPlayFromDetail = false;
            window.AndroidBridge.connectCastDevice(tv.name || "Smart TV", tv.controlUrl || "", tv.renderingControlUrl || "", tv.location || "");
            window.closeCastDeviceModal();
            if (shouldAutoPlay) {
                setTimeout(() => {
                    const dm = document.getElementById("detailModal");
                    const pb = document.getElementById("mBtnMainPlay");
                    if (dm && !dm.classList.contains("hidden") && pb) pb.click();
                }, 220);
            }
        } catch (_) {}
    };
    return btn;
}

window.onNativeCastDevicesFound = function (jsonStr) {
    const statusEl = document.getElementById("castScanStatus");
    const listEl = document.getElementById("castDevicesList");
    if (!listEl) return;
    let tvs = [];
    try { tvs = JSON.parse(jsonStr || "[]"); } catch (_) {}
    listEl.innerHTML = "";
    if (!Array.isArray(tvs) || !tvs.length) {
        if (statusEl) statusEl.textContent = "No se encontraron dispositivos. Verifica que tu TV esté encendida y en el mismo Wi-Fi.";
        const lastTv = __gatoCastState && __gatoCastState.lastTv;
        if (lastTv && lastTv.controlUrl) {
            listEl.appendChild(_buildCastTvBtn(lastTv, `${lastTv.name} (Intentar reconectar)`, "Última pantalla guardada", false));
        }
        return;
    }
    if (statusEl) statusEl.textContent = "Selecciona un dispositivo para transmitir:";
    tvs.forEach((tv) => {
        listEl.appendChild(_buildCastTvBtn(tv, tv.name || "Smart TV", "Control total desde tu móvil • Sin apps externas", true));
    });
};

window.castUiAction = function (action, value = 0) {
    try {
        if (window.AndroidBridge && typeof window.AndroidBridge.castControlAction === "function") {
            window.AndroidBridge.castControlAction(String(action), Number(value) || 0);
        }
    } catch (_) {}
};

window.castSeekFromSlider = function (val) {
    const dur = Number((__gatoCastState && __gatoCastState.durationMs) || 0);
    if (dur <= 0) return;
    const targetMs = Math.round((Number(val) / 1000) * dur);
    window.castUiAction("seek_to", targetMs);
};

setTimeout(() => { if (typeof window.refreshCastUiState === "function") window.refreshCastUiState(); }, 500);

window.addEventListener("resize", () => { if (typeof window.refreshCastUiState === "function") window.refreshCastUiState(); });

function syncStreamHeaderScroll() {
    const hdr = document.getElementById("header-stream");
    if (!hdr) return;
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    hdr.classList.toggle("is-scrolled", y > 12);
}
window.addEventListener("scroll", syncStreamHeaderScroll, { passive: true });
window.addEventListener("load", syncStreamHeaderScroll);

window.castSendRokuKey = function(key) {
  try {
    if (typeof AndroidBridge !== "undefined" && typeof AndroidBridge.castRokuKey === "function") {
      AndroidBridge.castRokuKey(String(key || ""));
    }
  } catch (e) {}
};
