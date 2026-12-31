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
    const playSlEl = document.getElementById("monPlaySmartlinkUrl"); if (playSlEl) playSlEl.value = d.play_smartlink_url || "";
    const dlSlEl = document.getElementById("monDownloadSmartlinkUrl"); if (dlSlEl) dlSlEl.value = d.download_smartlink_url || "";
    const pauseBannerEl = document.getElementById("monPauseBannerUrl"); if (pauseBannerEl) pauseBannerEl.value = (d.pause_banner_url !== undefined && d.pause_banner_url !== null) ? d.pause_banner_url : "https://gatoplay.icu/pause-ad.html";
    const setSlField = (id, key, defVal) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.value = (d[key] !== undefined && d[key] !== null) ? String(d[key]) : defVal;
    };
    setSlField("monPlaySlBadge", "play_smartlink_badge", "REPRODUCCIÓN GRATIS");
    setSlField("monPlaySlTitle", "play_smartlink_title", "Iniciar reproducción");
    setSlField("monPlaySlDesc", "play_smartlink_desc", "Abre el anuncio patrocinado y vuelve a GatoPlay para ver cualquier título durante los próximos {min} minutos sin volver a verlo.");
    setSlField("monPlaySlBtn", "play_smartlink_btn", "Ver anuncio y reproducir");
    setSlField("monDlSlBadge", "download_smartlink_badge", "DESCARGA GRATIS");
    setSlField("monDlSlTitle", "download_smartlink_title", "Desbloquear descarga");
    setSlField("monDlSlDesc", "download_smartlink_desc", "Abre el anuncio patrocinado y vuelve a GatoPlay para iniciar tu descarga automáticamente.");
    setSlField("monDlSlBtn", "download_smartlink_btn", "Ver anuncio y descargar");
    setSlField("monSlCancel", "smartlink_cancel_text", "Cancelar");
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
        if (typeof window.adCampHydrateFromConfig === "function") {
          window.adCampHydrateFromConfig(d);
        }
        window._monConfigLoaded = true;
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
        play_smartlink_url: (document.getElementById("monPlaySmartlinkUrl")?.value || "").trim(),
        download_smartlink_url: (document.getElementById("monDownloadSmartlinkUrl")?.value || "").trim(),
        pause_banner_url: (document.getElementById("monPauseBannerUrl")?.value || "").trim(),
        play_smartlink_badge: (document.getElementById("monPlaySlBadge")?.value ?? "").trim(),
        play_smartlink_title: (document.getElementById("monPlaySlTitle")?.value ?? "").trim(),
        play_smartlink_desc: (document.getElementById("monPlaySlDesc")?.value ?? "").trim(),
        play_smartlink_btn: (document.getElementById("monPlaySlBtn")?.value ?? "").trim(),
        download_smartlink_badge: (document.getElementById("monDlSlBadge")?.value ?? "").trim(),
        download_smartlink_title: (document.getElementById("monDlSlTitle")?.value ?? "").trim(),
        download_smartlink_desc: (document.getElementById("monDlSlDesc")?.value ?? "").trim(),
        download_smartlink_btn: (document.getElementById("monDlSlBtn")?.value ?? "").trim(),
        smartlink_cancel_text: (document.getElementById("monSlCancel")?.value ?? "").trim(),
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
        security_notice_enabled: document.getElementById("monSecNoticeEnabled") ? !!document.getElementById("monSecNoticeEnabled").checked : true,
        security_notice_title: (document.getElementById("monSecNoticeTitle")?.value || "Verificación de app oficial").trim(),
        security_notice_body: (document.getElementById("monSecNoticeBody")?.value || "").trim(),
        security_notice_ver: Math.max(1, parseInt(document.getElementById("monSecNoticeVer")?.value || "1", 10) || 1),
        strict_sig_enforcement: !!document.getElementById("monStrictSig")?.checked,
        ...((typeof window.adCampBuildPayload === "function") ? window.adCampBuildPayload(existingCfg) : {}),
        allowed_app_sha256: document.getElementById("monAllowedSha256")?.value.trim() || "",
        ...(window.__lastMonExtractors ? { extractors: window.__lastMonExtractors } : {})
      });
      configSha = await ghPutFile(CONFIG_PATH, payload, configSha, "cms: actualizar app_config.json");
      setStatus("✓ Cambios guardados. Las apps se actualizarán al instante.");
    } catch (e) {
      setStatus("❌ " + e.message, true);
    }
  };

  // === GESTOR DINÁMICO DE CAMPAÑAS DE ANUNCIOS ===
  let adCampaigns = [];

  const AD_TYPE_META = {
    video_spot: { label: "🎬 Video Spot (BurstCloud / MP4)" },
    video_card: { label: "🖼️ Video · Tarjeta con Imagen" },
    banner: { label: "📌 Banner en App" },
    startup: { label: "🎁 Ventana al Iniciar App" }
  };

  function _escAd(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function _newAdCampaign(type) {
    const t = AD_TYPE_META[type] ? type : "video_spot";
    const id = "ad_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
    if (t === "startup") {
      return {
        id, type: "startup", enabled: true,
        badge: "OFERTA LIMITADA", cooldown_h: 12, audience: "free",
        title: "Hazte Premium hoy",
        subtitle: "Sin anuncios, calidad Full HD 1080p y 20 descargas offline en 2 dispositivos.",
        image: "", video_url: "", cta: "Aprovechar oferta", url: "",
        duration_sec: 15, placement: "home", offline_cache: false
      };
    }
    if (t === "banner") {
      return {
        id, type: "banner", enabled: true,
        placement: "both", audience: "free",
        title: "Disfruta Gato Play sin anuncios",
        subtitle: "Activa Estándar o Premium y descarga tus títulos favoritos.",
        image: "", video_url: "", cta: "Ver planes", url: "",
        duration_sec: 0, badge: "", cooldown_h: 12, offline_cache: false
      };
    }
    if (t === "video_card") {
      return {
        id, type: "video_card", enabled: true,
        duration_sec: 15, offline_cache: true, audience: "free",
        title: "Disfruta esta película sin interrupciones",
        subtitle: "Elimina todos los anuncios y activa Full HD + descargas offline.",
        image: "", video_url: "", cta: "Quitar anuncios ahora", url: "",
        badge: "", cooldown_h: 12, placement: "both"
      };
    }
    return {
      id, type: "video_spot", enabled: true,
      duration_sec: 15, offline_cache: true, audience: "free",
      title: "Spot promocional",
      subtitle: "Pásate a Estándar o Premium para ver sin pausas.",
      image: "", video_url: "", cta: "Suscribirse", url: "",
      badge: "", cooldown_h: 12, placement: "both"
    };
  }

  function _normalizeAdCampaign(raw) {
    const base = _newAdCampaign(raw && raw.type);
    const r = (raw && typeof raw === "object") ? raw : {};
    return {
      id: String(r.id || base.id).trim() || base.id,
      type: AD_TYPE_META[r.type] ? r.type : base.type,
      enabled: r.enabled !== false,
      title: String(r.title ?? base.title).trim(),
      subtitle: String(r.subtitle ?? r.desc ?? base.subtitle).trim(),
      image: String(r.image ?? "").trim(),
      video_url: String(r.video_url ?? "").trim(),
      cta: String(r.cta ?? base.cta).trim(),
      url: String(r.url ?? "").trim(),
      duration_sec: Math.max(5, Math.min(120, parseInt(r.duration_sec ?? base.duration_sec, 10) || 15)),
      badge: String(r.badge ?? base.badge).trim(),
      cooldown_h: Math.max(1, Math.min(168, parseInt(r.cooldown_h ?? base.cooldown_h, 10) || 12)),
      audience: ["free", "free_std", "all"].includes(r.audience) ? r.audience : "free",
      placement: ["home", "detail", "both"].includes(r.placement) ? r.placement : "both",
      offline_cache: r.offline_cache !== undefined ? !!r.offline_cache : (base.type === "video_spot" || base.type === "video_card")
    };
  }

  window.adCampHydrateFromConfig = function (d) {
    const cfg = (d && typeof d === "object") ? d : {};
    const vpEn = document.getElementById("adVideoPromoEnabled");
    if (vpEn) vpEn.checked = !!cfg.video_promo_enabled;
    const vpMi = document.getElementById("adVideoPromoMin");
    if (vpMi) vpMi.value = Number(cfg.video_promo_min) > 0 ? Number(cfg.video_promo_min) : 10;
    const vpRep = document.getElementById("adVideoPromoRepeatMin");
    if (vpRep) vpRep.value = Number.isFinite(Number(cfg.video_promo_repeat_min)) ? Math.max(0, Number(cfg.video_promo_repeat_min)) : 20;
    const offEn = document.getElementById("adOfflineEnabled");
    if (offEn) offEn.checked = (cfg.offline_ads_enabled !== false);

    if (Array.isArray(cfg.ad_campaigns) && cfg.ad_campaigns.length > 0) {
      adCampaigns = cfg.ad_campaigns.map(_normalizeAdCampaign);
    } else {
      const migrated = [];
      if (cfg.startup_offer_title || cfg.startup_offer_image || cfg.startup_offer_enabled) {
        migrated.push(_normalizeAdCampaign({
          id: "ad_startup_main",
          type: "startup",
          enabled: !!cfg.startup_offer_enabled,
          badge: cfg.startup_offer_badge || "OFERTA LIMITADA",
          cooldown_h: Number(cfg.startup_offer_cooldown_h) || 12,
          audience: cfg.startup_offer_audience || "free",
          title: cfg.startup_offer_title || "Hazte Premium hoy",
          subtitle: cfg.startup_offer_desc || "",
          image: cfg.startup_offer_image || "",
          cta: cfg.startup_offer_cta || "Aprovechar oferta",
          url: cfg.startup_offer_url || ""
        }));
      }
      if (cfg.video_promo_title || cfg.video_promo_image || cfg.video_promo_enabled) {
        migrated.push(_normalizeAdCampaign({
          id: "ad_video_main",
          type: "video_card",
          enabled: !!cfg.video_promo_enabled,
          duration_sec: 15,
          offline_cache: true,
          title: cfg.video_promo_title || "Disfruta esta película sin interrupciones",
          subtitle: cfg.video_promo_sub || "",
          image: cfg.video_promo_image || "",
          cta: cfg.video_promo_cta || "Quitar anuncios ahora",
          url: cfg.video_promo_url || ""
        }));
      }
      adCampaigns = migrated;
    }
    window.adCampRender();
  };

  window.adCampRender = function () {
    const list = document.getElementById("adCampaignsList");
    const badge = document.getElementById("adCampCountBadge");
    if (badge) {
      const activeCount = adCampaigns.filter(c => c.enabled).length;
      badge.textContent = `${adCampaigns.length} campaña${adCampaigns.length === 1 ? "" : "s"} · ${activeCount} activa${activeCount === 1 ? "" : "s"}`;
    }
    if (!list) return;
    if (!adCampaigns.length) {
      list.innerHTML = `<div class="ad-camp-empty">Aún no hay anuncios. Elige un tipo arriba y toca <b>+ Agregar</b>.</div>`;
      return;
    }

    list.innerHTML = adCampaigns.map((c, idx) => {
      const meta = AD_TYPE_META[c.type] || AD_TYPE_META.video_spot;
      const isVideoSpot = c.type === "video_spot";
      const isVideoCard = c.type === "video_card";
      const isBanner = c.type === "banner";
      const isStartup = c.type === "startup";

      let specificHtml = "";
      if (isVideoSpot) {
        specificHtml = `
          <div class="ad-field-group">
            <label class="ad-field-label">Link de video (BurstCloud o MP4 directo)</label>
            <input type="url" class="admin-input" value="${_escAd(c.video_url)}" placeholder="https://www.burstcloud.co/embed/..." oninput="adCampSetField(${idx}, 'video_url', this.value)">
          </div>
          <div class="ad-grid-2">
            <div>
              <label class="ad-field-label">Duración / saltar tras (seg)</label>
              <input type="number" min="5" max="120" class="admin-input" value="${c.duration_sec}" oninput="adCampSetField(${idx}, 'duration_sec', Number(this.value) || 15)">
            </div>
            <div style="display:flex;align-items:flex-end;padding-bottom:6px;">
              <label class="ad-inline-toggle">
                <input type="checkbox" ${c.offline_cache ? "checked" : ""} onchange="adCampSetField(${idx}, 'offline_cache', this.checked)"> Guardar offline
              </label>
            </div>
          </div>`;
      } else if (isVideoCard) {
        specificHtml = `
          <div class="ad-grid-2">
            <div>
              <label class="ad-field-label">Duración en pantalla (seg)</label>
              <input type="number" min="5" max="60" class="admin-input" value="${c.duration_sec}" oninput="adCampSetField(${idx}, 'duration_sec', Number(this.value) || 15)">
            </div>
            <div style="display:flex;align-items:flex-end;padding-bottom:6px;">
              <label class="ad-inline-toggle">
                <input type="checkbox" ${c.offline_cache ? "checked" : ""} onchange="adCampSetField(${idx}, 'offline_cache', this.checked)"> Guardar offline
              </label>
            </div>
          </div>`;
      } else if (isBanner) {
        specificHtml = `
          <div class="ad-grid-2">
            <div>
              <label class="ad-field-label">Ubicación del banner</label>
              <select class="admin-input" onchange="adCampSetField(${idx}, 'placement', this.value)">
                <option value="both" ${c.placement === "both" ? "selected" : ""}>Inicio y Ficha</option>
                <option value="home" ${c.placement === "home" ? "selected" : ""}>Solo Inicio</option>
                <option value="detail" ${c.placement === "detail" ? "selected" : ""}>Solo Ficha</option>
              </select>
            </div>
            <div>
              <label class="ad-field-label">Mostrar banner a</label>
              <select class="admin-input" onchange="adCampSetField(${idx}, 'audience', this.value)">
                <option value="free" ${c.audience === "free" ? "selected" : ""}>Solo Gratis (Free)</option>
                <option value="free_std" ${c.audience === "free_std" ? "selected" : ""}>Gratis y Estándar</option>
                <option value="all" ${c.audience === "all" ? "selected" : ""}>Todos</option>
              </select>
            </div>
          </div>`;
      } else if (isStartup) {
        specificHtml = `
          <div class="ad-grid-2">
            <div>
              <label class="ad-field-label">Insignia superior</label>
              <input type="text" class="admin-input" value="${_escAd(c.badge)}" placeholder="OFERTA LIMITADA" oninput="adCampSetField(${idx}, 'badge', this.value)">
            </div>
            <div>
              <label class="ad-field-label">Repetir cada (horas)</label>
              <input type="number" min="1" max="168" class="admin-input" value="${c.cooldown_h}" oninput="adCampSetField(${idx}, 'cooldown_h', Number(this.value) || 12)">
            </div>
          </div>
          <div class="ad-field-group">
            <label class="ad-field-label">Mostrar ventana inicial a</label>
            <select class="admin-input" onchange="adCampSetField(${idx}, 'audience', this.value)">
              <option value="free" ${c.audience === "free" ? "selected" : ""}>Solo usuarios Gratis (Free)</option>
              <option value="free_std" ${c.audience === "free_std" ? "selected" : ""}>Gratis y Estándar (invitar a Premium)</option>
              <option value="all" ${c.audience === "all" ? "selected" : ""}>Todos los usuarios</option>
            </select>
          </div>`;
      }

      const imgHasUrl = /^https?:\/\//i.test(c.image || "");
      return `
        <div class="ad-camp-card ${c.enabled ? "" : "is-disabled"}">
          <div class="ad-camp-head">
            <span class="ad-camp-pill">#${idx + 1} · ${meta.label}</span>
            <div class="ad-camp-head-actions">
              <label class="ad-inline-toggle">
                <input type="checkbox" ${c.enabled ? "checked" : ""} onchange="adCampToggleEnabled(${idx}, this.checked)"> Activo
              </label>
              <button type="button" class="ad-btn-del-camp" onclick="adCampRemove(${idx})">🗑️ Eliminar</button>
            </div>
          </div>

          <div class="ad-field-group">
            <label class="ad-field-label">Tipo de anuncio</label>
            <select class="admin-input" onchange="adCampChangeType(${idx}, this.value)">
              <option value="video_spot" ${isVideoSpot ? "selected" : ""}>🎬 Video Spot (BurstCloud / MP4)</option>
              <option value="video_card" ${isVideoCard ? "selected" : ""}>🖼️ Video · Tarjeta con Imagen</option>
              <option value="banner" ${isBanner ? "selected" : ""}>📌 Banner en App (Catálogo / Ficha)</option>
              <option value="startup" ${isStartup ? "selected" : ""}>🎁 Ventana al Iniciar App</option>
            </select>
          </div>

          ${specificHtml}

          <div class="ad-field-group">
            <label class="ad-field-label">Titular</label>
            <input type="text" class="admin-input" value="${_escAd(c.title)}" placeholder="Título del anuncio" oninput="adCampSetField(${idx}, 'title', this.value)">
          </div>

          <div class="ad-field-group">
            <label class="ad-field-label">Descripción / Subtítulo</label>
            <input type="text" class="admin-input" value="${_escAd(c.subtitle)}" placeholder="Descripción corta..." oninput="adCampSetField(${idx}, 'subtitle', this.value)">
          </div>

          <div class="ad-field-group">
            <label class="ad-field-label">${isVideoSpot ? "Imagen de respaldo / portada (opcional)" : "Imagen / banner (opcional)"}</label>
            <div class="ad-img-row">
              <input id="adCampImgUrl_${idx}" type="url" class="admin-input ad-img-input" value="${_escAd(c.image)}" placeholder="https://.../anuncio.jpg" oninput="adCampSetImageUrl(${idx}, this.value)">
              <input id="adCampImgFile_${idx}" type="file" accept="image/*" class="ad-file-hidden" onchange="adCampUploadImage(this, ${idx})">
              <button type="button" class="ad-btn-upload" onclick="document.getElementById('adCampImgFile_${idx}').click()">📤 Subir</button>
              <button type="button" class="ad-btn-del-img" title="Eliminar imagen" onclick="adCampClearImage(${idx})">🗑️ Img</button>
            </div>
            <div id="adCampImgSt_${idx}" class="ad-upload-status"></div>
            <img id="adCampImgPrev_${idx}" src="${imgHasUrl ? _escAd(c.image) : ""}" alt="" class="ad-img-preview ${imgHasUrl ? "" : "is-hidden"}">
          </div>

          <div class="ad-grid-2">
            <div>
              <label class="ad-field-label">Texto del botón</label>
              <input type="text" class="admin-input" value="${_escAd(c.cta)}" placeholder="Suscribirse" oninput="adCampSetField(${idx}, 'cta', this.value)">
            </div>
            <div>
              <label class="ad-field-label">Link (vacío = Telegram)</label>
              <input type="url" class="admin-input" value="${_escAd(c.url)}" placeholder="Vacío = Telegram" oninput="adCampSetField(${idx}, 'url', this.value)">
            </div>
          </div>
        </div>`;
    }).join("");
  };

  window.adCampAdd = function () {
    const sel = document.getElementById("adNewTypeSelect");
    const type = sel ? sel.value : "video_spot";
    adCampaigns.unshift(_newAdCampaign(type));
    window.adCampRender();
  };

  window.adCampRemove = function (idx) {
    const item = adCampaigns[idx];
    if (!item) return;
    const label = item.title || (AD_TYPE_META[item.type]?.label || "este anuncio");
    if (!confirm(`¿Eliminar "${label}"?\n\nRecuerda presionar "GUARDAR CAMPAÑAS DE ANUNCIOS EN LA NUBE" para aplicar el cambio.`)) return;
    adCampaigns.splice(idx, 1);
    window.adCampRender();
  };

  window.adCampToggleEnabled = function (idx, checked) {
    if (!adCampaigns[idx]) return;
    adCampaigns[idx].enabled = !!checked;
    window.adCampRender();
  };

  window.adCampChangeType = function (idx, newType) {
    if (!adCampaigns[idx] || !AD_TYPE_META[newType]) return;
    adCampaigns[idx].type = newType;
    if (newType === "video_spot" || newType === "video_card") {
      adCampaigns[idx].offline_cache = true;
    }
    window.adCampRender();
  };

  window.adCampSetField = function (idx, field, val) {
    if (!adCampaigns[idx]) return;
    adCampaigns[idx][field] = val;
  };

  window.adCampSetImageUrl = function (idx, val) {
    if (!adCampaigns[idx]) return;
    const clean = String(val || "").trim();
    adCampaigns[idx].image = clean;
    const prev = document.getElementById(`adCampImgPrev_${idx}`);
    if (prev) {
      if (/^https?:\/\//i.test(clean)) {
        prev.src = clean;
        prev.classList.remove("is-hidden");
      } else {
        prev.src = "";
        prev.classList.add("is-hidden");
      }
    }
  };

  window.adCampClearImage = function (idx) {
    if (!adCampaigns[idx]) return;
    adCampaigns[idx].image = "";
    const inp = document.getElementById(`adCampImgUrl_${idx}`);
    if (inp) inp.value = "";
    const prev = document.getElementById(`adCampImgPrev_${idx}`);
    if (prev) {
      prev.src = "";
      prev.classList.add("is-hidden");
    }
    const st = document.getElementById(`adCampImgSt_${idx}`);
    if (st) st.textContent = "Imagen quitada. Guarda en la nube para confirmar.";
  };

  window.adCampUploadImage = async function (fileInput, idx) {
    const file = fileInput && fileInput.files && fileInput.files[0];
    if (!file || !adCampaigns[idx]) return;
    const st = document.getElementById(`adCampImgSt_${idx}`);
    const setSt = (msg, isErr) => {
      if (!st) return;
      st.textContent = msg;
      st.style.color = isErr ? "#F87171" : "#38BDF8";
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
        pass = (prompt("Contraseña de Gato CMS para subir la imagen:") || "").trim();
        if (!pass) { setSt("Subida cancelada.", true); return; }
      }

      setSt("Subiendo a la nube...", false);
      const slot = `camp_${adCampaigns[idx].type}_${idx + 1}`;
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
      const inp = document.getElementById(`adCampImgUrl_${idx}`);
      if (inp) inp.value = j.url;
      window.adCampSetImageUrl(idx, j.url);
      setSt("✓ Imagen subida. Presiona Guardar para publicar.", false);
    } catch (e) {
      setSt("❌ " + e.message, true);
    } finally {
      fileInput.value = "";
    }
  };

  window.adCampBuildPayload = function (existingCfg) {
    const cleanList = adCampaigns.map(_normalizeAdCampaign);
    const activeStartup = cleanList.find(c => c.type === "startup" && c.enabled) || cleanList.find(c => c.type === "startup");
    const activeVideo = cleanList.find(c => (c.type === "video_card" || c.type === "video_spot") && c.enabled)
      || cleanList.find(c => c.type === "video_card" || c.type === "video_spot");

    const videoEnabled = !!document.getElementById("adVideoPromoEnabled")?.checked;
    const videoMin = Math.max(1, parseInt(document.getElementById("adVideoPromoMin")?.value || "10", 10) || 10);
    const repeatRaw = parseInt(document.getElementById("adVideoPromoRepeatMin")?.value ?? "20", 10);
    const videoRepeatMin = Number.isFinite(repeatRaw) ? Math.max(0, Math.min(180, repeatRaw)) : 20;
    const offlineAdsEnabled = !!document.getElementById("adOfflineEnabled")?.checked;

    return {
      ad_campaigns: cleanList,
      video_promo_enabled: videoEnabled,
      video_promo_min: videoMin,
      video_promo_repeat_min: videoRepeatMin,
      offline_ads_enabled: offlineAdsEnabled,
      // Espejo compatible para versiones previas de la app
      startup_offer_enabled: !!(activeStartup && activeStartup.enabled),
      startup_offer_badge: activeStartup ? (activeStartup.badge || "OFERTA LIMITADA") : (existingCfg?.startup_offer_badge || "OFERTA LIMITADA"),
      startup_offer_cooldown_h: activeStartup ? activeStartup.cooldown_h : (Number(existingCfg?.startup_offer_cooldown_h) || 12),
      startup_offer_audience: activeStartup ? activeStartup.audience : (existingCfg?.startup_offer_audience || "free"),
      startup_offer_title: activeStartup ? activeStartup.title : (existingCfg?.startup_offer_title || "Hazte Premium hoy"),
      startup_offer_desc: activeStartup ? activeStartup.subtitle : (existingCfg?.startup_offer_desc || ""),
      startup_offer_image: activeStartup ? activeStartup.image : "",
      startup_offer_cta: activeStartup ? (activeStartup.cta || "Aprovechar oferta") : "Aprovechar oferta",
      startup_offer_url: activeStartup ? activeStartup.url : "",
      video_promo_title: activeVideo ? activeVideo.title : (existingCfg?.video_promo_title || "Disfruta esta película sin interrupciones"),
      video_promo_sub: activeVideo ? activeVideo.subtitle : (existingCfg?.video_promo_sub || ""),
      video_promo_image: activeVideo ? activeVideo.image : "",
      video_promo_cta: activeVideo ? (activeVideo.cta || "Quitar anuncios ahora") : "Quitar anuncios ahora",
      video_promo_url: activeVideo ? activeVideo.url : ""
    };
  };
  // === FIN GESTOR DINÁMICO DE CAMPAÑAS ===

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
