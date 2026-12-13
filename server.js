// =====================================================================
//  Rasul Portfolio — server
//
//  Kompyuterda:  2-start-site.bat  (yoki: npm install, keyin npm start)
//     Sayt:  http://localhost:3000      Admin:  http://localhost:3000/admin
//
//  Internetda (Render.com): quyidagi environment o'zgaruvchilarini qo'ying:
//     CLOUDINARY_URL   — Cloudinary "API Environment variable" (cloudinary://...)
//     ADMIN_PASSWORD   — admin panel paroli
//  Shunda videolar, rasmlar va ma'lumotlar Cloudinary'da saqlanadi.
// =====================================================================
const express = require("express");
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const CLOUD = !!process.env.CLOUDINARY_URL;
const ENV_PASSWORD = process.env.ADMIN_PASSWORD || "";

const DATA_DIR = path.join(ROOT, "data");
const UPLOAD_DIR = path.join(ROOT, "uploads");
const DB_FILE = path.join(DATA_DIR, "db.json");
const AUTH_FILE = path.join(DATA_DIR, "auth.json");
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

let cloudinary = null;
if (CLOUD) cloudinary = require("cloudinary").v2; // CLOUDINARY_URL dan o'zi sozlanadi
const CLOUD_FOLDER = "rasul-portfolio";
const CLOUD_DB_ID = CLOUD_FOLDER + "/data/db.json";

// ---------- default data ----------
const DEFAULT_DB = {
  profile: {
    name: "Rasul Abdujabborov",
    title: "Web & App Designer · Front-End Developer",
    bio: "Self-taught designer and developer from Fergana, Uzbekistan. I build clean, responsive websites and app interfaces that people enjoy using.",
    location: "Fergana, Uzbekistan",
    available: true,
    avatar: "",
    links: {
      upwork: "https://www.upwork.com/freelancers/~010cb167d4e71174a4",
      github: "",
      telegram: "",
      email: ""
    },
    skills: ["HTML5", "CSS", "JavaScript", "Figma", "UX & UI Design", "Responsive Design", "Mobile App Design", "Landing Pages"]
  },
  videos: [],
  projects: [],
  experience: [
    { id: "exp1", period: "Dec 2026 — Present", title: "Freelance Web & App Designer", place: "Upwork",
      text: "Designing and building websites and app interfaces for clients worldwide." },
    { id: "exp2", period: "Apr 2026 — Present", title: "SMM Manager", place: "Kevin Studio",
      text: "Promoting products on Instagram and Facebook for a toy store in Fergana and creating visual content." }
  ]
};

// ---------- database (xotirada + faylda / Cloudinary'da) ----------
let DB = null;

async function loadDB() {
  if (CLOUD) {
    try {
      const r = await cloudinary.api.resource(CLOUD_DB_ID, { resource_type: "raw" });
      const res = await fetch(r.secure_url);
      if (!res.ok) throw new Error("HTTP " + res.status);
      DB = await res.json();
      console.log("  ☁️  Ma'lumotlar Cloudinary'dan yuklandi");
      return;
    } catch (e) {
      if (e.error && e.error.http_code === 404) {
        console.log("  ☁️  Cloudinary'da ma'lumot yo'q — yangi boshlanmoqda");
        DB = structuredClone(DEFAULT_DB);
        await saveCloudDB();
        return;
      }
      throw new Error("Cloudinary'dan ma'lumot o'qib bo'lmadi: " + (e.message || JSON.stringify(e)));
    }
  }
  DB = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, "utf8")) : structuredClone(DEFAULT_DB);
  writeLocalDB();
}

function writeLocalDB() {
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(DB, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

let cloudSave = Promise.resolve();
function saveCloudDB() {
  // saqlashlar navbat bilan bajariladi, biri ikkinchisini bosib ketmaydi
  const snapshot = JSON.stringify(DB, null, 2);
  cloudSave = cloudSave.catch(() => {}).then(() => new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: "raw", public_id: CLOUD_DB_ID, overwrite: true, invalidate: true },
      (err, res) => (err ? reject(err) : resolve(res))
    );
    stream.end(Buffer.from(snapshot));
  }));
  return cloudSave;
}

async function saveDB() {
  if (CLOUD) await saveCloudDB();
  else writeLocalDB();
}

const newId = () => crypto.randomBytes(6).toString("hex");

// ---------- files (rasm / video) ----------
async function storeFile(file) {
  if (!CLOUD) return { url: "/uploads/" + file.filename, ref: "local:" + file.filename };
  const isVideo = file.mimetype.startsWith("video/");
  try {
    const opts = { folder: CLOUD_FOLDER + (isVideo ? "/videos" : "/images"), resource_type: isVideo ? "video" : "image" };
    const res = isVideo
      ? await new Promise((ok, fail) => cloudinary.uploader.upload_large(file.path, { ...opts, chunk_size: 20e6 }, (e, r) => (e ? fail(e) : ok(r))))
      : await cloudinary.uploader.upload(file.path, opts);
    return { url: res.secure_url, ref: `${res.resource_type}:${res.public_id}` };
  } finally {
    fs.promises.unlink(file.path).catch(() => {});
  }
}

function removeFile(ref, url) {
  if (!ref && url && url.startsWith("/uploads/")) ref = "local:" + path.basename(url);
  if (!ref) return;
  const i = ref.indexOf(":");
  const kind = ref.slice(0, i), id = ref.slice(i + 1);
  if (kind === "local") fs.promises.unlink(path.join(UPLOAD_DIR, path.basename(id))).catch(() => {});
  else if (CLOUD) cloudinary.uploader.destroy(id, { resource_type: kind, invalidate: true }).catch(() => {});
}

const upload = multer({
  storage: multer.diskStorage({
    destination: CLOUD ? os.tmpdir() : UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, Date.now() + "-" + newId() + path.extname(file.originalname).toLowerCase())
  }),
  limits: { fileSize: (CLOUD ? 100 : 1024) * 1024 * 1024 }, // Cloudinary bepul: video 100 MB gacha
  fileFilter: (req, file, cb) => {
    const ok = /^(video\/(mp4|webm|quicktime)|image\/(jpeg|png|webp|gif))$/.test(file.mimetype);
    cb(ok ? null : new Error("Faqat MP4/WEBM/MOV video yoki JPG/PNG/WEBP rasm"), ok);
  }
});

// ---------- auth ----------
function readAuth() {
  if (ENV_PASSWORD) return { env: true };
  return fs.existsSync(AUTH_FILE) ? JSON.parse(fs.readFileSync(AUTH_FILE, "utf8")) : null;
}
function hashPassword(pw, salt = crypto.randomBytes(16).toString("hex")) {
  return { salt, hash: crypto.scryptSync(pw, salt, 64).toString("hex") };
}
function checkPassword(pw) {
  if (ENV_PASSWORD) {
    const a = crypto.createHash("sha256").update(pw).digest();
    const b = crypto.createHash("sha256").update(ENV_PASSWORD).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const a = readAuth();
  if (!a) return false;
  const { hash } = hashPassword(pw, a.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(a.hash, "hex"));
}

const sessions = new Map();
const SESSION_MS = 1000 * 60 * 60 * 24 * 7;
function getToken(req) {
  const m = (req.headers.cookie || "").match(/(?:^|;\s*)sid=([a-f0-9]+)/);
  return m ? m[1] : null;
}
function isLoggedIn(req) {
  const t = getToken(req);
  const exp = t && sessions.get(t);
  if (!exp) return false;
  if (exp < Date.now()) { sessions.delete(t); return false; }
  return true;
}
function startSession(req, res) {
  const t = crypto.randomBytes(32).toString("hex");
  sessions.set(t, Date.now() + SESSION_MS);
  const secure = req.secure ? "; Secure" : "";
  res.setHeader("Set-Cookie", `sid=${t}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${SESSION_MS / 1000}${secure}`);
}
const requireAuth = (req, res, next) =>
  isLoggedIn(req) ? next() : res.status(401).json({ error: "Not logged in" });

const attempts = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter(t => now - t < 15 * 60 * 1000);
  attempts.set(ip, list);
  return list.length >= 10;
}

// async route xatolarini ushlash
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------- app ----------
const app = express();
app.set("trust proxy", 1); // Render proxy orqali ishlaydi
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "7d" }));
app.use(express.static(path.join(ROOT, "public")));

app.get("/healthz", (req, res) => res.send("ok")); // UptimeRobot uchun
app.get("/api/data", (req, res) => res.json(DB));

// auth
app.get("/api/auth/status", (req, res) =>
  res.json({ setup: !!readAuth(), loggedIn: isLoggedIn(req), envPassword: !!ENV_PASSWORD }));

app.post("/api/auth/setup", (req, res) => {
  if (readAuth()) return res.status(400).json({ error: "Parol allaqachon o'rnatilgan" });
  const pw = String(req.body.password || "");
  if (pw.length < 6) return res.status(400).json({ error: "Parol kamida 6 belgi bo'lsin" });
  fs.writeFileSync(AUTH_FILE, JSON.stringify(hashPassword(pw)));
  startSession(req, res);
  res.json({ ok: true });
});

app.post("/api/auth/login", (req, res) => {
  if (rateLimited(req.ip)) return res.status(429).json({ error: "Juda ko'p urinish. 15 daqiqadan keyin qayta urining." });
  if (!checkPassword(String(req.body.password || ""))) {
    attempts.get(req.ip).push(Date.now());
    return res.status(401).json({ error: "Parol noto'g'ri" });
  }
  startSession(req, res);
  res.json({ ok: true });
});

app.post("/api/auth/logout", (req, res) => {
  sessions.delete(getToken(req));
  res.setHeader("Set-Cookie", "sid=; HttpOnly; Path=/; Max-Age=0");
  res.json({ ok: true });
});

app.post("/api/auth/password", requireAuth, (req, res) => {
  if (ENV_PASSWORD) return res.status(400).json({ error: "Parol Render sozlamalarida (ADMIN_PASSWORD) o'zgartiriladi" });
  if (!checkPassword(String(req.body.current || ""))) return res.status(401).json({ error: "Joriy parol noto'g'ri" });
  const pw = String(req.body.next || "");
  if (pw.length < 6) return res.status(400).json({ error: "Yangi parol kamida 6 belgi bo'lsin" });
  fs.writeFileSync(AUTH_FILE, JSON.stringify(hashPassword(pw)));
  res.json({ ok: true });
});

// profile
app.put("/api/profile", requireAuth, upload.single("avatar"), wrap(async (req, res) => {
  const b = JSON.parse(req.body.data || "{}");
  const p = DB.profile;
  for (const k of ["name", "title", "bio", "location"]) if (typeof b[k] === "string") p[k] = b[k].trim();
  if (typeof b.available === "boolean") p.available = b.available;
  if (b.links) p.links = { ...p.links, ...b.links };
  if (Array.isArray(b.skills)) p.skills = b.skills.map(s => String(s).trim()).filter(Boolean);
  if (req.file) {
    const f = await storeFile(req.file);
    removeFile(p.avatar_ref, p.avatar);
    p.avatar = f.url; p.avatar_ref = f.ref;
  }
  await saveDB();
  res.json(p);
}));

// videos, projects, experience
const COLLECTIONS = {
  videos: { files: ["video", "poster"], fields: ["title", "description"] },
  projects: { files: ["image"], fields: ["title", "description", "link", "year", "tools"] },
  experience: { files: [], fields: ["period", "title", "place", "text"] }
};

for (const [name, cfg] of Object.entries(COLLECTIONS)) {
  const fileFields = upload.fields(cfg.files.map(f => ({ name: f, maxCount: 1 })));

  const apply = async (item, body, files) => {
    for (const k of cfg.fields) {
      if (body[k] === undefined) continue;
      item[k] = k === "tools"
        ? (Array.isArray(body[k]) ? body[k] : String(body[k]).split(",")).map(s => s.trim()).filter(Boolean)
        : String(body[k]).trim();
    }
    for (const f of cfg.files) {
      const up = files && files[f] && files[f][0];
      if (up) {
        const stored = await storeFile(up);
        removeFile(item[f + "_ref"], item[f]);
        item[f] = stored.url; item[f + "_ref"] = stored.ref;
      }
    }
    return item;
  };

  app.post(`/api/${name}`, requireAuth, fileFields, wrap(async (req, res) => {
    const body = JSON.parse(req.body.data || "{}");
    if (name === "videos" && !(req.files && req.files.video)) return res.status(400).json({ error: "Video fayl tanlang" });
    const item = await apply({ id: newId(), createdAt: new Date().toISOString() }, body, req.files);
    DB[name].unshift(item);
    await saveDB();
    res.json(item);
  }));

  app.put(`/api/${name}/order`, requireAuth, wrap(async (req, res) => {
    const ids = req.body.ids || [];
    const map = new Map(DB[name].map(x => [x.id, x]));
    DB[name] = [...ids.map(id => map.get(id)).filter(Boolean), ...DB[name].filter(x => !ids.includes(x.id))];
    await saveDB();
    res.json({ ok: true });
  }));

  app.put(`/api/${name}/:id`, requireAuth, fileFields, wrap(async (req, res) => {
    const item = DB[name].find(x => x.id === req.params.id);
    if (!item) return res.status(404).json({ error: "Topilmadi" });
    await apply(item, JSON.parse(req.body.data || "{}"), req.files);
    await saveDB();
    res.json(item);
  }));

  app.delete(`/api/${name}/:id`, requireAuth, wrap(async (req, res) => {
    const item = DB[name].find(x => x.id === req.params.id);
    if (!item) return res.status(404).json({ error: "Topilmadi" });
    cfg.files.forEach(f => removeFile(item[f + "_ref"], item[f]));
    DB[name] = DB[name].filter(x => x.id !== req.params.id);
    await saveDB();
    res.json({ ok: true });
  }));
}

app.get("/admin", (req, res) => res.sendFile(path.join(ROOT, "public", "admin", "index.html")));

app.use((err, req, res, next) => {
  console.error(err);
  const msg = err.code === "LIMIT_FILE_SIZE"
    ? `Fayl juda katta (maks. ${CLOUD ? "100 MB" : "1 GB"})`
    : err.message || (err.error && err.error.message) || "Server xatosi";
  res.status(400).json({ error: msg });
});

loadDB().then(() => {
  app.listen(PORT, () => {
    console.log(`\n  ✅ Sayt ishlayapti:   http://localhost:${PORT}`);
    console.log(`  🔐 Admin panel:       http://localhost:${PORT}/admin`);
    console.log(`  💾 Saqlash joyi:      ${CLOUD ? "Cloudinary" : "shu kompyuter (data/, uploads/)"}\n`);
  });
}).catch(e => { console.error("❌", e.message); process.exit(1); });
