# Pelit public website

The public website is part of the Expo web build. Android and iOS continue to open the farm app directly.

## Routes

The website opens at `/`. Other public routes are `/about`, `/features`, `/who-it-is-for`, `/offline-and-languages`, `/security`, `/pricing`, `/whats-next`, `/faq`, `/contact`, `/coming-soon`, `/privacy`, and `/terms`.

The workspace opens at `/app`. `/app/register` opens account creation. Both use the existing Supabase authentication flow. The public website does not require sign-in.

## Contact and early access

The forms write real submissions to `public.website_submissions`. Apply `supabase/migrations/011_website_submissions.sql` in the intended Supabase project before accepting enquiries. There are no seed records. Public visitors have insert-only access; submissions can be reviewed in the Supabase dashboard by the project administrator.

The forms validate required fields, request contact consent, include a honeypot, prevent simultaneous double submission, and show success only after a successful database response. They do not send automatic notification emails. A team member must review and respond to enquiries. Verify the deployed form with an authorised real enquiry after applying the migration.

The public details supplied for the site are `pelitfarm@gmail.com`, `0715770497`, and Dar es Salaam, Tanzania. They can be overridden with `EXPO_PUBLIC_CONTACT_EMAIL`, `EXPO_PUBLIC_CONTACT_PHONE`, and `EXPO_PUBLIC_CONTACT_OFFICE` at build time.

## Build and deployment

Run `npm run typecheck`, then `npx expo export --platform web`. The output is in `dist/`. `vercel.json` sets that build command and adds the SPA fallback needed to refresh public routes and `/app` directly. Other hosts must serve real assets normally and fall back to `index.html` for application routes.

Page titles and descriptions update with navigation. The site uses semantic HTML, responsive layouts, keyboard-operable feature tabs, native FAQ disclosures, visible focus indicators, and a mobile navigation menu. This remains a client-rendered website; static prerendering and social preview metadata can be added as a separate publishing step.

## Pre-launch content

The public copy distinguishes current build features from planned functionality. Offline sync, team invitations and assignment, detailed permission controls, exports, automatic reminders, and the additional Pelit services are not represented as available.

Privacy and terms pages are explicitly pre-launch information. Final operator details, retention terms, and launch policies still need to be supplied before wider release. No customer testimonials, usage statistics, release dates, prices, or product data were invented.
