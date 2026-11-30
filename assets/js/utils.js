/* ============================================================
   SYS.utils — shared helpers, formatting, icons, toast/modal
   ============================================================ */
window.SYS = window.SYS || {};

(function () {
  "use strict";

  const u = {};

  /* ---------- formatting ---------- */
  u.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  u.money = n => "৳" + Number(n).toLocaleString("en-IN");
  u.priceLabel = l => l.unit === "month" ? u.money(l.price) + '<small>/mo</small>'
    : l.unit === "seat" ? u.money(l.price) + '<small>/seat</small>' : u.money(l.price);
  u.sizeLabel = l => l.sizeUnit === "desk" ? "1 desk" : l.size.toLocaleString("en-IN") + " " + l.sizeUnit;
  u.initials = n => n.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
  const AVATAR_COLORS = ["#0E6B4C", "#B85C2E", "#2C4A7C", "#6B4A7A", "#4A6B3E", "#8A6D3B"];
  u.avatarColor = i => AVATAR_COLORS[i % AVATAR_COLORS.length];
  u.gradientFor = g => { const p = GRADIENTS[((g % GRADIENTS.length) + GRADIENTS.length) % GRADIENTS.length]; return `background:linear-gradient(150deg, ${p[0]}, ${p[1]});`; };

  /* ---------- photos ---------- */
  u.skylineSVG = seed => {
    const s = Math.abs(seed) % 3;
    const bars = s === 0
      ? `<rect x="20" y="70" width="26" height="90"/><rect x="54" y="48" width="22" height="112"/><rect x="84" y="86" width="30" height="74"/><rect x="122" y="60" width="18" height="100"/>`
      : s === 1
      ? `<rect x="16" y="90" width="34" height="70"/><rect x="58" y="58" width="20" height="102"/><rect x="86" y="78" width="28" height="82"/><rect x="122" y="44" width="20" height="116"/>`
      : `<rect x="18" y="64" width="22" height="96"/><rect x="48" y="84" width="30" height="76"/><rect x="86" y="52" width="20" height="108"/><rect x="114" y="74" width="26" height="86"/>`;
    return `<svg class="sky" viewBox="0 0 160 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="#fff" opacity=".14">${bars}</g></svg>`;
  };

  /* photo block: gradient bg + skyline texture + real <img>.
     If the image fails, imgFail() hides it and the gradient stays. */
  u.photoHTML = (l, idx = 0, cls = "") => {
    const src = (l.photos && l.photos[idx % l.photos.length]) || "";
    return `<div class="ph ${cls}" style="${u.gradientFor(l.gradient)}">${u.skylineSVG(l.gradient)}${src ? `<img src="${src}" alt="${u.esc(l.title)}" loading="lazy" decoding="async" onerror="SYS.imgFail(this)">` : ""}</div>`;
  };
  u.imgFail = img => { img.style.display = "none"; };

  /* ---------- icons (inline SVG, 1.8 stroke) ---------- */
  const P = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    pin: '<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.7-5.5 6-5.5s6 2 6 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.8.7 3 2.2 3 5.2"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v3M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="17" cy="14" r="1.4"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    building: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3"/>',
    sparkle: '<path d="M12 4l1.8 4.7L18.5 10l-4.7 1.8L12 16.5l-1.8-4.7L5.5 10l4.7-1.8z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5M3 17l9 5 9-5"/>',
    gavel: '<path d="M13 6l5 5M8 11l5 5M11 4l9 9M4 20l4-1 9-9-3-3-9 9z"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  };
  u.icon = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.pin}</svg>`;

  /* ---------- toast ---------- */
  u.toast = (msg, icon) => {
    const t = document.createElement("div");
    t.className = "toast";
    const ic = icon ? (icon.startsWith("<") ? icon : u.icon(icon, 16)) : u.icon("check", 16);
    t.innerHTML = `<span class="ic">${ic}</span><span>${u.esc(msg)}</span>`;
    document.getElementById("toastWrap").appendChild(t);
    requestAnimationFrame(() => t.classList.add("in"));
    setTimeout(() => { t.classList.remove("in"); setTimeout(() => t.remove(), 350); }, 2600);
  };

  /* ---------- modal ---------- */
  u.openModal = html => {
    const m = document.getElementById("modal");
    m.innerHTML = html;
    document.getElementById("modalScrim").classList.add("open");
    document.body.classList.add("no-scroll");
    const f = m.querySelector("input,select,textarea,button");
    if (f) f.focus();
  };
  u.closeModal = () => {
    document.getElementById("modalScrim").classList.remove("open");
    document.body.classList.remove("no-scroll");
  };

  /* ---------- misc ---------- */
  u.heartSVG = on => `<svg width="18" height="18" viewBox="0 0 24 24" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>`;

  SYS.u = u;
  SYS.imgFail = u.imgFail;
})();
