/* ============================================================
   SYS.app — hash router, drawer, motion, global wiring
   ============================================================ */
window.SYS = window.SYS || {};

(function () {
  "use strict";
  const u = SYS.u, store = SYS.store, c = SYS.c, v = SYS.v;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const app = document.getElementById("app");

  /* ============================================================
     ROUTER
     ============================================================ */
  const ROUTES = {
    home: () => v.home(),
    listings: () => v.listings(),
    map: () => v.map(),
    saved: () => v.saved(),
    how: () => v.how(),
    list: () => v.list(),
    buyer: () => v.buyer(),
    seller: () => v.seller(),
    space: id => v.detail(id),
    notFound: () => v.notFound(),
  };

  function router() {
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    const route = parts[0] || "home";
    store.route = route;
    const navKey = route === "space" ? "listings" : route;

    $$(".nav-links a, #mobileMenu a[data-nav]").forEach(a => a.classList.toggle("active", a.dataset.nav === navKey));
    $$(".portal-switch button").forEach(b => b.classList.toggle("on", b.dataset.portal === store.portal));

    const known = ["home", "listings", "map", "saved", "how", "list", "buyer", "seller", "space"];
    if (route === "space") ROUTES.space(parts[1] || "");
    else if (known.includes(route)) ROUTES[route]();
    else ROUTES.notFound();

    app.classList.remove("app-enter"); void app.offsetWidth; app.classList.add("app-enter");
    bindCards(); initMotion(); bindMapPins();
    closeMobileMenu();
    window.scrollTo(0, 0);
  }

  /* card clicks */
  function bindCards() {
    $$("[data-open]").forEach(el => {
      const go = e => { if (e.target.closest("[data-fav],button,a")) return; location.hash = "#/space/" + el.dataset.open; };
      el.addEventListener("click", go);
      el.addEventListener("keydown", e => { if (e.key === "Enter") go(e); });
    });
    $$("[data-fav]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); v.toggleSave(b.dataset.fav); }));
  }
  function bindMapPins() {
    $$(".map-pin").forEach(p => {
      p.addEventListener("click", e => { e.stopPropagation(); location.hash = "#/space/" + p.dataset.id; });
      p.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); location.hash = "#/space/" + p.dataset.id; } });
    });
  }

  /* ============================================================
     MOTION — IntersectionObserver reveal
     ============================================================ */
  let io;
  function initMotion() {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (!io) {
        io = new IntersectionObserver(entries => {
          entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
        }, { threshold: 0.1, rootMargin: "0px 0px -6% 0px" });
      }
      $$(".reveal, .reveal-scale").forEach(el => io.observe(el));
    } else {
      $$(".reveal, .reveal-scale").forEach(el => el.classList.add("in"));
    }
  }

  /* ============================================================
     FILTER DRAWER
     ============================================================ */
  function openDrawer() {
    $("#drawerBody").innerHTML = c.drawerBodyHTML();
    const f = store.filters;
    $$("#fTypes .chip").forEach(ch => ch.addEventListener("click", () => ch.classList.toggle("on")));
    $$("#fDivs .chip").forEach(ch => ch.addEventListener("click", () => ch.classList.toggle("on")));
    $$("#fPresets button").forEach(b => b.addEventListener("click", () => {
      $("#fMax").value = b.dataset.preset;
      $$("#fPresets button").forEach(x => x.classList.toggle("on", x === b));
    }));
    $("#drawer").classList.add("open");
    $("#drawerScrim").classList.add("open");
    $("#drawer").setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
  }
  const closeDrawer = () => {
    $("#drawer").classList.remove("open");
    $("#drawerScrim").classList.remove("open");
    $("#drawer").setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
  };
  function applyDrawer() {
    store.filters = {
      types: $$("#fTypes .chip.on").map(ch => ch.dataset.type),
      divisions: $$("#fDivs .chip.on").map(ch => ch.dataset.div),
      minPrice: $("#fMin").value, maxPrice: $("#fMax").value,
      minSize: $("#fSize").value, verifiedOnly: $("#fVerified").checked,
    };
    closeDrawer();
    if (store.route === "listings") { v.listings(); bindCards(); initMotion(); }
    else location.hash = "#/listings";
  }

  /* ============================================================
     MOBILE MENU
     ============================================================ */
  function toggleMobileMenu(force) {
    const m = $("#mobileMenu");
    const open = force !== undefined ? force : !m.classList.contains("open");
    m.classList.toggle("open", open);
    $("#menuBtn").setAttribute("aria-expanded", open);
    document.body.classList.toggle("no-scroll", open);
  }
  function closeMobileMenu() { toggleMobileMenu(false); }

  /* ============================================================
     SAVED BADGE
     ============================================================ */
  function updateSavedBadge() {
    const b = $("#savedBadge");
    if (store.saved.size > 0) { b.style.display = "grid"; b.textContent = store.saved.size > 9 ? "9+" : store.saved.size; }
    else b.style.display = "none";
  }

  /* ============================================================
     GLOBAL WIRING
     ============================================================ */
  $("#savedBtn").addEventListener("click", () => location.hash = "#/saved");
  $$(".portal-switch button").forEach(b => b.addEventListener("click", () => {
    store.portal = b.dataset.portal;
    location.hash = "#/" + store.portal;
  }));
  $("#drawerClose").addEventListener("click", closeDrawer);
  $("#drawerScrim").addEventListener("click", closeDrawer);
  $("#applyFilters").addEventListener("click", applyDrawer);
  $("#clearFilters").addEventListener("click", () => {
    store.resetFilters(); closeDrawer();
    if (store.route === "listings") { v.listings(); bindCards(); initMotion(); }
    else location.hash = "#/listings";
  });
  $("#modalScrim").addEventListener("click", e => { if (e.target.id === "modalScrim") u.closeModal(); });
  $("#menuBtn").addEventListener("click", () => toggleMobileMenu());
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { u.closeModal(); closeDrawer(); closeMobileMenu(); }
  });

  /* language toggle — cycles EN/বাংলা label state (UI demo) */
  $$(".lang-toggle button").forEach(b => b.addEventListener("click", () => {
    $$(".lang-toggle button").forEach(x => x.classList.toggle("on", x === b));
    store.lang = b.dataset.lang; document.documentElement.lang = store.lang === "bn" ? "bn" : "en";
    u.toast(store.lang === "bn" ? "ভাষা বাংলায় সেট হয়েছে (ডেমো)" : "Language set to English", "globe");
  }));

  /* legal links */
  $$("[data-legal]").forEach(a => a.addEventListener("click", e => {
    e.preventDefault();
    /* legal modal content lives in views */
    SYS.v.openLegal(a.dataset.legal);
  }));

  /* expose for views */
  SYS.openDrawer = openDrawer;
  SYS.closeModal = u.closeModal;
  SYS.updateSavedBadge = updateSavedBadge;
  SYS.initMotion = initMotion;
  SYS.bindCards = bindCards;

  window.addEventListener("hashchange", router);
  updateSavedBadge();
  if (!location.hash) location.hash = "#/";
  router();
})();
