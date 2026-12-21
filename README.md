# ACK Techs

Official website for the ACK Techs team ([ack-techs.com](https://ack-techs.com)), built with Next.js. Vercel serves the static site and routes the workshop API to Hetzner.

## Key Features

- **Landing Page (`app/page.tsx`)**: Showcases the founder profile, team members, product lineup, engineering approach, collaboration model, and joining/contact sections.
- **Static Project Detail Pages (`app/projeler/[slug]/page.tsx`)**: Statically generated project pages powered by typed content blocks (`lib/projects.ts` and `components/rich-text.tsx`), covering Ev Karnesi, Demandrift, Steward, ClueSight, FIRST STEP INTO PATH, and Watchtower.
- **Progressive Motion & Spotlight Effects (`components/motion.tsx`)**: IntersectionObserver-based reveal animations, scroll header state, and pointer-tracking card spotlight variables that respect `prefers-reduced-motion` and degrade cleanly without JavaScript.
- **Consent-Gated Analytics (`components/AnalyticsConsent.tsx`)**: Opt-in Google Analytics banner persisting user preferences in `localStorage` and clearing `_ga*` cookies on rejection.
- **Static Pages & SEO**: Prerendered public pages, static robots and sitemap routes, and permanent redirects in `vercel.json`.
- **Live Workshop**: Student and instructor views under `/atolye/` with a Docker-hosted API and persistent SQLite storage.

## Tech Stack

- **Framework**: Next.js 16 (App Router, static export)
- **UI**: React 19, `lucide-react`
- **Language**: TypeScript 5 (`strict: true`)
- **Styling**: Tailwind CSS v4 (`@tailwindcss/postcss`) with CSS custom properties and `next/font/google` (`Geist`, `Geist_Mono`)
- **Hosting**: Vercel (`vercel.json`)

## Project Structure

```text
.
├── app/
│   ├── globals.css          # Theme variables, Tailwind v4 setup, and component styles
│   ├── layout.tsx           # Root layout, metadata, fonts, and analytics consent
│   ├── page.tsx             # Home page
│   ├── robots.ts            # Static robots.txt route
│   ├── sitemap.ts           # Static sitemap.xml route
│   └── projeler/[slug]/     # Statically generated project detail pages
├── components/
│   ├── AnalyticsConsent.tsx # Opt-in cookie and analytics consent banner
│   ├── founder-section.tsx  # Founder bio and featured projects
│   ├── logo.tsx             # SVG brand mark
│   ├── motion.tsx           # Scroll-reveal and spotlight pointer observer
│   └── rich-text.tsx        # Structured block renderer for project pages
├── lib/
│   ├── paths.ts             # Path normalization helper
│   ├── projects.ts          # Project catalog and structured section data
│   └── team.ts              # Founder and team member profiles
├── public/                  # Static assets (profile photos, project previews, OG image, favicon)
├── next.config.ts           # Next.js routing configuration
├── postcss.config.mjs       # PostCSS configuration
├── tsconfig.json            # TypeScript configuration
└── vercel.json              # Redirect configuration
```

## Getting Started

### Prerequisites

- Node.js `>=22.13.0`

### Local Development

```bash
npm ci
npm run dev
```

### Typecheck and Production Build

```bash
npm run typecheck
npm run build
```

`npm run build` exports the site to `out/`.

## Deployment

Pull requests build on Vercel Preview and pushes to `main` deploy to Production. Vercel publishes the static Next.js export. The rewrite in `vercel.json` sends `/atolye/api/*` requests to the existing Hetzner Nginx TLS endpoint at `first-api.ack-techs.com`. The browser stays on the site domain, where the API sets host-only session cookies.

### Workshop API

1. Deploy the contents of `workshop-api/` to `/opt/ack-workshop` on Hetzner. Use Node 24 locally to run the API directly. The Docker image includes the runtime.
2. Create four different passwords in the team's password manager. Pipe each password into `npm run --silent workshop:password` using the password manager CLI or a hidden prompt. Keep the passwords in the password manager. Store the four username/verifier pairs as a JSON object in `WORKSHOP_INSTRUCTORS` in the API's `.env.production` file with mode `0600`. See `workshop-api/env.example` for the allowed website origins. Changing a verifier and recreating the service invalidates that account's existing sessions.
3. From `/opt/ack-workshop` run `docker compose up -d --build --wait`. The database schema initializes on startup and the `ack-workshop_workshop_data` volume contains `workshop.sqlite` and its WAL files. Use `docker compose restart api` for a restart. Preserve the named volume during updates.
4. Include `workshop-api/nginx.conf` in the HTTPS server block for `first-api.ack-techs.com`. Validate with `nginx -t`, reload Nginx and check `/atolye/api/health/` over HTTPS before publishing the Vercel rewrite.
5. Visit `/atolye/`, `/atolye/ogrenci/` and `/atolye/egitmen/` on the public site. Production allows writes from the ACK Techs site origins. To test write flows on a preview, use a separate instance with its own volume and allow its exact frontend origin.

For local full-stack development, set `WORKSHOP_DB_PATH` to a file in a local writable directory, set `WORKSHOP_INSTRUCTORS` and use `WORKSHOP_ALLOWED_ORIGINS=http://localhost:3000`. Run `node workshop-api/http.ts` and start Next.js with `WORKSHOP_DEV_API_URL=http://localhost:8080 npm run dev`.

## License

MIT License — see [LICENSE](LICENSE).
