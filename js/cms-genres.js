(function () {
    const CONFIG_PATH = "app_config.json";
    const APP_GENRES = [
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
        "Guerra y Política"
    ];

    let genresCfgCache = {};
    let genresCfgSha = "";
    let lastDisabledList = [];

    function normGenre(v) {
        return String(v || "").trim().toLowerCase();
    }

    function setGenreStatus(msg, isErr) {
        const el = document.getElementById("genresSaveStatus");
        if (!el) return;
        el.textContent = msg || "";
        el.style.color = isErr ? "#F87171" : "#94A3B8";
    }

    function renderGenreSwitches(disabledList) {
        const listEl = document.getElementById("genresSwitchList");
        if (!listEl) return;

        lastDisabledList = Array.isArray(disabledList) ? disabledList : [];
        const disabledSet = new Set(lastDisabledList.map(normGenre).filter(Boolean));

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
        document.querySelectorAll(".cms-genre-toggle").forEach((chk) => {
            chk.checked = !!enabled;
        });
        const total = APP_GENRES.length;
        const active = enabled ? total : 0;
        const subEl = document.getElementById("accGenresSub");
        if (subEl) subEl.textContent = `${active} de ${total} géneros activos`;
        setGenreStatus(enabled ? "Todos activados (falta guardar en nube)" : "Todos desactivados (falta guardar en nube)", false);
    };

    window.genresLoadAll = async function () {
        renderGenreSwitches(lastDisabledList);
        if (typeof ghGetFile !== "function") {
            setGenreStatus("Listos los 23 géneros de la app", false);
            return;
        }
        setGenreStatus("Sincronizando con app_config.json...", false);
        try {
            const res = await ghGetFile(CONFIG_PATH);
            genresCfgSha = (res && res.sha) ? res.sha : "";
            const cfg = (res && res.exists && res.data && typeof res.data === "object") ? res.data : {};
            genresCfgCache = cfg;
            const disabled = Array.isArray(cfg.disabled_genres) ? cfg.disabled_genres : [];
            renderGenreSwitches(disabled);
            setGenreStatus("Sincronizado con app_config.json", false);
        } catch (e) {
            renderGenreSwitches(lastDisabledList);
            setGenreStatus("Error al leer config: " + (e.message || e), true);
        }
    };

    window.genresSaveAll = async function () {
        if (typeof ghGetFile !== "function" || typeof ghPutFile !== "function") {
            setGenreStatus("GitHub API no disponible en esta sesión", true);
            return;
        }
        setGenreStatus("Guardando géneros en app_config.json...", false);
        try {
            const latest = await ghGetFile(CONFIG_PATH);
            let latestCfg = (genresCfgCache && typeof genresCfgCache === "object") ? Object.assign({}, genresCfgCache) : {};
            let sha = genresCfgSha || "";
            if (latest) {
                if (latest.sha) sha = latest.sha;
                if (latest.exists && latest.data && typeof latest.data === "object") {
                    latestCfg = Object.assign({}, latest.data);
                }
            }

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

            const putRes = await ghPutFile(CONFIG_PATH, payload, sha, "cms: actualizar géneros visibles en app");
            if (putRes && putRes.content && putRes.content.sha) {
                genresCfgSha = putRes.content.sha;
            }
            genresCfgCache = payload;
            renderGenreSwitches(disabledGenres);
            setGenreStatus(`Guardado (${APP_GENRES.length - disabledGenres.length} activos, ${disabledGenres.length} ocultos)`, false);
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
            renderGenreSwitches(lastDisabledList);
        }
    }, true);

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => renderGenreSwitches([]));
    } else {
        renderGenreSwitches([]);
    }
})();
