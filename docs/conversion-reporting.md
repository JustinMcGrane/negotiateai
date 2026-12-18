# Conversion reporting

Two sources: **SQL** (`supabase/reports/conversion_funnel.sql`) for signup, onboarding, activation, paid conversion, usage and retention,
and **PostHog** for the steps before a user has an account and the paywall/checkout steps.

## PostHog funnels to build (Product analytics, Funnels)

All events carry: `landing_page`, `acquisition_channel`, `acquisition_intent`, `device_category`, and (once the dashboard has loaded)
`subscription_tier`, `career_goal`, `days_since_signup`, `internal_user`. **Add the filter `internal_user` is not true** to every insight.

| Funnel | Steps (in order) | Break down by |
|---|---|---|
| Visitor to signup | `landing_page_viewed` -> `primary_cta_clicked` -> `signup_started` -> `signup_completed` or `google_signup_completed` | `landing_page`, `acquisition_intent`, `acquisition_channel` |
| Signup to onboarding | `signup_completed` -> `onboarding_started` -> `onboarding_completed` (and track `onboarding_skipped`) | `acquisition_intent` |
| Onboarding to activation | `onboarding_completed` -> `first_chat_message_sent` or `resume_analysis_started` -> `first_value_received` | `career_goal` |
| Activation to paywall | `first_value_received` -> `paywall_viewed` | `reason` |
| Paywall to checkout | `paywall_viewed` -> `upgrade_clicked` -> `checkout_started` -> `checkout_redirected` | `reason`, `source` |
| Checkout to paid | `checkout_redirected` -> `subscription_activated` (server-confirmed; use this, not a client event, as the source of truth) | `source_feature`, `paywall_reason` |
| Free to paid (overall) | `signup_completed` -> `subscription_activated` | `acquisition_intent` |

Useful single events: `checkout_cancelled`, `checkout_failed` (property `failure`), `paywall_dismissed`, `premium_feature_clicked` (property `feature`).

Conversion by feature: breakdown `paywall_viewed` by `reason` / `source`. Conversion by paywall reason: breakdown the paywall-to-checkout funnel by `reason`.

Retention: PostHog Retention insight, start event `signup_completed`, return event `dashboard_viewed` (or `returning_user`), daily over 30 days.
The SQL file reports activity-based Day 1 / 7 / 30 retention from the database.

## Where each event is sent

- Browser (respects the cookie banner; nothing is sent if the visitor declined): everything except the four below.
- Server (confirmed by Stripe / Supabase, de-duplicated by event id): `subscription_activated`, `subscription_cancelled`,
  `google_signup_completed`, `email_verification_completed`.

## Privacy

Events never include email addresses, names, salary figures, resume text, job descriptions or message content. `track()` in
`src/lib/analytics.ts` drops any property whose name looks sensitive. Users are identified by their internal id only.

## Marking internal/test accounts

Set `INTERNAL_USER_EMAILS` (comma-separated) in the hosting environment. Those users' events carry `internal_user: true`.
In the SQL file, edit the `internal_accounts` list at the top.
