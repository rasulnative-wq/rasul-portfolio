// Admin panel
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let DB = null;

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2200);
}

async function api(method, url, body) {
  const opts = { method, headers: {} };
  if (body !== undefined) { opts.headers["Content-Type"] = "application/json"; opts.body = JSON.stringify(body); }
  const r = await fetch(url, opts);
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !url.startsWith("/api/auth")) { showAuth(); throw new Error("Qayta kiring"); }
  if (!r.ok) throw new Error(j.error || "Xatolik");
  return j;
}

// multipart with progress (video yuklash uchun)
function send(method, url, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open(method, url);
    x.upload.onprogress = e => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
    x.onload = () => {
      let j = {}; try { j = JSON.parse(x.responseText); } catch {}
      x.status < 300 ? resolve(j) : reject(new Error(j.error || "Xatolik"));
    };
    x.onerror = () => reject(new Error("Tarmoq xatosi"));
    x.send(formData);
  });
}

/* ---------------- AUTH ---------------- */
let setupMode = false;
let envPassword = false;
async function boot() {
  fetch("/api/data").then(r => r.json()).then(d => {
    const n = (d.profile && d.profile.name) || "";
    if (n) { $(".app-icon").textContent = n.charAt(0).toUpperCase(); document.title = "Admin — " + n; }
  }).catch(() => {});
  const s = await api("GET", "/api/auth/status");
  envPassword = s.envPassword;
  if (s.loggedIn) return showApp();
  setupMode = !s.setup;
  showAuth();
}
function showAuth() {
  $("#app").hidden = true; $("#auth").hidden = false;
  $("#auth-title").textContent = setupMode ? "Xush kelibsiz!" : "Admin panel";
  $("#auth-hint").textContent = setupMode ? "Admin panel uchun yangi parol yarating (kamida 6 belgi)." : "Davom etish uchun parolni kiriting.";
  $("#auth-pass2").hidden = !setupMode;
  $("#auth-pass").autocomplete = setupMode ? "new-password" : "current-password";
  $("#auth-btn").textContent = setupMode ? "Parolni saqlash" : "Kirish";
  $("#auth-pass").focus();
}
$("#auth-form").addEventListener("submit", async e => {
  e.preventDefault();
  const pw = $("#auth-pass").value;
  $("#auth-err").textContent = "";
  try {
    if (setupMode) {
      if (pw !== $("#auth-pass2").value) throw new Error("Parollar bir xil emas");
      await api("POST", "/api/auth/setup", { password: pw });
    } else {
      await api("POST", "/api/auth/login", { password: pw });
    }
    $("#auth-pass").value = $("#auth-pass2").value = "";
    showApp();
  } catch (err) { $("#auth-err").textContent = err.message; }
});
$("#logout").addEventListener("click", async () => {
  await api("POST", "/api/auth/logout"); setupMode = false; showAuth();
});

async function showApp() {
  $("#auth").hidden = true; $("#app").hidden = false;
  DB = await api("GET", "/api/data");
  ["videos", "projects", "experience"].forEach(renderList);
  fillProfile();
  $("#pw-section").hidden = envPassword;
}

/* ---------------- TABS ---------------- */
$$("#tabs button").forEach((b, i) => b.addEventListener("click", () => {
  $$("#tabs button").forEach(x => x.classList.toggle("on", x === b));
  $(".seg-thumb").style.transform = `translateX(${i * 100}%)`;
  $$(".tab").forEach(t => t.hidden = t.dataset.tab !== b.dataset.tab);
}));

/* ---------------- LISTS ---------------- */
const SCHEMA = {
  videos: {
    label: "Video",
    sub: x => x.description || "",
    thumb: x => x.poster ? `<img class="thumb" src="${esc(x.poster)}">` : `<video class="thumb" src="${esc(x.video)}#t=0.5" muted preload="metadata"></video>`,
    fields: [
      { k: "title", label: "Nomi", required: true },
      { k: "description", label: "Tavsif", type: "textarea" }
    ],
    files: [
      { k: "video", label: "Video fayl (internetda 50 MB gacha)", accept: "video/mp4,video/webm,video/quicktime", required: true },
      { k: "poster", label: "Muqova rasmi (ixtiyoriy)", accept: "image/*" }
    ]
  },
  projects: {
    label: "Loyiha",
    sub: x => [x.year, (x.tools || []).join(", ")].filter(Boolean).join(" · "),
    thumb: x => x.image ? `<img class="thumb" src="${esc(x.image)}">` : `<div class="thumb">${esc((x.title || "?")[0])}</div>`,
    fields: [
      { k: "title", label: "Nomi", required: true },
      { k: "year", label: "Yil", placeholder: "2026" },
      { k: "link", label: "Havola", placeholder: "https://" },
      { k: "tools", label: "Texnologiyalar", placeholder: "HTML, CSS, JS" },
      { k: "description", label: "Tavsif", type: "textarea" }
    ],
    files: [{ k: "image", label: "Rasm / skrinshot", accept: "image/*" }]
  },
  experience: {
    label: "Tajriba",
    sub: x => [x.place, x.period].filter(Boolean).join(" · "),
    thumb: x => `<div class="thumb">${esc((x.place || x.title || "?")[0])}</div>`,
    fields: [
      { k: "title", label: "Lavozim", required: true },
      { k: "place", label: "Joy / kompaniya" },
      { k: "period", label: "Davr", placeholder: "Jan 2026 — Present" },
      { k: "text", label: "Tavsif", type: "textarea" }
    ],
    files: []
  }
};

function renderList(name) {
  const ul = $(`[data-list="${name}"]`);
  const S = SCHEMA[name];
  const items = DB[name];
  if (!items.length) { ul.innerHTML = `<li class="empty">Hali hech narsa yo'q — "＋ Qo'shish" ni bosing</li>`; return; }
  ul.innerHTML = items.map(x => `
    <li data-id="${x.id}">
      ${S.thumb(x)}
      <div class="txt"><b>${esc(x.title)}</b><small>${esc(S.sub(x))}</small></div>
      <span class="handle" title="Suring">≡</span>
      <span class="chev">›</span>
    </li>`).join("");
  $$("li", ul).forEach(li => li.addEventListener("click", e => {
    if (e.target.classList.contains("handle")) return;
    openSheet(name, items.find(x => x.id === li.dataset.id));
  }));
  enableDrag(ul, name);
}

// pointer-based drag reorder (sichqoncha va telefon uchun)
function enableDrag(ul, name) {
  $$(".handle", ul).forEach(h => h.addEventListener("pointerdown", e => {
    e.preventDefault();
    const li = h.closest("li");
    li.classList.add("dragging");
    const move = ev => {
      const after = $$("li:not(.dragging)", ul).find(el => {
        const r = el.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2;
      });
      after ? ul.insertBefore(li, after) : ul.appendChild(li);
    };
    const up = async () => {
      li.classList.remove("dragging");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      const ids = $$("li", ul).map(x => x.dataset.id);
      const map = new Map(DB[name].map(x => [x.id, x]));
      DB[name] = ids.map(id => map.get(id));
      try { await api("PUT", `/api/${name}/order`, { ids }); toast("Tartib saqlandi"); }
      catch (err) { toast(err.message); }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }));
}

$$("[data-add]").forEach(b => b.addEventListener("click", () => openSheet(b.dataset.add, null)));

/* ---------------- SHEET EDITOR ---------------- */
let current = null;
function openSheet(name, item) {
  const S = SCHEMA[name];
  current = { name, item };
  $("#sheet-title").textContent = item ? S.label + "ni tahrirlash" : "Yangi " + S.label.toLowerCase();
  $("#sheet-delete").hidden = !item;
  $("#progress").hidden = true;

  const val = k => item ? (Array.isArray(item[k]) ? item[k].join(", ") : item[k] || "") : "";
  const fields = S.fields.map(f => f.type === "textarea"
    ? `<label class="field col"><span>${f.label}</span><textarea name="${f.k}" rows="4">${esc(val(f.k))}</textarea></label>`
    : `<label class="field"><span>${f.label}</span><input name="${f.k}" value="${esc(val(f.k))}" placeholder="${esc(f.placeholder || "")}" ${f.required ? "required" : ""}></label>`
  ).join("");

  const files = S.files.map(f => {
    const cur = item && item[f.k];
    const isVid = f.k === "video";
    const prev = cur ? (isVid ? `<video class="preview" src="${esc(cur)}" controls preload="metadata"></video>` : `<img class="preview" src="${esc(cur)}">`) : "";
    return `${prev}<label class="file-field">
      <div><div>${f.label}</div><small data-fname="${f.k}">${cur ? "Yuklangan ✓" : "Tanlanmagan"}</small></div>
      <span class="pick">${cur ? "Almashtirish" : "Tanlash"}</span>
      <input type="file" name="${f.k}" accept="${f.accept}">
    </label>`;
  }).join("");

  $("#sheet-body").innerHTML =
    (files ? `<div class="group form">${files}</div>` : "") +
    `<div class="group form">${fields}</div>`;

  $$("#sheet-body input[type=file]").forEach(inp => inp.addEventListener("change", () => {
    const f = inp.files[0];
    $(`[data-fname="${inp.name}"]`).textContent = f ? `${f.name} · ${(f.size / 1048576).toFixed(1)} MB` : "Tanlanmagan";
  }));

  $("#sheet").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeSheet() { $("#sheet").hidden = true; document.body.style.overflow = ""; current = null; }
$("#sheet-cancel").addEventListener("click", closeSheet);
$("#sheet").addEventListener("click", e => { if (e.target.id === "sheet") closeSheet(); });

$("#sheet-form").addEventListener("submit", async e => {
  e.preventDefault();
  const { name, item } = current;
  const S = SCHEMA[name];
  const form = e.target;
  const data = {};
  S.fields.forEach(f => data[f.k] = form.elements[f.k].value);
  const fd = new FormData();
  fd.append("data", JSON.stringify(data));
  let hasFile = false;
  for (const f of S.files) {
    const file = form.elements[f.k].files[0];
    if (file) { fd.append(f.k, file); hasFile = true; }
    else if (f.required && !item) return toast(f.label + " tanlang");
  }
  const btn = $("#sheet-save"); btn.disabled = true;
  const bar = $("#progress"); bar.hidden = !hasFile;
  try {
    const saved = await send(item ? "PUT" : "POST", item ? `/api/${name}/${item.id}` : `/api/${name}`, fd, p => {
      bar.firstElementChild.style.width = (p * 100) + "%";
      bar.lastElementChild.textContent = p < 1 ? Math.round(p * 100) + "%" : "Saqlanmoqda…";
    });
    if (item) DB[name] = DB[name].map(x => x.id === saved.id ? saved : x);
    else DB[name].unshift(saved);
    renderList(name);
    closeSheet();
    toast("Saqlandi ✓");
  } catch (err) { toast(err.message); }
  finally { btn.disabled = false; }
});

$("#sheet-delete").addEventListener("click", async () => {
  const { name, item } = current;
  if (!confirm(`"${item.title}" butunlay o'chirilsinmi? Buni qaytarib bo'lmaydi.`)) return;
  try {
    await api("DELETE", `/api/${name}/${item.id}`);
    DB[name] = DB[name].filter(x => x.id !== item.id);
    renderList(name); closeSheet(); toast("O'chirildi");
  } catch (err) { toast(err.message); }
});

/* ---------------- PROFILE ---------------- */
function fillProfile() {
  const p = DB.profile, f = $("#profile-form");
  ["name", "title", "location", "bio"].forEach(k => f.elements[k].value = p[k] || "");
  f.elements.available.checked = !!p.available;
  ["upwork", "github", "telegram", "email"].forEach(k => f.elements[k].value = (p.links || {})[k] || "");
  f.elements.skills.value = (p.skills || []).join(", ");
  $("#pf-avatar-img").src = p.avatar || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E";
}
$("#profile-form").elements.avatar.addEventListener("change", e => {
  const f = e.target.files[0]; if (f) $("#pf-avatar-img").src = URL.createObjectURL(f);
});
$("#profile-form").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target;
  const data = {
    name: f.elements.name.value, title: f.elements.title.value,
    location: f.elements.location.value, bio: f.elements.bio.value,
    available: f.elements.available.checked,
    links: Object.fromEntries(["upwork", "github", "telegram", "email"].map(k => [k, f.elements[k].value.trim()])),
    skills: f.elements.skills.value.split(",")
  };
  const fd = new FormData();
  fd.append("data", JSON.stringify(data));
  if (f.elements.avatar.files[0]) fd.append("avatar", f.elements.avatar.files[0]);
  try { DB.profile = await send("PUT", "/api/profile", fd); fillProfile(); toast("Profil saqlandi ✓"); }
  catch (err) { toast(err.message); }
});

$("#pw-form").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target;
  try {
    await api("POST", "/api/auth/password", { current: f.elements.current.value, next: f.elements.next.value });
    f.reset(); toast("Parol o'zgartirildi ✓");
  } catch (err) { toast(err.message); }
});

boot();
