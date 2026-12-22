# Issue: spreadsheet formula injection in the submissions CSV export

> Status: open, not scheduled. Logged on 2026-12-22 from the review of `bc27e18` (admin Export CSV button),
> finding 4. Outside `email-delivery/tasks.md`: it belongs to the API export service, not the email fix.
> Severity: medium. Customer-supplied text reaches a spreadsheet opened by staff.

## Problem

`apps/api/src/services/submissionsExport.ts`, `escapeCsvField` (near line 96), quotes fields that contain a
comma, a double quote or a newline, and returns every other field unchanged. A field that starts with `=`,
`+`, `-` or `@`, or with a tab or carriage return, is read by Excel, LibreOffice Calc and Google Sheets as a
formula when the CSV is opened.

Every free-text column comes from the public enquiry form: first name, last name, address, message and the
others. Anyone can submit a value such as `=HYPERLINK("https://example.invalid","Click for details")`. A
team member who opens the export sees a live link or formula and not the text that was typed. Depending on
the software and its settings, such formulas can also fetch remote data or exfiltrate cells.

The new Submissions page (`bc27e18`) turns the export into a one-click action, and the E13 follow-up asks
the team to open it. Exposure is therefore higher than before, though the flaw itself predates that change.

## Fix

Neutralise any field whose first character is one of `=`, `+`, `-`, `@`, tab (`\t`) or carriage return
(`\r`) by prefixing it with a single quote (`'`) before the existing quoting rules run. This follows the
OWASP "CSV Injection" guidance. Spreadsheets then show the value as text.

Points to settle when the task is taken up:

- **Phone numbers (decided).** Irish numbers in international form start with `+` (`+353 ...`), and some
  programs show them as `'+353 ...` once prefixed. The owner accepted this on 2026-12-22, so phone numbers
  get no exemption and every column follows the same rule.
- **Negative numbers.** No exported column is numeric, so a leading `-` is always text and the prefix is
  safe.
- **Placement.** Do this in `escapeCsvField`, as an addition, so every column benefits and the route stays
  unchanged. The web client (`downloadSubmissionsCsv.ts`) passes the body through untouched and needs no
  change.

## Tests first

In `apps/api/src/services/__tests__/` (new `submissionsExport.test.ts`, or an existing suite if one covers
the export):

- each of `=`, `+`, `-`, `@`, `\t` and `\r` at the start of a field is exported with a leading `'`;
- a field that is also quoted (it contains a comma) keeps both: `"'=A1,B1"`;
- ordinary text, empty values and `null` are unchanged;
- a phone number such as `+353 1 234 5678` is exported as `'+353 1 234 5678` (no exemption, per the decision
  above).

## Done when

- The tests pass, and `pnpm --filter @modular-house/api lint`, `typecheck` and `test:run` are green.
- An export opened in Excel shows a formula-like message as plain text.
