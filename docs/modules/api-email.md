# API: E-mail

> **Location:** `apps/api/src/email/` · **Features:** [features/team-sign-in.md](../features/team-sign-in.md), [features/orders.md](../features/orders.md) · **Last updated:** 2026-12-13

## Responsible for

- Sending e-mails through Brevo's transactional API ([D-019](../decisions.md#d-019--emails-are-sent-through-brevo)) with one method, `EmailService.send({ to, subject, html, text })`.
- Without `BREVO_API_KEY`, printing each e-mail in the API's terminal instead, links included, so every flow can be tried on a computer.
- The texts of the e-mails, in French (`templates.ts`): the welcome e-mail and the reset e-mail.

## Not responsible for

Deciding when to send: the modules that need an e-mail call `send`. The order e-mails are written and sent by [Orders](api-orders.md) (`order-emails.ts`, `order-mailer.ts`), with `replyTo` set to the shop's contact e-mail and `escapeHtml` from `templates.ts` for what the customer typed.

## Depends on

| Variable | Meaning |
|----------|---------|
| `BREVO_API_KEY` | Brevo's key; empty means e-mails are printed, not sent |
| `EMAIL_FROM` | The sender, `TUNIVIBE <noreply@tuni-vibe.com>` |

## Watch out for

- **A key in `apps/api/.env` sends real e-mails**, even on a computer. To try the flows without sending anything, start the API with `BREVO_API_KEY=` in front of the command; an empty value in the environment overrides the file.
- **Brevo needs its DNS records on `tuni-vibe.com`** before e-mails from `noreply@tuni-vibe.com` are delivered reliably. Setting them up and testing real e-mails is part of the "Going live" feature.
- **Brevo gets 10 seconds** (`AbortSignal.timeout`): a Brevo that hangs never holds an e-mail, or the API's stopping, for long.
- `send` throws if Brevo refuses or doesn't answer in time. The reset request still answers 204 and logs the error. `team:add` says the account was created but the e-mail didn't go, and running it again with the same address sends a new welcome link.
- The end-to-end tests replace the service with `test/helpers/email-recorder.ts`, which keeps the sent e-mails so a test can read the link.
