// ============================================================================
// GATO CMS - MÓDULO DE MONETIZACIÓN (UNITY ADS + PREMIUM MENSUAL)
// ============================================================================
(function () {
  const OWNER = "alfajossems-prog";
  const REPO = "gatoplay-db";
  const CONFIG_PATH = "app_config.json";
  const LICENSES_PATH = "licenses.json";

  let configSha = "";
  let licensesSha = "";
  let licensesList = [];

  function getToken() {
    return (localStorage.getItem("gh_token") || "").trim();
  }

  function setStatus(msg, isError = false) {
    const adSt = document.getElementById("adCampaignSaveStatus"); if (adSt) { adSt.textContent = String(msg || ""); adSt.style.color = isError ? "#F87171" : "#38BDF8"; }
    const el = document.getElementById("monStatus");
    if (!el) return;
    el.textContent = msg;
    el.style.color = isError ? "#ff6b6b" : "#38d9a9";
  }

  async function ghGetFile(path) {
    const token = getToken();
    if (!token) throw new Error("Falta gh_token en localStorage. Inicia sesión primero.");
    const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}?t=${Date.now()}`, {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json"
      }
    });
    if (res.status === 404) return { exists: false, sha: "", data: null };
    if (!res.ok) throw new Error(`GitHub GET ${path} falló (HTTP ${res.status})`);
    const json = await res.json();
    const decoded = decodeURIComponent(escape(atob(json.content.replace(/\n/g, ""))));
    return { exists: true, sha: json.sha, data: JSON.parse(decoded) };
  }

  async function ghPutFile(path, dataObj, sha, message) {
    const token = getToken();
    if (!token) throw new Error("Falta gh_token en localStorage.");
    const rawStr = JSON.stringify(dataObj, null, 2);
    const b64 = btoa(unescape(encodeURIComponent(rawStr)));
    const body = { message, content: b64 };
    if (sha) body.sha = sha;

    const res = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}`, {
      method: "PUT",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`GitHub PUT ${path} falló (HTTP ${res.status})`);
    const out = await res.json();
    return out.content?.sha || "";
  }

  window.monLoadAll = async function () {
    setStatus("Cargando configuración de monetización...");
    try {
      const cfg = await ghGetFile(CONFIG_PATH);
      if (cfg.exists && cfg.data) {
        configSha = cfg.sha;
        const d = cfg.data;
        document.getElementById("monAdsEnabled").checked = !!d.ads_enabled;
        document.getElementById("monTestMode").checked = !!d.unity_test_mode;
        document.getElementById("monGameId").value = d.unity_game_id || "";
    const fmtEl = document.getElementById('mon-ad-format'); if (fmtEl) fmtEl.value = (cfg.ad_format || 'both');
        document.getElementById("monInterstitialId").value = d.interstitial_placement || "Interstitial_Android";
        document.getElementById("monRewardedId").value = d.rewarded_placement || "Rewarded_Android";
        document.getElementById("monPreroll").checked = !!d.preroll_enabled;
        document.getElementById("monMidroll").checked = !!d.midroll_enabled;
        document.getElementById("monMidrollMin").value = d.midroll_interval_min ?? 35;
        document.getElementById("monCooldownMin").value = d.cooldown_min ?? 10;
        document.getElementById("monRewardedDownload").checked = !!d.rewarded_for_download;
        document.getElementById("monPremiumEnabled").checked = !!d.premium_enabled;
        const pfaEl = document.getElementById("monPremiumForAll"); if (pfaEl) pfaEl.checked = !!d.premium_for_all;
        window.__lastMonExtractors = d.extractors || null;
        document.getElementById("monPremiumPrice").value = d.premium_price_text || "$49 MXN / mes";
        document.getElementById("monPremiumUrl").value = d.premium_contact_url || "";
        const promoEnEl = document.getElementById("monPromoBotEnabled"); if (promoEnEl) promoEnEl.checked = !!d.promo_bot_enabled;
        const promoUserEl = document.getElementById("monPromoBotUser"); if (promoUserEl) promoUserEl.value = String(d.promo_bot_username || "").replace(/^@/, "");
        const promoCampEl = document.getElementById("monPromoCampaignId"); if (promoCampEl) promoCampEl.value = d.promo_campaign_id || "promo_1";
        const ps1El = document.getElementById("monPriceStd1m"); if (ps1El) ps1El.value = Number(d.price_std_1m) > 0 ? Number(d.price_std_1m) : 29;
        const ps3El = document.getElementById("monPriceStd3m"); if (ps3El) ps3El.value = Number(d.price_std_3m) > 0 ? Number(d.price_std_3m) : 69;
        const p1El = document.getElementById("monPrice1m"); if (p1El) p1El.value = Number(d.price_1m) > 0 ? Number(d.price_1m) : 59;
        const p3El = document.getElementById("monPrice3m"); if (p3El) p3El.value = Number(d.price_3m) > 0 ? Number(d.price_3m) : 139;
        const ptEl = document.getElementById("monPromoTier"); if (ptEl) ptEl.value = (d.promo_tier === "premium") ? "premium" : "standard";
        const deEl = document.getElementById("monDiscountEnabled"); if (deEl) deEl.checked = !!d.discount_enabled;
        const dpEl = document.getElementById("monDiscountPercent"); if (dpEl) dpEl.value = Number(d.discount_percent) > 0 ? Number(d.discount_percent) : 0;
        const dlEl = document.getElementById("monDiscountLabel"); if (dlEl) dlEl.value = d.discount_label || "OFERTA ESPECIAL";
        const dtEl = document.getElementById("monDiscountEndsAt"); if (dtEl) dtEl.value = String(d.discount_ends_at || "").slice(0, 10);
        const saEl = document.getElementById("adStartupAudience"); if (saEl) saEl.value = d.startup_offer_audience || "free";
        const snEn = document.getElementById("monSecNoticeEnabled"); if (snEn) snEn.checked = (d.security_notice_enabled !== false);
        const snTi = document.getElementById("monSecNoticeTitle"); if (snTi) snTi.value = d.security_notice_title || "Verificación de app oficial";
        const snBo = document.getElementById("monSecNoticeBody"); if (snBo && d.security_notice_body) snBo.value = d.security_notice_body;
        const snVe = document.getElementById("monSecNoticeVer"); if (snVe) snVe.value = Number(d.security_notice_ver) > 0 ? Number(d.security_notice_ver) : 1;
        const ssEl = document.getElementById("monStrictSig"); if (ssEl) ssEl.checked = !!d.strict_sig_enforcement;
        const stEn = document.getElementById("adStartupEnabled"); if (stEn) stEn.checked = !!d.startup_offer_enabled;
        const stBg = document.getElementById("adStartupBadge"); if (stBg) stBg.value = d.startup_offer_badge || "OFERTA LIMITADA";
        const stCd = document.getElementById("adStartupCooldownH"); if (stCd) stCd.value = Number(d.startup_offer_cooldown_h) > 0 ? Number(d.startup_offer_cooldown_h) : 12;
        const stTi = document.getElementById("adStartupTitle"); if (stTi) stTi.value = d.startup_offer_title || "Hazte Premium hoy";
        const stDe = document.getElementById("adStartupDesc"); if (stDe) stDe.value = d.startup_offer_desc || "Sin anuncios, calidad Full HD 1080p y 20 descargas offline en 2 dispositivos.";
        const vpEn = document.getElementById("adVideoPromoEnabled"); if (vpEn) vpEn.checked = !!d.video_promo_enabled;
        const vpMi = document.getElementById("adVideoPromoMin"); if (vpMi) vpMi.value = Number(d.video_promo_min) > 0 ? Number(d.video_promo_min) : 15;
        const vpTi = document.getElementById("adVideoPromoTitle"); if (vpTi) vpTi.value = d.video_promo_title || "Disfruta esta película sin interrupciones";
        const vpSu = document.getElementById("adVideoPromoSub"); if (vpSu) vpSu.value = d.video_promo_sub || "Elimina todos los anuncios y activa Full HD + descargas offline.";
        const stImg = document.getElementById("adStartupImage"); if (stImg) stImg.value = d.startup_offer_image || "";
        const stCta = document.getElementById("adStartupCta"); if (stCta) stCta.value = d.startup_offer_cta || "Aprovechar oferta";
        const stUrl = document.getElementById("adStartupUrl"); if (stUrl) stUrl.value = d.startup_offer_url || "";
        const vpImg = document.getElementById("adVideoPromoImage"); if (vpImg) vpImg.value = d.video_promo_image || "";
        const vpCta = document.getElementById("adVideoPromoCta"); if (vpCta) vpCta.value = d.video_promo_cta || "Quitar anuncios ahora";
        const vpUrl = document.getElementById("adVideoPromoUrl"); if (vpUrl) vpUrl.value = d.video_promo_url || "";
        if (typeof window.previewAdImg === "function") {
            window.previewAdImg("adStartupImage", "adStartupImgPrev");
            window.previewAdImg("adVideoPromoImage", "adVideoImgPrev");
        window._monConfigLoaded = true;
        }
        const hashEl = document.getElementById("monAllowedSha256"); if (hashEl) hashEl.value = d.allowed_app_sha256 || "";
      }

      const lic = await ghGetFile(LICENSES_PATH);
      licensesSha = lic.exists ? lic.sha : "";
      licensesList = (lic.exists && Array.isArray(lic.data)) ? lic.data : [];
      renderLicenses();
      setStatus("✓ Configuración sincronizada con la nube.");
    } catch (e) {
      setStatus("❌ " + e.message, true);
    }
  };

  window.monSaveConfig = async function () {
    setStatus("Guardando app_config.json en la nube...");
    try {
      let existingCfg = {};
      const token = (localStorage.getItem("gh_token") || "").trim();
      const owner = (localStorage.getItem("gh_owner") || "alfajossems-prog").trim();
      const repo = (localStorage.getItem("gh_repo") || "gatoplay-db").trim();
      if (token) {
        const latestRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${CONFIG_PATH}?t=${Date.now()}`, {
          cache: "no-store",
          headers: {
            "Authorization": `Bearer ${token}`,
            "Accept": "application/vnd.github+json"
          }
        });
        if (latestRes.ok) {
          const latestJson = await latestRes.json();
          if (latestJson && latestJson.sha) configSha = latestJson.sha;
          if (latestJson && latestJson.content) {
            const decoded = decodeURIComponent(escape(atob(latestJson.content.replace(/\n/g, ""))));
            const parsed = JSON.parse(decoded);
            if (parsed && typeof parsed === "object") existingCfg = parsed;
          }
        }
      }

      const payload = Object.assign({}, existingCfg, {
        ads_enabled: document.getElementById("monAdsEnabled").checked,
        unity_game_id: document.getElementById("monGameId").value.trim(),
        ad_format: (document.getElementById("mon-ad-format")?.value || "both"),
        unity_test_mode: document.getElementById("monTestMode").checked,
        interstitial_placement: document.getElementById("monInterstitialId").value.trim() || "Interstitial_Android",
        rewarded_placement: document.getElementById("monRewardedId").value.trim() || "Rewarded_Android",
        preroll_enabled: document.getElementById("monPreroll").checked,
        midroll_enabled: document.getElementById("monMidroll").checked,
        midroll_interval_min: Math.max(1, parseInt(document.getElementById("monMidrollMin").value, 10) || 35),
        cooldown_min: Math.max(1, parseInt(document.getElementById("monCooldownMin").value, 10) || 10),
        rewarded_for_download: document.getElementById("monRewardedDownload").checked,
        premium_enabled: document.getElementById("monPremiumEnabled").checked,
        premium_for_all: !!document.getElementById("monPremiumForAll")?.checked,
        premium_price_text: document.getElementById("monPremiumPrice").value.trim() || "$49 MXN / mes",
        premium_contact_url: document.getElementById("monPremiumUrl").value.trim(),
        promo_bot_enabled: !!document.getElementById("monPromoBotEnabled")?.checked,
        promo_bot_username: (document.getElementById("monPromoBotUser")?.value || "").trim().replace(/^@/, ""),
        promo_campaign_id: (document.getElementById("monPromoCampaignId")?.value || "promo_1").trim() || "promo_1",
        price_std_1m: Math.max(1, parseInt(document.getElementById("monPriceStd1m")?.value || "29", 10) || 29),
        price_std_3m: Math.max(1, parseInt(document.getElementById("monPriceStd3m")?.value || "69", 10) || 69),
        price_1m: Math.max(1, parseInt(document.getElementById("monPrice1m")?.value || "59", 10) || 59),
        price_3m: Math.max(1, parseInt(document.getElementById("monPrice3m")?.value || "139", 10) || 139),
        promo_tier: (document.getElementById("monPromoTier")?.value === "premium") ? "premium" : "standard",
        discount_enabled: !!document.getElementById("monDiscountEnabled")?.checked,
        discount_percent: Math.max(0, Math.min(80, parseInt(document.getElementById("monDiscountPercent")?.value || "0", 10) || 0)),
        discount_label: (document.getElementById("monDiscountLabel")?.value || "OFERTA ESPECIAL").trim(),
        discount_ends_at: (document.getElementById("monDiscountEndsAt")?.value || "").trim() ? ((document.getElementById("monDiscountEndsAt").value.trim()) + "T23:59:59Z") : "",
        startup_offer_audience: (document.getElementById("adStartupAudience")?.value || "free"),
        security_notice_enabled: document.getElementById("monSecNoticeEnabled") ? !!document.getElementById("monSecNoticeEnabled").checked : true,
        security_notice_title: (document.getElementById("monSecNoticeTitle")?.value || "Verificación de app oficial").trim(),
        security_notice_body: (document.getElementById("monSecNoticeBody")?.value || "").trim(),
        security_notice_ver: Math.max(1, parseInt(document.getElementById("monSecNoticeVer")?.value || "1", 10) || 1),
        strict_sig_enforcement: !!document.getElementById("monStrictSig")?.checked,
        startup_offer_enabled: !!document.getElementById("adStartupEnabled")?.checked,
        startup_offer_badge: (document.getElementById("adStartupBadge")?.value || "OFERTA LIMITADA").trim(),
        startup_offer_cooldown_h: Math.max(1, parseInt(document.getElementById("adStartupCooldownH")?.value || "12", 10) || 12),
        startup_offer_title: (document.getElementById("adStartupTitle")?.value || "Hazte Premium hoy").trim(),
        startup_offer_desc: (document.getElementById("adStartupDesc")?.value || "").trim(),
        video_promo_enabled: !!document.getElementById("adVideoPromoEnabled")?.checked,
        video_promo_min: Math.max(1, parseInt(document.getElementById("adVideoPromoMin")?.value || "15", 10) || 15),
        video_promo_title: (document.getElementById("adVideoPromoTitle")?.value || "Disfruta esta película sin interrupciones").trim(),
        video_promo_sub: (document.getElementById("adVideoPromoSub")?.value || "").trim(),
        startup_offer_image: (document.getElementById("adStartupImage")?.value || "").trim(),
        startup_offer_cta: (document.getElementById("adStartupCta")?.value || "Aprovechar oferta").trim(),
        startup_offer_url: (document.getElementById("adStartupUrl")?.value || "").trim(),
        video_promo_image: (document.getElementById("adVideoPromoImage")?.value || "").trim(),
        video_promo_cta: (document.getElementById("adVideoPromoCta")?.value || "Quitar anuncios ahora").trim(),
        video_promo_url: (document.getElementById("adVideoPromoUrl")?.value || "").trim(),
        allowed_app_sha256: document.getElementById("monAllowedSha256")?.value.trim() || "",
        ...(window.__lastMonExtractors ? { extractors: window.__lastMonExtractors } : {})
      });
      configSha = await ghPutFile(CONFIG_PATH, payload, configSha, "cms: actualizar app_config.json");
      setStatus("✓ Cambios guardados. Las apps se actualizarán al instante.");
    } catch (e) {
      setStatus("❌ " + e.message, true);
    }
  };

  window.monBumpSecNoticeVer = function () {
    const el = document.getElementById("monSecNoticeVer");
    if (!el) return;
    const next = Math.max(1, parseInt(el.value || "1", 10) || 1) + 1;
    el.value = String(next);
    setStatus("Versión del aviso subida a v" + next + ". Pulsa GUARDAR para volver a mostrarlo a todos.");
  };

  window.monBumpPromoRound = function () {
    const el = document.getElementById("monPromoCampaignId");
    if (!el) return;
    const cur = (el.value || "promo_1").trim();
    const m = cur.match(/^promo_(\d+)$/i);
    const next = m ? `promo_${parseInt(m[1], 10) + 1}` : `promo_${Date.now()}`;
    if (!confirm(`¿Cambiar a la ronda ${next}?\n\nLos teléfonos que ya usaron la promoción en rondas anteriores podrán volver a reclamar 1 código en esta nueva ronda cuando guardes los cambios.`)) return;
    el.value = next;
    setStatus(`Ronda cambiada a ${next}. Pulsa GUARDAR CONFIGURACIÓN EN LA NUBE para aplicarla.`);
  };

  const USERS_PATH = "users.json";
  let usersSha = "";
  let usersList = [];

  window.monLoadUsers = async function () {
    const box = document.getElementById("monUsersList");
    if (box) box.textContent = "Cargando cuentas...";
    try {
      const file = await ghGetFile(USERS_PATH);
      usersSha = file.exists ? file.sha : "";
      usersList = file.exists ? (Array.isArray(file.data) ? file.data : Object.values(file.data || {})) : [];
      renderUsers();
    } catch (e) {
      if (box) box.textContent = e.message;
    }
  };

  window.monUpdateUser = async function (emailOrIndex, action) {
    const user = typeof emailOrIndex === "number" ? usersList[emailOrIndex] : usersList.find(u => (u.email || "").toLowerCase() === String(emailOrIndex).toLowerCase());
    if (!user) return;
    const email = user.email || "";
    if (action === "add30") user.expires_at = new Date(Math.max(Date.now(), Date.parse(user.expires_at) || 0) + 30 * 86400000).toISOString();
    if (action === "removePremium") { user.is_premium = false; user.expires_at = 0; }
    if (action === "releaseDevices") user.devices = [];
    if (action === "add30") user.is_premium = true;
    try {
      usersSha = await ghPutFile(USERS_PATH, usersList, usersSha, `cms: actualizar cuenta ${email}`);
      renderUsers();
      setStatus(`✓ Cuenta ${email} actualizada.`);
    } catch (e) { setStatus("❌ " + e.message, true); }
  };

  function renderUsers() {
    const box = document.getElementById("monUsersList");
    if (!box) return;
    if (!usersList.length) { box.innerHTML = '<div style="opacity:.6;font-size:13px;">No hay cuentas registradas.</div>'; return; }
    box.innerHTML = usersList.map((u, i) => {
      const days = Math.max(0, Math.ceil(((Date.parse(u.expires_at) || Number(u.expires_at) || 0) - Date.now()) / 86400000));
      const devices = Array.isArray(u.devices) ? u.devices.length : 0;
      const premium = !!u.is_premium && days > 0;
      const email = String(u.email || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;");
      const name = String(u.name || "Sin nombre").replace(/[&<>]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
      return `<div style="padding:10px;border:1px solid #232730;border-radius:8px;margin-bottom:8px;"><div><b>${name}</b> · ${email}</div><div style="font-size:12px;opacity:.75;margin:4px 0 8px;">${premium ? `Premium · ${days} días restantes` : "Gratis"} · Dispositivos activos: ${devices}/2</div><div style="display:flex;gap:6px;flex-wrap:wrap;"><button onclick="monUpdateUser(${i},'add30')">+30 días Premium</button><button onclick="monUpdateUser(${i},'removePremium')">Quitar Premium</button><button onclick="monUpdateUser(${i},'releaseDevices')">Liberar dispositivos</button></div></div>`;
    }).join("");
  }

  function generateCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const part = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    return `GP-${part()}-${part()}`;
  }

  window.monCreateLicense = async function () {
    const days = Math.max(1, parseInt(document.getElementById("monLicDays").value, 10) || 30);
    const note = (document.getElementById("monLicNote").value || "").trim();
    const exp = new Date(Date.now() + days * 86400000).toISOString();
    const newLic = {
      code: generateCode(),
      note,
      status: "active",
      days,
      device_id: "",
      created_at: new Date().toISOString(),
      expires_at: exp
    };
    licensesList.unshift(newLic);
    setStatus("Creando clave Premium en la nube...");
    try {
      licensesSha = await ghPutFile(LICENSES_PATH, licensesList, licensesSha, `cms: crear licencia ${newLic.code}`);
      document.getElementById("monLicNote").value = "";
      renderLicenses();
      setStatus(`✓ Clave creada: ${newLic.code}`);
    } catch (e) {
      licensesList.shift();
      setStatus("❌ " + e.message, true);
    }
  };

  window.monToggleLicense = async function (idx) {
    const item = licensesList[idx];
    if (!item) return;
    item.status = item.status === "active" ? "revoked" : "active";
    try {
      licensesSha = await ghPutFile(LICENSES_PATH, licensesList, licensesSha, `cms: estado licencia ${item.code}`);
      renderLicenses();
      setStatus(`✓ Clave ${item.code} ahora está ${item.status}.`);
    } catch (e) {
      setStatus("❌ " + e.message, true);
    }
  };

  function renderLicenses() {
    const box = document.getElementById("monLicensesList");
    if (!box) return;
    if (!licensesList.length) {
      box.innerHTML = `<div style="opacity:.6;font-size:13px;">Aún no hay claves Premium creadas.</div>`;
      return;
    }
    box.innerHTML = licensesList.map((l, i) => {
      const expDate = (l.expires_at || "").slice(0, 10);
      const isAct = l.status === "active";
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px;border:1px solid #232730;border-radius:8px;margin-bottom:8px;background:#0A0B0E;">
          <div>
            <div style="font-weight:700;color:#14748E;letter-spacing:.5px;">${l.code}</div>
            <div style="font-size:12px;opacity:.75;">${l.note || "Sin nota"} · Vence: ${expDate} · ${l.device_id ? "Vinculada" : "Libre"}</div>
          </div>
          <button type="button" onclick="monToggleLicense(${i})" style="padding:6px 10px;border-radius:6px;border:none;cursor:pointer;font-size:12px;background:${isAct ? "#2b1d1d" : "#12352c"};color:${isAct ? "#ff6b6b" : "#38d9a9"};">
            ${isAct ? "Desactivar" : "Reactivar"}
          </button>
        </div>
      `;
    }).join("");
  }
})();


window.switchAgregarSubtab = function (tab) {
    const isAds = tab === "anuncios";
    const wTit = document.getElementById("agregarTitulosWrap");
    const wAds = document.getElementById("agregarAnunciosWrap");
    const bTit = document.getElementById("btnSubtabTitulos");
    const bAds = document.getElementById("btnSubtabAnuncios");
    if (wTit) wTit.style.display = isAds ? "none" : "";
    if (wAds) wAds.style.display = isAds ? "" : "none";
    if (bTit) {
        bTit.style.background = isAds ? "transparent" : "#0E5A6F";
        bTit.style.color = isAds ? "#94A3B8" : "#FFFFFF";
    }
    if (bAds) {
        bAds.style.background = isAds ? "#0E5A6F" : "transparent";
        bAds.style.color = isAds ? "#FFFFFF" : "#94A3B8";
    }
    if (isAds && !window._monConfigLoaded && typeof window.monLoadAll === "function") {
        const adSt = document.getElementById("adCampaignSaveStatus");
        if (adSt) { adSt.style.color = "#38BDF8"; adSt.textContent = "Cargando configuración actual..."; }
        window.monLoadAll().then(() => {
            if (adSt && adSt.textContent === "Cargando configuración actual...") adSt.textContent = "";
        });
    }
};


window.previewAdImg = function (inputId, imgId) {
    const inp = document.getElementById(inputId);
    const img = document.getElementById(imgId);
    if (!inp || !img) return;
    const url = (inp.value || "").trim();
    if (/^https?:\/\//i.test(url)) {
        img.src = url;
        img.style.display = "block";
    } else {
        img.removeAttribute("src");
        img.style.display = "none";
    }
};


window.uploadCmsAdImage = async function (fileInput, urlInputId, prevImgId, slot, statusId) {
    const file = fileInput && fileInput.files && fileInput.files[0];
    if (!file) return;
    const st = document.getElementById(statusId);
    const setSt = (msg, err) => {
        if (!st) return;
        st.textContent = msg;
        st.style.color = err ? "#F87171" : "#38BDF8";
        st.style.display = "block";
    };

    try {
        setSt("Comprimiendo imagen...", false);
        const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    const maxW = 1080;
                    const scale = img.width > maxW ? maxW / img.width : 1;
                    const c = document.createElement("canvas");
                    c.width = Math.round(img.width * scale);
                    c.height = Math.round(img.height * scale);
                    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
                    resolve(c.toDataURL("image/jpeg", 0.85));
                };
                img.onerror = () => reject(new Error("No se pudo leer la imagen"));
                img.src = reader.result;
            };
            reader.onerror = () => reject(new Error("Error leyendo archivo"));
            reader.readAsDataURL(file);
        });

        let pass = sessionStorage.getItem("gato_cms_ad_pass") || localStorage.getItem("gato_cms_pass") || "";
        if (!pass) {
            pass = prompt("Contraseña de Gato CMS para subir la imagen:") || "";
            pass = pass.trim();
            if (!pass) { setSt("Subida cancelada.", true); return; }
        }

        setSt("Subiendo a la nube...", false);
        const res = await fetch("https://gato-uploader.josseanm.workers.dev/cms/upload-ad-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pass, base64: dataUrl, slot, ext: "jpg" })
        });
        const j = await res.json().catch(() => ({}));
        if (!res.ok || !j.ok || !j.url) {
            if (res.status === 401) sessionStorage.removeItem("gato_cms_ad_pass");
            throw new Error(j.error || "Error al subir imagen");
        }

        sessionStorage.setItem("gato_cms_ad_pass", pass);
        const inp = document.getElementById(urlInputId);
        if (inp) inp.value = j.url;
        if (typeof window.previewAdImg === "function") window.previewAdImg(urlInputId, prevImgId);
        setSt("✓ Imagen subida. Pulsa «Guardar campañas» para aplicar.", false);
    } catch (e) {
        setSt("✗ " + (e.message || e), true);
    } finally {
        fileInput.value = "";
    }
};
