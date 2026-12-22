# Alerting and uptime setup notes (deferred)

Status: deferred by owner decision (2026-12-22) to the next sprint. The code is complete through E12; these
are the owner steps that switch the alerting on in production. They feed E14's `launch-checklist.md`.
Never commit the topic URL or the token: they live only in GitHub secrets.

The admin banner (E10) needs no setup: CD runs `prisma migrate deploy` on each deploy.

## 1. Alerts through ntfy

1. Pick an unguessable topic, for example `mh-email-` followed by `openssl rand -hex 12`. Anyone who knows a
   topic name on ntfy.sh can read it. The API sends no auth header, so use an open topic with a random name.
   Alert bodies hold only an error code and a failure count, never addresses or message text.
2. Subscribe to the topic in the ntfy phone app.
3. Test it: `curl -d "test" https://ntfy.sh/<topic>`.
4. Add GitHub repository secrets:
   - `ALERT_WEBHOOK_URL` = `https://ntfy.sh/<topic>`
   - `ALERT_WEBHOOK_FORMAT` = `ntfy`
   - optional `EMAIL_ALERT_FAILURE_THRESHOLD` (default 3) and `EMAIL_ALERT_COOLDOWN_MS` (default 3600000).

Expected pushes: "degraded" on the first failure, "down" once the threshold is reached (repeated at most once
per cooldown), and "recovered" when mail works again.

## 2. Uptime checker

1. Run `openssl rand -hex 32` and store the result as the GitHub secret `HEALTH_CHECK_TOKEN` (at least 32
   characters, or the API refuses to start).
2. Use an external service that supports a custom request header on its plan, hosted off the production
   server.
3. Monitor settings:
   - `GET https://<DOMAIN_NAME>/api/health/email` (Traefik routes `/api` to the API and strips the prefix);
   - header `Authorization: Bearer <HEALTH_CHECK_TOKEN>`;
   - alert on any status other than 200 (503 = mail down or state unknown, 401 = wrong token);
   - request timeout at least 15 s (the probe waits up to 10 s);
   - interval 5 min (the endpoint contacts SMTP at most once per `MAIL_VERIFY_TTL_MS`, default 60 s);
   - notify by push, SMS or the ntfy topic, not by email.

## 3. `cd.yml` change (required for both)

The "Create .env file" step writes only the variables it lists. Add to its `env:` block:

```yaml
ALERT_WEBHOOK_URL: ${{ secrets.ALERT_WEBHOOK_URL }}
ALERT_WEBHOOK_FORMAT: ${{ secrets.ALERT_WEBHOOK_FORMAT }}
HEALTH_CHECK_TOKEN: ${{ secrets.HEALTH_CHECK_TOKEN }}
```

and after the mail configuration lines:

```sh
printf "# Email health alerting\n" >> .env;
if [ ! -z "$ALERT_WEBHOOK_URL" ]; then printf "ALERT_WEBHOOK_URL=%s\n" "$ALERT_WEBHOOK_URL" >> .env; fi
if [ ! -z "$ALERT_WEBHOOK_FORMAT" ]; then printf "ALERT_WEBHOOK_FORMAT=%s\n" "$ALERT_WEBHOOK_FORMAT" >> .env; fi
if [ ! -z "$HEALTH_CHECK_TOKEN" ]; then printf "HEALTH_CHECK_TOKEN=%s\n" "$HEALTH_CHECK_TOKEN" >> .env; fi
printf "\n" >> .env;
```

Add the optional threshold and cooldown secrets the same way if they are set. Add the secrets before the
deploy; a missing secret skips its line and leaves that feature off.

## 4. Post-deploy checks

- `curl -i https://<domain>/api/health/email` returns 401.
- `curl -i -H "Authorization: Bearer <token>" https://<domain>/api/health/email` returns 200 with
  `"state":"up"`.
- The uptime monitor shows green.
- The end-to-end "mail down" test runs on staging as part of E14, never in production.

## Other open owner items

- The editor role can resend through `submissions:export`; confirm, or add a dedicated permission later.
- There is no admin UI button for the E12 resend endpoint yet.
- 17 leftover test users remain on the local port-5434 database.
