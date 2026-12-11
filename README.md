# ACK Techs

Official website for the ACK Techs team ([ack-techs.com](https://ack-techs.com)), built as a statically exported Next.js application.

## Key Features

- **Landing Page (`app/page.tsx`)**: Showcases the founder profile, team members, product lineup, engineering approach, collaboration model, and joining/contact sections.
- **Static Project Detail Pages (`app/projeler/[slug]/page.tsx`)**: Statically generated project pages powered by typed content blocks (`lib/projects.ts` and `components/rich-text.tsx`), covering Ev Karnesi, Demandrift, Steward, ClueSight, FIRST STEP INTO PATH, and Watchtower.
- **Progressive Motion & Spotlight Effects (`components/motion.tsx`)**: IntersectionObserver-based reveal animations, scroll header state, and pointer-tracking card spotlight variables that respect `prefers-reduced-motion` and degrade cleanly without JavaScript.
- **Consent-Gated Analytics (`components/AnalyticsConsent.tsx`)**: Opt-in Google Analytics banner persisting user preferences in `localStorage` and clearing `_ga*` cookies on rejection.
- **Static Export & SEO**: Configured with `output: 'export'` and `trailingSlash: true` (`next.config.ts`), static `robots.ts` and `sitemap.ts` generation, and permanent redirect rules in `vercel.json`.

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
├── next.config.ts           # Next.js static export configuration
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

`npm run build` outputs the static site to `out/`.

## Deployment

Pushes to `main` are deployed as a static Next.js build (`npm run build` -> `out/`) on Vercel, with permanent redirects managed in `vercel.json`.

## License

MIT License — see [LICENSE](LICENSE).
