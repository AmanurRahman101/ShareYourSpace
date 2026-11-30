/* ============================================================
   SYS.v — page views, detail page, modals, listing form
   ============================================================ */
window.SYS = window.SYS || {};

(function () {
  "use strict";
  const u = SYS.u, store = SYS.store, c = SYS.c;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const v = {};
  let sortMode = "recent";

  const app = () => document.getElementById("app");

  /* ============================================================
     HOME
     ============================================================ */
  v.home = () => {
    const featured = LISTINGS.filter(l => l.featured).slice(0, 6);
    const recent = LISTINGS.slice(0, 6);
    app().innerHTML = `
    <section class="hero">
      <div class="wrap hero-grid">
        <div class="hero-copy">
          <span class="eyebrow reveal"><span class="eyebrow-dot"></span> Bangladesh's commercial marketplace</span>
          <h1 class="reveal">Find the <em>right space</em><br>for your next big move.</h1>
          <p class="lead reveal">Buy, rent or lease verified offices, shops, warehouses and land across all 8 divisions — transparent pricing, local experts, local payments.</p>
          <div class="search-shell reveal" id="heroSearch">
            <div class="mode-tabs" id="heroModes" role="tablist" aria-label="Transaction type">
              <button data-mode="all" class="on" type="button">All</button><button data-mode="rent" type="button">Rent</button>
              <button data-mode="sale" type="button">Buy</button><button data-mode="lease" type="button">Lease</button>
            </div>
            <div class="search-field"><label for="heroDiv">Location</label><select id="heroDiv"><option value="">All Bangladesh</option>${DIVISIONS.map(d => `<option value="${d.id}">${d.name}</option>`).join("")}</select></div>
            <div class="search-field"><label for="heroType">Space type</label><select id="heroType"><option value="">Any type</option>${TYPES.map(t => `<option value="${t.id}">${t.name}</option>`).join("")}</select></div>
            <div class="search-field"><label for="heroBudget">Budget</label><select id="heroBudget"><option value="">Any budget</option><option value="50000">Under ৳50,000</option><option value="150000">Under ৳1,50,000</option><option value="5000000">Under ৳50,00,000</option></select></div>
            <button class="search-submit" id="heroGo" aria-label="Search spaces">${u.icon("search", 20)}</button>
          </div>
          <div class="hero-stats reveal">
            <div class="stat"><b class="mono">2,400+</b><span>verified spaces</span></div>
            <div class="stat"><b class="mono">8</b><span>divisions covered</span></div>
            <div class="stat"><b class="mono">৳120cr+</b><span>in deals closed</span></div>
          </div>
        </div>
        <div class="hero-visual reveal-scale" aria-hidden="true">
          <div class="hv-card hv-1">${u.photoHTML(LISTINGS[0], 0)}</div>
          <div class="hv-card hv-2">${u.photoHTML(LISTINGS[1], 0)}</div>
          <div class="hv-card hv-3">${u.photoHTML(LISTINGS[5], 0)}</div>
          <div class="hv-badge hv-b1"><span class="hv-num mono">৳1.2L+</span><span>avg. monthly rent</span></div>
          <div class="hv-badge hv-b2"><span class="dot"></span> 128 new spaces today</div>
        </div>
      </div>
    </section>

    <section class="section wrap">
      <div class="section-head reveal"><div><h2>Browse by space type</h2><p>Whatever your business needs, there's a space for it.</p></div></div>
      <div class="cat-row">
        ${TYPES.map((t, i) => `<button class="cat-chip reveal" data-cat="${t.id}" type="button" style="--d:${i * 50}ms"><span class="ic">${c.catIcon(t.icon)}</span><span>${t.name}</span></button>`).join("")}
      </div>
    </section>

    <section class="section wrap">
      <div class="section-head reveal"><div><h2>Featured spaces</h2><p>Hand-picked, verified listings from trusted agents.</p></div><a href="#/listings" data-link class="link-more">View all spaces ${u.icon("arrow", 15)}</a></div>
      <div class="grid">${featured.map(c.cardHTML).join("")}</div>
    </section>

    <section class="section wrap">
      <div class="section-head reveal"><div><h2>Fresh on the market</h2><p>The latest listings added across Bangladesh.</p></div><a href="#/listings" data-link class="link-more">Browse all ${u.icon("arrow", 15)}</a></div>
      <div class="grid">${recent.map(c.cardHTML).join("")}</div>
    </section>

    <section class="section wrap">
      <div class="how-strip reveal">
        <div class="how-strip-head"><h2>How it works</h2><a href="#/how" data-link class="link-more">Full guide ${u.icon("arrow", 15)}</a></div>
        <div class="how-steps-mini">
          ${[["search", "Discover", "Search verified spaces by type, area and budget."], ["cal", "Tour", "Book a site visit or video walkthrough in a tap."], ["wallet", "Pay smart", "Reserve with bKash, Nagad or Rocket — pay after you visit."], ["doc", "Move in", "We handle paperwork, handover and fit-out partners."]]
            .map(([ic, t, d], i) => `<div class="hsm"><span class="hsm-n mono">0${i + 1}</span><span class="hsm-ic">${u.icon(ic, 20)}</span><div><b>${t}</b><span>${d}</span></div></div>`).join("")}
        </div>
      </div>
    </section>

    <section class="section wrap reveal">
      <div class="map-shell map-shell-lg">${c.mapSVG(LISTINGS.slice(0, 10))}<div class="map-legend">${u.icon("pin", 14)} 2,400+ spaces across Bangladesh</div><a href="#/map" data-link class="map-cta">Open full map ${u.icon("arrow", 14)}</a></div>
    </section>`;
    wireHome();
  };

  function wireHome() {
    $$("#heroModes button").forEach(b => b.addEventListener("click", () => { $$("#heroModes button").forEach(x => x.classList.toggle("on", x === b)); }));
    $("#heroGo").addEventListener("click", () => {
      store.mode = $("#heroModes button.on").dataset.mode;
      const div = $("#heroDiv").value, type = $("#heroType").value, budget = $("#heroBudget").value;
      store.filters = { types: type ? [type] : [], divisions: div ? [div] : [], minPrice: "", maxPrice: budget, verifiedOnly: false, minSize: "" };
      store.query = ""; location.hash = "#/listings";
    });
    $$("[data-cat]").forEach(ch => ch.addEventListener("click", () => {
      store.mode = "all";
      store.filters = { types: [ch.dataset.cat], divisions: [], minPrice: "", maxPrice: "", verifiedOnly: false, minSize: "" };
      location.hash = "#/listings";
    }));
  }

  /* ============================================================
     LISTINGS
     ============================================================ */
  v.listings = () => {
    app().innerHTML = `
    <section class="section wrap listings-page">
      <div class="section-head">
        <div><h2>${store.mode === "all" ? "All spaces" : SYS.MODE_LABEL[store.mode] + " spaces"}</h2><p id="resultCount"></p></div>
        <div class="seg" id="modeSeg" role="tablist" aria-label="Transaction type">${["all", "rent", "sale", "lease"].map(m => `<button data-mode="${m}" class="${store.mode === m ? "on" : ""}" type="button">${m === "all" ? "All" : SYS.MODE_SHORT[m]}</button>`).join("")}</div>
      </div>
      <div class="toolbar">
        <button class="filter-toggle" id="openFilters" type="button">${u.icon("layers", 15)} Filters <span class="fdot" id="filterCount" style="display:${store.activeFilterCount() ? "inline" : "none"}">${store.activeFilterCount()}</span></button>
        <div class="search-inline">
          <span class="si-ic">${u.icon("search", 15)}</span>
          <input id="listSearch" type="search" placeholder="Search by area, title, type…" value="${u.esc(store.query)}" aria-label="Search spaces">
          <button class="si-clear" id="searchClear" type="button" aria-label="Clear search" style="display:${store.query ? "grid" : "none"}">${u.icon("close", 13)}</button>
        </div>
        <div class="spacer"></div>
        <div class="seg" id="sortSeg" aria-label="Sort results"><button data-sort="recent" class="${sortMode === "recent" ? "on" : ""}" type="button">Recommended</button><button data-sort="low" class="${sortMode === "low" ? "on" : ""}" type="button">Price ↑</button><button data-sort="high" class="${sortMode === "high" ? "on" : ""}" type="button">Price ↓</button></div>
      </div>
      <div id="resultsGrid" class="grid"></div>
      <div id="emptyState"></div>
    </section>`;
    renderResults();
    wireListings();
  };

  function renderResults() {
    let results = store.filtered();
    if (sortMode === "low") results = [...results].sort((a, b) => a.price - b.price);
    if (sortMode === "high") results = [...results].sort((a, b) => b.price - a.price);
    if (sortMode === "recent") results = [...results].sort((a, b) => (b.featured - a.featured) || (b.verified - a.verified));
    $("#resultCount").innerHTML = `<b class="mono">${results.length}</b> ${results.length === 1 ? "space" : "spaces"} match your search`;
    const fc = $("#filterCount");
    const n = store.activeFilterCount();
    fc.textContent = n; fc.style.display = n ? "inline" : "none";
    if (!results.length) {
      $("#resultsGrid").innerHTML = "";
      $("#emptyState").innerHTML = `<div class="empty reveal"><div class="empty-ic">${u.icon("search", 40)}</div><h3>No spaces found</h3><p>Try widening your filters or clearing the search. Currently applied:</p><div class="chip-row" style="margin:14px 0;">${filterChips()}</div><button class="btn btn-primary" id="resetEmpty" type="button">Clear all filters</button></div>`;
      $("#resetEmpty").addEventListener("click", () => { store.resetFilters(); if (store.route !== "listings") location.hash = "#/listings"; else { renderResults(); wireListings(); } });
      return;
    }
    $("#emptyState").innerHTML = "";
    $("#resultsGrid").innerHTML = results.map(c.cardHTML).join("");
    SYS.initMotion();
  }

  function filterChips() {
    const f = store.filters, out = [];
    f.types.forEach(t => out.push(TYPE_LABEL[t])); f.divisions.forEach(d => out.push(DIV_LABEL[d]));
    if (f.minPrice) out.push("Min " + u.money(f.minPrice)); if (f.maxPrice) out.push("Max " + u.money(f.maxPrice));
    if (f.minSize) out.push(f.minSize + "+ sqft"); if (f.verifiedOnly) out.push("Verified");
    if (store.query.trim()) out.push('"' + store.query.trim() + '"');
    return out.length ? out.map(x => `<span class="chip on chip-static">${u.esc(x)}</span>`).join("") : `<span class="chip-static none">none</span>`;
  }

  function wireListings() {
    $$("#modeSeg button").forEach(b => b.addEventListener("click", () => { store.mode = b.dataset.mode; $$("#modeSeg button").forEach(x => x.classList.toggle("on", x === b)); renderResults(); }));
    $$("#sortSeg button").forEach(b => b.addEventListener("click", () => { sortMode = b.dataset.sort; $$("#sortSeg button").forEach(x => x.classList.toggle("on", x === b)); renderResults(); }));
    $("#openFilters").addEventListener("click", SYS.openDrawer);
    const si = $("#listSearch");
    if (si) {
      si.addEventListener("input", () => {
        store.query = si.value;
        const clr = $("#searchClear");
        if (clr) clr.style.display = si.value ? "grid" : "none";
        renderResults();
      });
      si.addEventListener("keydown", e => { if (e.key === "Enter") si.blur(); });
    }
    const sc = $("#searchClear");
    if (sc) sc.addEventListener("click", () => { store.query = ""; wireListingsRefresh(); });
  }
  function wireListingsRefresh() { v.listings(); }

  /* ============================================================
     MAP
     ============================================================ */
  v.map = () => {
    app().innerHTML = `
    <section class="section wrap listings-page">
      <div class="section-head"><div><h2>Explore the map</h2><p>Tap a pin to preview a space.</p></div><a href="#/listings" data-link class="btn btn-ghost">List view</a></div>
      <div class="map-shell map-shell-lg reveal-scale">${c.mapSVG(LISTINGS)}<div class="map-legend">${u.icon("pin", 14)} ${LISTINGS.length} featured spaces</div></div>
    </section>`;
  };
  /* ============================================================
     SAVED / SHORTLIST
     ============================================================ */
  v.saved = () => {
    const items = LISTINGS.filter(l => store.saved.has(l.id));
    app().innerHTML = `
    <section class="section wrap listings-page">
      <div class="section-head"><div><h2>Your shortlist</h2><p>${items.length} saved ${items.length === 1 ? "space" : "spaces"}.</p></div><a href="#/buyer" data-link class="btn btn-ghost">Open buyer dashboard</a></div>
      ${items.length ? `<div class="grid">${items.map(c.cardHTML).join("")}</div>` : c.emptyState("Nothing saved yet", "Tap the heart on any listing to keep it here for later.", "#/listings", "Browse spaces")}
    </section>`;
  };

  /* ============================================================
     HOW IT WORKS
     ============================================================ */
  v.how = () => {
    const steps = [
      { ic: "search", t: "Discover verified spaces", d: "Every listing is checked for title, photos and pricing before it goes live. Look for the green Verified badge." },
      { ic: "cal", t: "Tour in person or virtually", d: "Book a site visit with the agent in a tap, or request a video walkthrough if you're working abroad." },
      { ic: "wallet", t: "Pay smart, locally", d: "Reserve with bKash, Nagad or Rocket. Deposits are held safely until you get the keys." },
      { ic: "doc", t: "Move in with support", d: "We coordinate paperwork, handover and fit-out partners across all 8 divisions." },
    ];
    const faqs = [
      ["Is ShareYourSpace free to use?", "Yes — browsing, shortlisting and contacting agents is free. Sellers can list a space free; we only earn when a deal closes."],
      ["How does verification work?", "Our team checks the title deed or tenancy documents, visits the property, and confirms pricing. Verified listings carry a green badge."],
      ["How do payments work?", "You can reserve with bKash, Nagad or Rocket. Funds stay in escrow until handover — you only pay the agent after you've seen the space."],
      ["Can I list from outside Dhaka?", "Absolutely. We cover all 8 divisions, and agents in Chattogram, Sylhet, Khulna and beyond list through the same platform."],
    ];
    app().innerHTML = `
    <section class="section wrap">
      <div class="page-head reveal">
        <span class="eyebrow">How it works</span>
        <h1>Commercial real estate, <em>without the guesswork.</em></h1>
        <p class="lead">ShareYourSpace brings LoopNet-style discovery and Airbnb-style simplicity to Bangladesh — built for local payments, local areas, and local trust.</p>
      </div>
      <div class="steps-grid">
        ${steps.map((s, i) => `<div class="step-card reveal" style="--d:${i * 70}ms"><span class="step-n mono">${String(i + 1).padStart(2, "0")}</span><span class="step-ic">${u.icon(s.ic, 22)}</span><h3>${s.t}</h3><p>${s.d}</p></div>`).join("")}
      </div>
      <div class="faq reveal">
        <h2>Common questions</h2>
        ${faqs.map(([q, a]) => `<details class="faq-item"><summary>${q}<span class="faq-chev">${u.icon("arrow", 15)}</span></summary><p>${a}</p></details>`).join("")}
      </div>
    </section>`;
    $$(".faq-item summary").forEach(s => s.addEventListener("click", e => {
      e.preventDefault();
      const d = s.parentElement, was = d.open;
      $$(".faq-item", d.parentElement).forEach(x => { x.open = false; });
      d.open = !was;
    }));
  };

  /* ============================================================
     LIST PROPERTY — 3 step wizard
     ============================================================ */
  let listStep = 0; const listData = {};
  v.list = () => {
    app().innerHTML = `
    <section class="section wrap">
      <div class="page-head reveal" style="text-align:center; margin-bottom:28px;">
        <span class="eyebrow">For owners & agents</span>
        <h1>List your commercial space</h1>
        <p class="lead" style="margin-left:auto;margin-right:auto;">Reach thousands of verified buyers and tenants. Free to list, verified within 24 hours.</p>
      </div>
      <div class="form-shell reveal">
        <div class="form-card">
          <div class="steps" id="formSteps" aria-hidden="true"><div class="step on"></div><div class="step"></div><div class="step"></div></div>
          <div class="steps-labels"><span class="${listStep === 0 ? "on" : ""}">The space</span><span class="${listStep === 1 ? "on" : ""}">Details & price</span><span class="${listStep === 2 ? "on" : ""}">You</span></div>
          <form id="listForm" novalidate></form>
        </div>
        <p class="form-note">Auto-saves as you go · Preview before publishing · Pricing guidance included</p>
      </div>
    </section>`;
    wireListForm();
  };

  function wireListForm() {
    listStep = 0; Object.keys(listData).forEach(k => delete listData[k]);
    renderListStep();
  }

  function renderListStep() {
    $$("#formSteps .step").forEach((s, i) => s.classList.toggle("on", i <= listStep));
    $$(".steps-labels span").forEach((s, i) => s.classList.toggle("on", i === listStep));
    const form = $("#listForm");
    if (listStep === 0) {
      form.innerHTML = `
        <div class="form-grid">
          <div class="field full"><label for="ldMode">I want to…</label><select id="ldMode"><option value="rent">Rent out</option><option value="sale">Sell</option><option value="lease">Lease</option></select></div>
          <div class="field"><label for="ldType">Space type</label><select id="ldType">${TYPES.map(t => `<option value="${t.id}">${t.name}</option>`).join("")}</select></div>
          <div class="field"><label for="ldDiv">Division</label><select id="ldDiv">${DIVISIONS.map(d => `<option value="${d.id}">${d.name} — ${d.bn}</option>`).join("")}</select></div>
          <div class="field full"><label for="ldArea">Area / neighbourhood</label><input id="ldArea" placeholder="e.g. Gulshan 2, Dhaka" autocomplete="address-level2"></div>
          <div class="field full"><label for="ldAddr">Full address</label><input id="ldAddr" placeholder="Road, block, city" autocomplete="street-address"></div>
        </div>
        <div class="form-actions"><span></span><button type="button" class="btn btn-primary" id="lsNext">Continue ${u.icon("arrow", 15)}</button></div>`;
      $("#lsNext").addEventListener("click", () => {
        listData.mode = $("#ldMode").value; listData.type = $("#ldType").value; listData.division = $("#ldDiv").value;
        listData.area = $("#ldArea").value.trim(); listData.address = $("#ldAddr").value.trim();
        if (!listData.area) { u.toast("Add an area or neighbourhood to continue", "pin"); $("#ldArea").focus(); return; }
        listStep = 1; renderListStep();
      });
    } else if (listStep === 1) {
      form.innerHTML = `
        <div class="form-grid">
          <div class="field"><label for="ldSize">Size (sqft)</label><input id="ldSize" type="number" min="0" placeholder="e.g. 1800"></div>
          <div class="field"><label for="ldPrice">Asking price (৳)</label><input id="ldPrice" type="number" min="0" placeholder="e.g. 150000"></div>
          <div class="field full"><label for="ldDesc">Describe the space</label><textarea id="ldDesc" placeholder="What makes it great? Access, condition, footfall, nearby landmarks…"></textarea></div>
          <div class="field full"><label>Amenities</label><div class="chips" id="ldAmen">${AMENITIES.map(a => `<button type="button" class="chip" data-amen="${a}">${a}</button>`).join("")}</div></div>
        </div>
        <div class="form-actions"><button type="button" class="btn btn-ghost" id="lsBack">Back</button><button type="button" class="btn btn-primary" id="lsNext">Continue ${u.icon("arrow", 15)}</button></div>`;
      $$("#ldAmen .chip").forEach(ch => ch.addEventListener("click", () => ch.classList.toggle("on")));
      $("#lsBack").addEventListener("click", () => { listStep = 0; renderListStep(); });
      $("#lsNext").addEventListener("click", () => {
        listData.size = +$("#ldSize").value || 0;
        listData.price = +$("#ldPrice").value || 0;
        listData.desc = $("#ldDesc").value.trim();
        listData.amenities = $$("#ldAmen .chip.on").map(ch => ch.dataset.amen);
        if (!listData.price) { u.toast("Add an asking price to continue", "wallet"); $("#ldPrice").focus(); return; }
        listStep = 2; renderListStep();
      });
    } else {
      form.innerHTML = `
        <div class="form-grid">
          <div class="field"><label for="ldName">Your name</label><input id="ldName" placeholder="Full name" autocomplete="name"></div>
          <div class="field"><label for="ldPhone">Phone</label><input id="ldPhone" type="tel" placeholder="+880 1XXX-XXXXXX" autocomplete="tel"></div>
          <div class="field full"><label>Photos</label>
            <label class="dropzone" id="dropzone" for="ldPhotos">
              <input id="ldPhotos" type="file" accept="image/*" multiple hidden>
              <span class="dz-ic">${u.icon("plus", 22)}</span>
              <b>Drop photos here or browse</b>
              <span>JPG / PNG · up to 10 images</span>
            </label>
          </div>
          <div class="field full"><label class="checkline"><input type="checkbox" id="ldConfirm"> I confirm I have the right to list this space and the details are accurate</label></div>
        </div>
        <div class="form-actions"><button type="button" class="btn btn-ghost" id="lsBack">Back</button><button type="button" class="btn btn-accent" id="lsSubmit">Submit for verification</button></div>`;
      const dz = $("#dropzone");
      $("#ldPhotos").addEventListener("change", e => {
        const n = e.target.files.length;
        dz.querySelector("b").textContent = n ? `${n} photo${n > 1 ? "s" : ""} selected` : "Drop photos here or browse";
      });
      ["dragover", "dragleave", "drop"].forEach(ev => dz.addEventListener(ev, e => {
        e.preventDefault();
        dz.classList.toggle("drag", ev === "dragover");
        if (ev === "drop") { const n = e.dataTransfer.files.length; if (n) dz.querySelector("b").textContent = `${n} photo${n > 1 ? "s" : ""} ready`; }
      }));
      $("#lsBack").addEventListener("click", () => { listStep = 1; renderListStep(); });
      $("#lsSubmit").addEventListener("click", () => {
        const name = $("#ldName").value.trim(), phone = $("#ldPhone").value.trim(), ok = $("#ldConfirm").checked;
        if (!name || !phone) { u.toast("Add your name and phone to submit", "mail"); return; }
        if (!ok) { u.toast("Please confirm you have the right to list this space", "shield"); return; }
        u.toast("Listing submitted — we'll verify within 24h", "check");
        setTimeout(() => location.hash = "#/listings", 900);
      });
    }
  }

  /* ============================================================
     DETAIL
     ============================================================ */
  v.detail = id => {
    const l = LISTINGS.find(x => x.id === id);
    if (!l) { location.hash = "#/listings"; return; }
    const on = store.saved.has(l.id);
    const comps = LISTINGS.filter(x => x.id !== l.id && x.type === l.type).slice(0, 2);
    app().innerHTML = `
    <section class="section wrap detail-page">
      <nav class="crumbs reveal" aria-label="Breadcrumb"><a href="#/listings" data-link>Spaces</a><span>/</span><span>${u.esc(TYPE_LABEL[l.type])}</span><span>/</span><b>${u.esc(l.area)}</b></nav>

      <div class="gallery reveal">
        <button class="gal-main" id="galMain" type="button" aria-label="View all photos">
          ${u.photoHTML(l, 0)}<span class="gal-count">${u.icon("eye", 14)} ${l.photos.length} photos</span>
        </button>
        <div class="gal-side">
          <button class="gal-thumb" data-gal="1" type="button" aria-label="Photo 2">${u.photoHTML(l, 1)}</button>
          <button class="gal-thumb" data-gal="2" type="button" aria-label="Photo 3">${u.photoHTML(l, 2)}</button>
        </div>
      </div>

      <div class="detail-top">
        <div>
          <div class="tag-row">
            <span class="tag tag-ink">${SYS.MODE_LABEL[l.mode]}</span>
            ${l.verified ? `<span class="tag tag-verified">${u.icon("check", 11)} Verified listing</span>` : `<span class="tag tag-owner">Owner listed</span>`}
            ${l.featured ? `<span class="tag tag-featured">Featured</span>` : ""}
          </div>
          <h1>${u.esc(l.title)}</h1>
          <div class="detail-sub">
            <span>${u.icon("pin", 15)}</span><span>${u.esc(l.address)}</span>
            <span class="dot-sep"></span><span>Posted ${l.posted}</span>
            <span class="status s-active">Available</span>
          </div>
        </div>
        <button class="btn btn-ghost" id="detailFav" type="button" aria-pressed="${on}" style="${on ? "color:var(--danger);" : ""}">${u.heartSVG(on)} <span>${on ? "Saved" : "Save"}</span></button>
      </div>

      <div class="detail-layout">
        <div class="detail-main">
          <div class="trust-row reveal">
            ${c.trustChip("shield", "Verified title", "Checked by our team")}
            ${c.trustChip("star", l.agent.rating + " agent rating", "from past deals")}
            ${c.trustChip("clock", "Fast response", "usually within 1 hour")}
          </div>

          <h2 class="d-h">About this space</h2>
          <p class="d-p">${u.esc(l.desc)}</p>

          <div class="spec-grid">
            <div class="spec"><div class="k">Size</div><div class="v mono">${u.sizeLabel(l)}</div></div>
            <div class="spec"><div class="k">Type</div><div class="v" style="font-size:17px;">${TYPE_LABEL[l.type]}</div></div>
            <div class="spec"><div class="k">Division</div><div class="v" style="font-size:17px;">${DIV_LABEL[l.division]}</div></div>
            ${l.yearBuilt ? `<div class="spec"><div class="k">Built</div><div class="v mono">${l.yearBuilt}</div></div>` : ""}
            ${l.floors ? `<div class="spec"><div class="k">Floors</div><div class="v mono">${l.floors}</div></div>` : ""}
            <div class="spec"><div class="k">Condition</div><div class="v" style="font-size:17px;">${l.condition}</div></div>
          </div>

          <h2 class="d-h">What this place offers</h2>
          <div class="amen-grid">${l.amenities.map(a => `<div class="amen"><span class="tick">${u.icon("check", 14)}</span>${a}</div>`).join("")}</div>

          <h2 class="d-h">Location</h2>
          <div class="map-shell" style="aspect-ratio:16/6;">${c.mapSVG([l], l.id)}</div>
          <p class="map-note">${u.icon("pin", 14)} Approximate location — exact address shared after tour booking.</p>

          ${comps.length ? `<h2 class="d-h">Similar spaces</h2><div class="grid grid-2">${comps.map(c.cardHTML).join("")}</div>` : ""}
        </div>

        <aside>
          <div class="book-card reveal">
            <div class="price mono">${u.priceLabel(l)}</div>
            <div class="price-sub">${l.unit === "total" ? "One-time purchase" : l.unit === "seat" ? "Per seat / month" : "Monthly rent"}${comps.length ? ` · market avg ~${u.money(Math.round(l.price * 1.08))}` : ""}</div>
            <div class="agent-row">
              <span class="avatar avatar-lg" style="background:${u.avatarColor(l.gradient)}">${u.initials(l.agent.name)}</span>
              <div class="agent-info"><b>${u.esc(l.agent.name)}</b><span>${l.agent.role} · ${u.icon("star", 12)} ${l.agent.rating}</span></div>
              <span class="tag tag-verified tag-xs">${u.icon("check", 10)}</span>
            </div>
            <div class="book-actions">
              <button class="btn btn-primary btn-block btn-lg" id="tourBtn" type="button">${u.icon("cal", 17)} Schedule a tour</button>
              <button class="btn btn-ghost btn-block" id="contactBtn" type="button">${u.icon("mail", 16)} Contact agent</button>
            </div>
            <div class="pay-methods" aria-label="Accepted payment methods"><span class="pm pm-pink">bKash</span><span class="pm pm-orange">Nagad</span><span class="pm pm-purple">Rocket</span></div>
            <div class="fineprint">Reserve now, pay the agent only after you visit.</div>
          </div>
        </aside>
      </div>
    </section>`;

    /* gallery */
    $("#galMain").addEventListener("click", () => openLightbox(l, 0));
    $$(".gal-thumb").forEach(t => t.addEventListener("click", () => openLightbox(l, +t.dataset.gal)));

    /* save */
    $("#detailFav").addEventListener("click", () => {
      const s = store.saved.has(l.id);
      if (s) { store.saved.delete(l.id); u.toast("Removed from shortlist", "heart"); }
      else { store.saved.add(l.id); u.toast("Saved to your shortlist", "heart"); }
      store.persistSaved(); SYS.updateSavedBadge();
      const b = $("#detailFav"); const now = store.saved.has(l.id);
      b.style.color = now ? "var(--danger)" : ""; b.setAttribute("aria-pressed", now);
      b.innerHTML = `${u.heartSVG(now)} <span>${now ? "Saved" : "Save"}</span>`;
    });

    $("#tourBtn").addEventListener("click", () => openTourModal(l));
    $("#contactBtn").addEventListener("click", () => openContactModal(l));
    $$(".map-pin").forEach(p => { p.addEventListener("click", () => v.detail(p.dataset.id)); });
  }

  /* ---------- photo lightbox ---------- */
  function openLightbox(l, idx) {
    u.openModal(`
      <button class="modal-x" data-close aria-label="Close gallery">${u.icon("close", 16)}</button>
      <div class="lightbox">
        <div class="lb-stage">${u.photoHTML(l, idx, "lb-img")}</div>
        <div class="lb-meta">
          <div><b>${u.esc(l.title)}</b><span>${u.esc(l.area)}</span></div>
          <div class="lb-count mono">${idx + 1} / ${l.photos.length}</div>
        </div>
        <div class="lb-thumbs">${l.photos.map((p, i) => `<button class="lb-thumb ${i === idx ? "on" : ""}" data-i="${i}" type="button" aria-label="Photo ${i + 1}"><img src="${p}" alt="" loading="lazy"></button>`).join("")}</div>
      </div>`);
    const stage = $(".lb-stage");
    const show = i => {
      stage.innerHTML = u.photoHTML(l, i, "lb-img");
      $$(".lb-thumb").forEach(t => t.classList.toggle("on", +t.dataset.i === i));
      $(".lb-count").textContent = `${i + 1} / ${l.photos.length}`;
    };
    $$(".lb-thumb").forEach(t => t.addEventListener("click", () => show(+t.dataset.i)));
    let sx = null;
    stage.addEventListener("touchstart", e => sx = e.touches[0].clientX, { passive: true });
    stage.addEventListener("touchend", e => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 40) show((idx + (dx < 0 ? 1 : -1) + l.photos.length) % l.photos.length), idx = (idx + (dx < 0 ? 1 : -1) + l.photos.length) % l.photos.length;
      sx = null;
    });
    bindModalClose();
  }

  /* ---------- tour & contact modals ---------- */
  function openTourModal(l) {
    u.openModal(`
      <button class="modal-x" data-close aria-label="Close">${u.icon("close", 16)}</button>
      <div class="modal-kicker">Site visit</div>
      <h3>Schedule a tour</h3><p class="modal-sub">Visit <b>${u.esc(l.title)}</b> with ${u.esc(l.agent.name.split(" ")[0])}.</p>
      <form id="tourForm" class="modal-form">
        <div class="field"><label for="tfDate">Preferred date</label><input type="date" id="tfDate" required min="${new Date().toISOString().slice(0, 10)}"></div>
        <div class="field"><label for="tfTime">Time slot</label><select id="tfTime" required><option>Morning (9–12)</option><option>Afternoon (12–4)</option><option>Evening (4–7)</option></select></div>
        <div class="field"><label for="tfPhone">Your phone</label><input type="tel" id="tfPhone" placeholder="+880 1XXX-XXXXXX" required></div>
        <button class="btn btn-primary btn-block btn-lg" type="submit">${u.icon("cal", 17)} Confirm tour request</button>
        <div class="fineprint">The agent will call to confirm. No payment now.</div>
      </form>`);
    bindModalClose();
    $("#tourForm").addEventListener("submit", e => {
      e.preventDefault();
      const d = new Date($("#tfDate").value);
      u.closeModal();
      u.toast(`Tour requested for ${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} — ${l.agent.name.split(" ")[0]} will call you`, "cal");
    });
  }

  function openContactModal(l) {
    u.openModal(`
      <button class="modal-x" data-close aria-label="Close">${u.icon("close", 16)}</button>
      <div class="modal-kicker">Enquiry</div>
      <h3>Contact ${u.esc(l.agent.name.split(" ")[0])}</h3>
      <p class="modal-sub">${l.agent.role} · ${u.icon("star", 12)} ${l.agent.rating} · <span class="mono">${l.agent.phone}</span></p>
      <form id="contactForm" class="modal-form">
        <div class="field"><label for="cfName">Your name</label><input id="cfName" required placeholder="Full name" autocomplete="name"></div>
        <div class="field"><label for="cfPhone">Phone</label><input id="cfPhone" type="tel" required placeholder="+880 1XXX-XXXXXX" autocomplete="tel"></div>
        <div class="field"><label for="cfMsg">Message</label><textarea id="cfMsg" placeholder="I'm interested in this space…"></textarea></div>
        <button class="btn btn-primary btn-block btn-lg" type="submit">${u.icon("send", 16)} Send enquiry</button>
      </form>`);
    bindModalClose();
    $("#contactForm").addEventListener("submit", e => { e.preventDefault(); u.closeModal(); u.toast("Enquiry sent — expect a call shortly", "mail"); });
  }

  /* ---------- legal modal ---------- */
  const LEGAL = {
    privacy: ["Privacy policy", "We only collect what we need: your name, phone number and the details of spaces you list or enquire about. Your phone number is shared with agents only when you send an enquiry or book a tour, and you can ask us to delete it anytime by messaging support."],
    terms: ["Terms of service", "ShareYourSpace is a marketplace — we connect buyers, tenants and owners but do not own, manage or guarantee any listed space. Verified badges mean our team checked the documents and visited the property; always do your own due diligence before paying. Payments are handled between you and the agent; we never hold funds outside escrow partners."],
    safety: ["Safety tips", "Never pay a deposit before visiting the space and meeting the agent in person. Verify the agent's ID and the title deed together. Use bKash/Nagad/Rocket escrow where offered, and keep every receipt. If something feels off, walk away and tell us — we investigate every report."],
  };
  function openLegal(key) {
    const [t, ...paras] = LEGAL[key] || LEGAL.privacy;
    u.openModal(`
      <button class="modal-x" data-close aria-label="Close">${u.icon("close", 16)}</button>
      <div class="modal-kicker">ShareYourSpace</div>
      <h3>${t}</h3>
      ${paras.map(p => `<p class="modal-sub" style="margin-bottom:14px;">${p}</p>`).join("")}
      <button class="btn btn-ghost btn-block" data-close type="button">Close</button>`);
    bindModalClose();
  }

  function bindModalClose() {
    $$("#modal [data-close]").forEach(b => b.addEventListener("click", u.closeModal));
  }

  /* ============================================================
     BUYER DASHBOARD
     ============================================================ */
  v.buyer = () => {
    const savedCount = store.saved.size;
    const recs = LISTINGS.filter(l => l.verified).slice(0, 3);
    const tours = [
      { l: LISTINGS[0], when: "Tomorrow · 11:00 AM", status: "s-tour", label: "Confirmed" },
      { l: LISTINGS[3], when: "Fri, 2 Dec · 4:30 PM", status: "s-pending", label: "Awaiting agent" },
    ];
    app().innerHTML = `
    <section class="dash wrap">
      <div class="dash-head reveal">
        <div>
          <span class="role-badge buyer">${u.icon("users", 14)} Buyer account</span>
          <h1>Assalam-o-Alaikum, Rahim</h1>
          <div class="hi">Here's what's happening with your property search.</div>
        </div>
        <a href="#/listings" data-link class="btn btn-primary">Find more spaces</a>
      </div>

      <div class="quick reveal">
        <a href="#/saved" data-link><span class="q-ic">${u.icon("heart", 19)}</span><div><b>${savedCount} shortlisted</b><span>Your saved spaces</span></div><span class="arrow">${u.icon("arrow", 16)}</span></a>
        <a href="#/buyer" data-link><span class="q-ic">${u.icon("cal", 19)}</span><div><b>${tours.length} upcoming tours</b><span>Manage visits</span></div><span class="arrow">${u.icon("arrow", 16)}</span></a>
        <a href="#/buyer" data-link><span class="q-ic">${u.icon("mail", 19)}</span><div><b>1 open enquiry</b><span>Messages from agents</span></div><span class="arrow">${u.icon("arrow", 16)}</span></a>
      </div>

      <div class="kpi-row">
        ${c.kpi("Shortlisted", savedCount, "+2 this week", "up", "heart")}
        ${c.kpi("Upcoming tours", tours.length, "next: tomorrow", "", "cal")}
        ${c.kpi("Open enquiries", 1, "1 awaiting reply", "", "mail")}
        ${c.kpi("Active deals", 1, "in paperwork", "", "doc")}
      </div>

      <div class="dash-grid">
        <div class="panel reveal">
          <h3>Your active deal</h3>
          <div class="sub">Gulshan 2 office floor · ৳1,80,000/mo</div>
          <ul class="timeline">
            ${c.tl("done", u.icon("check", 13), "Inspection completed", "2 days ago · you visited with Farhan")}
            ${c.tl("now", "2", "Offer & negotiation", "In progress · agent reviewing your offer")}
            ${c.tl("next", "3", "Documentation", "Draft lease & title check")}
            ${c.tl("next", "4", "Handover", "Estimated 18 Dec 2026")}
          </ul>
        </div>
        <div class="reveal">
          <div class="payout">
            <div class="lbl">Your next tour</div>
            <div class="amt">${u.esc(tours[0].l.title)}</div>
            <div class="payout-when">${tours[0].when}</div>
            <div class="meta"><div><b class="mono">${u.sizeLabel(tours[0].l)}</b>size</div><div><b>${DIV_LABEL[tours[0].l.division]}</b>location</div></div>
            <button class="btn btn-accent btn-block" style="margin-top:18px;" id="viewTour" type="button">View tour details</button>
          </div>
        </div>
      </div>

      <div class="dash-grid equal">
        <div class="panel reveal">
          <h3>Upcoming tours</h3>
          <div class="sub">Your scheduled site visits</div>
          ${tours.map(t => `
            <div class="lead">
              <span class="avatar" style="background:${u.avatarColor(t.l.gradient)}">${u.initials(t.l.agent.name)}</span>
              <div class="who"><b>${u.esc(t.l.title)}</b><span>${t.when} · with ${u.esc(t.l.agent.name.split(" ")[0])}</span></div>
              ${c.statusPill(t.status, t.label)}
            </div>`).join("")}
        </div>
        <div class="panel reveal">
          <h3>Recommended for you</h3>
          <div class="sub">Verified spaces matching your search</div>
          ${recs.map(l => `
            <div class="lead" data-open="${l.id}" role="link" tabindex="0" style="cursor:pointer;">
              <span class="thumb" style="${u.gradientFor(l.gradient)}"><img src="${l.photos[0]}" alt="" loading="lazy" onerror="this.remove()"></span>
              <div class="who"><b>${u.esc(l.title)}</b><span>${TYPE_LABEL[l.type]} · ${u.sizeLabel(l)}</span></div>
              <b class="rec-price mono">${u.priceLabel(l)}</b>
            </div>`).join("")}
        </div>
      </div>
    </section>`;
    $("#viewTour").addEventListener("click", () => openTourModal(tours[0].l));
  }

  /* ============================================================
     SELLER DASHBOARD
     ============================================================ */
  v.seller = () => {
    const myListings = LISTINGS.slice(0, 5).map((l, i) => ({
      ...l,
      views: [1240, 860, 430, 2100, 315][i],
      enquiries: [18, 9, 4, 27, 2][i],
      status: [["s-active", "Active"], ["s-active", "Active"], ["s-pending", "In review"], ["s-active", "Active"], ["s-paused", "Paused"]][i],
    }));
    const totalViews = myListings.reduce((a, b) => a + b.views, 0);
    const totalEnq = myListings.reduce((a, b) => a + b.enquiries, 0);
    const bars = [40, 65, 52, 78, 90, 60, 72];
    app().innerHTML = `
    <section class="dash wrap">
      <div class="dash-head reveal">
        <div>
          <span class="role-badge seller">${u.icon("building", 14)} Seller account</span>
          <h1>Welcome back, Farhan</h1>
          <div class="hi">Your listings are getting noticed — 32% more views this week.</div>
        </div>
        <a href="#/list" data-link class="btn btn-primary">${u.icon("plus", 15)} List a new space</a>
      </div>

      <div class="kpi-row">
        ${c.kpi("Total views", totalViews.toLocaleString("en-IN"), "+32% vs last week", "up", "eye")}
        ${c.kpi("Enquiries", totalEnq, "+6 new today", "up", "mail")}
        ${c.kpi("Active listings", myListings.filter(x => x.status[0] === "s-active").length, "of " + myListings.length + " total", "", "building")}
        ${c.kpi("Earnings (30d)", "৳4,80,000", "+12.4%", "up", "wallet")}
      </div>

      <div class="dash-grid">
        <div class="panel reveal">
          <h3>Your listings</h3>
          <div class="sub">Performance per space · updated live</div>
          <div class="tbl-wrap">
          <table class="tbl">
            <thead><tr><th>Space</th><th class="hide-sm">Status</th><th>Views</th><th class="hide-sm">Enquiries</th><th><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              ${myListings.map(l => `
                <tr>
                  <td><div class="space-cell"><span class="thumb" style="${u.gradientFor(l.gradient)}"><img src="${l.photos[0]}" alt="" loading="lazy" onerror="this.remove()"></span><div><b>${u.esc(l.title)}</b><span>${TYPE_LABEL[l.type]} · ${u.money(l.price)}${l.unit === "month" ? "/mo" : ""}</span></div></div></td>
                  <td class="hide-sm">${c.statusPill(l.status[0], l.status[1])}</td>
                  <td class="num mono">${l.views.toLocaleString("en-IN")}</td>
                  <td class="num mono hide-sm">${l.enquiries}</td>
                  <td><div class="row-actions">
                    <button class="icon-btn" title="View listing" data-open="${l.id}" type="button" aria-label="View ${u.esc(l.title)}">${u.icon("eye", 15)}</button>
                    <button class="icon-btn" title="Edit" id="editList" type="button" aria-label="Edit listing">${u.icon("doc", 15)}</button>
                  </div></td>
                </tr>`).join("")}
            </tbody>
          </table>
          </div>
        </div>

        <div class="dash-side">
          <div class="payout reveal">
            <div class="lbl">Available balance</div>
            <div class="amt mono">৳1,24,500</div>
            <div class="payout-when">Next payout · 5 Dec 2026 to bKash ••4471</div>
            <button class="btn btn-accent btn-block" style="margin-top:16px;" id="payoutBtn" type="button">Withdraw now</button>
          </div>
          <div class="panel reveal">
            <h3>Views this week</h3>
            <div class="sub">Across all your listings</div>
            <div class="bars">${bars.map((h, i) => `<div class="bar" style="height:${h}%;"><span>${["M","T","W","T","F","S","S"][i]}</span></div>`).join("")}</div>
          </div>
        </div>
      </div>

      <div class="dash-grid equal">
        <div class="panel reveal">
          <h3>Enquiries inbox</h3>
          <div class="sub">Buyers & tenants interested in your spaces</div>
          ${[
            ["Rahim Uddin", "Interested in Gulshan 2 office", "s-new", "New", "12m ago"],
            ["Ayesha K.", "Asked for a tour of Dhanmondi showroom", "s-new", "New", "1h ago"],
            ["Bilal H.", "Negotiating warehouse lease", "s-tour", "Tour set", "3h ago"],
          ].map(([n, m, s, l, w]) => `
            <div class="lead">
              <span class="avatar" style="background:${u.avatarColor(n.length)}">${u.initials(n)}</span>
              <div class="who"><b>${n}</b><span>${m}</span></div>
              ${c.statusPill(s, l)}
              <span class="when">${w}</span>
            </div>`).join("")}
        </div>
        <div class="panel reveal panel-cta">
          <h3>Ready to grow?</h3>
          <p>Listings with 5+ photos and a verified badge get <b>2.3× more enquiries</b>. Add another space in minutes.</p>
          <a href="#/list" data-link class="btn btn-primary" style="margin-top:8px;">List a new space ${u.icon("arrow", 15)}</a>
        </div>
      </div>
    </section>`;
    $("#payoutBtn").addEventListener("click", () => u.toast("Withdrawal of ৳1,24,500 requested to bKash", "wallet"));
    $("#editList").addEventListener("click", () => u.toast("Opening listing editor…", "doc"));
  }

  /* ============================================================
     NOT FOUND
     ============================================================ */
  v.notFound = () => {
    app().innerHTML = `
    <section class="section wrap">
      <div class="empty reveal" style="padding:100px 20px;">
        <div class="empty-ic">${u.icon("pin", 44)}</div>
        <h1 style="font-size:clamp(28px,4vw,40px);">This page doesn't exist</h1>
        <p>The link may be old or mistyped. Let's get you back to finding a space.</p>
        <div style="display:flex;gap:10px;justify-content:center;margin-top:20px;flex-wrap:wrap;">
          <a href="#/" data-link class="btn btn-primary">Go home</a>
          <a href="#/listings" data-link class="btn btn-ghost">Browse spaces</a>
        </div>
      </div>
    </section>`;
  };

  /* ---------- saved toggle (used by app.js) ---------- */
  v.openLegal = openLegal;
  v.toggleSave = id => {
    if (store.saved.has(id)) { store.saved.delete(id); u.toast("Removed from shortlist", "heart"); }
    else { store.saved.add(id); u.toast("Saved to your shortlist", "heart"); }
    store.persistSaved();
    $$("[data-fav]").forEach(el => {
      const fid = el.dataset.fav;
      if (fid !== id) return;
      const on = store.saved.has(fid);
      el.classList.toggle("on", on);
      el.setAttribute("aria-pressed", on);
      el.innerHTML = u.heartSVG(on);
      if (on) { el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }
    });
    if (store.route === "saved") v.saved();
  };

  SYS.v = v;
})();
