# Improvement plan: fix what customers see, then build the info page

Evidence for each item is in `specs/014-info-page/codebase-questions.md`.

## Decisions I need from you
- **Info page topic:** I assume a planning permission guide at `/planning-permission`. It is an archived SEO task, and the site's current advice conflicts.
- **Planning rules:** is the exempt limit 25 m² or 30 m², and do 32-45 m² homes qualify? Please confirm from an official source; I won't guess.
- **Branches:** I suggest steps 1-3 ship first on their own fix branch, with the info page staying on `014-info-page`.

## 1. Correct quote emails
- Replace `living-35` with `living-32` in both API lookup files, and add the Sauna Room add-on.
- Escape customer text in the plain enquiry email.
- Add a test that fails if the web and API product tables differ.

## 2. Correct the prices given to Google
- Build the garden room offers from `configurator-products.ts` instead of typed-in numbers.
- Change 35 m² to 32 m² in the FAQ, description and offer links.

## 3. Make planning advice consistent
- Put the confirmed wording in one shared file used by the home page, garden room page, FAQs and Google data.

## 4. Build the info page
- Reuse existing components: hero, intro, status by size, conditions checklist, FAQ, closing call to action.
- Add the route, SEO entry, FAQ schema, footer link and a routing test; link to it from the garden room page.
- Add a test that every listed route has a component, and run `verify:build` and `verify:sitemap` in CI.

## 5. Make admin login reliable
- Share one token refresh between parallel requests, with a test.
- Use one shared database client across the API.

## 6. Analytics and small SEO fixes
- Check GA4 Realtime, then fix the `gtag` function if confirmed. Delete `mh_vid` and `mh_sid` when consent is withdrawn.
- Fix the missing About sharing image, add the house extension FAQ schema, and remove the duplicate SEO tags in `Terms.tsx`.

## Not included
- Blog, Google Reviews, content editing in the admin panel, and the unbuilt 006 screens.
