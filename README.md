# RankFirst ATS — Intelligent AI-ATS Resume Architect (2027 Edition)

**Live Hosted App:** https://rankfirst-ats-backend-production.up.railway.app  
**GitHub Repository:** https://github.com/Syed-centem/rankfirst-ats

RankFirst ATS is a production-ready, full-stack **Resume Builder, Legacy ATS Rescue Scanner, JD Gap-Consent Engine, and Job Application Tracker** built with **Spring Boot 3.2 (Java 17)**, **MySQL 8**, and **React 18 + Tailwind CSS**.

Engineered to beat both **classic enterprise parsers** (Workday, Greenhouse, iCIMS, Oracle Taleo, Lever) and **2027 LLM semantic rankers**, while remaining completely free offline or optionally powered by your own **Google Gemini (`gemini-2.0-flash`)** or **OpenAI (`gpt-4o-mini`)** key.

---

## Project Screenshots

### 1. Instant Rescue Scanner & Diagnostic ATS Audit (Production SaaS Showcase)
![RankFirst ATS Rescue Scanner](docs/screenshots/01-rescue-scanner.png)

### 2. Split-Screen Master Profile Studio, Live Score & Real-Time Paper Canvas
![Master Profile Studio and Live Paper Canvas](docs/screenshots/02-master-profile-studio.png)

### 3. 100 Recruiter-Tested ATS Templates Across 10 Layout Skeletons
![100 ATS Templates Gallery](docs/screenshots/03-ats-templates-gallery.png)

### 4. Job Application Kanban Tracker & Shareable Web Analytics (`/r/:slug`)
![Job Application Kanban Tracker](docs/screenshots/04-application-kanban-tracker.png)

---

## Key Capabilities (All 17 Market-Winning Features)

1. **Zero-Signup Instant Sandbox Mode:** Edit your resume, reorder sections, adjust margins, and import PDFs/DOCX immediately with automatic `localStorage` persistence before creating an account.
2. **5-Second Smart Resume & LinkedIn Parser:** Upload `.pdf`, `.docx`, `.txt`, or LinkedIn PDF exports to extract structured profile fields and uncover formatting traps.
3. **Guided Student & Fresher AI Co-Writer:**
   - **3-Option Summary Wizard** (*Technical Focus*, *Project-Driven*, *Career Objective*)
   - **Rough-Notes-to-XYZ Bullet Expander** with `[Insert Metric]` anti-hallucination prompts
   - **Smart Skill & Coursework Auto-Suggester** (`Languages`, `Frameworks`, `Databases`, `Tools & DevOps`, `Core CS Coursework`)
4. **Optional Gemini / OpenAI BYOK Support:** Built-in deterministic AI works free out of the box—or add your own Google Gemini / OpenAI key in **`AI Key (Optional)`** (stored locally in browser `localStorage` only, never saved on the server).
5. **Real-Time Split Editor:** Instant updates with HTML5 drag-and-drop section reordering, custom section titles, accent swatches, typography, and custom margin padding.
6. **Auto-Pagination & "Fit to 1 Page" Slider:** Dynamic `78%–105%` scale & density compression with live 1-page overflow diagnostics.
7. **100 Recruiter-Tested ATS Templates:** Decoupled JSON schema across **10 base layout skeletons** and **6 career categories** with live thumbnails and ATS safety badges (`A+ Workday/Taleo Safe`, `A Greenhouse/Lever Safe`, `B+ Direct/Human Review`).
8. **Watermark-Free 5-Format Lossless Exports:** True selectable-text vector `.pdf` (OpenPDF), clean `.docx` (Apache POI), `.txt`, `.tex` (LaTeX), and `.json` (JSON Resume).
9. **Multi-Engine ATS X-Ray View:** Toggle between `Visual Preview` and `ATS X-Ray View` to inspect the raw linear token stream and parser warnings.
10. **Live 0–100 Multi-Factor Resume Score:** Grades *Content Impact*, *Keywords*, *ATS Safety*, and *Completeness* with 1-click fix triggers.
11. **Semantic JD Gap & Consent Engine:** Compare against any company JD, inspect matched/missing keywords, and apply ethical **"+Weave"** bullet updates + Cover Letter / LinkedIn Cold DM / Referral Email generator.
12. **Anti-Hallucination Google XYZ Bullet Rewriter & Word-Level Diff Transparency:** Inline tone pills (`Write for Me`, `Make Stronger`, `Shorten`, `Tailor to JD`) paired with a red/green word diff viewer (`Accept` / `Edit` / `Reject`).
13. **Master Profile + 1-Click Role Clones:** Switch cleanly between `SDE Backend`, `Full-Stack`, `Data / AI`, and `Product` tailored section layouts.
14. **Shareable Live Web Resume (`/r/:slug`) + Recruiter Analytics:** Publish trackable web resumes with live view counts, download counts, and 1-click vector PDF download.
15. **India & Global Credential Presets:** Support for `B.Tech/B.E.`, CGPA/Percentage, LeetCode proof badges, and Hackathons alongside US/EU norms.
16. **Resume-to-Interview Prep Bridge:** Generate role-specific technical, project deep-dive, JD gap defense, and STAR behavioral questions directly from your resume.
17. **Version History Time-Machine + Application Kanban Tracker:** `Ctrl/Cmd+Z` undo + checkpoint rollback timeline paired with a 4-stage Kanban board (`Saved`, `Applied`, `Interviewing`, `Offer`) linked to tailored Vault resume versions.

---

## Tech Stack & Architecture

- **Backend (`/backend`):** Java 17, Spring Boot 3.2.5, Spring Security (JWT Access + Refresh Rotation, `tokenVersion` revocation, AES-256-GCM PII Encryption at Rest, CSP/HSTS/Cache-Control Security Headers, Real Email OTP Verification via SMTP / Resend, Rate Limiting & Brute-Force Protection), Spring Data JPA, MySQL 8.x, Apache PDFBox, Apache POI (`XWPF`), OpenPDF.
- **Frontend (`/frontend`):** React 18, Vite 7, Tailwind CSS, Framer Motion, Lucide React, Recharts, Axios.

---

## Local Setup

### Prerequisites
- Java 17+, Maven 3.9+
- Node.js 20+
- MySQL 8.x running on `localhost:3306`

### 1. Configure Local MySQL Password
Create `backend/src/main/resources/application-local.yml` (gitignored):
```yaml
spring:
  datasource:
    password: YOUR_MYSQL_PASSWORD
```
Or pass environment variables `MYSQLHOST`, `MYSQLPORT`, `MYSQLDATABASE`, `MYSQLUSER`, `MYSQLPASSWORD`.

### 2. Run Backend & Frontend
```bash
# Terminal 1 - Backend (port 8080)
cd backend
mvn spring-boot:run

# Terminal 2 - Frontend (port 5173)
cd frontend
npm install
npm run dev
```

### Real Email OTP & Security Environment Variables
Configure at least one free outbound email provider plus production secrets (either as environment variables or in `application-local.yml`):
- **Option A — Brevo HTTPS API (Recommended, 100% Free Tier — 300 emails/day to ANY email, NO credit card, NO custom domain needed, works on Railway Free/Hobby):**
  - `BREVO_API_KEY=xkeysib-xxxxxxxxx`
  - `MAIL_FROM=yourverified@gmail.com`
- **Option B — Resend HTTPS API (Free 100 emails/day):**
  - `RESEND_API_KEY=re_xxxxxxxxx`
  - `MAIL_FROM=RankFirst ATS <noreply@yourdomain.com>`
- **Option C — SMTP (Localhost or Railway Pro+, e.g., Gmail App Password):**
  - `MAIL_HOST=smtp.gmail.com` (default)
  - `MAIL_PORT=587` (default)
  - `MAIL_USERNAME=you@gmail.com`
  - `MAIL_PASSWORD=your_16_char_app_password`
- **Encryption & JWT Secrets:**
  - `JWT_SECRET=<strong-random-64-char-secret>`
  - `ENCRYPTION_KEY=<strong-random-aes256-seed>` (optional; derives from `JWT_SECRET` if omitted)

---

Developed by **Syed Junaid Hussain**.
