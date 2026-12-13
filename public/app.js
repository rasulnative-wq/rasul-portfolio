// Public site — ma'lumotlar /api/data dan olinadi (admin panelda o'zgartiriladi)
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = u => (/^(https?:\/\/|\/uploads\/|mailto:)/i.test(u || "") ? u : "");

async function load() {
  const data = await fetch("/api/data").then(r => r.json());
  renderProfile(data.profile);
  renderVideos(data.videos);
  renderProjects(data.projects);
  renderExperience(data.experience);
  observeReveal();
  observeSections();
}

function renderProfile(p) {
  document.title = `${p.name} — ${p.title}`;
  $("#name").textContent = p.name;
  $("#title").textContent = p.title;
  $("#bio").textContent = p.bio;
  $("#location").textContent = "📍 " + (p.location || "");
  $("#footer-name").textContent = p.name;
  $("#year").textContent = new Date().getFullYear();
  $("#status").style.display = p.available ? "" : "none";

  const img = $("#avatar"), fb = $("#avatar-fallback");
  if (p.avatar) { img.src = p.avatar; img.alt = p.name; fb.style.display = "none"; }
  else { img.style.display = "none"; fb.textContent = (p.name || "?").charAt(0); }

  const L = p.links || {};
  const hire = $("#hire");
  if (safeUrl(L.upwork)) hire.href = L.upwork; else hire.href = "#contact";

  const links = [
    ["Upwork", L.upwork, "pill-primary"],
    ["GitHub", L.github, "pill-glass"],
    ["Telegram", L.telegram && (L.telegram.startsWith("http") ? L.telegram : "https://t.me/" + L.telegram.replace("@", "")), "pill-glass"],
    ["Email", L.email && "mailto:" + L.email, "pill-glass"]
  ].filter(([, u]) => safeUrl(u));
  $("#contact-links").innerHTML = links
    .map(([n, u, c]) => `<a class="pill ${c}" href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join("");

  $("#skill-list").innerHTML = (p.skills || []).map(s => `<span>${esc(s)}</span>`).join("");
}

function renderVideos(videos) {
  const el = $("#video-list");
  if (!videos.length) {
    el.outerHTML = `<div class="empty reveal">Videos are coming soon.</div>`;
    return;
  }
  el.innerHTML = videos.map((v, i) => `
    <article class="vcard reveal" data-i="${i}" style="transition-delay:${Math.min(i, 5) * 0.07}s">
      ${v.poster
        ? `<img src="${esc(v.poster)}" alt="" loading="lazy">`
        : `<video src="${esc(v.video)}#t=0.5" muted playsinline preload="metadata"></video>`}
      <div class="shade"></div>
      <div class="play"></div>
      <div class="vinfo"><h3>${esc(v.title)}</h3><p>${esc(v.description)}</p></div>
    </article>`).join("");

  el.querySelectorAll(".vcard").forEach(card => {
    const v = videos[card.dataset.i];
    const preview = card.querySelector("video");
    if (preview) {
      card.addEventListener("mouseenter", () => preview.play().catch(() => {}));
      card.addEventListener("mouseleave", () => preview.pause());
    }
    card.addEventListener("click", () => openPlayer(v));
  });
}

function openPlayer(v) {
  const vid = $("#player-video");
  vid.src = v.video;
  $("#player-title").textContent = v.title;
  $("#player-desc").textContent = v.description || "";
  $("#player").hidden = false;
  document.body.style.overflow = "hidden";
  vid.play().catch(() => {});
}
function closePlayer() {
  const vid = $("#player-video");
  vid.pause(); vid.removeAttribute("src"); vid.load();
  $("#player").hidden = true;
  document.body.style.overflow = "";
}
$("#player-close").addEventListener("click", closePlayer);
$("#player").addEventListener("click", e => { if (e.target.id === "player") closePlayer(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closePlayer(); });

function renderProjects(projects) {
  const el = $("#project-list");
  if (!projects.length) {
    el.innerHTML = `<div class="empty reveal" style="grid-column:1/-1">Projects are coming soon.</div>`;
    return;
  }
  el.innerHTML = projects.map((p, i) => {
    const link = safeUrl(p.link);
    return `
    <article class="pcard glass reveal" style="transition-delay:${Math.min(i, 5) * 0.07}s">
      <div class="thumb">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy">` : esc((p.title || "?").charAt(0))}</div>
      <div class="pbody">
        ${p.year ? `<div class="meta">${esc(p.year)}</div>` : ""}
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.description)}</p>
        ${p.tools && p.tools.length ? `<div class="tags">${p.tools.map(t => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
        ${link ? `<a class="open-link" href="${esc(link)}" target="_blank" rel="noopener">Open site ↗</a>` : ""}
      </div>
    </article>`;
  }).join("");
}

function renderExperience(list) {
  const el = $("#exp-list");
  if (!list.length) { el.innerHTML = `<div class="row"><p>Coming soon.</p></div>`; return; }
  el.innerHTML = list.map(x => `
    <div class="row">
      <div class="icon">${esc((x.place || x.title || "?").charAt(0))}</div>
      <div>
        <div class="period">${esc(x.period)}</div>
        <h3>${esc(x.title)}</h3>
        ${x.place ? `<div class="place">${esc(x.place)}</div>` : ""}
        ${x.text ? `<p>${esc(x.text)}</p>` : ""}
      </div>
    </div>`).join("");
}

function observeReveal() {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach(el => io.observe(el));
}

function observeSections() {
  const tabs = document.querySelectorAll(".tabbar a");
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) tabs.forEach(t => t.classList.toggle("active", t.dataset.sec === e.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  ["home", "videos", "projects", "experience", "contact"].forEach(id => {
    const s = document.getElementById(id); if (s) io.observe(s);
  });
}

load();
