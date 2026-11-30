/* ============================================================
   SYS.store — app state + localStorage persistence
   ============================================================ */
window.SYS = window.SYS || {};

(function () {
  "use strict";

  const store = {
    route: "home",
    mode: "all",                       // all | rent | sale | lease
    query: "",
    filters: { types: [], divisions: [], minPrice: "", maxPrice: "", verifiedOnly: false, minSize: "" },
    saved: new Set(),
    lang: "en",
    portal: "buyer",
  };

  const ls = {
    get(k, fb) { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  store.saved = new Set(ls.get("sys_saved", []));
  store.lang = ls.get("sys_lang", "en");
  store.portal = ls.get("sys_portal", "buyer");
  store.persistSaved = () => ls.set("sys_saved", [...store.saved]);

  /* ---------- filtering ---------- */
  const MODE_LABEL = { rent: "For Rent", sale: "For Sale", lease: "For Lease" };
  const MODE_SHORT = { rent: "Rent", sale: "Buy", lease: "Lease" };

  store.filtered = () => {
    const f = store.filters, q = store.query.trim().toLowerCase();
    return LISTINGS.filter(l => {
      if (store.mode !== "all" && l.mode !== store.mode) return false;
      if (q && !(l.title + " " + l.area + " " + l.address + " " + TYPE_LABEL[l.type] + " " + l.desc).toLowerCase().includes(q)) return false;
      if (f.types.length && !f.types.includes(l.type)) return false;
      if (f.divisions.length && !f.divisions.includes(l.division)) return false;
      if (f.verifiedOnly && !l.verified) return false;
      if (f.minPrice && l.price < +f.minPrice) return false;
      if (f.maxPrice && l.price > +f.maxPrice) return false;
      if (f.minSize && l.size < +f.minSize) return false;
      return true;
    });
  };

  store.activeFilterCount = () => {
    const f = store.filters, q = store.query.trim();
    return f.types.length + f.divisions.length + (f.minPrice ? 1 : 0) + (f.maxPrice ? 1 : 0)
      + (f.verifiedOnly ? 1 : 0) + (f.minSize ? 1 : 0) + (q ? 1 : 0);
  };

  store.resetFilters = () => {
    store.filters = { types: [], divisions: [], minPrice: "", maxPrice: "", verifiedOnly: false, minSize: "" };
    store.mode = "all"; store.query = "";
  };

  SYS.store = store;
  SYS.MODE_LABEL = MODE_LABEL;
  SYS.MODE_SHORT = MODE_SHORT;
})();
