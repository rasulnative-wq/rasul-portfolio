# Rasul — Portfolio + Admin panel

iOS uslubidagi shaxsiy portfolio sayt. Videolar, loyihalar va tajribani admin panel orqali qo'shasiz.

## Ishga tushirish

1. VS Code'da **Terminal → New Terminal** ni oching
2. Bir marta yozing:
   ```
   npm install
   ```
3. Saytni yoqing:
   ```
   npm start
   ```
4. Brauzerda oching:
   - Sayt: http://localhost:3000
   - Admin panel: http://localhost:3000/admin

Admin panelni birinchi marta ochganingizda **parol yaratasiz**. Keyin shu parol bilan kirasiz.

## Papkalar

| Papka / fayl | Nima uchun |
|---|---|
| `server.js` | Server: ma'lumotlar, yuklashlar, admin login |
| `public/` | Mehmonlar ko'radigan sayt (`index.html`, `style.css`, `app.js`) |
| `public/admin/` | Admin panel |
| `data/db.json` | Barcha ma'lumotlaringiz (profil, videolar, loyihalar, tajriba) |
| `data/auth.json` | Admin parol (xeshlangan) — **hech kimga bermang** |
| `uploads/` | Siz yuklagan videolar va rasmlar |

## Dizaynni o'zgartirish

Ranglar `public/style.css` faylining eng boshida (`--accent` — asosiy ko'k rang).

## Internetga chiqarish (Render + Supabase, bepul)

Render.com'da loyiha uchun uchta **Environment Variable** qo'yiladi:

| Nomi | Qiymati |
|---|---|
| `SUPABASE_URL` | Supabase → Project Settings → API → Project URL (`https://xxxx.supabase.co`) |
| `SUPABASE_SERVICE_KEY` | Supabase → Project Settings → API Keys → **secret** kalit (hech kimga bermang!) |
| `ADMIN_PASSWORD` | Internetdagi admin panel paroli |

Server birinchi ishga tushganda Supabase'da `portfolio` nomli ochiq bucket'ni o'zi yaratadi.
Barcha videolar, rasmlar va ma'lumotlar o'sha yerda saqlanadi (bepul: 1 GB, bitta fayl **50 MB gacha** —
videolarni CapCut'da 1080p qilib eksport qilsangiz odatda sig'adi).

Saytni "uyg'oq" ushlab turish uchun UptimeRobot'da `https://SAYTINGIZ.onrender.com/healthz`
manzilini har 5 daqiqada tekshiradigan monitor qo'shing.

Kompyuterda ishlaganda (Supabase sozlanmagan bo'lsa) hamma narsa `data/` va `uploads/` papkalarida saqlanadi.
