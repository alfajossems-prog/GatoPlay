(function () {
    const CONFIG_PATH = "app_config.json";
    const APP_GENRES = [
        "Todos",
        "Acción",
        "Aventura",
        "Animación",
        "Comedia",
        "Crimen",
        "Documental",
        "Drama",
        "Familia",
        "Fantasía",
        "Historia",
        "Terror",
        "Música",
        "Misterio",
        "Romance",
        "Ciencia Ficción",
        "Película de TV",
        "Suspenso",
        "Bélica",
        "Western",
        "Acción y Aventura",
        "Infantil",
        "Sci-Fi y Fantasía",
        "Guerra y Política",
        "Estreno",
        "Destacado"
    ];

    let genresCfgCache = {};
    let genresCfgSha = "";
    let hasLoadedOnce = false;
    let loadPromise = null;

    function getGhCreds() {
        const token = (localStorage.getItem("gh_token") || "").trim();
        const owner = (localStorage.getItem("gh_owner") || "alfajossems-prog").trim();
        const repo = (localStorage.getItem("gh_repo") || "gatoplay-db").trim();
        return { token, owner, repo };
    }

    async function ghReadJson(path) {
        const { token, owner, repo } = getGhCreds();
        if (!token) throw new Error("Inicia sesión para cargar los géneros.");
        const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}?t=${Date.now()}`, {
            cache: "no-store",
            headers: {
                "Authorization": `Bearer ${token}`,
                "Accept": "application/vnd.github+json"
            }
        });
        if (res.status === 404) return { exists: false, sha: "", data: {} };
        if (!res.ok) throw new Error(`GitHub GET ${path} falló (HTTP ${res.status})`);
        const json = await res.json();
        const decoded = decodeURIComponent(escape(atob(json.content.replace(/\s+/g, ""))));
        return { exists: true, sha: json.sha || "", data: JSON.parse(decoded) };
    }

    async function ghWriteJson(path, dataObj, sha, message) {
        const { token, owner, repo } = getGhCreds();
        if (!token) throw new Error("Inicia sesión para guardar los géneros.");
        const rawStr = JSON.stringify(dataObj, null, 2);
        const b64 = btoa(unescape(encodeURIComponent(rawStr)));
        const body = { message, content: b64 };
        if (sha) body.sha = sha;
        const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`, {
            method: "PUT",
            headers: {
                "Authorization": `Bearer ${token}`,
                "Accept": "application/vnd.github+json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        });
        if (!res.ok) {
            const errTxt = await res.text().catch(() => "");
            throw new Error(`GitHub PUT ${path} falló (HTTP ${res.status}) ${errTxt.slice(0, 120)}`);
        }
        return await res.json();
    }

    function normGenre(v) {
        return String(v || "").trim().toLowerCase();
    }

    function setGenreStatus(msg, isErr) {
        const el = document.getElementById("genresSaveStatus");
        if (!el) return;
        el.textContent = msg || "";
        el.style.color = isErr ? "#F87171" : "#38D9A9";
    }

    function renderGenreSwitches(disabledList) {
        const listEl = document.getElementById("genresSwitchList");
        if (!listEl) return;

        const list = Array.isArray(disabledList) ? disabledList : [];
        const disabledSet = new Set(list.map(normGenre).filter(Boolean));

        listEl.innerHTML = APP_GENRES.map((gName, idx) => {
            const enabled = !disabledSet.has(normGenre(gName));
            const id = `genreSwitch_${idx}`;
            return `
                <label for="${id}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;background:#121418;border:1px solid #232730;cursor:pointer;min-width:0;">
                    <span style="font-size:13px;font-weight:600;color:#F1F5F9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${gName}</span>
                    <input id="${id}" type="checkbox" class="cms-genre-toggle" data-genre="${gName}" ${enabled ? "checked" : ""} style="width:18px;height:18px;accent-color:#14748E;cursor:pointer;flex-shrink:0;">
                </label>`;
        }).join("");

        const activeCount = APP_GENRES.filter((g) => !disabledSet.has(normGenre(g))).length;
        const subEl = document.getElementById("accGenresSub");
        if (subEl) subEl.textContent = `${activeCount} de ${APP_GENRES.length} géneros activos`;
    }

    window.genresSetAll = function (enabled) {
        if (!hasLoadedOnce) return;
        document.querySelectorAll(".cms-genre-toggle").forEach((chk) => {
            chk.checked = !!enabled;
        });
        const total = APP_GENRES.length;
        const active = enabled ? total : 0;
        const subEl = document.getElementById("accGenresSub");
        if (subEl) subEl.textContent = `${active} de ${total} géneros activos`;
        setGenreStatus(enabled ? "Todos activados (falta pulsar Guardar Géneros)" : "Todos desactivados (falta pulsar Guardar Géneros)", false);
    };

    window.genresLoadAll = function () {
        if (loadPromise) return loadPromise;

        const subEl = document.getElementById("accGenresSub");
        if (!hasLoadedOnce && subEl) {
            subEl.textContent = "Cargando configuración...";
        }
        setGenreStatus("Sincronizando con app_config.json...", false);

        loadPromise = (async () => {
            try {
                const res = await ghReadJson(CONFIG_PATH);
                genresCfgSha = res.sha || "";
                genresCfgCache = (res.data && typeof res.data === "object") ? res.data : {};
                const disabled = Array.isArray(genresCfgCache.disabled_genres) ? genresCfgCache.disabled_genres : [];
                hasLoadedOnce = true;
                renderGenreSwitches(disabled);
                setGenreStatus(`Sincronizado (${APP_GENRES.length - disabled.length} activos, ${disabled.length} ocultos)`, false);
            } catch (e) {
                if (subEl && !hasLoadedOnce) subEl.textContent = "Error al cargar géneros";
                setGenreStatus("Error al leer config: " + (e.message || e), true);
            } finally {
                loadPromise = null;
            }
        })();

        return loadPromise;
    };

    window.genresSaveAll = async function () {
        if (!hasLoadedOnce) {
            setGenreStatus("Espera a que termine de sincronizar antes de guardar.", true);
            return;
        }
        setGenreStatus("Guardando géneros en app_config.json...", false);
        try {
            const latest = await ghReadJson(CONFIG_PATH);
            const latestCfg = (latest && latest.data && typeof latest.data === "object")
                ? Object.assign({}, latest.data)
                : Object.assign({}, genresCfgCache || {});
            const sha = (latest && latest.sha) ? latest.sha : genresCfgSha;

            const disabledGenres = [];
            document.querySelectorAll(".cms-genre-toggle").forEach((chk) => {
                if (!chk.checked) {
                    const g = String(chk.getAttribute("data-genre") || "").trim();
                    if (g) disabledGenres.push(g);
                }
            });

            const payload = Object.assign({}, latestCfg, {
                disabled_genres: disabledGenres,
                updated_at: new Date().toISOString()
            });

            const putRes = await ghWriteJson(CONFIG_PATH, payload, sha, "cms: actualizar géneros visibles en app");
            if (putRes && putRes.content && putRes.content.sha) {
                genresCfgSha = putRes.content.sha;
            }
            genresCfgCache = payload;
            renderGenreSwitches(disabledGenres);
            setGenreStatus(`✅ Guardado (${APP_GENRES.length - disabledGenres.length} activos, ${disabledGenres.length} ocultos)`, false);
        } catch (e) {
            setGenreStatus("Error al guardar: " + (e.message || e), true);
        }
    };

    document.addEventListener("change", (ev) => {
        if (ev.target && ev.target.classList && ev.target.classList.contains("cms-genre-toggle")) {
            const total = APP_GENRES.length;
            const active = Array.from(document.querySelectorAll(".cms-genre-toggle")).filter((c) => c.checked).length;
            const subEl = document.getElementById("accGenresSub");
            if (subEl) subEl.textContent = `${active} de ${total} géneros activos`;
        }
    });

    document.addEventListener("toggle", (ev) => {
        if (ev.target && ev.target.id === "accGenres" && ev.target.open) {
            window.genresLoadAll();
        }
    }, true);

    function initGenres() {
        if (getGhCreds().token) {
            window.genresLoadAll();
        } else {
            const subEl = document.getElementById("accGenresSub");
            if (subEl) subEl.textContent = "Inicia sesión para gestionar";
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initGenres);
    } else {
        initGenres();
    }
})();
