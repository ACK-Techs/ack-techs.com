# ACK Techs

Official website for the ACK Techs team ([ack-techs.com](https://ack-techs.com)), built with Next.js and deployed on Vercel.

## Key Features

- **Landing Page (`app/page.tsx`)**: Showcases the founder profile, team members, product lineup, engineering approach, collaboration model, and joining/contact sections.
- **Static Project Detail Pages (`app/projeler/[slug]/page.tsx`)**: Statically generated project pages powered by typed content blocks (`lib/projects.ts` and `components/rich-text.tsx`), covering Ev Karnesi, Demandrift, Steward, ClueSight, FIRST STEP INTO PATH, and Watchtower.
- **Progressive Motion & Spotlight Effects (`components/motion.tsx`)**: IntersectionObserver-based reveal animations, scroll header state, and pointer-tracking card spotlight variables that respect `prefers-reduced-motion` and degrade cleanly without JavaScript.
- **Consent-Gated Analytics (`components/AnalyticsConsent.tsx`)**: Opt-in Google Analytics banner persisting user preferences in `localStorage` and clearing `_ga*` cookies on rejection.
- **Static Pages & SEO**: Prerendered public pages, static robots and sitemap routes, and permanent redirects in `vercel.json`.
- **Live Workshop**: Student and instructor views under `/atolye/` with a server API and PostgreSQL storage.

## Tech Stack

- **Framework**: Next.js 16 (App Router)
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

`npm run build` produces the Next.js build in `.next/`. Run `npm run start` to serve it locally.

## Deployment

Pull requests build on Vercel Preview and pushes to `main` deploy to Production. Select the **Next.js** framework preset and use its default output directory. Clear any previous `out` output override before deploying. The public site and workshop pages are prerendered, while `/atolye/api/*` runs on Vercel Functions. The current custom domain, TLS, and redirects serve both.

### Workshop configuration

1. Connect a PostgreSQL database to the Vercel project, for example through its Neon integration. Use a pooled TLS connection string as the sensitive server variable `WORKSHOP_DATABASE_URL`. Use an independent database for Preview.
2. Apply `lib/workshop/schema.sql` to each database using its SQL editor, or run `npm run workshop:migrate` with `WORKSHOP_DATABASE_URL` in the shell. The migration can be run again safely.
3. Create four separate passwords in the team password manager. Pipe each password into `npm run --silent workshop:password` using the password manager CLI or a hidden shell prompt. The command outputs a salted verifier. Set **WORKSHOP_INSTRUCTORS** as a sensitive Vercel variable containing a JSON object with four unique account names and their verifiers. Use lowercase ASCII letters, digits, underscores or hyphens in account names, for example `egitmen1` through `egitmen4`. Instructors retrieve their own password from their shared vault entry. Rotate an account by generating a new verifier, replacing its JSON value and redeploying.
4. Deploy after setting the variables. Entry is at `/atolye/`, with direct links at `/atolye/ogrenci/` and `/atolye/egitmen/`. The two roles use separate browser cookies.

For local development, set these same variables in a git-ignored `.env.local` and run `node --env-file=.env.local scripts/workshop-migrate.mjs` before starting Next.js.

## License

MIT License — see [LICENSE](LICENSE).
