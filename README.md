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

## Internetga chiqarish (Render + Cloudinary, bepul)

Render.com'da loyiha uchun ikkita **Environment Variable** qo'yiladi:

| Nomi | Qiymati |
|---|---|
| `CLOUDINARY_URL` | Cloudinary Dashboard → "API Environment variable" (`cloudinary://...`) |
| `ADMIN_PASSWORD` | Internetdagi admin panel paroli |

Shunda barcha videolar, rasmlar va ma'lumotlar Cloudinary'da saqlanadi (bepul: 25 GB, bitta video 100 MB gacha).
Saytni "uyg'oq" ushlab turish uchun UptimeRobot'da `https://SAYTINGIZ.onrender.com/healthz` manzilini har 5 daqiqada tekshiradigan monitor qo'shing.

Kompyuterda ishlaganda (Cloudinary sozlanmagan bo'lsa) hamma narsa `data/` va `uploads/` papkalarida saqlanadi.
