# Helpamart — Mentor Marketplace Platform

**Production URL:** https://helpamart.com

A React + TypeScript + Supabase mentorship marketplace platform enabling students to find mentors, book paid and free sessions, and manage their mentorship journey.

## Features

- **Mentor Discovery & Booking**: Search mentors by expertise, language, and availability; book sessions
- **Payment Integration**: Cashfree payment processing with sandbox/production environments
- **Google Meet**: Automated meeting creation and link generation
- **Admin Dashboard**: Mentor approval, review management, administrator MFA
- **Careers Platform**: Job listings with admin management and applications
- **Community**: Discussion forum, posts, replies, and social features
- **Udaan 30**: Special community mentorship initiative
- **Multilingual**: Support for 33 Indian languages in mentorship sessions

## Project Structure

```
├── src/                 # React frontend application
│   ├── pages/          # Route pages (Find Mentor, Become Mentor, etc.)
│   ├── components/     # Reusable React components
│   ├── lib/            # Utilities and API functions
│   ├── App.tsx         # Main router and app layout
│   └── main.tsx        # React entry point
├── api/                # Vercel serverless functions (Node.js)
│   ├── book-*.ts      # Booking workflow endpoints
│   ├── _*.ts          # Private backend APIs
│   └── admin-*.ts     # Administrator endpoints
├── supabase/          
│   └── migrations/    # Database schema migrations
├── tests/             # Automated tests (Node.js and E2E)
├── scripts/           # Build and verification scripts
│   ├── check-release.mjs     # Production readiness checks
│   ├── build-pages.mjs       # Static page generation
│   └── check-schema.mjs      # Database schema validation
├── public/            # Static assets (favicons, sitemap, robots.txt)
└── package.json       # Dependencies and scripts

```

## Development

### Prerequisites
- Node.js 24.x (see `engines` in package.json)
- npm 11.x
- Authorized Supabase project (see `.env.example`)

### Setup
```bash
npm ci                    # Install dependencies (uses lock file)
npm run dev               # Start Vite dev server on http://localhost:5173
npm run build             # Production build
npm run test              # Run automated tests
npm run lint              # Lint source code
npm run check:api         # Type-check API layer
npm run check:release     # Pre-deployment checks
```

### Database
- **Migration Tool**: Supabase migrations in `supabase/migrations/`
- **Test Database**: `npm run test:db` validates schema
- **Schema Inspection**: `src/database.generated.ts` (auto-generated from Supabase)

## Configuration

### Environment Variables
See `.env.example` for complete list. Required variables:
- `VITE_SUPABASE_URL` — Public Supabase API endpoint
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Public Supabase key
- `SUPABASE_URL` — Server-side Supabase URL
- `SUPABASE_SERVICE_ROLE_KEY` — Server-side admin key (keep private)
- `APP_URL` — Production application domain
- `ADMIN_SECRET` — Administrator authentication token
- `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_ENVIRONMENT`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_MEET_REDIRECT_URI`
- `SMTP_*` — Email configuration (Hostinger)

### Production Deployment
- **Host**: Vercel
- **Build Command**: `npm run build`
- **Node Version**: 24.x (enforced in package.json `engines`)
- **Environment Scopes**: Production (live), Preview (staging), Development

## Key Technologies

- **Frontend**: React 19, TypeScript, Tailwind CSS, Framer Motion
- **Backend**: Vercel Serverless Functions (Node.js), Supabase PostgreSQL
- **Storage**: Supabase Storage (avatars, resume uploads)
- **Real-time**: Supabase Realtime for notifications
- **Build Tool**: Vite for fast development and optimized builds
- **Package Manager**: npm with lock file for reproducible installs

## Important Files

- `vercel.json` — Vercel project configuration
- `vite.config.ts` — Frontend build configuration
- `api/tsconfig.json` — Backend TypeScript configuration
- `.gitignore` — Intentionally untracked files
- `scripts/check-release.mjs` — Must pass before every production deployment

## Security

- **Authentication**: Supabase Auth (email, OAuth)
- **Authorization**: Row-Level Security (RLS) policies on all tables
- **Admin Access**: Email + MFA (mandatory for administrators)
- **Payments**: Cashfree webhook signature verification
- **Secrets**: Environment variables only (never committed)
- **Database**: Service-role key restricted to server-side only

## Support

- **Issues**: GitHub Issues on the production repository
- **Contact**: hello@helpamart.com (public inquiry)
- **Admin Email**: ourhelpatrust10@gmail.com (private notifications)

## License

Proprietary — Helpamart. All rights reserved.
