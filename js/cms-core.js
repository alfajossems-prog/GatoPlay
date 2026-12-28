
// --- GATO PRO METADATA & VISIBILITY HELPERS ---
window.__gatoItemHashes = window.__gatoItemHashes || {};
function getGatoAdminName() {
  return localStorage.getItem("gato_admin_name") || "GatoPlay";
}
(function syncGatoAdminName() {
  const p = localStorage.getItem("gato_admin_pass") || localStorage.getItem("gato_worker_pass") || "";
  if (!p) return;
  fetch("https://gato-uploader.josseanm.workers.dev/admin/whoami", {
    headers: { "X-Admin-Pass": p }
  }).then(r => r.json()).then(d => {
    if (d && d.ok && d.admin) localStorage.setItem("gato_admin_name", d.admin);
  }).catch(() => {});
})();
function formatGatoDate(iso) {
  if (!iso) return "Sin registro";
  try {
    return new Date(iso).toLocaleString("es-MX", {
      day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false
    });
  } catch { return String(iso).slice(0, 16); }
}
function renderAdminBadge(name) {
  const n = name || "GatoPlay";
  const cls = n.toLowerCase().includes("mauricio") ? "gato-user-ma" : "gato-user-gp";
  return `<span class="gato-user-txt ${cls}">${n}</span>`;
}
function showGatoConfirm({ title, desc, confirmText, isShow }) {
  return new Promise((resolve) => {
    const ov = document.createElement("div");
    ov.className = "gato-confirm-ov";
    ov.innerHTML = `
      <div class="gato-confirm-box">
        <div class="gato-confirm-title">${isShow ? SVG_EYE_ON : SVG_EYE_OFF} <span>${title}</span></div>
        <div class="gato-confirm-desc">${desc}</div>
        <div class="gato-confirm-actions">
          <button type="button" class="gato-confirm-btn gato-confirm-cancel" id="gConfNo">Cancelar</button>
          <button type="button" class="gato-confirm-btn ${isShow ? 'gato-confirm-show' : 'gato-confirm-hide'}" id="gConfYes">${confirmText}</button>
        </div>
      </div>
    `;
    document.body.appendChild(ov);
    const close = (val) => { ov.remove(); resolve(val); };
    ov.querySelector("#gConfNo").onclick = () => close(false);
    ov.querySelector("#gConfYes").onclick = () => close(true);
    ov.onclick = (e) => { if (e.target === ov) close(false); };
  });
}
const SVG_EYE_OFF = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';
const SVG_EYE_ON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';

if (!localStorage.getItem("gh_repo") || localStorage.getItem("gh_repo") === "GatoPlay") { localStorage.setItem("gh_repo", "gatoplay-db"); }
/* Lógica principal de Gato CMS */

const CMS_AUTH_VER = "v2";
const CMS_WORKER_BASE = "https://gato-uploader.josseanm.workers.dev";
const CMS_FAIL_KEY = "gato_cms_fail_count";
const CMS_LOCK_KEY = "gato_cms_lock_until";

function isGatoCmsSessionValid() {
    const ver = localStorage.getItem("gato_cms_auth_ver") || "";
    const exp = Number(localStorage.getItem("gato_cms_auth_exp") || 0);
    const savedPass = (localStorage.getItem("gato_admin_pass") || "").trim();
    return Boolean(ver === CMS_AUTH_VER && savedPass && Date.now() < exp);
}

function clearGatoCmsSession() {
    [
        "gato_cms_auth_hash",
        "gato_cms_auth_exp",
        "gato_cms_auth_ver",
        "gato_admin_pass",
        "gato_worker_pass",
        "gato_admin_name",
        "gh_token"
    ].forEach((k) => localStorage.removeItem(k));
    document.getElementById("gatoCmsLoginGate")?.classList.remove("unlocked");
}

function logoutGatoCms() {
    clearGatoCmsSession();
    location.reload();
}

async function syncPanelConfigFromWorker(pass, silent = false) {
    const cleanPass = String(pass || "").trim();
    if (!cleanPass) return { ok: false, status: 400, error: "Ingresa tu contraseña." };
    try {
        const res = await fetch(`${CMS_WORKER_BASE}/panel-config`, {
            method: "GET",
            cache: "no-store",
            headers: { "X-Panel-Pass": cleanPass }
        });
        if (!res.ok) {
            const msg = res.status === 401 || res.status === 403
                ? "Contraseña incorrecta o acceso revocado."
                : `Worker respondió HTTP ${res.status}.`;
            if (!silent) {
                const errEl = document.getElementById("cmsLoginErr");
                if (errEl) errEl.textContent = msg;
            }
            return { ok: false, status: res.status, error: msg };
        }
        const cfg = await res.json();
        if (!cfg || !cfg.ok) {
            const msg = cfg?.error || "Respuesta inválida del Worker.";
            if (!silent) {
                const errEl = document.getElementById("cmsLoginErr");
                if (errEl) errEl.textContent = msg;
            }
            return { ok: false, status: 500, error: msg };
        }
        if (cfg.ghToken) localStorage.setItem("gh_token", cfg.ghToken);
        if (cfg.tmdbKey) localStorage.setItem("tmdb_api_key", cfg.tmdbKey);
        if (cfg.panelPass) localStorage.setItem("gato_worker_pass", cfg.panelPass);
        localStorage.setItem("gato_admin_pass", cleanPass);
        return { ok: true, status: 200, cfg };
    } catch (err) {
        const msg = "Error de red al validar sesión: " + (err?.message || err);
        if (!silent) {
            const errEl = document.getElementById("cmsLoginErr");
            if (errEl) errEl.textContent = msg;
        }
        return { ok: false, status: 0, error: msg };
    }
}

(async function verifyExistingCmsSession() {
    if (!isGatoCmsSessionValid()) {
        clearGatoCmsSession();
        return;
    }
    const savedPass = (localStorage.getItem("gato_admin_pass") || "").trim();
    const check = await syncPanelConfigFromWorker(savedPass, true);
    if (check.ok) {
        document.getElementById("gatoCmsLoginGate")?.classList.add("unlocked");
    } else if (check.status === 401 || check.status === 403) {
        clearGatoCmsSession();
    }
})();

(function initLoginTamperGuard() {
    const gate = document.getElementById("gatoCmsLoginGate");
    if (!gate || typeof MutationObserver === "undefined") return;
    const guard = () => {
        if (isGatoCmsSessionValid()) return;
        const el = document.getElementById("gatoCmsLoginGate");
        if (!el || el.classList.contains("unlocked") || getComputedStyle(el).display === "none") {
            location.reload();
        }
    };
    new MutationObserver(guard).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "style"]
    });
})();

async function handleGatoCmsLogin(ev) {
    ev.preventDefault();
    const errEl = document.getElementById("cmsLoginErr");
    if (errEl) errEl.textContent = "";

    const lockUntil = Number(localStorage.getItem(CMS_LOCK_KEY) || 0);
    if (Date.now() < lockUntil) {
        const mins = Math.ceil((lockUntil - Date.now()) / 60000);
        if (errEl) errEl.textContent = `Demasiados intentos. Espera ${mins} min.`;
        return false;
    }

    const pass = (document.getElementById("cmsLoginPass")?.value || "").trim();
    if (!pass) {
        if (errEl) errEl.textContent = "Ingresa tu contraseña.";
        return false;
    }

    const check = await syncPanelConfigFromWorker(pass, false);
    if (!check.ok) {
        clearGatoCmsSession();
        if (check.status === 401 || check.status === 403) {
            const fails = Number(localStorage.getItem(CMS_FAIL_KEY) || 0) + 1;
            localStorage.setItem(CMS_FAIL_KEY, String(fails));
            if (fails >= 5) {
                localStorage.setItem(CMS_LOCK_KEY, String(Date.now() + 5 * 60 * 1000));
                localStorage.setItem(CMS_FAIL_KEY, "0");
                if (errEl) errEl.textContent = "Bloqueado 5 minutos por demasiados intentos.";
            } else if (errEl) {
                errEl.textContent = `Contraseña incorrecta (${fails}/5 intentos).`;
            }
        } else if (errEl) {
            errEl.textContent = check.error || "No se pudo validar la sesión.";
        }
        return false;
    }

    localStorage.removeItem(CMS_FAIL_KEY);
    localStorage.removeItem(CMS_LOCK_KEY);
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    localStorage.setItem("gato_cms_auth_ver", CMS_AUTH_VER);
    localStorage.setItem("gato_cms_auth_exp", String(Date.now() + sevenDaysMs));
    document.getElementById("gatoCmsLoginGate")?.classList.add("unlocked");
    location.reload();
    return false;
}

const STORAGE_KEY = "gatoplay_catalog_db";
        const DEFAULT_TMDB_KEY = "a62e8cfd975bb03190263788e2ba9a89";
        let currentDb = {
            site_config: { site_name: "GATO<b>PLAY</b>", accent_color: "#00c2ff", hero_mode: "recent", hero_count: 5 },
            items: []
        };
        let draftSeasonsMap = { 1: [] };
        let activeDraftSeason = 1;
        let editingEpisodeRef = null;
        let liveSearchTimer = null;

        const SVG_CHECK_SM = `<svg viewBox="0 0 24 24" fill="none"><polyline points="20 6 9 17 4 12"/></svg>`;
        const SVG_EDIT = `<svg class="ico" style="width:15px;height:15px;" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
        const SVG_TRASH = `<svg class="ico" style="width:15px;height:15px;" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`;

        const TMDB_GENRES = {
            28: "Acción", 12: "Aventura", 16: "Animación", 35: "Comedia", 80: "Crimen",
            99: "Documental", 18: "Drama", 10751: "Familia", 14: "Fantasía", 36: "Historia",
            27: "Terror", 10402: "Música", 9648: "Misterio", 10749: "Romance", 878: "Ciencia Ficción",
            10770: "Película de TV", 53: "Suspenso", 10752: "Bélica", 37: "Western",
            10759: "Acción y Aventura", 10762: "Infantil", 10765: "Sci-Fi y Fantasía", 10768: "Guerra y Política"
        };

        function inferGithubRepoFromUrl() {
            let owner = localStorage.getItem("gh_owner") || "";
            let repo = localStorage.getItem("gh_repo") || "";
            if (window.location.hostname.endsWith(".github.io")) {
                if (!owner) owner = window.location.hostname.replace(".github.io", "");
                const parts = window.location.pathname.split("/").filter(Boolean);
                if (!repo && parts.length > 0) repo = parts[0];
            }
            if (!owner) owner = "alfajossems-prog";
            if (!repo) repo = "gatoplay-api";
            return { owner, repo };
        }

        document.addEventListener("DOMContentLoaded", async () => {
            if (!localStorage.getItem("tmdb_api_key")) {
                localStorage.setItem("tmdb_api_key", DEFAULT_TMDB_KEY);
            }
            const inferred = inferGithubRepoFromUrl();
            if (!localStorage.getItem("gh_owner")) localStorage.setItem("gh_owner", inferred.owner);
            if (!localStorage.getItem("gh_repo")) localStorage.setItem("gh_repo", "gatoplay-db");

            updateApiKeysStatusUI();
            resetServersUI();
            await loadCatalogAdmin();
        });

        function updateApiKeysStatusUI() {
            const tmdbKey = localStorage.getItem("tmdb_api_key") || "";
            const ghToken = localStorage.getItem("gh_token") || "";
            const { owner, repo } = inferGithubRepoFromUrl();

            const ghDot = document.getElementById("ghDot");
            const ghText = document.getElementById("ghStatusText");
            const tmdbDot = document.getElementById("tmdbDot");
            const tmdbText = document.getElementById("tmdbStatusText");
            const btnLabel = document.getElementById("btnManageKeysLabel");

            if (ghToken) {
                ghDot.className = "status-dot";
                ghText.textContent = `Cloud Activo (${currentDb.items ? currentDb.items.length : 0})`;
            } else {
                ghDot.className = "status-dot warn";
                ghText.textContent = "Cloud Local";
            }

            if (tmdbKey) {
                tmdbDot.className = "status-dot";
                tmdbText.textContent = "TMDB Listo";
            } else {
                tmdbDot.className = "status-dot warn";
                tmdbText.textContent = "Sin TMDB Key";
            }

            btnLabel.textContent = (ghToken || tmdbKey) ? "Editar" : "Configurar Claves";
            document.getElementById("liveApkUrlField").value = `https://raw.githubusercontent.com/${owner}/${repo}/main/catalogo.json`;
        }

        function openApiKeysModal() {
            const { owner, repo } = inferGithubRepoFromUrl();
            document.getElementById("modalTmdbKey").value = localStorage.getItem("tmdb_api_key") || DEFAULT_TMDB_KEY;
            document.getElementById("modalGhToken").value = localStorage.getItem("gh_token") || "";
            document.getElementById("modalGhOwner").value = owner;
            document.getElementById("modalGhRepo").value = repo;
            document.getElementById("apiKeysModal").classList.remove("hidden");
        }

        function closeApiKeysModal() {
            document.getElementById("apiKeysModal").classList.add("hidden");
        }

        async function saveAllApiKeys() {
            const tmdbKey = document.getElementById("modalTmdbKey").value.trim() || DEFAULT_TMDB_KEY;
            const ghToken = document.getElementById("modalGhToken").value.trim();
            const ghOwner = document.getElementById("modalGhOwner").value.trim();
            const ghRepo = document.getElementById("modalGhRepo").value.trim();

            localStorage.setItem("tmdb_api_key", tmdbKey);
            if (ghToken) localStorage.setItem("gh_token", ghToken);
            else localStorage.removeItem("gh_token");
            if (ghOwner) localStorage.setItem("gh_owner", ghOwner);
            if (ghRepo) localStorage.setItem("gh_repo", ghRepo);

            closeApiKeysModal();
            await loadCatalogAdmin();
            updateApiKeysStatusUI();
        }

        function syncHeroConfigUI() {
            const sc = (currentDb && currentDb.site_config) ? currentDb.site_config : {};
            const modeEl = document.getElementById("cfgHeroMode");
            const cntEl = document.getElementById("cfgHeroCount");
            const yrEl = document.getElementById("cfgHeroYear");
            const tmEl = document.getElementById("cfgHeroTimer");
            if (modeEl) modeEl.value = sc.hero_mode || "recent";
            if (cntEl) cntEl.value = String(sc.hero_count || 5);
            if (yrEl) yrEl.value = String(sc.hero_year || "current");
            if (tmEl) tmEl.value = String(sc.hero_timer !== undefined ? sc.hero_timer : 5000);
        }

        function openHeroSettingsModal() {
            updateApiKeysStatusUI();
            syncHeroConfigUI();
            document.getElementById("heroSettingsModal").classList.remove("hidden");
        }

        function closeHeroSettingsModal() {
            document.getElementById("heroSettingsModal").classList.add("hidden");
        }

        function syncLocalCache() {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(currentDb));
            updateApiKeysStatusUI();
        }

        async function fetchFreshCatalog(repoApi, ghToken) {
            const headers = { "Authorization": `token ${ghToken}`, "Accept": "application/vnd.github.v3+json" };
            const res = await fetch(`${repoApi}/contents/catalogo.json?ref=main&_t=${Date.now()}`, { cache: "no-store", headers });
            if (res.status === 404) return { sha: undefined, db: { site_config: {}, items: [] } };
            if (!res.ok) throw new Error("No se pudo leer catalogo.json (HTTP " + res.status + ")");
            const file = await res.json();
            let b64 = file.content;
            if (!b64) {
                const blobRes = await fetch(`${repoApi}/git/blobs/${file.sha}?_t=${Date.now()}`, { cache: "no-store", headers });
                if (!blobRes.ok) throw new Error("No se pudo leer el blob de catalogo.json (HTTP " + blobRes.status + ")");
                b64 = (await blobRes.json()).content;
            }
            const data = JSON.parse(decodeURIComponent(escape(atob(String(b64 || "").replace(/\n/g, "")))));
            const db = Array.isArray(data) ? { items: data } : data;
            if (!db || !Array.isArray(db.items)) throw new Error("catalogo.json tiene un formato inesperado");
            return { sha: file.sha, db: Object.assign({ site_config: {} }, db) };
        }

        function mergeCatalogChange(remoteDb, change) {
            const merged = Object.assign({}, remoteDb, { items: remoteDb.items.slice() });
            if (change.siteConfig) {
                merged.site_config = Object.assign({}, remoteDb.site_config, change.siteConfig);
            }
            const matches = (i, ref) =>
                String(i.id) === String(ref.id) ||
                (ref.tmdb_id && i.tmdb_id && i.type === ref.type && String(i.tmdb_id) === String(ref.tmdb_id));
            if (change.item) {
                const idx = merged.items.findIndex(i => matches(i, change.item));
                if (idx >= 0) merged.items[idx] = Object.assign({}, merged.items[idx], change.item);
                else merged.items.unshift(change.item);
            }
            if (change.removeItem) {
                merged.items = merged.items.filter(i => !matches(i, change.removeItem));
            }
            return merged;
        }

        // SINCRONIZACIÓN DIRECTA CON GITHUB API (SI TIENE TOKEN) + SERVIDOR NODE LOCAL
        // change: { item } = título agregado/editado, { removeItem } = título eliminado, { siteConfig } = ajustes del sitio.
        // Solo ese cambio se fusiona sobre el catálogo fresco de GitHub.
        async function pushDatabaseToCloudAndServer(change = {}) {
            const prev = window.__gatoPushQueue || Promise.resolve();
            let release;
            window.__gatoPushQueue = new Promise(r => { release = r; });
            await prev;
            try {
                try {
                    const adm = getGatoAdminName();
                    const nowIso = new Date().toISOString();
                    (currentDb.items || []).forEach(it => {
                        const key = String(it.id || it.title);
                        const clone = Object.assign({}, it);
                        delete clone.updatedAt; delete clone.updatedBy;
                        const h = JSON.stringify(clone);
                        if (!window.__gatoItemHashes[key]) {
                            if (!it.createdBy) it.createdBy = adm;
                            if (!it.updatedAt) { it.updatedAt = nowIso; it.updatedBy = adm; }
                            window.__gatoItemHashes[key] = h;
                        } else if (window.__gatoItemHashes[key] !== h) {
                            it.updatedAt = nowIso;
                            it.updatedBy = adm;
                            window.__gatoItemHashes[key] = h;
                        }
                    });
                } catch (_) {}
                syncLocalCache();

                // 1. Intentar guardar en el servidor Node local si está activo
                try {
                    await fetch("/api/save-config", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(currentDb.site_config || {})
                    });
                } catch (e) {}

                // 2. Subir catalogo.json a GitHub: GET fresco -> fusión -> PUT, reintentando ante 409
                const ghToken = (localStorage.getItem("gh_token") || "").trim();
                const owner = (localStorage.getItem("gh_user") || "alfajossems-prog").trim();
                const repoApi = `https://api.github.com/repos/${owner}/gatoplay-db`;
                if (!ghToken) {
                    alert("Error: Falta el GitHub Token (gh_token). Cierra sesión y vuelve a entrar.");
                    return false;
                }

                const MAX_ATTEMPTS = 5;
                for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
                    const { sha, db } = await fetchFreshCatalog(repoApi, ghToken);
                    const merged = mergeCatalogChange(db, change);
                    const putRes = await fetch(`${repoApi}/contents/catalogo.json`, {
                        method: "PUT",
                        headers: {
                            "Authorization": `token ${ghToken}`,
                            "Accept": "application/vnd.github.v3+json",
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            message: "Actualizacion desde Gato CMS",
                            content: btoa(unescape(encodeURIComponent(JSON.stringify(merged, null, 2)))),
                            ...(sha ? { sha } : {})
                        })
                    });

                    if (putRes.ok) {
                        currentDb = merged;
                        syncLocalCache();
                        return true;
                    }
                    if (putRes.status === 409 && attempt < MAX_ATTEMPTS) {
                        await new Promise(r => setTimeout(r, 500 * attempt));
                        continue;
                    }
                    const errTxt = await putRes.text().catch(() => "");
                    alert("Error guardando en GitHub (HTTP " + putRes.status + "): " + errTxt.slice(0, 140));
                    return false;
                }
                return false;
            } catch (e) {
                alert("Error guardando en GitHub: " + (e && e.message ? e.message : e));
                return false;
            } finally {
                release();
            }
        }

        // BUSCADOR EN VIVO TMDB (CON DEBOUNCE DE 300ms Y PALOMITA VERDE)
        function onTypeFilterChange(val) {
            switchFormMode(val);
            const q = document.getElementById("tmdbQuery").value.trim();
            if (q.length >= 2) searchTmdb(q);
        }

        function clearTmdbSearch() {
    const inp = document.getElementById("tmdbQuery");
    const btn = document.getElementById("tmdbClearBtn");
    if (inp) {
        inp.value = "";
        inp.focus();
    }
    if (btn) btn.classList.add("hidden");
    if (liveSearchTimer) clearTimeout(liveSearchTimer);
    document.getElementById("tmdbResultsRow").classList.add("hidden");
    document.getElementById("tmdbSearchStatus").classList.add("hidden");
}

function onLiveTmdbInput(val) {
    const btn = document.getElementById("tmdbClearBtn");
    if (btn) btn.classList.toggle("hidden", !val.length);

    if (liveSearchTimer) clearTimeout(liveSearchTimer);
    const q = val.trim();
    if (q.length < 2) {
        document.getElementById("tmdbResultsRow").classList.add("hidden");
        document.getElementById("tmdbSearchStatus").classList.add("hidden");
        return;
    }
    document.getElementById("tmdbSearchStatus").classList.remove("hidden");
    liveSearchTimer = setTimeout(() => searchTmdb(q), 300);
}

async function searchTmdb(customQuery) {
    const key = (localStorage.getItem("tmdb_api_key") || DEFAULT_TMDB_KEY).trim();
    const query = (customQuery !== undefined ? customQuery : document.getElementById("tmdbQuery").value).trim();
    const mode = document.getElementById("searchContentType").value;
    if (!query) return;

    const endpoint = mode === "series" ? "tv" : "movie";
    const idMatch = query.match(/^(?:tmdb_)?(\d+)$/i);
    const url = idMatch
        ? `https://api.themoviedb.org/3/${endpoint}/${idMatch[1]}?api_key=${encodeURIComponent(key)}&language=es-MX`
        : `https://api.themoviedb.org/3/search/${endpoint}?api_key=${encodeURIComponent(key)}&language=es-MX&query=${encodeURIComponent(query)}`;

    try {
        const res = await fetch(url);
        const data = await res.json();
        document.getElementById("tmdbSearchStatus").classList.add("hidden");

        const results = idMatch ? (res.ok && data && data.id ? [data] : []) : (data.results || []);
        const row = document.getElementById("tmdbResultsRow");
        row.classList.remove("hidden");

        if (!results.length) {
            row.innerHTML = `<p style="font-size:12px; color:var(--text-dim);">Sin resultados para "${escapeAttr(query)}".</p>`;
            return;
        }

        // Mapa de IDs y Títulos ya agregados para mostrar la palomita verde
                const existingIds = new Set((currentDb.items || []).map(i => String(i.id)));
                const existingTitles = new Set((currentDb.items || []).map(i => (i.title || "").toLowerCase().trim()));

                row.innerHTML = results.slice(0, 12).map(item => {
                    const tmdbId = "tmdb_" + item.id;
                    const title = item.title || item.name || "Sin título";
                    const date = (item.release_date || item.first_air_date || "2026").substring(0, 4);
                    const poster = item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : window.FALLBACK_POSTER || "";
                    const backdrop = item.backdrop_path ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}` : poster;
                    const genreNames = (item.genre_ids || []).map(id => TMDB_GENRES[id]).filter(Boolean).join(", ");

                    const isAdded = existingIds.has(tmdbId) || existingTitles.has(title.toLowerCase().trim());

                    const payload = encodeURIComponent(JSON.stringify({
                        id: tmdbId,
                        type: mode,
                        title,
                        year: date,
                        rating: (item.vote_average || 8.0).toFixed(1),
                        genres: genreNames || "Estreno, Destacado",
                        poster,
                        backdrop,
                        synopsis: item.overview || ""
                    }));

                    return `
                        <div class="tmdb-item ${isAdded ? 'already-added' : ''}" onclick="fillFromTmdb('${payload}')">
                            <div class="tmdb-item-poster-wrap">
                                <img src="${poster}" alt="" loading="lazy">
                                ${isAdded ? `<span class="tmdb-added-check" title="Ya agregado en tu catálogo">${SVG_CHECK_SM}</span>` : ''}
                            </div>
                            <p>${escapeAttr(title)} (${date})</p>
                        </div>
                    `;
                }).join("");
            } catch (e) {
                document.getElementById("tmdbSearchStatus").classList.add("hidden");
            }
        }

        // MOSTRAR EL FORMULARIO SOLO AL ELEGIR UN TÍTULO
        function fillFromTmdb(encoded) {
            const d = JSON.parse(decodeURIComponent(encoded));
            const existing = (currentDb.items || []).find(
                i => String(i.id) === String(d.id) || (i.title || "").toLowerCase().trim() === (d.title || "").toLowerCase().trim()
            );

            if (existing) {
                editCatalogItem(existing.id);
                return;
            }

            document.getElementById("formEditorCard").classList.remove("hidden");
            switchFormMode(d.type || "movie");
            document.getElementById("fId").value = d.id;
            document.getElementById("fTitle").value = d.title;
            document.getElementById("fYear").value = d.year;
            document.getElementById("fQuality").value = "1080p";
            document.getElementById("fLang").value = "LATINO";
            document.getElementById("fRating").value = d.rating;
            document.getElementById("fGenres").value = d.genres || "Estreno";
            document.getElementById("fPoster").value = d.poster;
            document.getElementById("fBackdrop").value = d.backdrop;
            if (document.getElementById("fLogo")) document.getElementById("fLogo").value = d.logo || "";
            if (typeof syncImagePickerButtons === "function") syncImagePickerButtons();
      window.__lastTmdbId = d.tmdb_id || d.id || "";
      if (document.getElementById("fSubtitle")) { document.getElementById("fSubtitle").value = ""; buscarSubtituloWyzie(window.__lastTmdbId); }
            document.getElementById("fSynopsis").value = d.synopsis;
        const _fSub = document.getElementById("fSubtitle");
        if (_fSub) _fSub.value = (d.subtitle || "").trim();
        document.querySelectorAll("[id*=subStatus i],[id*=subtitleStatus i]").forEach(el => el.textContent = "");
            document.getElementById("fFeatured").checked = false;

            resetServersUI();
            draftSeasonsMap = { 1: [] };
            activeDraftSeason = 1;
            editingEpisodeRef = null;
            setEpisodeComposerMode(false);
            selectDraftSeason(1);
            checkIfIdExists(d.id);

            document.getElementById("formEditorCard").scrollIntoView({ behavior: "smooth", block: "nearest" });
        }

        function openEmptyManualForm() {
            resetForm();
            document.getElementById("formEditorCard").classList.remove("hidden");
            document.getElementById("formEditorCard").scrollIntoView({ behavior: "smooth" });
        }

        function closeFormEditor() {
            document.getElementById("formEditorCard").classList.add("hidden");
        }

        function resetServersUI(serversArray) {
            const container = document.getElementById("dynamicServersContainer");
            container.innerHTML = "";
            if (Array.isArray(serversArray) && serversArray.length > 0) {
                serversArray.forEach(s => addServerInputRow(s.name || "Streamtape", s.url || "", s.quality || "1080p"));
            } else {
                addServerInputRow("Streamtape", "", "1080p");
            }
        }

        function addServerInputRow(nameVal, urlVal, qualityVal, targetContainerId) {
    const container = document.getElementById(targetContainerId || "dynamicServersContainer");
    if (!container) return;
    const div = document.createElement("div");
    div.className = "server-pair-box srv-input-item";

    const rawName = (nameVal || "VOE").trim();
    const low = rawName.toLowerCase();
    const normalized = low.includes("voe") ? "VOE"
      : low.includes("mixdrop") ? "Mixdrop"
      : (low.includes("burstcloud") || low.includes("vidcache")) ? "BurstCloud"
      : low.includes("pixeldrain") ? "Pixeldrain"
                : low.includes("vk") ? "VK Video"
                : low.includes("dood") ? "Doodstream"
                : low.includes("streamtape") ? "Streamtape"
      : rawName;

    const opts = ["BurstCloud", "VK Video", "VOE", "Streamtape", "Pixeldrain", "Mixdrop", "Doodstream"];
    if (normalized && !opts.includes(normalized)) opts.push(normalized);
    const optionsHtml = opts.map(o =>
      `<option value="${escapeAttr(o)}"${o === normalized ? " selected" : ""}>${escapeAttr(o)}</option>`
    ).join("");

    div.innerHTML = `
        <div class="form-grid" style="margin-bottom:8px;">
            <select class="admin-input srv-name-field">${optionsHtml}</select>
            <input type="text" class="admin-input srv-qual-field" value="${escapeAttr(qualityVal || "1080p")}" placeholder="1080p">
        </div>
        <input type="text" class="admin-input srv-url-field" value="${escapeAttr(urlVal || "")}" placeholder="https://... o enlace .mp4">
        <button type="button" class="btn-danger srv-remove-btn" style="width:100%; margin-top:8px; padding:7px;" onclick="removeServerInputRow(this)">
            ${SVG_TRASH} <span>Quitar este enlace</span>
        </button>
    `;
    container.appendChild(div);
    container.querySelectorAll(".srv-remove-btn").forEach(b => {
        b.style.display = container.children.length > 1 ? "" : "none";
    });
}

function removeServerInputRow(btn) {
    const row = btn.closest(".srv-input-item");
    if (!row || !row.parentElement) return;
    const container = row.parentElement;
    row.remove();
    container.querySelectorAll(".srv-remove-btn").forEach(b => {
        b.style.display = container.children.length > 1 ? "" : "none";
    });
}

function detectServerName(url) {
    const s = String(url || "").toLowerCase();
    if (s.includes("burstcloud") || s.includes("vidcache")) return "BurstCloud";
    if (s.includes("pixeldrain")) return "Pixeldrain";
    if (s.includes("mixdrop")) return "Mixdrop";
    if (s.includes("dood")) return "Doodstream";
    if (s.includes("streamtape")) return "Streamtape";
    if (s.includes("voe")) return "VOE";
    if (s.includes("vk")) return "VK Video";
    return "VOE";
}

function normalizeVideoUrl(rawUrl) {
    return String(rawUrl || "").trim().replace(/^(https?:\/\/[^/]*streamtape[^/]*)\/v\//i, "$1/e/");
}

        function addEpServerInputRow(nameVal, urlVal, qualityVal) {
            return addServerInputRow(nameVal, urlVal, qualityVal, "epDynamicServersContainer");
}
window.addEpServerInputRow = addEpServerInputRow;

function collectServerInputs(defaultQuality, targetContainerId) {
            const cid = targetContainerId || "dynamicServersContainer";
            const rows = document.querySelectorAll(`#${cid} .srv-input-item`);
            const list = [];
            rows.forEach((r, i) => {
                const name = r.querySelector(".srv-name-field").value.trim() || `Servidor ${i + 1}`;
                const qual = r.querySelector(".srv-qual-field").value.trim() || defaultQuality || "1080p";
                const url = normalizeVideoUrl(r.querySelector(".srv-url-field").value.trim());
                if (url) {
                    list.push({ name, quality: qual, format: "MP4", url });
                }
            });
            return list;
        }

        function switchFormMode(type) {
            document.getElementById("fType").value = type;
            document.getElementById("searchContentType").value = type;
            if (type === "series") {
                document.getElementById("adminMovieServers").classList.add("hidden");
                document.getElementById("adminSeriesEpisodes").classList.remove("hidden");
        const epBox = document.getElementById("epDynamicServersContainer");
        if (epBox && epBox.children.length === 0) addEpServerInputRow("VOE", "", "1080p");
            } else {
                document.getElementById("adminSeriesEpisodes").classList.add("hidden");
                document.getElementById("adminMovieServers").classList.remove("hidden");
            }
        }

        function checkIfIdExists(idVal) {
            const cleanId = String(idVal || "").trim();
            const existing = (currentDb.items || []).find(i => String(i.id) === cleanId);
            const delBtn = document.getElementById("btnDeleteFromForm");
            const badge = document.getElementById("editStatusBadge");
            const submitText = document.getElementById("btnSubmitText");

            if (existing) {
                delBtn.classList.remove("hidden");
                badge.classList.remove("hidden");
                submitText.textContent = "GUARDAR CAMBIOS EN LA NUBE";
            } else {
                delBtn.classList.add("hidden");
                badge.classList.add("hidden");
                submitText.textContent = "SUBIR Y PUBLICAR EN EL CATÁLOGO";
            }
        }

        function ensureDraftSeason(sNum) {
            const s = Math.max(1, Number(sNum) || 1);
            if (!Array.isArray(draftSeasonsMap[s])) draftSeasonsMap[s] = [];
            return s;
        }

        function getSortedDraftSeasonNumbers() {
            if (!Object.keys(draftSeasonsMap).length) draftSeasonsMap[1] = [];
            return Object.keys(draftSeasonsMap)
                .map(n => Number(n))
                .filter(n => n > 0)
                .sort((a, b) => a - b);
        }

        function getNextEpisodeNumber(sNum) {
            const list = draftSeasonsMap[Number(sNum)] || [];
            if (!list.length) return 1;
            const maxEp = list.reduce((mx, ep) => Math.max(mx, Number(ep.episode_number) || 0), 0);
            return maxEp + 1;
        }

        function syncSeasonSelectorOptions(selectedSeason) {
            const sel = document.getElementById("epSeasonNum");
            if (!sel) return;
            const target = ensureDraftSeason(selectedSeason || activeDraftSeason || 1);
            const seasons = getSortedDraftSeasonNumbers();
            sel.innerHTML = seasons
                .map(s => `<option value="${s}">Temporada ${s}</option>`)
                .join("");
            sel.value = String(target);
        }

        function selectDraftSeason(sNum, opts = {}) {
            const target = ensureDraftSeason(sNum);
            activeDraftSeason = target;
            if (!editingEpisodeRef) {
                syncSeasonSelectorOptions(target);
                if (!opts.keepEpNum) {
                    const epNumEl = document.getElementById("epNum");
                    if (epNumEl) epNumEl.value = getNextEpisodeNumber(target);
                }
            }
            renderDraftEpisodes();
        }

        function addDraftSeason() {
            const existing = getSortedDraftSeasonNumbers();
            const nextSeason = existing.length ? Math.max(...existing) + 1 : 1;
            draftSeasonsMap[nextSeason] = [];

            if (editingEpisodeRef) {
                syncSeasonSelectorOptions(nextSeason);
                const epNumEl = document.getElementById("epNum");
                if (epNumEl) epNumEl.value = 1;
                renderDraftEpisodes();
                return;
            }

            setEpisodeComposerMode(false);
            const epTitleEl = document.getElementById("epTitle");
            if (epTitleEl) epTitleEl.value = "";
            const epSubEl = document.getElementById("epSubtitleUrl");
            if (epSubEl) epSubEl.value = "";
            const epBox = document.getElementById("epDynamicServersContainer");
            if (epBox) {
                epBox.innerHTML = "";
                addEpServerInputRow("VOE", "", "1080p");
            }

            selectDraftSeason(nextSeason);
            const epNumEl = document.getElementById("epNum");
            if (epNumEl) epNumEl.value = 1;
        }

        function removeEmptyDraftSeason(sNum) {
            const s = Number(sNum);
            const list = draftSeasonsMap[s] || [];
            if (list.length > 0) return;
            const keys = getSortedDraftSeasonNumbers();
            if (keys.length <= 1) return;
            delete draftSeasonsMap[s];
            const remaining = getSortedDraftSeasonNumbers();
            const fallback = remaining[remaining.length - 1] || 1;
            selectDraftSeason(fallback);
        }

        function onEpisodeSeasonSelectChange(val) {
            const target = ensureDraftSeason(val);
            if (!editingEpisodeRef) {
                selectDraftSeason(target);
                return;
            }
            const epNumEl = document.getElementById("epNum");
            if (epNumEl) {
                if (target === Number(editingEpisodeRef.season)) {
                    epNumEl.value = Number(editingEpisodeRef.episode) || 1;
                } else {
                    epNumEl.value = getNextEpisodeNumber(target);
                }
            }
        }

        function addEpisodeToDraft() {
            const sNum = ensureDraftSeason(document.getElementById("epSeasonNum")?.value || activeDraftSeason || 1);
            const eNum = Math.max(1, Number(document.getElementById("epNum")?.value || 1));
            const eTitle = (document.getElementById("epTitle")?.value || "").trim() || `Episodio ${eNum}`;
            const epServers = collectServerInputs((document.getElementById("fQuality")?.value || "1080p").trim(), "epDynamicServersContainer")
                .map(s => ({ server: s.name, name: s.name, quality: s.quality, format: "MP4", url: s.url }));
            const eSub = (document.getElementById("epSubtitleUrl")?.value || "").trim();

            if (!epServers.length) {
                alert("Agrega al menos un enlace de video para el capítulo.");
                return false;
            }

            const prevRef = editingEpisodeRef;
            const isSameSlot = prevRef && Number(prevRef.season) === sNum && Number(prevRef.episode) === eNum;
            const targetList = draftSeasonsMap[sNum];
            const collisionIdx = targetList.findIndex(x => Number(x.episode_number) === eNum);
            if (!isSameSlot && collisionIdx >= 0) {
                const okOverwrite = confirm(`Ya existe T${sNum} • Cap ${eNum}. ¿Deseas reemplazarlo? Pulsa Cancelar para elegir otro número.`);
                if (!okOverwrite) return false;
            }

            const epObj = {
                episode_number: eNum,
                title: eTitle,
                duration: "45 min",
                subtitle: eSub,
                url: epServers[0].url,
                servers: epServers
            };

            if (prevRef) {
                const oldSeason = Number(prevRef.season);
                const oldList = draftSeasonsMap[oldSeason];
                if (oldList) {
                    const oldIdx = oldList.findIndex(x => Number(x.episode_number) === Number(prevRef.episode));
                    if (oldIdx >= 0) oldList.splice(oldIdx, 1);
                }
            }

            const list = draftSeasonsMap[sNum];
            const existingEpIdx = list.findIndex(x => Number(x.episode_number) === eNum);
            if (existingEpIdx >= 0) {
                list[existingEpIdx] = epObj;
            } else {
                list.push(epObj);
            }
            list.sort((a, b) => Number(a.episode_number) - Number(b.episode_number));

            editingEpisodeRef = null;
            activeDraftSeason = sNum;
            syncSeasonSelectorOptions(sNum);
            const epNumEl = document.getElementById("epNum");
            if (epNumEl) epNumEl.value = getNextEpisodeNumber(sNum);
            const epTitleEl = document.getElementById("epTitle");
            if (epTitleEl) epTitleEl.value = "";
            const epBox = document.getElementById("epDynamicServersContainer");
            if (epBox) {
                epBox.innerHTML = "";
                addEpServerInputRow("VOE", "", "1080p");
            }
            const epSubEl = document.getElementById("epSubtitleUrl");
            if (epSubEl) epSubEl.value = "";
            setEpisodeComposerMode(false);
            renderDraftEpisodes();
            return true;
        }

        function removeDraftEpisode(sNum, eNum) {
            const s = Number(sNum);
            if (editingEpisodeRef && Number(editingEpisodeRef.season) === s && Number(editingEpisodeRef.episode) === Number(eNum)) {
                editingEpisodeRef = null;
                setEpisodeComposerMode(false);
            }
            if (!draftSeasonsMap[s]) return;
            draftSeasonsMap[s] = draftSeasonsMap[s].filter(ep => Number(ep.episode_number) !== Number(eNum));
            if (activeDraftSeason === s && !editingEpisodeRef) {
                const epNumEl = document.getElementById("epNum");
                if (epNumEl) epNumEl.value = getNextEpisodeNumber(s);
            }
            renderDraftEpisodes();
        }

        function toggleEpMoveEditor(sNum, eNum) {
            const el = document.getElementById(`epMoveEditor_${sNum}_${eNum}`);
            if (!el) return;
            const opening = (el.style.display === "none" || !el.style.display);
            el.style.display = opening ? "flex" : "none";
            if (opening) {
                const sel = document.getElementById(`epMoveSeason_${sNum}_${eNum}`);
                if (sel) onEpMoveSeasonChange(sNum, eNum, sel.value);
            }
        }

        function onEpMoveSeasonChange(fromS, fromE, targetVal) {
            const numInput = document.getElementById(`epMoveNum_${fromS}_${fromE}`);
            if (!numInput) return;
            const toS = Math.max(1, Number(targetVal) || 1);
            numInput.value = (toS === Number(fromS)) ? Number(fromE) : getNextEpisodeNumber(toS);
        }

        function moveDraftEpisode(fromS, fromE) {
            const srcSeason = Number(fromS);
            const srcEp = Number(fromE);
            const sel = document.getElementById(`epMoveSeason_${srcSeason}_${srcEp}`);
            const numInput = document.getElementById(`epMoveNum_${srcSeason}_${srcEp}`);
            const toSeason = ensureDraftSeason(sel ? sel.value : srcSeason);
            const toEp = Math.max(1, Number(numInput ? numInput.value : srcEp) || 1);

            const srcList = draftSeasonsMap[srcSeason] || [];
            const srcIdx = srcList.findIndex(x => Number(x.episode_number) === srcEp);
            if (srcIdx < 0) return;

            if (toSeason === srcSeason && toEp === srcEp) {
                toggleEpMoveEditor(srcSeason, srcEp);
                return;
            }

            const dstList = draftSeasonsMap[toSeason];
            const dstCollision = dstList.findIndex(x => Number(x.episode_number) === toEp);
            if (dstCollision >= 0) {
                const okReplace = confirm(`Ya existe T${toSeason} • Cap ${toEp}. ¿Deseas reemplazarlo? Pulsa Cancelar para cambiar el número de capítulo.`);
                if (!okReplace) return;
            }

            const [moved] = srcList.splice(srcIdx, 1);
            const updatedEp = { ...moved, episode_number: toEp };

            const finalDstIdx = dstList.findIndex(x => Number(x.episode_number) === toEp);
            if (finalDstIdx >= 0) {
                dstList[finalDstIdx] = updatedEp;
            } else {
                dstList.push(updatedEp);
            }
            dstList.sort((a, b) => Number(a.episode_number) - Number(b.episode_number));

            if (editingEpisodeRef && Number(editingEpisodeRef.season) === srcSeason && Number(editingEpisodeRef.episode) === srcEp) {
                editingEpisodeRef = { season: toSeason, episode: toEp };
                setEpisodeComposerMode(true, toSeason, toEp);
                syncSeasonSelectorOptions(toSeason);
                const epNumEl = document.getElementById("epNum");
                if (epNumEl) epNumEl.value = toEp;
            }

            activeDraftSeason = toSeason;
            selectDraftSeason(toSeason);
        }

        function toggleEpSubEditor(sNum, eNum) {
            const el = document.getElementById(`epSubEditor_${sNum}_${eNum}`);
            if (el) el.style.display = (el.style.display === "none" || !el.style.display) ? "flex" : "none";
        }

        function updateDraftEpSubtitle(sNum, eNum, val) {
            const list = draftSeasonsMap[sNum] || [];
            const ep = list.find(x => Number(x.episode_number) === Number(eNum));
            if (!ep) return;
            ep.subtitle = (val || "").trim();
            renderDraftEpisodes();
        }

        async function obtenerImdbIdSerie() {
            const tmdbKey = localStorage.getItem("gato_tmdb_key") || localStorage.getItem("tmdb_api_key") || "";
            if (!tmdbKey) {
                alert("Configura tu clave API de TMDB primero en el botón de Llaves.");
                return "";
            }
            const rawId = (document.getElementById("fId")?.value || "").trim();
            let tmdbId = rawId.replace(/^tmdb_/i, "");
            if (!/^\d+$/.test(tmdbId)) {
                const title = (document.getElementById("fTitle")?.value || "").trim();
                if (!title) return "";
                const sr = await fetch(`https://api.themoviedb.org/3/search/tv?api_key=${encodeURIComponent(tmdbKey)}&query=${encodeURIComponent(title)}&language=es-MX`);
                const sd = await sr.json();
                tmdbId = sd?.results?.[0]?.id ? String(sd.results[0].id) : "";
            }
            if (!tmdbId) return "";
            const extRes = await fetch(`https://api.themoviedb.org/3/tv/${tmdbId}/external_ids?api_key=${encodeURIComponent(tmdbKey)}`);
            const extData = await extRes.json();
            return extData?.imdb_id || "";
        }

        async function buscarSubOpenSubtitlesEpisodio(sNum, eNum) {
            const imdbId = await obtenerImdbIdSerie();
            if (!imdbId) {
                alert("No se encontró el IMDb ID de la serie en TMDB.");
                return "";
            }
            const res = await fetch(`https://opensubtitles-v3.strem.io/subtitles/series/${imdbId}:${sNum}:${eNum}.json`);
            if (!res.ok) throw new Error("OpenSubtitles no respondió");
            const data = await res.json();
            const subs = Array.isArray(data?.subtitles) ? data.subtitles : [];
            const esSub = subs.find(s => /^(spa|es|es-mx|es-es)$/i.test(String(s.lang || "")))
                       || subs.find(s => String(s.lang || "").toLowerCase().includes("es"));
            return esSub?.url || "";
        }

        async function buscarSubtituloCapituloForm() {
            const btn = document.getElementById("btnAutoEpSub");
            const input = document.getElementById("epSubtitleUrl");
            const sNum = Number(document.getElementById("epSeasonNum")?.value || 1);
            const eNum = Number(document.getElementById("epNum")?.value || 1);
            if (btn) { btn.disabled = true; btn.textContent = "Buscando..."; }
            try {
                const url = await buscarSubOpenSubtitlesEpisodio(sNum, eNum);
                if (url) {
                    if (input) input.value = url;
                } else {
                    alert(`No se encontraron subtítulos en español para T${sNum} • Cap ${eNum}.`);
                }
            } catch (err) {
                alert("Error buscando subtítulo: " + err.message);
            } finally {
                if (btn) { btn.disabled = false; btn.textContent = "Buscar auto"; }
            }
        }

        async function buscarSubtituloEnTarjeta(sNum, eNum, btnEl) {
            if (btnEl) { btnEl.disabled = true; btnEl.textContent = "..."; }
            try {
                const url = await buscarSubOpenSubtitlesEpisodio(sNum, eNum);
                if (url) {
                    updateDraftEpSubtitle(sNum, eNum, url);
                } else {
                    alert(`Sin subtítulos en español para T${sNum} • Cap ${eNum}.`);
                }
            } catch (err) {
                alert("Error buscando subtítulo: " + err.message);
            } finally {
                if (btnEl) { btnEl.disabled = false; btnEl.textContent = "Auto"; }
            }
        }

        function renderDraftEpisodes() {
            const tabsBar = document.getElementById("cmsSeasonTabsBar");
            const box = document.getElementById("draftEpisodesPreview");
            const seasons = getSortedDraftSeasonNumbers();
            if (!seasons.includes(Number(activeDraftSeason))) {
                activeDraftSeason = seasons[0] || 1;
            }
            const currentSelectVal = document.getElementById("epSeasonNum")?.value;
            syncSeasonSelectorOptions(editingEpisodeRef && currentSelectVal ? currentSelectVal : activeDraftSeason);

            if (tabsBar) {
                tabsBar.innerHTML = seasons.map(s => {
                    const count = (draftSeasonsMap[s] || []).length;
                    const isActive = Number(s) === Number(activeDraftSeason);
                    const bg = isActive ? "#0E5A6F" : "#121418";
                    const border = isActive ? "#38BDF8" : "#232730";
                    const color = isActive ? "#FFFFFF" : "#94A3B8";
                    return `<button type="button" onclick="selectDraftSeason(${s})" style="display:inline-flex; align-items:center; gap:6px; padding:7px 12px; border-radius:9px; background:${bg}; border:1px solid ${border}; color:${color}; font-size:12px; font-weight:700; cursor:pointer;">
                        <span>Temporada ${s}</span>
                        <span style="padding:1px 6px; border-radius:999px; background:rgba(0,0,0,0.3); font-size:10.5px;">${count}</span>
                    </button>`;
                }).join("");
            }

            if (!box) return;
            const currentEps = (draftSeasonsMap[activeDraftSeason] || [])
                .slice()
                .sort((a, b) => Number(a.episode_number) - Number(b.episode_number));

            const nextNewSeason = (seasons.length ? Math.max(...seasons) : 1) + 1;
            const lines = [];
            const canRemoveSeason = currentEps.length === 0 && seasons.length > 1;
            lines.push(`
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 2px;">
                    <span style="font-size:12px; font-weight:700; color:#94A3B8;">Temporada ${activeDraftSeason} • ${currentEps.length} capítulo${currentEps.length === 1 ? "" : "s"}</span>
                    ${canRemoveSeason ? `<button type="button" onclick="removeEmptyDraftSeason(${activeDraftSeason})" style="background:transparent; border:1px solid #334155; color:#94A3B8; border-radius:7px; padding:3px 9px; font-size:11px; cursor:pointer;">Eliminar temporada vacía</button>` : ""}
                </div>
            `);

            if (!currentEps.length) {
                lines.push(`
                    <div style="padding:14px; border-radius:10px; background:#121418; border:1px dashed #232730; color:#64748B; font-size:12px; text-align:center;">
                        Sin capítulos en Temporada ${activeDraftSeason}. Agrega enlaces arriba y pulsa <b>Añadir Capítulo</b>, o mueve uno desde otra temporada con el botón <b>⇄</b>.
                    </div>
                `);
                box.innerHTML = lines.join("");
                return;
            }

            currentEps.forEach(ep => {
                const s = activeDraftSeason;
                const hasSub = !!(ep.subtitle && String(ep.subtitle).trim());
                const ccBadge = hasSub
                    ? `<span style="background:rgba(20,116,142,0.22); color:#38bdf8; border:1px solid #14748E; padding:2px 6px; border-radius:6px; font-size:10px; font-weight:700; white-space:nowrap;">CC ✓</span>`
                    : `<span style="background:#181B22; color:#64748B; border:1px solid #232730; padding:2px 6px; border-radius:6px; font-size:10px; font-weight:600; white-space:nowrap;">Sin CC</span>`;
                const serverCount = Array.isArray(ep.servers) ? ep.servers.length : (ep.url ? 1 : 0);
                const srvBadge = `<span style="background:rgba(14,90,111,0.22); color:#7DD3FC; border:1px solid #14748E; padding:2px 6px; border-radius:6px; font-size:10px; font-weight:700; white-space:nowrap;">${serverCount} servidor${serverCount === 1 ? "" : "es"}</span>`;
                const videoUrl = (ep.servers && ep.servers[0] && ep.servers[0].url) ? ep.servers[0].url : (ep.url || "");

                const defaultDest = seasons.find(x => x !== s) || nextNewSeason;
                const moveOptions = [
                    ...seasons.map(sn => `<option value="${sn}" ${sn === defaultDest ? "selected" : ""}>Temporada ${sn}${sn === s ? " (actual)" : ""}</option>`),
                    `<option value="${nextNewSeason}" ${nextNewSeason === defaultDest ? "selected" : ""}>+ Nueva (Temporada ${nextNewSeason})</option>`
                ].join("");

                lines.push(`
                    <div class="ep-card" style="flex-direction:column; align-items:stretch; gap:8px;">
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; width:100%;">
                            <div class="ep-meta" style="min-width:0; flex:1;">
                                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                    <h4 style="margin:0;">T${s} • Cap ${ep.episode_number}: ${escapeAttr(ep.title)}</h4>
                                    ${ccBadge}
                                    ${srvBadge}
                                </div>
                                <p style="margin:4px 0 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeAttr(videoUrl)}</p>
                            </div>
                            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                                <button type="button" title="Mover a otra temporada" onclick="toggleEpMoveEditor(${s}, ${ep.episode_number})" style="height:32px; padding:0 9px; border-radius:8px; border:1px solid #14748E; background:rgba(14,90,111,0.22); color:#7DD3FC; font-size:13px; font-weight:700; cursor:pointer;">⇄</button>
                                <button type="button" title="Editar capítulo" onclick="editarCapituloDraft(${s}, ${ep.episode_number})" style="background:#181B22; color:#38bdf8; border:1px solid #232730; border-radius:8px; padding:6px 9px; font-size:13px; cursor:pointer;">✎</button>
                                <button type="button" onclick="toggleEpSubEditor(${s}, ${ep.episode_number})" title="Subtítulo del capítulo" style="height:32px; padding:0 9px; border-radius:8px; border:1px solid ${hasSub ? '#14748E' : '#2A303C'}; background:${hasSub ? 'rgba(14,90,111,0.25)' : '#121418'}; color:${hasSub ? '#38bdf8' : '#CBD5E1'}; font-size:11px; font-weight:700; cursor:pointer;">CC</button>
                                <button type="button" class="btn-icon-sq del" onclick="removeDraftEpisode(${s}, ${ep.episode_number})">${SVG_TRASH}</button>
                            </div>
                        </div>
                        <div id="epMoveEditor_${s}_${ep.episode_number}" style="display:none; flex-wrap:wrap; gap:6px; align-items:center; padding-top:8px; border-top:1px solid #232730;">
                            <select id="epMoveSeason_${s}_${ep.episode_number}" class="admin-input" onchange="onEpMoveSeasonChange(${s}, ${ep.episode_number}, this.value)" style="flex:1; min-width:140px; padding:7px 9px; font-size:12px;">
                                ${moveOptions}
                            </select>
                            <input type="number" id="epMoveNum_${s}_${ep.episode_number}" class="admin-input" min="1" value="${defaultDest === s ? ep.episode_number : getNextEpisodeNumber(defaultDest)}" title="Número de capítulo en la temporada destino" style="width:68px; padding:7px 8px; font-size:12px; text-align:center;">
                            <button type="button" onclick="moveDraftEpisode(${s}, ${ep.episode_number})" style="background:#0E5A6F; color:#fff; border:1px solid #14748E; border-radius:7px; padding:7px 12px; font-size:11.5px; font-weight:700; cursor:pointer; white-space:nowrap;">Mover</button>
                        </div>
                        <div id="epSubEditor_${s}_${ep.episode_number}" style="display:none; gap:6px; align-items:center; padding-top:8px; border-top:1px solid #232730;">
                            <input type="text" id="epSubInput_${s}_${ep.episode_number}" class="admin-input" value="${escapeAttr(ep.subtitle || "")}" placeholder="URL .srt / .vtt para T${s} Cap ${ep.episode_number}" style="flex:1; min-width:0; padding:7px 9px; font-size:12px;" onchange="updateDraftEpSubtitle(${s}, ${ep.episode_number}, this.value)">
                            <button type="button" onclick="buscarSubtituloEnTarjeta(${s}, ${ep.episode_number}, this)" style="background:#0E5A6F; color:#fff; border:1px solid #14748E; border-radius:7px; padding:7px 10px; font-size:11.5px; font-weight:600; cursor:pointer; white-space:nowrap;">Auto</button>
                        </div>
                    </div>
                `);
            });
            box.innerHTML = lines.join("");
        }

        async function fetchTmdbSearchMetadata(itemId, type, currentTitle) {
            const apiKey = (localStorage.getItem("tmdb_api_key") || DEFAULT_TMDB_KEY || "").trim();
            const m = String(itemId || "").trim().match(/(\d+)$/);
            if (!apiKey || !m) return null;
            const endpoint = String(type || "").toLowerCase() === "series" ? "tv" : "movie";
            try {
                const url = `https://api.themoviedb.org/3/${endpoint}/${m[1]}?api_key=${encodeURIComponent(apiKey)}&language=es-MX&append_to_response=alternative_titles,translations,credits`;
                const r = await fetch(url);
                if (!r.ok) return null;
                const d = await r.json();
                const original_title = String(d.original_title || d.original_name || "").trim();

                const seen = new Set();
                const normKey = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                const mainKey = normKey(currentTitle || d.title || d.name || "");
                const alt_titles = [];
                const pushAlt = (val) => {
                    const s = String(val || "").trim();
                    const k = normKey(s);
                    if (!s || !k || k === mainKey || seen.has(k)) return;
                    seen.add(k);
                    alt_titles.push(s);
                };

                pushAlt(original_title);
                pushAlt(d.title || d.name);

                const altRaw = d.alternative_titles ? (d.alternative_titles.titles || d.alternative_titles.results || []) : [];
                const prioRegions = new Set(["US", "ES", "MX", "AR", "CO", "CL", "PE", "GB", "CA", "FR", "DE", "IT", "BR", "JP", "KR"]);
                altRaw.filter(x => prioRegions.has(String(x.iso_3166_1 || "").toUpperCase())).forEach(x => pushAlt(x.title));
                const trRaw = d.translations && Array.isArray(d.translations.translations) ? d.translations.translations : [];
                trRaw.forEach(tr => {
                    const td = tr && tr.data ? tr.data : {};
                    const lang = String(tr.iso_639_1 || "").toLowerCase();
                    if (lang === "es" || lang === "en" || prioRegions.has(String(tr.iso_3166_1 || "").toUpperCase())) {
                        pushAlt(td.title || td.name);
                    }
                });
                altRaw.forEach(x => pushAlt(x.title));

                const castRaw = d.credits && Array.isArray(d.credits.cast) ? d.credits.cast : [];
                const cast = castRaw.map(c => String(c && c.name || "").trim()).filter(Boolean).slice(0, 15);

                return {
                    original_title,
                    alt_titles: alt_titles.slice(0, 25),
                    cast
                };
            } catch (_) {
                return null;
            }
        }

        async function syncCatalogSearchMetadata() {
            const btn = document.getElementById("btnSyncSearchMeta");
            const fb = document.getElementById("searchMetaSyncFeedback");
            const ghToken = (localStorage.getItem("gh_token") || "").trim();
            if (!ghToken) {
                if (fb) { fb.style.color = "#F87171"; fb.textContent = "❌ Inicia sesión con tu GitHub Token para sincronizar."; }
                return;
            }
            const { owner, repo } = inferGithubRepoFromUrl();
            const repoApi = `https://api.github.com/repos/${owner}/${repo}`;
            if (btn) btn.disabled = true;
            if (fb) { fb.style.color = "#38BDF8"; fb.textContent = "Leyendo catálogo actual desde GitHub..."; }

            try {
                const fresh = await fetchFreshCatalog(repoApi, ghToken);
                const items = Array.isArray(fresh.db.items) ? fresh.db.items : [];
                const pending = items.filter(it =>
                    /(\d+)$/.test(String(it.tmdb_id || it.id || "")) &&
                    (!Array.isArray(it.alt_titles) || !Array.isArray(it.cast) || it.cast.length === 0)
                );
                if (!pending.length) {
                    if (fb) { fb.style.color = "#34D399"; fb.textContent = `✅ Todos los títulos disponibles (${items.length}) ya tienen nombres regionales y actores.`; }
                    if (btn) btn.disabled = false;
                    return;
                }

                let done = 0;
                let updated = 0;
                for (let i = 0; i < pending.length; i += 5) {
                    const batch = pending.slice(i, i + 5);
                    if (fb) { fb.style.color = "#38BDF8"; fb.textContent = `Indexando títulos disponibles en tu app: ${done}/${pending.length}...`; }
                    await Promise.all(batch.map(async (it) => {
                        const meta = await fetchTmdbSearchMetadata(it.tmdb_id || it.id, it.type, it.title);
                        if (meta) {
                            if (meta.original_title) it.original_title = meta.original_title;
                            it.alt_titles = meta.alt_titles;
                            it.cast = meta.cast;
                            updated += 1;
                        }
                        done += 1;
                    }));
                }

                if (fb) { fb.style.color = "#38BDF8"; fb.textContent = `Guardando ${updated} títulos indexados en la nube...`; }
                const contentB64 = btoa(unescape(encodeURIComponent(JSON.stringify(fresh.db))));
                const putRes = await fetch(`${repoApi}/contents/catalogo.json`, {
                    method: "PUT",
                    headers: {
                        "Authorization": `token ${ghToken}`,
                        "Accept": "application/vnd.github.v3+json",
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        message: `feat(cms): indexar titulos regionales y reparto (${updated} titulos)`,
                        content: contentB64,
                        sha: fresh.sha
                    })
                });
                if (!putRes.ok) throw new Error("GitHub HTTP " + putRes.status);
                currentDb = fresh.db;
                syncLocalCache();
                renderAdminList();
                if (fb) { fb.style.color = "#34D399"; fb.textContent = `✅ Listo: ${updated} títulos de tu catálogo actualizados con nombres por región y actores.`; }
            } catch (err) {
                if (fb) { fb.style.color = "#F87171"; fb.textContent = "❌ Error sincronizando: " + err.message; }
            } finally {
                if (btn) btn.disabled = false;
            }
        }
        window.syncCatalogSearchMetadata = syncCatalogSearchMetadata;

        async function saveItemToCatalog() {
            const type = document.getElementById("fType").value;
            const title = document.getElementById("fTitle").value.trim();
            if (!title) return alert("El título es obligatorio.");

            const itemId = document.getElementById("fId").value.trim() || ("id_" + Date.now());
            const qualityVal = document.getElementById("fQuality").value.trim() || "1080p";
            const prevItem = (currentDb.items || []).find(i => String(i.id) === String(itemId)) || null;

            const newItem = {
                id: itemId,
                type,
                title,
                year: document.getElementById("fYear").value.trim() || "2026",
                quality: qualityVal,
                language: document.getElementById("fLang").value.trim() || "LATINO",
                rating: document.getElementById("fRating").value.trim() || "8.5",
                featured: document.getElementById("fFeatured").checked,
                genres: document.getElementById("fGenres").value.split(",").map(s => s.trim()).filter(Boolean),
                poster: document.getElementById("fPoster").value.trim(),
                backdrop: document.getElementById("fBackdrop").value.trim() || document.getElementById("fPoster").value.trim(),
                logo: (document.getElementById("fLogo") ? document.getElementById("fLogo").value.trim() : ""),
                subtitle: (document.getElementById("fSubtitle") ? document.getElementById("fSubtitle").value.trim() : ""),
                synopsis: document.getElementById("fSynopsis").value.trim()
            };
            if (prevItem) {
                if (prevItem.hidden) newItem.hidden = true;
                if (prevItem.createdBy) newItem.createdBy = prevItem.createdBy;
                if (prevItem.original_title) newItem.original_title = prevItem.original_title;
                if (Array.isArray(prevItem.alt_titles)) newItem.alt_titles = prevItem.alt_titles;
                if (Array.isArray(prevItem.cast)) newItem.cast = prevItem.cast;
            }
            if (!Array.isArray(newItem.alt_titles) || !Array.isArray(newItem.cast) || newItem.cast.length === 0) {
                const searchMeta = await fetchTmdbSearchMetadata(itemId, type, title);
                if (searchMeta) {
                    if (searchMeta.original_title) newItem.original_title = searchMeta.original_title;
                    newItem.alt_titles = searchMeta.alt_titles;
                    newItem.cast = searchMeta.cast;
                }
            }

            if (type === "series") {
                if (editingEpisodeRef) {
                    const applied = addEpisodeToDraft();
                    if (!applied) return;
                }
                newItem.seasons = Object.keys(draftSeasonsMap)
                    .map(sNum => ({
                        season_number: Number(sNum),
                        episodes: (draftSeasonsMap[sNum] || [])
                            .slice()
                            .sort((a, b) => Number(a.episode_number) - Number(b.episode_number))
                            .map(ep => {
                                const srvs = Array.isArray(ep.servers) && ep.servers.length
                                    ? ep.servers
                                    : (ep.url ? [{ server: detectServerName(ep.url), name: detectServerName(ep.url), quality: ep.quality || qualityVal || "1080p", format: "MP4", url: ep.url }] : []);
                                return {
                                    episode_number: Number(ep.episode_number),
                                    title: String(ep.title || `Episodio ${ep.episode_number}`).trim(),
                                    duration: ep.duration || "45 min",
                                    subtitle: String(ep.subtitle || "").trim(),
                                    url: (srvs[0] && srvs[0].url) ? srvs[0].url : (ep.url || ""),
                                    servers: srvs
                                };
                            })
                    }))
                    .filter(s => s.season_number > 0)
                    .sort((a, b) => a.season_number - b.season_number);
                const totalEpisodes = newItem.seasons.reduce((acc, s) => acc + s.episodes.length, 0);
                if (!totalEpisodes) return alert("Agrega al menos 1 capítulo a la serie.");
            } else {
                const servers = collectServerInputs(qualityVal);
                if (!servers.length) return alert("Coloca al menos 1 enlace de video.");
                newItem.servers = servers;
            }

            const btnText = document.getElementById("btnSubmitText");
            btnText.textContent = "GUARDANDO EN LA NUBE...";

            if (!Array.isArray(currentDb.items)) currentDb.items = [];
            const existingIndex = currentDb.items.findIndex(i => String(i.id) === String(newItem.id));
            if (existingIndex >= 0) {
                currentDb.items[existingIndex] = newItem;
            } else {
                currentDb.items.unshift(newItem);
            }

            try {
                await fetch("/api/save-item", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(newItem)
                });
            } catch (e) {}

            await pushDatabaseToCloudAndServer({ item: newItem });
            renderAdminList();

            // Refrescar palomita verde en los resultados de búsqueda actuales si están abiertos
            const currentQ = document.getElementById("tmdbQuery").value.trim();
            if (currentQ.length >= 2) searchTmdb(currentQ);

            closeFormEditor();
            resetForm();
        }

        function editCatalogItem(id) {
            const item = (currentDb.items || []).find(i => String(i.id) === String(id));
            if (!item) return;

            document.getElementById("formEditorCard").classList.remove("hidden");
            switchFormMode(item.type || "movie");
            document.getElementById("fId").value = item.id || "";
            document.getElementById("fTitle").value = item.title || "";
            document.getElementById("fYear").value = item.year || "2026";
            document.getElementById("fQuality").value = item.quality || "1080p";
            document.getElementById("fLang").value = item.language || "LATINO";
            document.getElementById("fRating").value = item.rating || "8.5";
            document.getElementById("fGenres").value = (item.genres || []).join(", ");
            document.getElementById("fPoster").value = item.poster || "";
            document.getElementById("fBackdrop").value = item.backdrop || "";
            if (document.getElementById("fLogo")) document.getElementById("fLogo").value = item.logo || "";
            if (typeof syncImagePickerButtons === "function") syncImagePickerButtons();
      if (document.getElementById("fSubtitle")) document.getElementById("fSubtitle").value = item.subtitle || "";
            document.getElementById("fSynopsis").value = item.synopsis || "";
        const _fSub = document.getElementById("fSubtitle");
        if (_fSub) _fSub.value = (item.subtitle || "").trim();
        document.querySelectorAll("[id*=subStatus i],[id*=subtitleStatus i]").forEach(el => el.textContent = "");
            document.getElementById("fFeatured").checked = Boolean(item.featured);

            if (item.type === "series") {
                draftSeasonsMap = {};
                editingEpisodeRef = null;
                setEpisodeComposerMode(false);
                const sortedSeasons = [...(item.seasons || [])].sort(
                    (a, b) => Number(a.season_number || a.season || 1) - Number(b.season_number || b.season || 1)
                );
                sortedSeasons.forEach(s => {
                    const sKey = Number(s.season_number || s.season || 1);
                    draftSeasonsMap[sKey] = [...(s.episodes || [])];
                });
                if (!Object.keys(draftSeasonsMap).length) draftSeasonsMap[1] = [];
                const firstSeason = Number(Object.keys(draftSeasonsMap).sort((a, b) => Number(a) - Number(b))[0]) || 1;
                selectDraftSeason(firstSeason);
            } else {
                resetServersUI(item.servers || []);
            }

            checkIfIdExists(item.id);
            document.getElementById("formEditorCard").scrollIntoView({ behavior: "smooth", block: "start" });
        }

        function resetForm() {
            document.getElementById("fId").value = "";
            document.getElementById("fTitle").value = "";
            document.getElementById("fYear").value = "2026";
            document.getElementById("fQuality").value = "1080p";
            document.getElementById("fLang").value = "LATINO";
            document.getElementById("fRating").value = "8.7";
            document.getElementById("fGenres").value = "";
            document.getElementById("fPoster").value = "";
            document.getElementById("fBackdrop").value = "";
            if (document.getElementById("fLogo")) document.getElementById("fLogo").value = "";
            if (typeof syncImagePickerButtons === "function") syncImagePickerButtons();
            document.getElementById("fSynopsis").value = "";
        const _fSubClr = document.getElementById("fSubtitle");
        if (_fSubClr) _fSubClr.value = "";
        document.querySelectorAll("[id*=subStatus i],[id*=subtitleStatus i]").forEach(el => el.textContent = "");
            document.getElementById("fFeatured").checked = false;
            resetServersUI();
            draftSeasonsMap = { 1: [] };
            activeDraftSeason = 1;
            editingEpisodeRef = null;
            setEpisodeComposerMode(false);
            selectDraftSeason(1);
            checkIfIdExists("");
        }

        async function deleteCurrentFormItem() {
            const id = document.getElementById("fId").value.trim();
            if (!id) return;
            const prevItems = Array.isArray(currentDb.items) ? currentDb.items : [];
            const target = prevItems.find(i => String(i.id) === id);
            currentDb.items = prevItems.filter(i => String(i.id) !== id);
            const saved = await pushDatabaseToCloudAndServer({
                removeItem: { id, type: target ? target.type : undefined, tmdb_id: target ? target.tmdb_id : undefined }
            });
            if (!saved) {
                currentDb.items = prevItems;
                renderAdminList();
                return;
            }
            renderAdminList();
            closeFormEditor();
            resetForm();
        }

        async function loadCatalogAdmin() {
            const ts = Date.now();
            const { owner, repo } = inferGithubRepoFromUrl();
            const ghToken = localStorage.getItem("gh_token");

            const urls = [
                `https://api.github.com/repos/${owner}/${repo}/contents/catalogo.json?t=${ts}`,
                `https://raw.githubusercontent.com/${owner}/${repo}/main/catalogo.json?t=${ts}`,
                `./catalogo.json?t=${ts}`,
                `/api/catalogo.json?t=${ts}`
            ];

            for (const u of urls) {
                try {
                    const headers = {};
                    if (u.includes("api.github.com") && ghToken) {
                        headers["Authorization"] = `token ${ghToken}`;
                    }
                    const r = await fetch(u, { cache: "no-store", headers });
                    if (!r.ok) continue;
                    let data = await r.json();
                    if (data && data.content && data.encoding === "base64") {
                        const decoded = decodeURIComponent(escape(atob(data.content.replace(/\n/g, ""))));
                        data = JSON.parse(decoded);
                    }
                    const items = Array.isArray(data) ? data : (data.items || data.movies || []);
                    if (items.length > 0 || !currentDb.items.length) {
                        currentDb = Array.isArray(data)
                            ? { site_config: { hero_mode: "recent", hero_count: 5 }, items: data }
                            : data;
                        syncLocalCache();
                        if (items.length > 0) break;
                    }
                } catch (e) {}
            }

            if (!currentDb.items || !currentDb.items.length) {
                const cached = localStorage.getItem(STORAGE_KEY);
                if (cached) {
                    try { currentDb = JSON.parse(cached); } catch (e) {}
                }
            }

            loadKeepAliveStateAdmin().finally(() => renderAdminList());
            renderAdminList();
            updateApiKeysStatusUI();
            syncHeroConfigUI();
        }

        let __kaStateMap = null;
        let __kaStatusFilter = "all";
        let __kaHostFilter = "all";
        let __kaLoadingPromise = null;

        async function loadKeepAliveStateAdmin() {
            if (__kaLoadingPromise) return __kaLoadingPromise;
            __kaLoadingPromise = (async () => {
                const { owner } = inferGithubRepoFromUrl();
                const ghToken = (localStorage.getItem("gh_token") || "").trim();
                const ts = Date.now();
                const urls = [
                    `https://api.github.com/repos/${owner}/gatoplay-db/contents/keepalive_state.json?t=${ts}`,
                    `https://raw.githubusercontent.com/${owner}/gatoplay-db/main/keepalive_state.json?t=${ts}`
                ];
                for (const u of urls) {
                    try {
                        const headers = {};
                        if (u.includes("api.github.com")) {
                            headers["Accept"] = "application/vnd.github.raw+json";
                            if (ghToken) headers["Authorization"] = `token ${ghToken}`;
                        }
                        const r = await fetch(u, { cache: "no-store", headers });
                        if (!r.ok) continue;
                        let data = await r.json();
                        if (data && data.content && data.encoding === "base64") {
                            data = JSON.parse(decodeURIComponent(escape(atob(data.content.replace(/\n/g, "")))));
                        }
                        const rawUrls = (data && typeof data === "object" && data.urls && typeof data.urls === "object")
                            ? data.urls
                            : (data && typeof data === "object" ? data : {});
                        const map = {};
                        for (const [k, v] of Object.entries(rawUrls)) {
                            if (String(k).startsWith("http") && v && typeof v === "object") map[String(k)] = v;
                        }
                        __kaStateMap = map;
                        break;
                    } catch (e) {}
                }
            })().finally(() => { __kaLoadingPromise = null; });
            return __kaLoadingPromise;
        }

        function setKaStatusFilter(mode) {
            __kaStatusFilter = String(mode || "all");
            document.querySelectorAll("#kaFilterBar [data-ka-status]").forEach(btn => {
                btn.classList.toggle("is-active", btn.dataset.kaStatus === __kaStatusFilter);
            });
            renderAdminList();
        }
        window.setKaStatusFilter = setKaStatusFilter;

        function toggleKaHostFilter(hostKey) {
            __kaHostFilter = (__kaHostFilter === hostKey) ? "all" : String(hostKey || "all");
            document.querySelectorAll("#kaFilterBar [data-ka-host]").forEach(btn => {
                btn.classList.toggle("is-active", btn.dataset.kaHost === __kaHostFilter);
            });
            renderAdminList();
        }
        window.toggleKaHostFilter = toggleKaHostFilter;

        function _collectItemServerUrls(item) {
            const urls = [];
            const pushSrv = (s) => {
                if (!s) return;
                const u = typeof s === "string" ? s : (s.url || s.link || "");
                if (u && /^https?:\/\//i.test(String(u).trim())) urls.push(String(u).trim());
            };
            (item.servers || []).forEach(pushSrv);
            (item.seasons || []).forEach(sea => {
                (sea.episodes || []).forEach(ep => (ep.servers || []).forEach(pushSrv));
            });
            return urls;
        }

        function _evaluateItemKeepAlive(item) {
            const urls = _collectItemServerUrls(item);
            const defs = [
                { key: "pd", letter: "P", name: "Pixeldrain", re: /pixeldrain\.com/i, managed: true },
                { key: "bc", letter: "B", name: "BurstCloud", re: /burstcloud\./i, managed: false },
                { key: "st", letter: "S", name: "Streamtape", re: /streamtape\./i, managed: true },
                { key: "voe", letter: "V", name: "VOE", re: /voe\./i, managed: true }
            ];
            const nowSec = Date.now() / 1000;
            const hosts = {};
            let anyWarn = false, anyDead = false;

            for (const d of defs) {
                const matched = urls.filter(u => d.re.test(u));
                if (!matched.length) {
                    hosts[d.key] = { present: false, status: "none", letter: d.letter, name: d.name, tip: "" };
                    continue;
                }
                let dead = 0, warn = 0, ok = 0, maxAge = -1;
                if (__kaStateMap) {
                    for (const u of matched) {
                        const rec = __kaStateMap[u];
                        if (!rec) continue;
                        const st = String(rec.last_status || "");
                        if (st === "NOT_FOUND") {
                            dead++;
                            continue;
                        }
                        if (st.startsWith("ERR:")) warn++;
                        const lastOk = Number(rec.last_ok || 0);
                        if (lastOk > 0) {
                            const age = Math.floor((nowSec - lastOk) / 86400);
                            if (age > maxAge) maxAge = age;
                            if (age >= 35) warn++;
                            else ok++;
                        }
                    }
                }
                let status = "idle";
                let tip = `${d.name}: pendiente de revisión`;
                if (dead > 0) {
                    status = "dead";
                    tip = `${d.name}: no disponible (404)`;
                    anyDead = true;
                } else if (warn > 0) {
                    status = "expiring";
                    tip = maxAge >= 35 ? `${d.name}: por caducar (${maxAge}d)` : `${d.name}: requiere atención`;
                    anyWarn = true;
                } else if (ok > 0) {
                    status = "ok";
                    tip = `${d.name}: activo (${maxAge}d)`;
                } else if (!d.managed) {
                    status = "ok";
                    tip = `${d.name}: enlace activo`;
                }
                hosts[d.key] = { present: true, status, letter: d.letter, name: d.name, tip };
            }
            return { hosts, anyWarn, anyDead };
        }

        function _renderKaDotsHtml(ka) {
            const order = ["pd", "bc", "st", "voe"];
            const clsMap = { ok: "ka-dot-ok", expiring: "ka-dot-warn", dead: "ka-dot-dead", idle: "ka-dot-idle" };
            const dots = order
                .map(k => ka.hosts[k])
                .filter(h => h && h.present)
                .map(h => `<span class="ka-dot ${clsMap[h.status] || 'ka-dot-idle'}" title="${escapeAttr(h.tip)}">${h.letter}</span>`)
                .join("");
            return dots ? `<span class="ka-dots-wrap">${dots}</span>` : "";
        }

        function renderAdminList() {
            const allItems = currentDb.items || [];
            document.getElementById("catalogCount").textContent = allItems.length;

            const normCms = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
            const filterQ = normCms(document.getElementById("savedCatalogSearch").value || "");

            const evaluated = allItems.map(item => ({ item, ka: _evaluateItemKeepAlive(item) }));
            const summaryEl = document.getElementById("kaCatalogSummary");
            if (summaryEl) {
                if (__kaStateMap) {
                    const cExp = evaluated.filter(x => x.ka.anyWarn).length;
                    const cDead = evaluated.filter(x => x.ka.anyDead).length;
                    const cPd = evaluated.filter(x => x.ka.hosts.pd.present).length;
                    const cBc = evaluated.filter(x => x.ka.hosts.bc.present).length;
                    summaryEl.textContent = `Por caducar: ${cExp} · Caducados: ${cDead} · Pixel: ${cPd} · Burst: ${cBc}`;
                } else {
                    summaryEl.textContent = "";
                }
            }

            const filtered = evaluated.filter(({ item, ka }) => {
                if (__kaHostFilter !== "all") {
                    const h = ka.hosts[__kaHostFilter];
                    if (!h || !h.present) return false;
                    if (__kaStatusFilter === "expiring" && h.status !== "expiring") return false;
                    if (__kaStatusFilter === "dead" && h.status !== "dead") return false;
                } else {
                    if (__kaStatusFilter === "expiring" && !ka.anyWarn) return false;
                    if (__kaStatusFilter === "dead" && !ka.anyDead) return false;
                }
                if (!filterQ) return true;
                const haystack = [
                    item.title, item.original_title, item.year,
                    ...(Array.isArray(item.alt_titles) ? item.alt_titles : []),
                    ...(Array.isArray(item.cast) ? item.cast : [])
                ].map(normCms).join(" ");
                return haystack.includes(filterQ);
            });

            const box = document.getElementById("adminCatalogList");
            if (!filtered.length) {
                box.innerHTML = `<p style="font-size:12.5px; color:var(--text-dim); text-align:center; padding:14px 0;">${filterQ || __kaStatusFilter !== "all" || __kaHostFilter !== "all" ? 'No coinciden títulos con el filtro actual.' : 'Tu catálogo está vacío. Busca una película arriba para empezar.'}</p>`;
                return;
            }

            box.innerHTML = filtered.map(({ item, ka }) => {
                const linksCount = item.type === "series"
                    ? `${(item.seasons || []).length} temp.`
                    : `${(item.servers || []).length} enlaces`;
                const isHidden = Boolean(item.hidden);
                const createdBy = item.createdBy || "GatoPlay";
                const updatedBy = item.updatedBy || createdBy;
                const updatedAt = formatGatoDate(item.updatedAt);
                const key = String(item.id || item.title);
                if (!window.__gatoItemHashes[key]) {
                    const clone = Object.assign({}, item);
                    delete clone.updatedAt; delete clone.updatedBy;
                    window.__gatoItemHashes[key] = JSON.stringify(clone);
                }
                return `
                    <div class="saved-item-row ${isHidden ? 'is-hidden-item' : ''}">
                        <div class="saved-item-left">
                            <img src="${escapeAttr(item.poster || '')}" class="saved-item-thumb" alt="" loading="lazy">
                            <div class="ep-meta">
                                <div class="gato-card-head">
                                    <h4>${escapeAttr(item.title)}</h4>
                                    <span class="gato-status-pill ${isHidden ? 'gato-status-hid' : 'gato-status-vis'}">${isHidden ? '● Oculta' : '● Visible'}</span>
                                </div>
                                <div class="ka-meta-row">
                                    <span class="ka-meta-text">${escapeAttr(item.year || '2026')} • ${linksCount}</span>
                                    ${_renderKaDotsHtml(ka)}
                                </div>
                                <div class="gato-audit-grid">
                                    <div class="gato-audit-line"><span>Subida por:</span> ${renderAdminBadge(createdBy)}</div>
                                    <div class="gato-audit-line"><span>Última act:</span> <b style="color:#CBD5E1;">${updatedAt}</b> <span>•</span> ${renderAdminBadge(updatedBy)}</div>
                                </div>
                            </div>
                        </div>
                        <div class="action-pair">
                            <button type="button" class="btn-card-act btn-card-edit" onclick="editCatalogItem('${escapeAttr(item.id)}')">${SVG_EDIT} Editar</button>
                            <button type="button" class="btn-card-act ${isHidden ? 'btn-card-show' : 'btn-card-hide'}" onclick="toggleHideCatalogItem('${escapeAttr(item.id)}')">
                                ${isHidden ? SVG_EYE_ON + ' Mostrar en App' : SVG_EYE_OFF + ' Ocultar en App'}
                            </button>
                        </div>
                    </div>
                `;
            }).join("");
        }

        async function toggleHideCatalogItem(id) {
            const target = (currentDb.items || []).find(i => String(i.id) === String(id));
            if (!target) return;
            const prevHidden = Boolean(target.hidden);
            const willShow = prevHidden;
            const ok = await showGatoConfirm({
                title: willShow ? "Mostrar en la app" : "Ocultar en la app",
                desc: willShow
                    ? `¿Volver a mostrar <b>${escapeAttr(target.title)}</b> en Gato Play? Aparecerá al instante para todos los usuarios.`
                    : `¿Ocultar <b>${escapeAttr(target.title)}</b> de Gato Play? Dejará de verse en la app, pero seguirá guardada aquí.`,
                confirmText: willShow ? "Sí, mostrar" : "Sí, ocultar",
                isShow: willShow
            });
            if (!ok) return;
            target.hidden = !prevHidden;
            target.updatedBy = getGatoAdminName();
            target.updatedAt = new Date().toISOString();
            const saved = await pushDatabaseToCloudAndServer({
                item: { id: target.id, type: target.type, tmdb_id: target.tmdb_id, hidden: target.hidden, updatedBy: target.updatedBy, updatedAt: target.updatedAt }
            });
            if (!saved) {
                target.hidden = prevHidden;
            }
            renderAdminList();
        }
        window.deleteCatalogItem = toggleHideCatalogItem;
            const currentQ = document.getElementById("tmdbQuery").value.trim();
            if (currentQ.length >= 2) searchTmdb(currentQ);

        async function fetchTmdbTopIdsForYear(yearStr) {
  const apiKey = (localStorage.getItem("tmdb_api_key") || DEFAULT_TMDB_KEY || "").trim();
  if (!apiKey) return [];
  const targetYear = yearStr === "current" ? String(new Date().getFullYear()) : String(yearStr);
  const urls = [
    `https://api.themoviedb.org/3/discover/movie?api_key=${encodeURIComponent(apiKey)}&language=es-MX&sort_by=popularity.desc&primary_release_year=${encodeURIComponent(targetYear)}&page=1`,
    `https://api.themoviedb.org/3/discover/movie?api_key=${encodeURIComponent(apiKey)}&language=es-MX&sort_by=popularity.desc&primary_release_year=${encodeURIComponent(targetYear)}&page=2`,
    `https://api.themoviedb.org/3/discover/movie?api_key=${encodeURIComponent(apiKey)}&language=es-MX&sort_by=popularity.desc&primary_release_year=${encodeURIComponent(targetYear)}&page=3`,
    `https://api.themoviedb.org/3/discover/movie?api_key=${encodeURIComponent(apiKey)}&language=es-MX&sort_by=popularity.desc&primary_release_year=${encodeURIComponent(targetYear)}&page=4`,
    `https://api.themoviedb.org/3/discover/movie?api_key=${encodeURIComponent(apiKey)}&language=es-MX&sort_by=popularity.desc&primary_release_year=${encodeURIComponent(targetYear)}&page=5`,
    `https://api.themoviedb.org/3/discover/tv?api_key=${encodeURIComponent(apiKey)}&language=es-MX&sort_by=popularity.desc&first_air_date_year=${encodeURIComponent(targetYear)}&page=1`,
    `https://api.themoviedb.org/3/discover/tv?api_key=${encodeURIComponent(apiKey)}&language=es-MX&sort_by=popularity.desc&first_air_date_year=${encodeURIComponent(targetYear)}&page=2`,
    `https://api.themoviedb.org/3/discover/tv?api_key=${encodeURIComponent(apiKey)}&language=es-MX&sort_by=popularity.desc&first_air_date_year=${encodeURIComponent(targetYear)}&page=3`
  ];
  const combined = [];
  const responses = await Promise.allSettled(urls.map(u => fetch(u).then(r => r.ok ? r.json() : null)));
  responses.forEach(res => {
    if (res.status === "fulfilled" && res.value && Array.isArray(res.value.results)) {
      res.value.results.forEach(item => {
        if (item && item.id) {
          combined.push({ id: "tmdb_" + item.id, pop: Number(item.popularity || 0) });
        }
      });
    }
  });
  combined.sort((a, b) => b.pop - a.pop);
  const seen = new Set();
  const ranked = [];
  combined.forEach(x => {
    if (!seen.has(x.id)) {
      seen.add(x.id);
      ranked.push(x.id);
    }
  });
  return ranked;
}

        async function saveHeroConfig() {
  const btn = document.getElementById("btnSaveHeroCfg");
  const fb = document.getElementById("heroSaveFeedback");
  const hero_mode = document.getElementById("cfgHeroMode").value;
  const hero_count = Number(document.getElementById("cfgHeroCount").value || 5);
  const yrEl = document.getElementById("cfgHeroYear");
  const hero_year = yrEl ? yrEl.value : "current";
  const tmEl = document.getElementById("cfgHeroTimer");
  const hero_timer = tmEl ? Number(tmEl.value) : 5000;

  if (btn) btn.disabled = true;

  const siteCfgPatch = { hero_mode, hero_count, hero_year, hero_timer };
  let tmdbMatchMsg = "";

  if (hero_mode === "tmdb_top") {
    const resolvedYear = hero_year === "current" ? String(new Date().getFullYear()) : hero_year;
    if (fb) { fb.style.color = "#38BDF8"; fb.textContent = `Cruzando más destacados de TMDB (${resolvedYear}) con tu catálogo...`; }
    try {
      const tmdbRanked = await fetchTmdbTopIdsForYear(hero_year);
      const catalogKeys = new Set();
      (currentDb.items || []).forEach(it => {
        if (it.hidden) return;
        catalogKeys.add(String(it.id));
        const m = String(it.tmdb_id || it.id || "").match(/(\d+)$/);
        if (m) catalogKeys.add("tmdb_" + m[1]);
      });
      const matched = tmdbRanked.filter(id => catalogKeys.has(id));
      siteCfgPatch.hero_tmdb_ids = matched;
      siteCfgPatch.hero_tmdb_year = resolvedYear;
      tmdbMatchMsg = ` (${matched.length} títulos disponibles en tu app para ${resolvedYear})`;
    } catch (_) {
      siteCfgPatch.hero_tmdb_ids = [];
    }
  }

  if (fb) { fb.style.color = "#38BDF8"; fb.textContent = "Guardando configuración en la nube..."; }
  currentDb.site_config = Object.assign(currentDb.site_config || {}, siteCfgPatch);
  const ok = await pushDatabaseToCloudAndServer({ siteConfig: siteCfgPatch });

  if (btn) btn.disabled = false;
  if (ok) {
    if (fb) { fb.style.color = "#34D399"; fb.textContent = `✅ Portada guardada en la nube${tmdbMatchMsg}.`; }
  } else {
    if (fb) { fb.style.color = "#F87171"; fb.textContent = "❌ No se pudo guardar. Intenta de nuevo."; }
  }
}

        function copyLiveApiUrl() {
            const url = document.getElementById("liveApkUrlField").value;
            navigator.clipboard.writeText(url);
            document.getElementById("copyFeedback").textContent = "URL copiada al portapapeles";
        }

        function copyRawJsonForApk() {
            navigator.clipboard.writeText(JSON.stringify(currentDb, null, 2));
            document.getElementById("copyFeedback").textContent = "JSON completo copiado";
        }

        function downloadJsonFile() {
            const blob = new Blob([JSON.stringify(currentDb, null, 2)], { type: "application/json" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = "catalogo.json";
            a.click();
        }

        function escapeAttr(str) {
            return String(str || "").replace(/[&<>"']/g, s => ({
                "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
            }[s]));
        }

window.__lastTmdbId = "";

function getTmdbKeyForSubs() {
  try {
    if (typeof TMDB_API_KEY !== "undefined" && TMDB_API_KEY) return TMDB_API_KEY;
    if (typeof TMDB_KEY !== "undefined" && TMDB_KEY) return TMDB_KEY;
    const inp = document.querySelector('#apiKeysModal input[id*="tmdb" i], #apiKeysModal input[placeholder*="TMDB" i], #apiKeysModal input');
    if (inp && /^[a-f0-9]{32}$/i.test(inp.value.trim())) return inp.value.trim();
    for (let i = 0; i < localStorage.length; i++) {
      const val = (localStorage.getItem(localStorage.key(i)) || "").trim();
      if (/^[a-f0-9]{32}$/i.test(val)) return val;
    }
  } catch (e) {}
  return "";
}

async function fetchImdbFromTmdb(tmdbNumId, mediaType, tmdbKey) {
  const endpoint = mediaType === "tv" ? "tv" : "movie";
  const r = await fetch("https://api.themoviedb.org/3/" + endpoint + "/" + encodeURIComponent(tmdbNumId) + "/external_ids?api_key=" + encodeURIComponent(tmdbKey));
  if (!r.ok) return "";
  const data = await r.json();
  return (data && data.imdb_id) ? data.imdb_id : "";
}

async function buscarSubtituloWyzie(tmdbId) {
  const input = document.getElementById("fSubtitle");
  const msg = document.getElementById("subStatusMsg");
  if (!input || !msg) return;

  const tmdbKey = getTmdbKeyForSubs();
  if (!tmdbKey) {
    msg.textContent = "Falta la clave API de TMDB en Configurar Claves API.";
    return;
  }

  msg.textContent = "Buscando subtítulos en español (OpenSubtitles)...";
  try {
    let rawId = String(tmdbId || window.__lastTmdbId || "").trim();
    let imdbId = rawId.startsWith("tt") ? rawId : "";
    let mediaType = "movie";

    const numMatch = rawId.match(/\d+/);
    const numId = (numMatch && numMatch[0].length <= 9) ? numMatch[0] : "";

    if (!imdbId && numId) {
      imdbId = await fetchImdbFromTmdb(numId, "movie", tmdbKey);
      if (imdbId) {
        mediaType = "movie";
      } else {
        imdbId = await fetchImdbFromTmdb(numId, "tv", tmdbKey);
        if (imdbId) mediaType = "series";
      }
    }

    if (!imdbId) {
      const titleEl = document.getElementById("fTitle") || document.querySelector('input[placeholder*="Título" i]');
      const title = titleEl ? titleEl.value.trim() : "";
      if (title) {
        const sRes = await fetch("https://api.themoviedb.org/3/search/multi?api_key=" + encodeURIComponent(tmdbKey) + "&language=es-MX&query=" + encodeURIComponent(title));
        if (sRes.ok) {
          const sData = await sRes.json();
          const hit = (sData.results || []).find(x => x.media_type === "movie" || x.media_type === "tv");
          if (hit && hit.id) {
            mediaType = hit.media_type === "tv" ? "series" : "movie";
            imdbId = await fetchImdbFromTmdb(hit.id, hit.media_type, tmdbKey);
          }
        }
      }
    }

    if (!imdbId) {
      msg.textContent = "No se encontró IMDb ID para este título. Puedes pegar el subtítulo manual.";
      return;
    }

    const osEndpoint = mediaType === "series"
      ? "https://opensubtitles-v3.strem.io/subtitles/series/" + encodeURIComponent(imdbId) + ":1:1.json"
      : "https://opensubtitles-v3.strem.io/subtitles/movie/" + encodeURIComponent(imdbId) + ".json";

    const subRes = await fetch(osEndpoint);
    if (!subRes.ok) throw new Error("HTTP " + subRes.status);
    const subData = await subRes.json();
    const list = (subData && Array.isArray(subData.subtitles)) ? subData.subtitles : [];

    const esSubs = list.filter(s => {
      const l = (s.lang || "").toLowerCase();
      return l === "spa" || l === "es" || l.startsWith("es-") || l.includes("spanish");
    });

    if (esSubs.length > 0 && esSubs[0].url) {
      input.value = esSubs[0].url;
      msg.textContent = "✅ Subtítulo encontrado (" + imdbId + " • Español)";
    } else {
      msg.textContent = "No hay subtítulos en español en OpenSubtitles para " + imdbId + ".";
    }
  } catch (e) {
    msg.textContent = "Error al buscar subtítulos (" + e.message + ").";
  }
}

function editarCapituloDraft(sNum, eNum) {
    try {
        const targetS = ensureDraftSeason(sNum);
        const list = draftSeasonsMap[targetS] || [];
        const ep = list.find(x => Number(x.episode_number) === Number(eNum));
        if (!ep) return;

        activeDraftSeason = targetS;
        syncSeasonSelectorOptions(targetS);
        document.getElementById("epSeasonNum").value = String(targetS);
        document.getElementById("epNum").value = Number(ep.episode_number) || 1;
        document.getElementById("epTitle").value = ep.title || "";
        document.getElementById("epSubtitleUrl").value = ep.subtitle || "";

        const container = document.getElementById("epDynamicServersContainer");
        if (container) {
            container.innerHTML = "";
            let rows = Array.isArray(ep.servers) ? ep.servers.map(s => ({
                server: s.server || s.name || detectServerName(s.url),
                quality: s.quality || "1080p",
                url: s.url || ""
            })) : [];
            if (!rows.length) {
                const legacyUrls = [];
                if (ep.url) legacyUrls.push(ep.url);
                const backups = Array.isArray(ep.backup_urls)
                    ? ep.backup_urls
                    : (ep.backup_urls ? String(ep.backup_urls).split(/[\s,]+/) : []);
                backups.filter(Boolean).forEach(u => legacyUrls.push(u));
                rows = legacyUrls.map(u => ({ server: detectServerName(u), quality: ep.quality || "1080p", url: u }));
            }
            if (!rows.length) rows = [{ server: "VOE", quality: "1080p", url: "" }];
            rows.forEach(s => addEpServerInputRow(s.server, s.url, s.quality));
        }

        editingEpisodeRef = { season: Number(sNum), episode: Number(eNum) };
        setEpisodeComposerMode(true, sNum, eNum);

        const epSection = document.getElementById("adminSeriesEpisodes");
        if (epSection) epSection.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (e) {
        alert("Error cargando capítulo: " + e.message);
    }
}


// === UX CONTEXTUAL SERIES VS PELICULAS ===
function syncSubtitleBoxByType() {
    const movieSubBox = document.getElementById("movieSubtitleBox");
    if (!movieSubBox) return;

    const typeEl = document.getElementById("fType") || document.querySelector('select[name="type"]');
    const epInput = document.getElementById("epSeasonNum");

    let isSeries = false;
    if (typeEl && String(typeEl.value).toLowerCase() === "series") {
        isSeries = true;
    } else if (epInput && epInput.offsetParent !== null) {
        isSeries = true;
    }

    movieSubBox.style.display = isSeries ? "none" : "block";
}

function setEpisodeComposerMode(isEditing, sNum, eNum) {
    const btn = document.getElementById("btnAddEpDraft");
    const lbl = document.getElementById("epSubmitLabel");
    const cancelBtn = document.getElementById("btnCancelEpEdit");
    if (!btn || !lbl) return;

    if (isEditing) {
        lbl.textContent = `Guardar cambios (T${sNum} • Cap ${eNum})`;
        btn.style.background = "#0E5A6F";
        btn.style.borderColor = "#14748E";
        btn.style.color = "#FFFFFF";
        if (cancelBtn) cancelBtn.classList.remove("hidden");
    } else {
        lbl.textContent = "Añadir Capítulo";
        btn.style.background = "";
        btn.style.borderColor = "";
        btn.style.color = "";
        if (cancelBtn) cancelBtn.classList.add("hidden");
    }
}

function cancelEpisodeEdit() {
    editingEpisodeRef = null;
    setEpisodeComposerMode(false);
    syncSeasonSelectorOptions(activeDraftSeason);
    const epNumEl = document.getElementById("epNum");
    if (epNumEl) epNumEl.value = getNextEpisodeNumber(activeDraftSeason);
    const epTitleEl = document.getElementById("epTitle");
    if (epTitleEl) epTitleEl.value = "";
    const epSubEl = document.getElementById("epSubtitleUrl");
    if (epSubEl) epSubEl.value = "";
    const epBox = document.getElementById("epDynamicServersContainer");
    if (epBox) {
        epBox.innerHTML = "";
        addEpServerInputRow("VOE", "", "1080p");
    }
}

(function initSeriesUxHooks() {
    const bindObservers = () => {
        syncSubtitleBoxByType();
        const typeEl = document.getElementById("fType") || document.querySelector('select[name="type"]');
        if (typeEl) {
            typeEl.addEventListener("change", () => {
                editingEpisodeRef = null;
                setEpisodeComposerMode(false);
                syncSubtitleBoxByType();
            });
        }
        const epInput = document.getElementById("epSeasonNum");
        const seriesSection = epInput ? epInput.closest("[id]") || epInput.parentElement?.parentElement : null;
        if (seriesSection && typeof MutationObserver !== "undefined") {
            new MutationObserver(syncSubtitleBoxByType).observe(seriesSection, {
                attributes: true,
                attributeFilter: ["class", "style"]
            });
        }
        // Respaldo al abrir cualquier título existente en modo edición
        document.addEventListener("click", () => setTimeout(syncSubtitleBoxByType, 60));
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", bindObservers);
    } else {
        bindObservers();
    }
})();


// === GATO CMS UX PRO: CONFIRMACION Y BARRA FLOTANTE ===
function openDeleteConfirmModal() {
    const title = (document.getElementById("fTitle")?.value || "").trim() || "este título";
    const nameEl = document.getElementById("delModalItemName");
    if (nameEl) nameEl.textContent = `"${title}"`;
    document.getElementById("deleteConfirmModal")?.classList.add("open");
}

function closeDeleteConfirmModal() {
    document.getElementById("deleteConfirmModal")?.classList.remove("open");
}

function confirmDeleteCurrentTitle() {
    closeDeleteConfirmModal();
    if (typeof deleteCurrentFormItem === "function") {
        deleteCurrentFormItem();
    }
}

function updateEditingStickyBar() {
    if (typeof syncImagePickerButtons === "function") syncImagePickerButtons();
    const bar = document.getElementById("editingStickyBar");
    const titleInput = document.getElementById("fTitle");
    const posterInput = document.getElementById("fPoster");
    if (!bar || !titleInput) return;

    const titleVal = (titleInput.value || "").trim();
    const posterVal = (posterInput?.value || "").trim();
    const formVisible = titleInput.offsetParent !== null;

    if (!formVisible || !titleVal || window.scrollY < 220) {
        bar.classList.remove("visible");
        return;
    }

    const titleEl = document.getElementById("editingStickyTitle");
    const posterEl = document.getElementById("editingStickyPoster");
    if (titleEl) titleEl.textContent = titleVal;
    if (posterEl) {
        if (posterVal) {
            posterEl.src = posterVal;
            posterEl.style.display = "block";
        } else {
            posterEl.style.display = "none";
        }
    }
    bar.classList.add("visible");
}

window.addEventListener("scroll", updateEditingStickyBar, { passive: true });
document.addEventListener("input", (e) => {
    if (e.target && (e.target.id === "fTitle" || e.target.id === "fPoster")) {
        updateEditingStickyBar();
    }
});
document.getElementById("deleteConfirmModal")?.addEventListener("click", (e) => {
    if (e.target.id === "deleteConfirmModal") closeDeleteConfirmModal();
});




// === GATO CMS: BUSCADOR MODAL DE SUBTITULOS + NOMBRE VERIFICADO ===
function _getCmsTmdbKey() {
    if (window.TMDB_API_KEY) return window.TMDB_API_KEY;
    const inputs = ["cfgTmdbKey", "tmdbApiKey", "fTmdbKey"];
    for (const id of inputs) {
        const v = document.getElementById(id)?.value?.trim();
        if (v) return v;
    }
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (k.toLowerCase().includes("tmdb")) {
            const v = (localStorage.getItem(k) || "").trim();
            if (v && v.length >= 16 && !v.includes(" ")) return v;
        }
    }
    return "";
}

function setSubVerifiedLabel(movieName, yearStr, extra) {
    const el = document.getElementById("subVerifiedMeta");
    if (!el) return;
    if (!movieName) {
        el.classList.remove("visible");
        el.innerHTML = "";
        return;
    }
    const yr = yearStr ? ` (${yearStr})` : "";
    const info = extra ? ` • ${extra}` : "";
    el.innerHTML = `<span>✓</span><span>Subtítulo de: <strong style="color:#f1f5f9;">${movieName}${yr}</strong>${info}</span>`;
    el.classList.add("visible");
}

function openSubSearchModal() {
    const modal = document.getElementById("subSearchModal");
    const qInput = document.getElementById("subModalQuery");
    const curTitle = (document.getElementById("fTitle")?.value || "").trim();
    if (qInput) qInput.value = curTitle;
    if (modal) modal.classList.add("open");
    if (curTitle) runSubModalTmdbSearch();
}

function closeSubSearchModal() {
    document.getElementById("subSearchModal")?.classList.remove("open");
}

async function runSubModalTmdbSearch() {
    const q = (document.getElementById("subModalQuery")?.value || "").trim();
    const st = document.getElementById("subModalStatus");
    const box = document.getElementById("subModalResults");
    if (!q || !box) return;

    const apiKey = _getCmsTmdbKey();
    if (!apiKey) {
        if (st) st.textContent = "Configura tu clave API de TMDB primero.";
        return;
    }
    if (st) st.textContent = "Buscando película en TMDB...";
    box.innerHTML = "";

    try {
        const r = await fetch(`https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(apiKey)}&language=es-MX&query=${encodeURIComponent(q)}`);
        const data = await r.json();
        const list = (data.results || []).slice(0, 8);
        if (!list.length) {
            if (st) st.textContent = "No se encontraron películas con ese nombre.";
            return;
        }
        if (st) st.textContent = "Toca la película correcta para ver sus subtítulos en español:";
        box.innerHTML = list.map(m => {
            const yr = (m.release_date || "").slice(0, 4);
            const poster = m.poster_path ? `https://image.tmdb.org/t/p/w92${m.poster_path}` : "";
            const safeTitle = String(m.title || m.original_title || "").replace(/'/g, "\'").replace(/"/g, "&quot;");
            return `<div class="sub-result-row" onclick="loadOpenSubtitlesForMovie(${m.id}, '${safeTitle}', '${yr}')">
                ${poster ? `<img class="sub-result-poster" src="${poster}">` : `<div class="sub-result-poster"></div>`}
                <div class="sub-result-info">
                    <div class="sub-result-title">${m.title || m.original_title}</div>
                    <div class="sub-result-sub">${yr || "Sin año"} • ${m.original_title || ""}</div>
                </div>
                <span class="sub-pick-btn">Ver subs</span>
            </div>`;
        }).join("");
    } catch (e) {
        if (st) st.textContent = "Error buscando en TMDB: " + e.message;
    }
}

async function loadOpenSubtitlesForMovie(tmdbId, title, year) {
    const st = document.getElementById("subModalStatus");
    const box = document.getElementById("subModalResults");
    const apiKey = _getCmsTmdbKey();
    if (st) st.textContent = `Buscando subtítulos en español para "${title}"...`;
    if (box) box.innerHTML = "";

    try {
        const extRes = await fetch(`https://api.themoviedb.org/3/movie/${tmdbId}/external_ids?api_key=${encodeURIComponent(apiKey)}`);
        const ext = await extRes.json();
        const imdbId = ext.imdb_id;
        if (!imdbId) {
            if (st) st.textContent = `No se encontró IMDb ID para "${title}".`;
            return;
        }

        const subRes = await fetch(`https://opensubtitles-v3.strem.io/subtitles/movie/${imdbId}.json`);
        const subData = await subRes.json();
        const esSubs = (subData.subtitles || []).filter(s => {
            const lang = String(s.lang || "").toLowerCase();
            return lang === "spa" || lang === "es" || lang.startsWith("es-") || lang.includes("span");
        }).slice(0, 12);

        if (!esSubs.length) {
            if (st) st.textContent = `No hay subtítulos en español disponibles para "${title}" (${imdbId}).`;
            return;
        }

        if (st) st.textContent = `${esSubs.length} subtítulos encontrados para "${title}" (${year || imdbId}):`;
        const safeTitle = String(title).replace(/'/g, "\'").replace(/"/g, "&quot;");
        box.innerHTML = esSubs.map((s, idx) => {
            const safeUrl = String(s.url || "").replace(/'/g, "\'");
            return `<div class="sub-result-row">
                <div class="sub-result-info">
                    <div class="sub-result-title">Opción ${idx + 1} • Español (${s.lang || "spa"})</div>
                    <div class="sub-result-sub">${title}${year ? " (" + year + ")" : ""} • ${imdbId}</div>
                </div>
                <button type="button" class="sub-pick-btn" onclick="applyPickedSubtitle('${safeUrl}', '${safeTitle}', '${year}', '${imdbId}')">Usar</button>
            </div>`;
        }).join("");
    } catch (e) {
        if (st) st.textContent = "Error consultando OpenSubtitles: " + e.message;
    }
}

function applyPickedSubtitle(url, title, year, imdbId) {
    const input = document.getElementById("fSubtitle");
    if (input) input.value = url;
    setSubVerifiedLabel(title, year, imdbId);
    closeSubSearchModal();
}

(function syncSubLabelOnEdit() {
    const refresh = () => {
        const subVal = (document.getElementById("fSubtitle")?.value || "").trim();
        const titleVal = (document.getElementById("fTitle")?.value || "").trim();
        const yearVal = (document.getElementById("fYear")?.value || "").trim();
        const labelEl = document.getElementById("subVerifiedMeta");
        if (!subVal) {
            setSubVerifiedLabel("");
        } else if (titleVal && labelEl && !labelEl.classList.contains("visible")) {
            setSubVerifiedLabel(titleVal, yearVal, "Enlace asignado");
        }
    };
    document.addEventListener("click", () => setTimeout(refresh, 120));
    document.getElementById("fSubtitle")?.addEventListener("input", refresh);
    document.getElementById("subSearchModal")?.addEventListener("click", (e) => {
        if (e.target.id === "subSearchModal") closeSubSearchModal();
    });
})();

const CMS_REPORT_API = "https://script.google.com/macros/s/AKfycbwsldvsEVvjuCRDz03zKyvUVlshY-6x-nBtRkX9Md0rzK7vRAz2kvqIgK0E3aIQAIvG/exec";
let __cmsReports = [];

function openCmsNotifModal() {
    const m = document.getElementById("cmsNotifModal");
    if (m) m.style.display = "flex";
    loadCmsReports(true);
}
function closeCmsNotifModal() {
    const m = document.getElementById("cmsNotifModal");
    if (m) m.style.display = "none";
}

async function loadCmsReports(renderList) {
    try {
        const res = await fetch(CMS_REPORT_API + "?action=list&t=" + Date.now());
        const data = await res.json();
        __cmsReports = Array.isArray(data.reports) ? data.reports : [];
        const badge = document.getElementById("cmsNotifBadge");
        if (badge) {
            badge.textContent = __cmsReports.length;
            badge.style.display = __cmsReports.length > 0 ? "inline-block" : "none";
        }
        if (renderList) renderCmsReportsList();
    } catch (e) {
        if (renderList) {
            const box = document.getElementById("cmsNotifList");
            if (box) box.innerHTML = '<p style="color:#f87171; font-size:13px;">Error al cargar reportes.</p>';
        }
    }
}

function renderCmsReportsList() {
    const box = document.getElementById("cmsNotifList");
    if (!box) return;
    if (!__cmsReports.length) {
        box.innerHTML = '<p style="color:#94A3B8; font-size:13px; text-align:center; padding:18px 0;">No hay reportes pendientes.</p>';
        return;
    }
    box.innerHTML = __cmsReports.map(r => {
        const dt = r.date ? new Date(r.date).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" }) : "";
        const safeId = String(r.itemId || "").replace(/'/g, "\\'");
        const safeTitle = String(r.title || "").replace(/'/g, "\\'");
        const safeRepId = String(r.id || "").replace(/'/g, "\\'");
        const noteStr = String(r.note || "");
        const isSync = r.type === "sync" || noteStr.startsWith("SYNC_OFFSET:");
        let syncVal = 0;
        if (isSync) {
            const m = noteStr.match(/SYNC_OFFSET:([+-]?\d+(?:\.\d+)?)/);
            if (m) syncVal = parseFloat(m[1]);
        }
        const primaryBtn = isSync
            ? `<button type="button" onclick="applyCmsSyncReport('${safeRepId}', '${safeId}', '${safeTitle}', ${syncVal}, this)" style="flex:1; background:#0E7490; color:#fff; border:none; border-radius:8px; padding:8px; font-size:12px; font-weight:700; cursor:pointer;">&#128190; Guardar Sync (${syncVal >= 0 ? "+" : ""}${syncVal}s)</button>`
            : `<button type="button" onclick="fixReportedItem('${safeId}', '${safeTitle}')" style="flex:1; background:#14748E; color:#fff; border:none; border-radius:8px; padding:8px; font-size:12px; font-weight:700; cursor:pointer;">&#128295; Arreglar</button>`;
        const noteHtml = (!isSync && noteStr)
            ? `<div style="font-size:12px; color:#CBD5E1; margin-bottom:8px;">Nota: ${noteStr}</div>`
            : "";
        return `<div style="background:#0A0B0E; border:1px solid #232730; border-radius:12px; padding:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                <strong style="font-size:14px; color:#F8FAFC;">${r.title || "Sin título"}</strong>
                <span style="font-size:10px; color:#94A3B8;">${dt}</span>
            </div>
            <div style="font-size:12.5px; color:#38BDF8; font-weight:600; margin-bottom:4px;">${r.reason || ""}</div>
            ${noteHtml}
            <div style="display:flex; gap:8px; margin-top:8px;">
                ${primaryBtn}
                <button type="button" onclick="resolveCmsReport('${safeRepId}')" style="background:#1A1E26; color:#4ADE80; border:1px solid #232730; border-radius:8px; padding:8px 12px; font-size:12px; font-weight:700; cursor:pointer;">&#10003; Listo</button>
            </div>
        </div>`;
    }).join("");
}

function findCatalogItemForReport(itemId, title) {
    const items = (typeof currentDb !== "undefined" && Array.isArray(currentDb.items))
        ? currentDb.items
        : (typeof catalog !== "undefined" && Array.isArray(catalog) ? catalog : []);
    const cleanTitle = String(title || "").trim().toLowerCase();
    return items.find(i => itemId && String(i.id) === String(itemId))
        || items.find(i => String(i.title || "").trim().toLowerCase() === cleanTitle)
        || items.find(i => cleanTitle && cleanTitle.startsWith(String(i.title || "").trim().toLowerCase()));
}

async function applyCmsSyncReport(repId, itemId, title, offsetVal, btn) {
    const found = findCatalogItemForReport(itemId, title);
    if (!found) {
        alert("No se encontró '" + title + "' en el catálogo cargado.");
        return;
    }
    const origText = btn ? btn.innerHTML : "";
    if (btn) { btn.disabled = true; btn.textContent = "Guardando en GitHub..."; }
    try {
        found.subtitleOffset = Number(offsetVal);
        await pushDatabaseToCloudAndServer({
            item: { id: found.id, type: found.type, tmdb_id: found.tmdb_id, subtitleOffset: found.subtitleOffset, updatedBy: getGatoAdminName(), updatedAt: new Date().toISOString() }
        });
        if (typeof renderAdminList === "function") {
            renderAdminList();
        }
        await resolveCmsReport(repId);
    } catch (e) {
        if (btn) { btn.disabled = false; btn.innerHTML = origText; }
        alert("Error al guardar la sincronización en GitHub.");
    }
}

function fixReportedItem(itemId, title) {
    closeCmsNotifModal();
    const found = findCatalogItemForReport(itemId, title);
    const targetId = found ? found.id : itemId;
    if (typeof editCatalogItem === "function" && targetId) {
        editCatalogItem(targetId);
        window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
        alert("No se encontró el título en el catálogo cargado. Asegúrate de tener el catálogo sincronizado.");
    }
}

async function resolveCmsReport(repId) {
    try {
        await fetch(CMS_REPORT_API + "?action=delete&id=" + encodeURIComponent(repId));
        __cmsReports = __cmsReports.filter(r => String(r.id) !== String(repId));
        const badge = document.getElementById("cmsNotifBadge");
        if (badge) {
            badge.textContent = __cmsReports.length;
            badge.style.display = __cmsReports.length > 0 ? "inline-block" : "none";
        }
        renderCmsReportsList();
    } catch (e) {
        alert("No se pudo marcar como resuelto.");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => loadCmsReports(false), 1200);
});

// --- COPIAR ID ÚNICO Y AUTOCARGA DESDE TMDB ---
let formIdTmdbTimer = null;

function copyFormId() {
    const inp = document.getElementById("fId");
    const btn = document.getElementById("btnCopyFid");
    const val = (inp?.value || "").trim();
    if (!val) return;
    const done = () => {
        if (!btn) return;
        const prev = btn.innerHTML;
        btn.innerHTML = "✓";
        setTimeout(() => { btn.innerHTML = prev; }, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(done).catch(() => {
            inp.select(); document.execCommand("copy"); done();
        });
    } else {
        inp.select(); document.execCommand("copy"); done();
    }
}

function onFormIdInput(val) {
    if (typeof checkIfIdExists === "function") checkIfIdExists(val);
    if (formIdTmdbTimer) clearTimeout(formIdTmdbTimer);
    const clean = (val || "").trim();
    const m = clean.match(/^(?:tmdb_)?(\d+)$/i);
    if (!m) return;
    formIdTmdbTimer = setTimeout(() => autoFillFormByTmdbId(m[1]), 500);
}

async function autoFillFormByTmdbId(numId) {
    const key = (localStorage.getItem("tmdb_api_key") || DEFAULT_TMDB_KEY).trim();
    const typeEl = document.getElementById("fType");
    const mode = (typeEl?.value || "movie").toLowerCase();
    const endpoint = mode === "series" ? "tv" : "movie";
    const url = `https://api.themoviedb.org/3/${endpoint}/${numId}?api_key=${encodeURIComponent(key)}&language=es-MX`;

    try {
        const res = await fetch(url);
        if (!res.ok) return;
        const d = await res.json();
        if (!d || !d.id) return;

        const setFirst = (ids, value) => {
            for (const id of ids) {
                const el = document.getElementById(id);
                if (el) { el.value = value; return; }
            }
        };

        const title = d.title || d.name || "";
        const year = (d.release_date || d.first_air_date || "").slice(0, 4);
        const rating = d.vote_average ? Number(d.vote_average).toFixed(1) : "";
        const genres = Array.isArray(d.genres) ? d.genres.map(g => g.name).filter(Boolean).join(", ") : "";
        const poster = d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : "";
        const backdrop = d.backdrop_path ? `https://image.tmdb.org/t/p/w1280${d.backdrop_path}` : "";
        const overview = d.overview || "";

        setFirst(["fId"], "tmdb_" + d.id);
        if (title) setFirst(["fTitle"], title);
        if (year) setFirst(["fYear"], year);
        if (rating) setFirst(["fRating", "fScore", "fVote"], rating);
        if (genres) setFirst(["fGenres", "fGenre"], genres);
        if (poster) setFirst(["fPoster", "fPosterUrl"], poster);
        if (backdrop) setFirst(["fBackdrop", "fBackdropUrl", "fBanner"], backdrop);
        if (overview) setFirst(["fDesc", "fSynopsis", "fOverview", "fPlot", "fDescription"], overview);
        try {
            const mKind = (d.name && !d.title) ? "tv" : "movie";
            const imgRes = await fetch(`https://api.themoviedb.org/3/${mKind}/${d.id}/images?api_key=${encodeURIComponent(apiKey)}&include_image_language=es,en,null`);
            const imgData = await imgRes.json();
            const logos = (imgData.logos || []).slice().sort((a, b) => {
                const rank = (x) => (x.iso_639_1 === "es" ? 300 : x.iso_639_1 === "en" ? 200 : !x.iso_639_1 ? 100 : 50) + Number(x.vote_average || 0) * 5;
                return rank(b) - rank(a);
            });
            setFirst(["fLogo"], logos.length && logos[0].file_path ? `https://image.tmdb.org/t/p/w500${logos[0].file_path}` : "");
        } catch (_) {}
        if (typeof syncImagePickerButtons === "function") syncImagePickerButtons();

        if (typeof checkIfIdExists === "function") checkIfIdExists("tmdb_" + d.id);
        if (typeof updateEditingStickyBar === "function") updateEditingStickyBar();
    } catch (_) {}
}

// --- SELECTOR VISUAL DE PÓSTER, BACKDROP Y LOGO TMDB ---
let _activeImagePickerMode = "poster";

function _getPickerMeta(mode) {
    if (mode === "backdrop") {
        return { inputId: "fBackdrop", thumbId: "thumbPickBackdrop", lblId: "lblPickBackdrop", emptyTxt: "Elegir fondo", title: "Elegir Fondo Horizontal (Backdrop)" };
    }
    if (mode === "logo") {
        return { inputId: "fLogo", thumbId: "thumbPickLogo", lblId: "lblPickLogo", emptyTxt: "Elegir logo", title: "Elegir Logo Título (PNG)" };
    }
    return { inputId: "fPoster", thumbId: "thumbPickPoster", lblId: "lblPickPoster", emptyTxt: "Elegir póster", title: "Elegir Póster Vertical" };
}

function syncImagePickerButtons() {
    ["poster", "backdrop", "logo"].forEach(mode => {
        const meta = _getPickerMeta(mode);
        const url = (document.getElementById(meta.inputId)?.value || "").trim();
        const thumb = document.getElementById(meta.thumbId);
        const lbl = document.getElementById(meta.lblId);
        if (!thumb || !lbl) return;
        if (url) {
            thumb.src = url;
            thumb.style.display = "block";
            lbl.textContent = "Seleccionado • Cambiar";
        } else {
            thumb.src = "";
            thumb.style.display = "none";
            lbl.textContent = meta.emptyTxt;
        }
    });
}

function closeTmdbImagePicker() {
    const modal = document.getElementById("tmdbImagePickerModal");
    if (modal) modal.style.display = "none";
}

function selectTmdbPickedImage(url) {
    const cleanUrl = String(url || "").trim();
    if (!cleanUrl) return;
    const meta = _getPickerMeta(_activeImagePickerMode);
    const inp = document.getElementById(meta.inputId);
    if (inp) {
        inp.value = cleanUrl;
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        inp.dispatchEvent(new Event("change", { bubbles: true }));
    }
    syncImagePickerButtons();
    if (typeof updateEditingStickyBar === "function") updateEditingStickyBar();
    closeTmdbImagePicker();
}

window.selectTmdbPickerImage = selectTmdbPickedImage;

function applyManualPickedImage() {
    const val = (document.getElementById("tmdbPickerManualUrl")?.value || "").trim();
    if (!val) return;
    selectTmdbPickedImage(val);
}

async function openTmdbImagePicker(mode) {
    _activeImagePickerMode = mode === "backdrop" ? "backdrop" : (mode === "logo" ? "logo" : "poster");
    const modal = document.getElementById("tmdbImagePickerModal");
    const titleEl = document.getElementById("tmdbPickerTitle");
    const statusEl = document.getElementById("tmdbPickerStatus");
    const gridEl = document.getElementById("tmdbPickerGrid");
    const manualEl = document.getElementById("tmdbPickerManualUrl");
    if (!modal || !gridEl) return;

    const meta = _getPickerMeta(_activeImagePickerMode);
    const currentUrl = (document.getElementById(meta.inputId)?.value || "").trim();
    if (titleEl) titleEl.textContent = meta.title;
    if (manualEl) manualEl.value = currentUrl;

    const cols = _activeImagePickerMode === "poster" ? 3 : 2;
    const cardH = _activeImagePickerMode === "poster" ? 165 : 112;

    gridEl.innerHTML = "";
    gridEl.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    gridEl.style.gridAutoRows = `${cardH}px`;
    if (statusEl) statusEl.textContent = "Buscando imágenes disponibles en TMDB...";
    modal.style.display = "flex";

    const apiKey = (localStorage.getItem("tmdb_api_key") || DEFAULT_TMDB_KEY || "").trim();
    const rawId = (document.getElementById("fId")?.value || "").trim();
    const rawTitle = (document.getElementById("fTitle")?.value || "").trim();
    const isSeries = (document.getElementById("fType")?.value || "").toLowerCase() === "series";
    const endpoint = isSeries ? "tv" : "movie";

    try {
        let tmdbId = null;
        const m = rawId.match(/^(?:tmdb_)?(\d+)$/i);
        if (m) tmdbId = m[1];

        if (!tmdbId && rawTitle) {
            const sRes = await fetch(`https://api.themoviedb.org/3/search/${endpoint}?api_key=${encodeURIComponent(apiKey)}&language=es-MX&query=${encodeURIComponent(rawTitle)}`);
            const sData = await sRes.json();
            if (sData.results && sData.results.length) tmdbId = sData.results[0].id;
        }

        if (!tmdbId) {
            if (statusEl) statusEl.textContent = "Escribe primero el título o el ID de TMDB (ej. tmdb_9799) o pega una URL abajo.";
            return;
        }

        const iRes = await fetch(`https://api.themoviedb.org/3/${endpoint}/${tmdbId}/images?api_key=${encodeURIComponent(apiKey)}&include_image_language=es,en,null`);
        const iData = await iRes.json();

        const posters = (iData.posters || []).map(x => ({ ...x, _kind: "poster" }));
        const backdrops = (iData.backdrops || []).map(x => ({ ...x, _kind: "backdrop" }));
        const logos = (iData.logos || []).map(x => ({ ...x, _kind: "logo" }));

        const sortImgs = (arr, kind) => arr.sort((a, b) => {
            const rank = (x) => {
                if (kind === "poster") return (x.iso_639_1 === "es" ? 300 : x.iso_639_1 === "en" ? 150 : 50) + Number(x.vote_average || 0) * 5;
                if (kind === "logo") return (x.iso_639_1 === "es" ? 300 : x.iso_639_1 === "en" ? 200 : !x.iso_639_1 ? 100 : 50) + Number(x.vote_average || 0) * 5;
                return (!x.iso_639_1 ? 300 : x.iso_639_1 === "es" ? 200 : 100) + Number(x.vote_average || 0) * 5;
            };
            return rank(b) - rank(a);
        });

        sortImgs(posters, "poster");
        sortImgs(backdrops, "backdrop");
        sortImgs(logos, "logo");

        const list = _activeImagePickerMode === "logo"
            ? logos.slice(0, 30)
            : (_activeImagePickerMode === "poster"
                ? [...posters.slice(0, 24), ...backdrops.slice(0, 20)]
                : [...backdrops.slice(0, 24), ...posters.slice(0, 20)]);

        if (!list.length) {
            if (statusEl) statusEl.textContent = _activeImagePickerMode === "logo"
                ? "TMDB no tiene logos PNG para este título. Puedes pegar una URL abajo."
                : "TMDB no tiene imágenes extra para este título. Puedes pegar una URL abajo.";
            return;
        }

        if (statusEl) statusEl.textContent = _activeImagePickerMode === "logo"
            ? `${list.length} logos PNG disponibles en TMDB – toca uno para seleccionarlo`
            : `${list.length} imágenes (${posters.length} pósters + ${backdrops.length} fondos) – toca una para seleccionarla`;

        gridEl.innerHTML = list.map(img => {
            const isP = img._kind === "poster";
            const isL = img._kind === "logo";
            const size = isP ? "w500" : (isL ? "w500" : "w1280");
            const thumbSize = isP ? "w342" : (isL ? "w500" : "w780");
            const fullUrl = `https://image.tmdb.org/t/p/${size}${img.file_path}`;
            const previewUrl = `https://image.tmdb.org/t/p/${thumbSize}${img.file_path}`;
            const isSel = currentUrl === fullUrl || (currentUrl && currentUrl.endsWith(img.file_path));
            const langTag = img.iso_639_1 ? ` (${String(img.iso_639_1).toUpperCase()})` : "";
            const tag = isL ? `Logo${langTag}` : (isP ? "Póster" : "Fondo");
            const imgStyle = isL
                ? "width:100%;height:100%;object-fit:contain;padding:14px;box-sizing:border-box;display:block;pointer-events:none;"
                : "width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;";
            const cardBg = isL ? "#141820" : "#0B0E14";
            return `
                <div role="button" tabindex="0" onclick="window.selectTmdbPickerImage('${fullUrl}')"
                    style="position:relative;width:100%;height:${cardH}px;border-radius:10px;overflow:hidden;border:2px solid ${isSel ? '#38BDF8' : 'rgba(255,255,255,0.14)'};background:${cardBg};cursor:pointer;box-sizing:border-box;">
                    <img src="${previewUrl}" loading="lazy" style="${imgStyle}">
                    <span style="position:absolute;bottom:5px;left:5px;background:rgba(10,11,14,0.82);color:#E2E8F0;font-size:10px;font-weight:700;padding:2px 6px;border-radius:6px;pointer-events:none;">${tag}</span>
                    ${isSel ? '<span style="position:absolute;top:5px;right:5px;background:#0E5A6F;color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;pointer-events:none;">✓ Activa</span>' : ''}
                </div>`;
        }).join("");
    } catch (e) {
        if (statusEl) statusEl.textContent = "Error consultando TMDB: " + e.message;
    }
}

