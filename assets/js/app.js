(function () {
  const data = window.SITE_DATA;
  const state = {
    lang: localStorage.getItem("kx-lang") || "en",
    theme: localStorage.getItem("kx-theme") || "light",
    publicationYear: "all",
    publicationQuery: "",
    newsExpanded: false,
    publicationsExpanded: false,
    projectsExpanded: false
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function textFor(value) {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return value[state.lang] || value.en || Object.values(value)[0] || "";
    }
    return value || "";
  }

  function translationFor(key) {
    const translations = data.translations[state.lang] || data.translations.en;
    return translations[key] || data.translations.en[key] || "";
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function linkTargetAttributes(url) {
    const href = String(url || "").trim().toLowerCase();
    return href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")
      ? ""
      : ' target="_blank" rel="noopener noreferrer"';
  }

  function linkList(links, className = "link-list") {
    return `<div class="${className}">${links.map((link) => {
      return `<a href="${escapeHtml(link.url)}"${linkTargetAttributes(link.url)}>${escapeHtml(textFor(link.label))}</a>`;
    }).join("")}</div>`;
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    const icon = $("[data-theme-icon]");
    if (icon) icon.textContent = state.theme === "dark" ? "☾" : "◐";
  }

  function applyLanguage() {
    document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
    $$("[data-i18n]").forEach((node) => {
      const key = node.dataset.i18n;
      const value = translationFor(key);
      if (value) node.textContent = value;
    });
    $$("[data-i18n-aria-label]").forEach((node) => {
      const value = translationFor(node.dataset.i18nAriaLabel);
      if (value) node.setAttribute("aria-label", value);
    });
    $$("[data-i18n-tooltip]").forEach((node) => {
      const value = translationFor(node.dataset.i18nTooltip);
      if (value) node.dataset.tooltip = value;
    });
    const langLabel = $("[data-lang-label]");
    if (langLabel) langLabel.textContent = state.lang === "en" ? "中" : "EN";
    const langToggle = $("[data-lang-toggle]");
    if (langToggle) {
      langToggle.setAttribute("aria-label", state.lang === "en" ? "切换至中文" : "Switch to English");
    }
    renderAll();
    renderLastUpdated();
    updateVisitorPrivacyCopy();
    renderVisitorLocation();
  }

  function renderLastUpdated() {
    const field = $("[data-last-updated]");
    const value = data.site?.lastUpdated || "";
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!field || !match) return;

    const [, year, month, day] = match;
    field.dateTime = value;
    field.textContent = state.lang === "zh"
      ? `${Number(year)} 年 ${Number(month)} 月 ${Number(day)} 日`
      : new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC"
      }).format(new Date(`${value}T00:00:00Z`));
  }

  function renderProfileLinks() {
    const primary = ["Google Scholar", "ORCID", "OpenReview", "DBLP"];
    const links = primary
      .map((label) => data.profile.links.find((item) => item.label === label))
      .filter(Boolean);
    $("[data-profile-links]").innerHTML = links.map((link) => (
      `<a href="${escapeHtml(link.url)}" target="_blank" rel="noreferrer">${escapeHtml(link.label)}</a>`
    )).join("");
  }

  function renderResearchThemes() {
    $("[data-research-themes]").innerHTML = data.researchThemes.map((theme) => `
      <article class="theme-card ${escapeHtml(theme.tone)}">
        <div class="theme-marker" aria-hidden="true"></div>
        <h3>${escapeHtml(textFor(theme.title))}</h3>
        <p>${escapeHtml(textFor(theme.summary))}</p>
        <div class="tag-row">
          ${theme.keywords.map((keyword) => `<span>${escapeHtml(textFor(keyword))}</span>`).join("")}
        </div>
      </article>
    `).join("");
  }

  function renderNews() {
    const newsItems = [...data.news].sort((left, right) => Number(Boolean(right.pinned)) - Number(Boolean(left.pinned)));
    const visibleItems = state.newsExpanded ? newsItems : newsItems.slice(0, 5);
    const toggle = newsItems.length > 5 ? `
      <button class="news-toggle" type="button" data-news-toggle aria-expanded="${String(state.newsExpanded)}">
        ${escapeHtml(translationFor(state.newsExpanded ? "news.showLess" : "news.showMore"))}
        <span aria-hidden="true">${state.newsExpanded ? "↑" : "↓"}</span>
      </button>
    ` : "";
    $("[data-news]").innerHTML = visibleItems.map((item) => `
      <article class="timeline-item ${item.highlight ? "highlight" : ""}">
        <div class="timeline-meta">
          <time class="timeline-date">${escapeHtml(textFor(item.date))}</time>
          <span class="type-pill">${escapeHtml(textFor(item.type))}</span>
        </div>
        <div class="timeline-body">
          <p>${escapeHtml(textFor(item.title))}</p>
          ${item.links ? linkList(item.links, "mini-links") : ""}
        </div>
      </article>
    `).join("") + toggle;
  }

  function renderYearFilters() {
    const years = ["all", ...new Set(data.publications.map((pub) => String(pub.year)))];
    $("[data-year-filters]").innerHTML = years.map((year) => `
      <button type="button" class="${state.publicationYear === year ? "active" : ""}" data-year="${escapeHtml(year)}">
        ${year === "all" ? "All" : escapeHtml(year)}
      </button>
    `).join("");
  }

  function publicationMatches(pub) {
    const query = state.publicationQuery.trim().toLowerCase();
    const yearOk = state.publicationYear === "all" || String(pub.year) === state.publicationYear;
    if (!yearOk) return false;
    if (!query) return true;
    const badges = pub.badges || (pub.badge ? [pub.badge] : []);
    const haystack = [
      textFor(pub.title),
      textFor(pub.venue),
      badges.map((badge) => textFor(badge)).join(" "),
      textFor(pub.type),
      textFor(pub.summary),
      pub.authors.join(" "),
      pub.keywords.join(" ")
    ].join(" ").toLowerCase();
    return haystack.includes(query);
  }

  function renderPublications() {
    const publications = data.publications.filter(publicationMatches);
    const list = $("[data-publications]");
    if (!publications.length) {
      list.innerHTML = '<p class="empty-state">No publications match the current filter.</p>';
      return;
    }

    const visiblePublications = state.publicationsExpanded ? publications : publications.slice(0, 2);
    const toggle = publications.length > 2 ? `
      <button class="collection-toggle" type="button" data-publications-toggle aria-expanded="${String(state.publicationsExpanded)}" aria-controls="publication-list">
        ${escapeHtml(translationFor(state.publicationsExpanded ? "publications.showLess" : "publications.showMore"))}
        <span aria-hidden="true">${state.publicationsExpanded ? "↑" : "↓"}</span>
      </button>
    ` : "";
    list.innerHTML = visiblePublications.map((pub) => `
      <article class="publication-card">
        <div class="pub-meta">
          ${(pub.badges || (pub.badge ? [pub.badge] : [])).map((badge) => (
            `<span>${escapeHtml(textFor(badge))}</span>`
          )).join("")}
          <span>${escapeHtml(textFor(pub.type))}</span>
          <span>${escapeHtml(String(pub.year))}</span>
        </div>
        <h3>${escapeHtml(textFor(pub.title))}</h3>
        <p class="authors">${pub.authors.map((author) => {
          const isMe = author.replace("*", "") === data.profile.name;
          return `<span class="${isMe ? "me" : ""}">${escapeHtml(author)}</span>`;
        }).join(", ")}</p>
        <p class="venue">${escapeHtml(textFor(pub.venue))}</p>
        <p>${escapeHtml(textFor(pub.summary))}</p>
        <div class="tag-row">
          ${pub.keywords.map((keyword) => `<span>${escapeHtml(keyword)}</span>`).join("")}
        </div>
        <div class="card-actions">
          ${pub.links.map((link) => {
            return `<a href="${escapeHtml(link.url)}"${linkTargetAttributes(link.url)}>${escapeHtml(textFor(link.label))}</a>`;
          }).join("")}
          <button type="button" data-copy-bib="${escapeHtml(pub.id)}">BibTeX</button>
        </div>
      </article>
    `).join("") + toggle;
  }

  function renderProjects() {
    const visibleProjects = state.projectsExpanded ? data.projects : data.projects.slice(0, 2);
    const toggle = data.projects.length > 2 ? `
      <button class="collection-toggle" type="button" data-projects-toggle aria-expanded="${String(state.projectsExpanded)}" aria-controls="project-list">
        ${escapeHtml(translationFor(state.projectsExpanded ? "projects.showLess" : "projects.showMore"))}
        <span aria-hidden="true">${state.projectsExpanded ? "↑" : "↓"}</span>
      </button>
    ` : "";
    $("[data-projects]").innerHTML = visibleProjects.map((project) => `
      <article class="project-card">
        <figure>
          <img class="${project.imageFit === "contain" ? "contain" : ""}" src="${escapeHtml(project.image)}" alt="${escapeHtml(textFor(project.title))} visual summary" loading="lazy">
          <figcaption>${escapeHtml(textFor(project.status))}</figcaption>
        </figure>
        <div class="project-body">
          <h3>${escapeHtml(textFor(project.title))}</h3>
          <p>${escapeHtml(textFor(project.summary))}</p>
          <ul>
            ${project.bullets.map((bullet) => `<li>${escapeHtml(textFor(bullet))}</li>`).join("")}
          </ul>
          ${linkList(project.links, "card-actions")}
        </div>
      </article>
    `).join("") + toggle;
  }

  function renderTimelineBlock(items) {
    return items.map((item) => `
      <article class="cv-item">
        <time>${escapeHtml(textFor(item.period || item.date))}</time>
        <h4>${escapeHtml(textFor(item.title))}</h4>
        <p>${escapeHtml(textFor(item.institution || item.organization || ""))}</p>
        ${item.location ? `<span>${escapeHtml(textFor(item.location))}</span>` : ""}
        ${item.link ? `<a href="${escapeHtml(item.link)}"${linkTargetAttributes(item.link)}>View document</a>` : ""}
        ${item.links?.length ? linkList(item.links, "mini-links") : ""}
      </article>
    `).join("");
  }

  function renderCv() {
    $("[data-education]").innerHTML = renderTimelineBlock(data.education);
    $("[data-honors]").innerHTML = renderTimelineBlock(data.honors);
    $("[data-academic-talks]").innerHTML = renderTimelineBlock(data.academicTalks);
    $("[data-services]").innerHTML = data.services.map((group) => `
      <article class="service-group">
        <h4>${escapeHtml(group.category)}</h4>
        <div class="service-tags">
          ${group.items.map((item) => {
            if (item.url) {
              return `<a href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer">${escapeHtml(item.label)}</a>`;
            }
            return `<span>${escapeHtml(item.label)}</span>`;
          }).join("")}
        </div>
      </article>
    `).join("");
  }

  function emailAddress(email) {
    return typeof email === "string" ? email : email.address;
  }

  function renderEmailMenu() {
    const options = $("[data-email-options]");
    if (!options) return;

    options.innerHTML = data.profile.emails.map((email) => {
      const address = emailAddress(email);
      const label = typeof email === "string" ? address : textFor(email.label);
      const primary = typeof email === "object" && email.primary
        ? `<span class="email-primary">${escapeHtml(translationFor("email.primary"))}</span>`
        : "";

      return `
        <article class="email-option">
          <div class="email-option-copy">
            <div class="email-option-title">
              <strong>${escapeHtml(label)}</strong>
              ${primary}
            </div>
            <span>${escapeHtml(address)}</span>
          </div>
          <div class="email-option-actions">
            <a href="mailto:${escapeHtml(address)}" data-email-open>${escapeHtml(translationFor("email.open"))}</a>
            <button type="button" data-copy-email="${escapeHtml(address)}">${escapeHtml(translationFor("email.copy"))}</button>
          </div>
        </article>
      `;
    }).join("");

    const closeButton = $("[data-email-close]");
    if (closeButton) {
      const closeLabel = translationFor("email.close");
      closeButton.setAttribute("aria-label", closeLabel);
      closeButton.title = closeLabel;
    }
  }

  function renderContact() {
    $("[data-emails]").innerHTML = data.profile.emails.map((email) => {
      const address = escapeHtml(emailAddress(email));
      return `
        <li${email.primary ? ' class="contact-email-primary"' : ""}>
          <a href="mailto:${address}">${address}</a>
          ${email.primary ? `<span class="email-primary">${escapeHtml(translationFor("email.primary"))}</span>` : ""}
        </li>
      `;
    }).join("");
    $("[data-contact-links]").innerHTML = data.profile.links.map((link) => (
      `<li><a href="${escapeHtml(link.url)}"${linkTargetAttributes(link.url)}>${escapeHtml(link.label)}</a></li>`
    )).join("");
  }

  function renderAll() {
    renderProfileLinks();
    renderResearchThemes();
    renderNews();
    renderYearFilters();
    renderPublications();
    renderProjects();
    renderCv();
    renderEmailMenu();
    renderContact();
    $$("a[href]").forEach((link) => {
      if (!linkTargetAttributes(link.getAttribute("href"))) return;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    });
  }

  function showToast(message) {
    const toast = $("[data-toast]");
    toast.textContent = message;
    toast.classList.add("visible");
    window.setTimeout(() => toast.classList.remove("visible"), 1800);
  }

  async function copyText(value) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return;
    }

    const field = document.createElement("textarea");
    field.value = value;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    if (!copied) throw new Error("Copy failed");
  }

  const visitorIdKey = "kx-visitor-id";
  const mainlandProbeCacheKey = "kx-mainland-location";
  const mainlandProbeCacheMs = 6 * 60 * 60 * 1000;
  let visitorLocationLoaded = false;
  let visitorLocationData = null;
  let mainlandProbePromise = null;

  function analyticsBaseUrl() {
    return (data.analytics?.workerUrl || "").trim().replace(/\/+$/, "");
  }

  function analyticsEnabled() {
    return Boolean(analyticsBaseUrl());
  }

  function mainlandProbeUrl() {
    return (data.analytics?.mainlandProbeUrl || "").trim();
  }

  function browserTimezone() {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (error) {
      return "";
    }
  }

  function shouldProbeMainland() {
    const language = (navigator.language || "").toLowerCase();
    return browserTimezone() === "Asia/Shanghai" || language === "zh-cn" || language.startsWith("zh-cn-");
  }

  function readMainlandProbeCache() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(mainlandProbeCacheKey) || "null");
      return cached && Date.now() - Number(cached.savedAt || 0) < mainlandProbeCacheMs
        ? cached.value || null
        : null;
    } catch (error) {
      return null;
    }
  }

  function writeMainlandProbeCache(value) {
    try {
      sessionStorage.setItem(mainlandProbeCacheKey, JSON.stringify({ savedAt: Date.now(), value }));
    } catch (error) {
      // Analytics remains functional when browser storage is unavailable.
    }
  }

  async function requestMainlandProbe() {
    const url = mainlandProbeUrl();
    if (!url || !shouldProbeMainland()) return null;

    const cached = readMainlandProbeCache();
    if (cached) return cached;

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 1800);
    try {
      const response = await fetch(url, {
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controller.signal
      });
      if (!response.ok) return null;
      const payload = await response.json();
      const location = Array.isArray(payload?.data?.location) ? payload.data.location : [];
      const country = String(location[0] || "").trim();
      if (payload?.ret !== "ok" || !payload?.data?.ip || !["cn", "china", "中国"].includes(country.toLowerCase())) {
        return null;
      }
      const result = {
        provider: "ipip",
        ip: String(payload.data.ip),
        country,
        region: String(location[1] || ""),
        city: String(location[2] || ""),
        isp: String(location[4] || location[3] || "")
      };
      writeMainlandProbeCache(result);
      return result;
    } catch (error) {
      return null;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function loadMainlandProbe() {
    if (!mainlandProbePromise) mainlandProbePromise = requestMainlandProbe();
    return mainlandProbePromise;
  }

  function configureAnalyticsAdminLink() {
    const container = $("[data-visitor-admin]");
    const link = $("[data-visitor-admin-link]");
    if (!container || !link) return;

    const baseUrl = analyticsBaseUrl();
    container.hidden = !baseUrl;
    if (baseUrl) link.href = `${baseUrl}/admin`;
  }

  function formatCount(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return "--";
    return new Intl.NumberFormat("en-US").format(number);
  }

  function setVisitorCount(name, value) {
    const field = $(`[data-visitor-${name}]`);
    if (field) field.textContent = formatCount(value);
  }

  function applyVisitorStats(stats) {
    if (!stats) return;
    setVisitorCount("pv", stats.pv);
    setVisitorCount("uv", stats.uv);
  }

  function getVisitorId() {
    try {
      let id = localStorage.getItem(visitorIdKey);
      if (!id) {
        id = window.crypto?.randomUUID
          ? window.crypto.randomUUID()
          : `v-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        localStorage.setItem(visitorIdKey, id);
      }
      return id;
    } catch (error) {
      return "";
    }
  }

  function updateVisitorPrivacyCopy() {
    const note = $("[data-visitor-privacy]");
    if (!note) return;
    const key = analyticsEnabled() ? "visitor.privacy.stored" : "visitor.privacy.notStored";
    note.dataset.i18n = key;
    note.textContent = translationFor(key);
  }

  async function loadPrivateVisitorStats() {
    const baseUrl = analyticsBaseUrl();
    if (!baseUrl) return;
    try {
      const response = await fetch(`${baseUrl}/api/stats`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Stats lookup failed: ${response.status}`);
      applyVisitorStats(await response.json());
    } catch (error) {
      // Keep the public counter fallback visible if the private endpoint is unavailable.
    }
  }

  async function trackVisit() {
    const baseUrl = analyticsBaseUrl();
    if (!baseUrl) return;

    try {
      const mainlandProbe = await loadMainlandProbe();
      const payload = {
        visitorId: getVisitorId(),
        path: `${window.location.pathname}${window.location.search}`,
        title: document.title,
        referrer: document.referrer,
        language: navigator.language,
        screen: window.screen ? `${window.screen.width}x${window.screen.height}` : "",
        timezone: browserTimezone(),
        mainlandProbe
      };
      const response = await fetch(`${baseUrl}/api/visit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
        keepalive: true
      });
      if (!response.ok) throw new Error(`Visit tracking failed: ${response.status}`);
      const result = await response.json();
      applyVisitorStats(result.stats);
    } catch (error) {
      loadPrivateVisitorStats();
    }
  }

  function normalizePrivateLocation(location) {
    return {
      ip: location.ip,
      city: location.location?.city,
      region: location.location?.region,
      country: location.location?.country,
      countryCode: location.location?.countryCode || location.location?.country,
      org: location.network?.organization || location.network?.asn,
      timezone: location.location?.timezone
    };
  }

  function normalizeIpApiLocation(location) {
    return {
      ip: location.ip,
      city: location.city,
      region: location.region,
      country: location.country_name,
      countryCode: location.country_code,
      org: location.org || location.asn,
      timezone: location.timezone
    };
  }

  function normalizeMainlandLocation(location) {
    return {
      source: "mainland",
      ip: location.ip,
      city: location.city,
      region: location.region,
      country: location.country,
      countryCode: "CN",
      org: location.isp,
      timezone: "Asia/Shanghai"
    };
  }

  async function fetchVisitorLocation() {
    const mainlandLocation = await loadMainlandProbe();
    if (mainlandLocation) return normalizeMainlandLocation(mainlandLocation);

    const baseUrl = analyticsBaseUrl();
    if (baseUrl) {
      const response = await fetch(`${baseUrl}/api/me`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Private IP location lookup failed: ${response.status}`);
      return normalizePrivateLocation(await response.json());
    }

    const response = await fetch("https://ipapi.co/json/", { cache: "no-store" });
    if (!response.ok) throw new Error(`IP location lookup failed: ${response.status}`);
    return normalizeIpApiLocation(await response.json());
  }

  function setVisitorField(name, value) {
    const field = $(`[data-visitor-${name}]`);
    if (!field) return;
    if (value) {
      delete field.dataset.i18n;
      field.textContent = value;
      return;
    }
    field.dataset.i18n = "visitor.notAvailable";
    field.textContent = translationFor("visitor.notAvailable");
  }

  function setVisitorStatus(key) {
    const status = $("[data-visitor-status]");
    if (!status) return;
    status.dataset.i18n = key;
    status.textContent = translationFor(key);
  }

  function renderVisitorLocation() {
    if (!visitorLocationData) return;
    const formatter = window.VISITOR_LOCATION_FORMATTER;
    const location = formatter?.format
      ? formatter.format(visitorLocationData, state.lang)
      : {
          ...visitorLocationData,
          place: [visitorLocationData.city, visitorLocationData.region, visitorLocationData.country]
            .filter(Boolean)
            .join(", ")
        };
    setVisitorField("ip", location.ip);
    setVisitorField("place", location.place);
    setVisitorField("org", location.org);
    setVisitorField("timezone", location.timezone);
  }

  function openVisitorModal() {
    const modal = $("[data-visitor-modal]");
    if (!modal) return;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    loadVisitorLocation();
  }

  function closeVisitorModal() {
    const modal = $("[data-visitor-modal]");
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
  }

  function setEmailMenu(open, returnFocus = false) {
    const picker = $("[data-email-picker]");
    const trigger = $("[data-email-trigger]");
    const popover = $("[data-email-popover]");
    if (!picker || !trigger || !popover) return;

    popover.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
    picker.classList.toggle("open", open);

    if (open) {
      window.requestAnimationFrame(() => $("[data-email-open]", popover)?.focus());
    } else if (returnFocus) {
      trigger.focus();
    }
  }

  async function loadVisitorLocation() {
    if (visitorLocationLoaded) return;
    setVisitorStatus("visitor.status.loading");

    try {
      visitorLocationData = await fetchVisitorLocation();
      renderVisitorLocation();
      setVisitorStatus("visitor.status.loaded");
      visitorLocationLoaded = true;
    } catch (error) {
      setVisitorStatus("visitor.status.error");
    }
  }

  function bindEvents() {
    $("[data-theme-toggle]").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      localStorage.setItem("kx-theme", state.theme);
      applyTheme();
    });

    $("[data-lang-toggle]").addEventListener("click", () => {
      state.lang = state.lang === "en" ? "zh" : "en";
      localStorage.setItem("kx-lang", state.lang);
      applyLanguage();
    });

    $("[data-publication-search]").addEventListener("input", (event) => {
      state.publicationQuery = event.target.value;
      state.publicationsExpanded = Boolean(state.publicationQuery.trim());
      renderPublications();
    });

    $("[data-year-filters]").addEventListener("click", (event) => {
      const button = event.target.closest("button[data-year]");
      if (!button) return;
      state.publicationYear = button.dataset.year;
      state.publicationsExpanded = state.publicationYear !== "all";
      renderYearFilters();
      renderPublications();
    });

    $("[data-publications]").addEventListener("click", (event) => {
      if (!event.target.closest("[data-publications-toggle]")) return;
      state.publicationsExpanded = !state.publicationsExpanded;
      renderPublications();
    });

    $("[data-projects]").addEventListener("click", (event) => {
      if (!event.target.closest("[data-projects-toggle]")) return;
      state.projectsExpanded = !state.projectsExpanded;
      renderProjects();
    });

    $("[data-news]").addEventListener("click", (event) => {
      if (!event.target.closest("[data-news-toggle]")) return;
      state.newsExpanded = !state.newsExpanded;
      renderNews();
    });

    const emailPicker = $("[data-email-picker]");
    const emailTrigger = $("[data-email-trigger]");
    emailTrigger?.addEventListener("click", () => {
      setEmailMenu(emailTrigger.getAttribute("aria-expanded") !== "true");
    });

    $("[data-email-close]")?.addEventListener("click", () => setEmailMenu(false, true));

    document.addEventListener("click", async (event) => {
      const copyEmailButton = event.target.closest("[data-copy-email]");
      if (copyEmailButton) {
        try {
          await copyText(copyEmailButton.dataset.copyEmail);
          showToast(translationFor("email.copied"));
        } catch (error) {
          showToast(translationFor("email.copyFailed"));
        }
        return;
      }

      if (event.target.closest("[data-email-open]")) setEmailMenu(false);
      if (emailPicker && !emailPicker.contains(event.target)) setEmailMenu(false);

      const bibButton = event.target.closest("[data-copy-bib]");
      if (!bibButton) return;
      const pub = data.publications.find((item) => item.id === bibButton.dataset.copyBib);
      if (!pub) return;
      try {
        await copyText(pub.bibtex);
        showToast("BibTeX copied");
      } catch (error) {
        showToast("Copy failed");
      }
    });

    $("[data-print-cv]").addEventListener("click", () => window.print());

    const visitorCounter = $("[data-visitor-counter]");
    if (visitorCounter) {
      visitorCounter.addEventListener("click", openVisitorModal);
    }

    $$("[data-visitor-close]").forEach((button) => {
      button.addEventListener("click", closeVisitorModal);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      closeVisitorModal();
      if (emailTrigger?.getAttribute("aria-expanded") === "true") {
        setEmailMenu(false, true);
      }
    });

    window.addEventListener("scroll", () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? window.scrollY / max : 0;
      $("[data-scroll-progress]").style.transform = `scaleX(${ratio})`;
      $("[data-header]").classList.toggle("scrolled", window.scrollY > 16);
    }, { passive: true });
  }

  function init() {
    $("[data-year]").textContent = new Date().getFullYear();
    applyTheme();
    configureAnalyticsAdminLink();
    applyLanguage();
    bindEvents();
    trackVisit();
    loadPrivateVisitorStats();
  }

  init();
})();
