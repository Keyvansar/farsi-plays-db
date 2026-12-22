# بانک اطلاعات نمایشنامه‌های فارسی | Farsi Plays Database

<p align="center" dir="rtl">
  <strong>سامانه جامع، متن‌باز و پژوهشی برای ثبت، جستجو و کشف متون نمایشی به زبان فارسی</strong>
</p>

<p align="center">
  <a href="https://farsiplays.netlify.app">🌐 مشاهده نسخه زنده | Live Demo</a>
</p>

---

## 📖 معرفی | About

<div dir="rtl">

بانک اطلاعات نمایشنامه‌های فارسی یک پروژهٔ متن‌باز و پژوهشی است که با هدف گردآوری و دسترس‌پذیر کردن **متون نمایشی منتشرشده به فارسی (فاز ۱)**، **نمایشنامه‌های اجراشدهٔ چاپ‌نشده و تاریخچهٔ اجراها (فاز ۲)** و **ویترین نمایشنامه‌های اجرانشده (فاز ۳)** ساخته شده است. این سامانه امکان جستجوی تخصصی بر اساس ترکیب بازیگران و مشخصات اجرا، مرور صفحات یکپارچهٔ پدیدآورندگان و ناشران، برچسب‌گذاری استاندارد، نگهداری کتابخانهٔ شخصی مطالعه و مشارکت جمعی با نظارت دبیرخانه را فراهم می‌کند.

</div>

Farsi Plays Database is an open-source, research-oriented platform cataloging **published Persian-language plays & anthologies (Phase 1)**, **staged unpublished plays & production history (Phase 2)**, and **unproduced scripts with sample PDFs & privacy-preserving contact relay (Phase 3)**. It supports cast/duration/monologue filtering, unified multi-role creator profiles, standardized dramatic taxonomy, personal reading libraries & analytics, and collaborative moderation.

## ✨ ویژگی‌ها | Features

<div dir="rtl">

- 🔍 **جستجوی تخصصی و هوشمند** — فیلتر بر اساس نویسنده، مترجم، کارگردان، ناشر، سال نگارش/چاپ، تفکیک بازیگران (زن/مرد/نامشخص/کل)، مونولوگ، مدت اجرا، ردهٔ سنی، برچسب‌های استاندارد، گروه‌بندی اختیاری بر اساس اثر و خروجی پژوهشی CSV/JSON
- 🎭 **سه فاز کامل متون نمایشی** — نمایشنامه‌ها و کتاب‌های چاپ‌شده، اجراهای صحنه‌ای (`productions`) و نمایشنامه‌های اجرانشده همراه با بارگذاری نمونهٔ PDF و سامانهٔ درخواست مطالعه/اجرای حافظ حریم خصوصی
- 🏷️ **برچسب‌گذاری استاندارد (`taxonomy`)** — مرور دسته‌بندی‌شدهٔ برچسب‌های استاندارد (ژانر، قالب و سبک، موضوع، دوره، مخاطب) هنگام ثبت اثر + ابزار تأیید، دسته‌بندی و ادغام اتمی برچسب‌ها در کارتابل بررسی
- 👥 **پروفایل یکپارچهٔ پدیدآورندگان (`/person/:name`)** — تجمیع آثار هر فرد در نقش‌های نمایشنامه‌نویس، مترجم و کارگردان همراه با نام‌های جایگزین، جوایز، پیوندها، اتصال حساب صاحب صفحه، پیشنهاد ویرایش زندگینامه و ادغام/پیوند آثار توسط ویراستاران
- 📚 **مرکز حساب کاربری و کتابخانهٔ شخصی** — ثبت وضعیت مطالعهٔ نمایشنامه‌ها و کتاب‌ها، تاریخ شمسی مطالعه، قفسه‌ها و برچسب‌های شخصی، نمودار آمار مطالعه و پروفایل عمومی اختیاری (`/reader/:userId`)
- 📋 **کارتابل بررسی و تاریخچهٔ ویرایش** — بررسی پیشنهادها و ثبت‌های جدید، مدیریت آثار گزارش‌شده/تأییدنشده، بررسی درخواست‌های اتصال پروفایل و ثبت کامل تاریخچهٔ تغییرات
- 🌐 **متن‌باز** — کد و ساختار داده در دسترس عموم برای پژوهشگران و فعالان تئاتر

</div>

- 🔍 **Advanced & Fuzzy Search** — filter by playwright, translator, director, publisher, years, cast breakdown (men/women/nonspecific/total), monologues, duration, age groups, standardized tags, optional work-level grouping, and public CSV/JSON research export
- 🎭 **Full 3-Phase Catalog** — published plays & collection books, staged unpublished plays & production histories (`productions`), and unproduced scripts showcase with PDF samples & privacy-preserving read/stage request relay
- 🏷️ **Standardized Dramatic Taxonomy** — categorized tag browser (genre, form/style, theme, period, audience) during submission plus moderator approval, recategorization, and atomic tag merging
- 👥 **Unified Multi-Role Creator Profiles (`/person/:name`)** — playwright, translator, and director credits unified on one page with aliases, awards, social links, verified owner self-editing, member bio suggestions, and moderator rename/merge/work-linking tools
- 📚 **Account Hub & Personal Library** — track plays and books with Jalali reading dates, personal categories/tags, reading analytics, and optional public reading profiles (`/reader/:userId`)
- 📋 **Moderation Dashboard & Audit Trail** — pending submission queue, flagged/auto-hidden review, creator claim verification, taxonomy curation, and full per-edition edit history
- 🌐 **Open Source** — code and schema openly available for researchers and theater practitioners

## 🛠️ تکنولوژی | Tech Stack

| لایه | تکنولوژی |
| --- | --- |
| Frontend | React 19 + Vite 8 |
| Styling | Tailwind CSS 4 |
| Data Fetching & Cache | TanStack React Query 5 |
| Forms & Validation | React Hook Form 7 + Zod 4 |
| Routing | React Router DOM 7 |
| Type Safety | TypeScript 7 (`strict: true`, `allowJs: false`, 100% `src/`) |
| Backend & Database | Supabase (PostgreSQL + Auth + RLS + Storage + Edge Functions) |
| Testing | Vitest 4 + React Testing Library + SQL Migration Invariants |
| Linting | Oxlint |
| Hosting | Netlify |

## 🚀 راه‌اندازی محلی | Local Setup

### پیش‌نیازها | Prerequisites

- [Bun](https://bun.sh/) v1.2+ (canonical package manager and lockfile `bun.lock`)
- [Node.js](https://nodejs.org/) v22+ (optional runtime for migration helper scripts)
- A [Supabase](https://supabase.com/) project (free tier)

### مراحل نصب | Installation

```bash
# 1. Clone the repository
git clone https://github.com/Keyvansar/farsi-plays-db.git
cd farsi-plays-db

# 2. Install dependencies
bun install --frozen-lockfile

# 3. Set up environment variables
cp .env.example .env.local
# Then fill in your Supabase credentials

# 4. Run the development server
bun run dev
```

### متغیرهای محیطی | Environment Variables

Create a `.env.local` file in the project root:

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

⚠️ Never commit your `.env.local` file. It is already ignored in `.gitignore`.

## 👥 حساب‌ها و نقش‌ها | Accounts & Roles

| نقش | Role | دسترسی |
| --- | --- | --- |
| مهمان | Guest | جستجو، مشاهدهٔ کاتالوگ، خروجی پژوهشی، ثبت اثر و پیشنهاد ویرایش (در صف بررسی) |
| مشارکت‌کننده | Contributor | ثبت‌نام آزاد با ایمیل تأییدشده + کتابخانهٔ شخصی و برچسب‌های شخصی، ثبت مستقیم نمایشنامهٔ اجراشده (فاز ۲) و اجرانشده با نمونهٔ PDF (فاز ۳)، درخواست تماس امن، پیشنهاد ویرایش زندگینامه و درخواست اتصال پروفایل پدیدآورنده |
| ویراستار | Moderator | تأیید/رد پیشنهادها، ویرایش مستقیم نمایشنامه/کتاب/اجرا/پدیدآورنده، ادغام و پیوند پدیدآورندگان، استانداردسازی و ادغام برچسب‌ها، تأیید اتصال حساب پدیدآورندگان و بررسی موارد گزارش‌شده |
| مدیر | Admin | همهٔ دسترسی‌ها + حذف دائمی اثر و مدیریت نقش‌ها |

<div dir="rtl">

ثبت‌نام برای نقش **مشارکت‌کننده** (با تأیید ایمیل) آزاد است. نقش **ویراستار** همچنان از طریق دعوت مدیران در Supabase → Authentication → Users («Invite user») اعطا می‌شود.

</div>

Open email-verified signup grants the **contributor** role; **moderator** accounts remain invite-only via Supabase (`Authentication → Users → Invite user`).

## 🗄️ پایگاه داده | Database

The project uses a relational PostgreSQL schema managed via ordered migrations in `supabase/migrations/`. Key tables:

| Table | Purpose |
| --- | --- |
| `works` | Original works (playwright, source language, Latin & alternative titles) |
| `books` | Published single-play books and multi-play anthologies/collections |
| `farsi_editions` | Persian editions, staged unpublished plays, & unproduced scripts (cast, duration, PDF sample metadata) |
| `productions` | Stage production records (director, cast, crew, venue, city, festival, year) |
| `taxonomy` & `edition_tags` | Standardized canonical categories (`genre`, `form`, `theme`, `period`, `audience`, `user_tag`) and edition links |
| `person_profiles` & `publisher_profiles` | Unified creator bios/aliases/awards/links & publisher profiles |
| `user_profiles`, `user_library_entries`, `user_book_library_entries`, `user_personal_tags` | Account hub, personal reading libraries, Jalali reading dates, analytics, and personal tags |
| `person_profile_claims` & `person_contact_requests` | Verified author claiming & privacy-preserving read/stage request relay |
| `external_references`, `pending_submissions`, `edit_history`, `flags`, `user_roles` | External links, moderation queue, audit trail, flags, and RBAC |

### راه‌اندازی اولیه | Initial Setup

1. Create a new Supabase project and link it with the Supabase CLI (`supabase link --project-ref <your-ref>`).
2. Apply the ordered schema migrations in `supabase/migrations/` with `supabase db push` (or `supabase db reset` locally) — these are the single source of truth for all tables, indexes, RLS policies, storage bucket policies, PL/pgSQL RPC functions, and triggers.
3. In **Authentication → URL Configuration**, set the Site URL to your deployed app (e.g. `https://farsiplays.netlify.app`) and add `/reset-password` and `/submit` to the redirect URLs.
4. In **Authentication → Email Templates** (Reset Password), keep the default `{{ .ConfirmationURL }}` (PKCE flow with `redirectTo: <origin>/reset-password`), or if using a custom template, point the reset link to `{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery` (never a bare `/reset-password` URL without token parameters).
5. Invite moderators via **Authentication → Users → Invite user**.
6. Deploy `supabase/functions/get-script-sample-url` (required for Phase 3 private PDF script sample signed URLs) and optionally `supabase/functions/notify-contact-request` (configure `RESEND_API_KEY`, `CONTACT_RELAY_FROM_EMAIL`, and `APP_PUBLIC_URL` in Supabase Edge Function secrets).
7. Deploy the frontend with an SPA redirect rule so deep links work (already configured in `netlify.toml`):

```toml
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

## 🤝 مشارکت | Contributing

<div dir="rtl">

ما از مشارکت شما استقبال می‌کنیم! چند راه برای کمک:

- **ثبت اثر** — نمایشنامه‌های چاپ‌شده، اجراشده یا اجرانشده‌ای را که در سامانه نیستند ثبت کنید.
- **گزارش خطا و پیشنهاد ویرایش** — اگر اطلاعات اثر، کتاب یا زندگینامهٔ پدیدآورنده‌ای نیاز به تکمیل دارد، پیشنهاد اصلاح ارسال کنید.
- **توسعه کد** — issueهای باز را بررسی کنید یا pull request ارسال نمایید.
- **غنی‌سازی برچسب‌ها و کاتالوگ** — در تکمیل اطلاعات اجرایی و برچسب‌گذاری استاندارد آثار همراهی کنید.

</div>

We welcome contributions! You can help by:

- **Submitting works** — register published, staged, or unproduced plays not yet in the database
- **Reporting errors & proposing edits** — suggest corrections to plays, books, or creator biographies
- **Code contributions** — check open issues or submit a pull request
- **Enriching metadata & tags** — help complete cast/duration data and standardized thematic tags

### راهنمای ارسال Pull Request | PR Guidelines

1. Fork the repository and create a feature branch: `git checkout -b feature/my-feature`
2. Ensure checks pass: `bun run lint && bun run typecheck && bun run check:migrations && bun run test && bun run build`
3. Keep components small and focused
4. Write clear commit messages in English
5. Link related issues in your PR description

## 🗺️ نقشه راه | Roadmap

For the complete bilingual vision, completed history, and upcoming plan, see [`ROADMAP.md`](./ROADMAP.md) and [`PROJECT_STATE.md`](./PROJECT_STATE.md).

- [x] Phase 1: Published plays, books/anthologies, advanced cast/monologue/duration filters, optional work-level grouping, fuzzy search & `.mrc` enrichment CLI
- [x] Unified multi-role creator profiles & advanced creator management, publisher directories/profiles, top-20 Iranian drama publisher catalogs, edition comparison, public CSV/JSON research export & catalog statistics dashboard
- [x] Phase 2: Staged unpublished plays (`productions`), open email-verified contributor signup, 3-flag auto-hide, owner self-editing & "My Contributions"
- [x] Phase 3: Unproduced scripts showcase (sample PDF upload + privacy-preserving read/stage request relay + verified author claiming)
- [x] Account Hub, personal play & book library, Jalali reading dates, reading analytics, public reading profiles (`/reader/:userId`), and personal categories & tags
- [x] Standardized dramatic taxonomy (canonical categories, grouped tag browser, moderator approval & atomic merge tools)
- [x] Moderation dashboard, book/play/bio edit suggestions, edit history, 100% TypeScript `src/`, automated tests & SQL migration invariant checks
- [ ] Optional English UI toggle for international researchers

## 📸 تصاویر | Screenshots

### صفحهٔ جستجو و معرفی | Search Landing Page (`/`)
![صفحهٔ اصلی و جستجوی بانک اطلاعات نمایشنامه‌های فارسی](docs/screenshots/home-search.png)

### کاتالوگ نمایشنامه‌ها و فیلترهای پیشرفته | Catalog Search & Filters (`/works`)
![فهرست نمایشنامه‌ها و فیلترهای پژوهشی کاتالوگ](docs/screenshots/catalog-works.png)

### پروفایل یکپارچهٔ پدیدآورنده | Unified Creator Profile (`/person/:name`)
![صفحهٔ پروفایل پدیدآورنده و کتاب‌شناسی آثار](docs/screenshots/creator-profile.png)

### آمار و نمودارهای کاتالوگ | Catalog Statistics & Breakdown (`/stats`)
![آمار و نمودارهای تحلیلی کاتالوگ](docs/screenshots/catalog-stats.png)

## 📜 مجوز | License

This project is licensed under the [MIT License](LICENSE).

<div dir="rtl">

این پروژه تحت مجوز MIT منتشر شده است. استفاده، تغییر و توزیع آن برای اهداف شخصی و پژوهشی آزاد است.

</div>

## 🙏 قدردانی | Acknowledgments

<div dir="rtl">

از تمام پژوهشگران، دانشجویان تئاتر و کتابدارانی که داده‌های این پروژه را غنی می‌کنند، سپاسگزاریم. این پروژه با هدف حفظ و دسترسی آسان به میراث نمایشی فارسی ایجاد شده است.

</div>

Thanks to all researchers, theater students, and librarians enriching this database. This project was created to preserve and provide easy access to the heritage of Persian dramatic literature.

<p align="center" dir="rtl">

ساخته‌شده با ❤️ برای تئاتر فارسی

</p>