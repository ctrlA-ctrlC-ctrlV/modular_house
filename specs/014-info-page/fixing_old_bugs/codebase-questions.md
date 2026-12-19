# Codebase Questions and Answers

**Branch**: `014-info-page` | **Date**: 2026-12-17

Answers to 14 questions about the codebase, located with the graphify knowledge graph and then
checked against the source. This was a read of the code: nothing was run in a browser or against a
live database unless an answer says so. Points marked **To verify** need a runtime check.

## Problems found along the way

1. **Quote emails are wrong for some products.** The API still uses the retired slug `living-35`, and
   has no entry for the Sauna Room add-on (Q6, Q7).
2. **Google is given old prices.** Structured data lists garden rooms up to EUR 15,850 below the site
   price (Q7).
3. **The site contradicts itself on planning permission.** The same page says the exemption limit is
   25 m² and 30 m² (Q12).
4. **Admins can be logged out unexpectedly** when two requests refresh the session together (Q3).
5. **Each login or token refresh opens a new database client** that is never closed (Q1).
6. **Google Analytics may not be recording anything** because of how `gtag` is written (Q8).

## Q1. What depends on `@prisma/client`, and which routes bypass the services?

Almost every API service imports it: submissions, auth, login codes, password reset, audit log, user
preferences, analytics ingest and query, pages, FAQs, gallery, redirects and the submissions export.
Seeds, scripts and 18 test files use it too.

**Routes that query the database directly:**
- `apps/api/src/routes/admin/auth.ts`: 8 places (users, login codes, reset tokens, refresh tokens)
- `apps/api/src/routes/admin/settings.ts`: 8 places (users, refresh tokens, preferences)

`routes/admin/analytics.ts` creates a client but passes it to the query service.
`routes/admin/gallery.ts` only imports enums. The other routes go through services.

**Problem: there is no shared client.** Ten modules create their own at load time. In addition,
`new AuthService()` creates one per call (`services/auth.ts:122`), and the routes call it on every
login, 2FA check, password reset, refresh and logout (`routes/admin/auth.ts:58, 187, 480, 567, 621`),
plus once in `settings.ts:195`. None of these are disconnected, so connections can build up.

## Q2. Which parts of spec 006 were never built, and what replaced them?

`specs/006-admin-panel-redesign/tasks.md` has 7 tasks ticked and 79 open. The design brief
(`.docs/new-admin-panel-design-brief.md`) then chose to rebuild the panel from scratch and keep only
the 006 database and auth foundations.

**Replaced by 012 and 013** (in `apps/web/src/admin/`):
- Layout, sidebar and top bar; theme switching; sessions and login; profile settings
- The dashboard, which is now website analytics rather than submission statistics

**Kept from 006:** roles, permissions, refresh tokens, audit log and account lockout.

**Not built:**
- Admin screens for pages, gallery, FAQs, submissions, redirects, users, roles and site settings
- Shared table, bulk actions, image manager and page editor
- API routes for dashboard statistics, users, roles and the audit log

API routes do exist for pages, gallery, FAQs, submissions, redirects and uploads, but no admin screen
uses them. The public client also calls `/content/pages`, `/content/faqs` and `/content/gallery`
(`apps/web/src/lib/apiClient.ts:268-314`), and the API has no such routes. **Content therefore
cannot be edited through the panel today**, which matters for an info page.

## Q3. How does an admin login work end to end?

1. `POST /admin/auth/login` checks the email and password. Five failures lock the account for 15
   minutes.
2. A 6-digit code is hashed, stored and emailed. It lasts 10 minutes and allows 5 guesses. The
   browser gets only a `challengeId`.
3. `POST /admin/auth/verify-2fa` checks the code, then returns a 15-minute access token and sets a
   7-day `refreshToken` cookie (httpOnly, SameSite=Strict).
4. The browser keeps the access token in memory only (`apps/web/src/admin/auth/apiClient.ts`).
5. On a 401, the client calls `/admin/auth/refresh` and retries once. Each refresh replaces the
   cookie. Reusing an old one cancels that login's whole token family.
6. Sessions end after 30 idle minutes, or 7 days in total.

Login, code and reset events go to the audit log. Requests are limited to 20 per 15 minutes per IP.

**Problem: parallel refreshes can log the admin out.** The client does not share one refresh between
requests. The analytics page loads the overview and realtime data together, so both can get a 401 and
send the same cookie. The server treats the second as token theft and cancels the session
(`services/auth.ts:339`). No test covers this. **To verify** by letting an access token expire with
the dashboard open.

## Q4. What would a change to `cn()` affect?

Only the admin panel. `cn()` is in `apps/web/src/admin/lib/cn.ts` and is used by 26 non-test files:
15 UI primitives, 5 pages, 5 shell components and `KpiStrip.tsx`. In effect that is every admin
screen. The public site and `packages/ui` do not use it.

It joins class names and lets the last conflicting Tailwind class win. Changing that order would alter
styling everywhere without causing a type error. `cn.test.ts` covers the helper itself.

## Q5. What depends on `TemplateLayout`, and which pages use it?

`App.tsx:428` wraps every public route in it: home, garden rooms, house extensions, gallery, about,
contact, privacy, terms, cookie policy, the 404 page and the configurator. Admin pages do not use it.

It provides the SEO tags, header, footer, event banner, scroll restoration, page-view beacon, Google
tag and cookie banner. A new page gets all of these for free, and a mistake here affects every public
page.

## Q6. How does a configurator submission reach the database and emails?

1. `useConfiguratorState.ts` validates the form, checks the hidden spam field, and sends product,
   finishes, add-ons, floor plan, layout, total price and contact details.
2. `POST /submissions/enquiry` applies a limit of 10 per hour per IP, validates, and checks the spam
   field again.
3. One transaction creates a quote number, a `Customer`, an optional `Note` and a `Submission`.
4. The quote number is returned straight away. Emails are sent afterwards, so an email failure does
   not lose the enquiry.
5. The internal email includes the floor plan SVG. The customer gets a confirmation if enabled.

**Problems, confirmed by running both product tables side by side:**
- `living-32` has no API entry. Its emails show the slug instead of the name, no dimensions, add-ons
  at EUR 0, and no floor plan.
- `sauna-room` (EUR 6,500) is missing for all four products, so emails show the slug at EUR 0.
- The submitted total is still correct, so those emails do not add up.

**Smaller points:**
- The total comes from the browser and is not recalculated by the API.
- Two simultaneous enquiries can pick the same quote number. The second then fails with a 500 error.
- The plain enquiry email inserts customer text into HTML without escaping it
  (`services/submissions.ts`). The configurator and bespoke templates do escape it.
- The stored IP hash uses the socket address, which behind Traefik is likely the proxy's own.

## Q7. Where do prices and floor plans come from?

**Main source:** `apps/web/src/data/configurator-products.ts`. The configurator, garden room page,
home page cards, sitemap and prerendering all read from it. `garden-room-data.ts` formats it for
display.

**Manual copies that have drifted:**
- `apps/web/src/routes-metadata.ts:266` (prices sent to Google)
- `apps/api/src/data/configurator-products.ts` (emails)
- `apps/api/src/data/configurator-floor-plans.ts` (email attachments)
- The comment table at the top of `configurator-products.ts`

| Product | Site price | Price given to Google | Email lookup |
|---|---|---|---|
| Compact, 15 m² | EUR 32,450 | EUR 26,000 | Found |
| Studio, 25 m² | EUR 43,450 | EUR 37,000 | Found |
| Living, 32 m² | EUR 75,320 | EUR 65,000 (as 35 m²) | **Missing** |
| Grand, 45 m² | EUR 91,850 | EUR 76,000 | Found |

The size FAQ and page description also still say 35 m².

**Floor plans:** Studio 25 drawings come from `studio-floor-plans.ts`, rendered by
`ArchitecturalFloorPlan`. Other products use image files or the simpler `FloorPlan`. Both appear in
the configurator and its summary bar.

## Q8. What happens between accepting cookies and a view appearing on the dashboard?

1. "Accept All" stores `mh_cookie_ack=accepted` and notifies the page.
2. The beacon sets `mh_vid` and `mh_sid`, then immediately sends the current page view.
3. It posts the path, referrer, campaign tags and an ad-click flag to `/api/analytics/events`.
4. The API applies a limit of 120 per minute, drops bots and admin paths, tidies the path, and works
   out the traffic source. Only the referrer's hostname is kept.
5. It updates `AnalyticsVisitor` and adds an `AnalyticsEvent`.
6. The dashboard's realtime panel polls every 30 seconds. Other figures update when the page loads or
   the date range changes.

Without acceptance, nothing is sent and neither cookie is set.

**Problem: Google Analytics may record nothing.** `GoogleTag.tsx` pushes a normal array to
`dataLayer`. Google's snippet pushes the special `arguments` object, and its script is known to ignore
plain arrays. **To verify** in GA4 Realtime. The site's own analytics are not affected.

## Q9. Which code uses `mh_vid` and `mh_sid`, and does it match the cookie register?

- **Set and renewed:** `apps/web/src/analytics/beacon.ts`, only after consent
- **Read:** `apps/api/src/routes/analytics.ts:153`, passed to `analyticsIngest.ts`

**They match the register** (`apps/web/src/content/cookieRegister.ts`): 365 days and 30 minutes
rolling, both "performance".

**Gap:** choosing "Change Cookie Preferences" or switching to "Necessary Cookies Only" does not delete
`mh_vid`, which can remain for up to a year. The policy page says loaded cookies cannot be removed, but
the site could delete its own. This is worth a privacy review.

## Q10. Does Studio 25 follow the "no Overview" rule?

**Yes.** `buildConfiguratorSteps` removes Overview for any product with floor plan variants, and a test
covers it. Studio 25 has six steps: Floor Plan, Layout, Exterior, Interior, Add-ons, Summary.

The seven-step sequence in `.docs/garden-room/studio-25-floor-plan-layout-plan.md` is an older plan.
The component README is also out of date: Grand 45 now has floor plan variants, so it skips Overview
too, but the README lists it as a five-step product with Overview.

## Q11. Does the API use Express 4 or 5?

**Express 4**: version 4.21.2 is installed. `specs/001-web-app-skeleton/research.md` names 5.x as the
decision and also lists 5.x as a deferred alternative, so that entry contradicts itself. The 001 plan
and `CLAUDE.md` both say 4.

The type definitions are for version 5 (`@types/express ^5.0.0`), so type checking may allow things
that behave differently at runtime.

## Q12. Which SEO recommendations are still not done?

**Done:** social sharing tags, canonical URLs, robots tags, sitemap dates, breadcrumbs, page schemas,
`/garden-rooms` as the main URL, Dublin in the main heading, a consistent 60-year warranty, prerendered
pages, modern image formats, and a map on the contact page.

**Not done:**
- **Planning permission guide** (archived task 3.1)
- **Garden room prices page or section** (archived task 3.2)
- **Blog or articles** (archived task 3.3). The gap analysis suggests static information pages as a
  smaller first step.
- A "How it works" section, Google Reviews and rating schema, video, and RSS
- Early connection hints for analytics, and speculation rules

**New issues found while checking:**
- **Conflicting planning advice.** `GardenRoom.tsx:279` and several FAQs say up to 25 m² is exempt.
  `GardenRoom.tsx:374` and `Landing.tsx:145` say 30 m² since July 2026, and that homes of 32-45 m² can
  also qualify. I have not checked which is legally correct.
- House extension FAQs have no FAQ schema, although a code comment says they do.
- The About page's sharing image, `/resource/about/hero.jpg`, does not exist.
- The garden room sharing image is a 5.4 MB PNG.
- `Terms.tsx` sets its own SEO tags as well as the layout's.
- The home page schema advertises a site search that does not exist.

## Q13. What does adding a public page involve?

Create the component in `apps/web/src/routes/`, add an entry to `routes-metadata.ts`, and map the path
in `route-config.tsx`. Prerendering, sitemap, SEO tags, analytics and the cookie banner follow
automatically. Header and footer links are separate lists.

**Main risk:** forgetting the `route-config.tsx` step only logs a warning. The build passes and the URL
serves the "not found" page with a 200 status. CI does not run `verify:build` or `verify:sitemap`.

## Q14. Which components could an info page reuse?

All of these are in `packages/ui` and need no changes:

- **Hero:** `HeroBoldBottomText`, used by four of the main pages
- **Opening text:** `TextIntroSection`
- **Text with a picture:** `ContentWithImage`, which accepts any content
- **Conditions or requirements:** `FeatureChecklist`
- **Key facts:** `StatsBar` or `ValueCardGrid`
- **Status by size:** `InfoBanner`, which already supports labels such as "Exempt" and "Pending"
- **Questions:** `AccordionFAQ`
- **Closing call to action:** `FooterCTA` or `GradientCTA`

**Missing:** a table of contents and a general table. Long text can follow `Privacy.tsx`.
`About.tsx` is the best page to copy for structure.
