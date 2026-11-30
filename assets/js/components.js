/* ============================================================
   SYS.c — reusable view components (cards, chips, map, drawer)
   ============================================================ */
window.SYS = window.SYS || {};

(function () {
  "use strict";
  const u = SYS.u, store = SYS.store;
  const c = {};

  /* ---------- listing card ---------- */
  c.cardHTML = l => {
    const on = store.saved.has(l.id);
    return `
    <article class="card reveal" data-open="${l.id}" tabindex="0" role="link" aria-label="${u.esc(l.title)}">
      <div class="media">
        ${u.photoHTML(l)}<div class="media-fade"></div>
        <div class="tags">
          <span class="tag tag-mode">${SYS.MODE_SHORT[l.mode]}</span>
          ${l.verified ? `<span class="tag tag-verified">${u.icon("check", 11)} Verified</span>` : ""}
          ${l.featured ? `<span class="tag tag-featured">Featured</span>` : ""}
        </div>
        <button class="fav ${on ? "on" : ""}" data-fav="${l.id}" aria-label="${on ? "Remove from" : "Add to"} shortlist" aria-pressed="${on}">${u.heartSVG(on)}</button>
        <div class="price-onglass">${u.priceLabel(l)}</div>
      </div>
      <div class="body">
        <h3>${u.esc(l.title)}</h3>
        <div class="meta"><span>${u.icon("pin", 13)}</span><span>${u.esc(l.area)}</span><span class="sep"></span><span>${TYPE_LABEL[l.type]}</span><span class="sep"></span><span>${u.sizeLabel(l)}</span></div>
        <div class="foot">
          <div class="agent-mini"><span class="avatar" style="background:${u.avatarColor(l.gradient)}">${u.initials(l.agent.name)}</span>${u.esc(l.agent.name.split(" ")[0])}</div>
          <span class="rating">${u.icon("star", 13)} ${l.agent.rating}</span>
        </div>
      </div>
    </article>`;
  };

  /* ---------- small bits ---------- */
  c.trustChip = (ic, t, s) => `<div class="trust-chip"><span class="tc-ic">${u.icon(ic, 16)}</span><div><b>${t}</b><span>${s}</span></div></div>`;
  c.statusPill = (cls, label) => `<span class="status ${cls}">${label}</span>`;

  c.catIcon = name => {
    const I = {
      office: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M8 7h2M8 11h2M8 15h2M9 21v-3h2v3"/>',
      shop: '<path d="M4 9l1-4h14l1 4M5 9v11h14V9M4 9h16M9 20v-5h6v5"/>',
      warehouse: '<path d="M3 21V9l9-5 9 5v12M3 21h18M7 21v-7h10v7M7 14l10 0"/>',
      cafe: '<path d="M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 9h2a2 2 0 0 1 0 4h-2M6 21h11"/>',
      land: '<path d="M3 18l6-6 4 4 3-3 5 5M3 18h18M3 18v3h18v-3"/>',
      desk: '<path d="M4 9h16M6 9v9M18 9v9M4 18h16M9 9V6h6v3"/>',
    };
    return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${I[name] || I.office}</svg>`;
  };

  /* ---------- filter drawer body ---------- */
  c.drawerBodyHTML = () => {
    const f = store.filters;
    return `
      <div class="fgroup"><label class="fh">Property type</label><div class="chips" id="fTypes">${TYPES.map(t => `<button class="chip ${f.types.includes(t.id) ? "on" : ""}" data-type="${t.id}" type="button">${t.name}</button>`).join("")}</div></div>
      <div class="fgroup"><label class="fh">Division</label><div class="chips" id="fDivs">${DIVISIONS.map(d => `<button class="chip ${f.divisions.includes(d.id) ? "on" : ""}" data-div="${d.id}" type="button">${d.name} <span class="chip-bn">${d.bn}</span></button>`).join("")}</div></div>
      <div class="fgroup"><label class="fh">Price range (৳)</label>
        <div class="range-row"><input type="number" id="fMin" placeholder="Min" min="0" value="${u.esc(f.minPrice)}"><input type="number" id="fMax" placeholder="Max" min="0" value="${u.esc(f.maxPrice)}"></div>
        <div class="price-presets" id="fPresets">
          <button type="button" data-preset="50000">Under ৳50k</button>
          <button type="button" data-preset="150000">Under ৳1.5L</button>
          <button type="button" data-preset="500000">Under ৳5L</button>
          <button type="button" data-preset="5000000">Under ৳50L</button>
        </div>
      </div>
      <div class="fgroup"><label class="fh" for="fSize">Minimum size (sqft)</label><input type="number" id="fSize" placeholder="e.g. 1000" min="0" value="${u.esc(f.minSize)}" class="field-input"></div>
      <div class="fgroup"><label class="checkline"><input type="checkbox" id="fVerified" ${f.verifiedOnly ? "checked" : ""}> Verified listings only</label></div>`;
  };

  /* ---------- map ---------- */
  c.mapSVG = (listings, highlightId) => {
    const latMin = 20.6, latMax = 26.6, lngMin = 88.0, lngMax = 92.7, W = 1000, H = 560, pad = 60;
    const project = (lat, lng) => [pad + ((lng - lngMin) / (lngMax - lngMin)) * (W - pad * 2), pad + ((latMax - lat) / (latMax - latMin)) * (H - pad * 2)];
    const pins = listings.map(l => {
      const [x, y] = project(l.lat, l.lng);
      const hot = highlightId && l.id === highlightId;
      return `<g class="map-pin ${hot ? "hot" : ""}" data-id="${l.id}" transform="translate(${x},${y})" role="button" tabindex="0" aria-label="${u.esc(l.title)}"><circle class="pin-halo" r="${hot ? 22 : 18}"/><circle class="pin-dot" r="${hot ? 11 : 9}"/><circle class="pin-core" r="3.4"/></g>`;
    }).join("");
    return `
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Stylised map of Bangladesh with listing locations">
      <defs>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DFEAE2"/><stop offset="1" stop-color="#CBDCCF"/></linearGradient>
        <linearGradient id="land" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F5F1E6"/><stop offset="1" stop-color="#E9E2D0"/></linearGradient>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#sea)"/>
      <path d="M120 90 C 260 40, 420 70, 520 120 C 640 90, 820 110, 900 190 C 960 260, 900 360, 800 400 C 720 470, 560 500, 430 470 C 300 500, 170 450, 150 360 C 110 280, 90 180, 120 90 Z" fill="url(#land)" stroke="#D8D0BA" stroke-width="2"/>
      <path d="M300 120 C 360 220, 340 340, 430 460" stroke="#C4D8CB" stroke-width="6" fill="none" opacity=".7"/>
      <path d="M520 130 C 560 240, 640 300, 700 400" stroke="#C4D8CB" stroke-width="5" fill="none" opacity=".6"/>
      <path d="M200 200 C 260 240, 240 320, 300 380" stroke="#C4D8CB" stroke-width="4" fill="none" opacity=".5"/>
      ${pins}
    </svg>`;
  };

  /* ---------- dashboard bits ---------- */
  c.kpi = (k, v, d, dir, ic) => `
    <div class="kpi reveal"><div class="ic">${u.icon(ic, 17)}</div><div class="k">${k}</div><div class="v">${v}</div><div class="d ${dir || ""}">${d}</div></div>`;

  c.tl = (cls, mark, title, sub) => `
    <li><span class="tl-dot ${cls}">${mark}</span><div class="tl-body"><b>${title}</b><span>${sub}</span></div></li>`;

  c.emptyState = (title, sub, ctaHref, ctaLabel) => `
    <div class="empty reveal"><div class="empty-ic">${u.icon("search", 40)}</div><h3>${title}</h3><p>${sub}</p>${ctaHref ? `<a href="${ctaHref}" data-link class="btn btn-primary" style="margin-top:16px;">${ctaLabel || "Browse spaces"}</a>` : ""}</div>`;

  SYS.c = c;
})();
