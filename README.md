# VIBRANT ACADEMY KOTA – BARAMATI CENTER
## Complete Full-Stack CBT Platform & Android APK Build Kit

This kit contains:
1. **`backend/`**: Production Node.js + Express + Prisma + PostgreSQL REST API with JWT authentication, Role-Based Access Control (Super Admin, Teacher, Student, Parent), Bulk CSV Import, Server-Authoritative Exam Timer, Auto-Save, and Automatic Ranking.
2. **`frontend/`**: Vite + React + Tailwind CSS web & mobile app configured with Capacitor for Android `.apk` builds and Netlify hosting.
3. **`docker-compose.yml` & `render.yaml`**: One-click backend + PostgreSQL deployment.
4. **`.github/workflows/build-android-apk.yml`**: Automatic cloud Android `.apk` builder (no Android Studio needed).

---

### Default Seeded Login Credentials (Change Immediately in Production)
- **Super Admin**: `admin@vibrantbaramati.in` / `Vibrant@Admin2027`
- **Teacher**: `teacher@vibrantbaramati.in` / `Vibrant@Teacher2027`
- **Student**: `student@vibrantbaramati.in` / `Student@2027`
- **Parent**: `parent@vibrantbaramati.in` / `Student@2027`

---

### Step 1: Deploy Backend + PostgreSQL (Render.com — Free/Low-Cost)
1. Push this extracted folder to a new GitHub repository.
2. Go to [render.com](https://render.com) → **New** → **Blueprint** → select your GitHub repo.
3. Render automatically reads `render.yaml`, creates the PostgreSQL database, runs `prisma db push` + `seed.js`, and gives you a live API URL (e.g. `https://vibrant-academy-cbt-api.onrender.com`).

### Step 2: Deploy Frontend (Netlify)
1. Go to [app.netlify.com](https://app.netlify.com) → **Add new site** → **Import from Git**.
2. Set **Base directory** to `frontend`, **Build command** to `npm run build`, **Publish directory** to `frontend/dist`.
3. Add Environment Variable: `VITE_API_URL` = `https://vibrant-academy-cbt-api.onrender.com/api`.
4. Click **Deploy**.

### Step 3: Build & Download Android `.apk` (No PC / No Android Studio Needed)
1. In your GitHub repo, go to **Settings → Secrets and variables → Actions** and add a secret named `VITE_API_URL` with your Render API URL.
2. Go to the **Actions** tab → click **Build Vibrant Academy Android APK** → click **Run workflow**.
3. Wait ~3 minutes, then download `vibrant-academy-cbt-android-apk` (`.apk` file) directly to your Android phone and install!

### Step 4: Database Backup & Restore
- **Backup**: `pg_dump "$DATABASE_URL" > vibrant_backup_$(date +%F).sql`
- **Restore**: `psql "$DATABASE_URL" < vibrant_backup_YYYY-MM-DD.sql`
