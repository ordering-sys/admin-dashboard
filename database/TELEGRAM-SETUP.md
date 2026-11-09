# Restaurant Telegram alerts

## Platform setup (once)

1. Apply `database/TELEGRAM-SETUP.sql` in the Supabase SQL Editor.
2. Set a long random `TELEGRAM_ENCRYPTION_KEY` in the dashboard server environment,
   or keep the existing `NEXTAUTH_SECRET` stable as the encryption fallback.
3. Restart/redeploy the dashboard if environment variables changed.

Tokens are encrypted with AES-256-GCM and bound to their restaurant ID. The new
table has RLS enabled, no browser policies, and access granted only to the service
role. Tokens are never returned to the browser. Changing the encryption secret
requires restaurant admins to paste and save their bot tokens again.

## Restaurant setup

1. Sign in as the restaurant admin. Open **Telegram alerts** in the sidebar.
2. Open [BotFather](https://t.me/BotFather), send `/newbot`, and follow its prompts.
   Paste the resulting token into the dashboard.
3. For personal alerts, open the bot and tap **Start**. For staff alerts, add it to
   the restaurant group and send `/start@your_bot_username` in that group.
4. Click **Find my chat**, select the correct chat, and click **Save connection**.
5. Click **Send test alert** and confirm it arrives in the selected chat.

Use a dedicated bot for each restaurant. Discovery reads recent updates without
acknowledging/deleting them. If another service uses this bot’s webhook or polling,
discovery may fail; create a dedicated bot or enter a known numeric chat ID manually.
Pause/resume controls affect automatic alerts; an explicit test can still be sent
while alerts are paused.

## Alert coverage

This dashboard sends a restaurant-scoped alert when an order moves from preparing
to ready. Telegram failures do not undo the order status change. Existing legacy
restaurant chat IDs continue to work until a dedicated connection is saved,
including before the migration is applied. There is no fallback to shared
environment chat IDs. Other configuration read failures fail closed.

New-order and waiter-request notifications are emitted by `../owner-website`.
It reads these same settings automatically. Configure the same Supabase project
and encryption secret in both apps: owner `TELEGRAM_ENCRYPTION_KEY` must match the
secret used by admin to encrypt tokens (its `TELEGRAM_ENCRYPTION_KEY`, or its
`NEXTAUTH_SECRET` fallback). Restart after changing environment variables.
If replacing an existing encryption key, reconnect saved bots in admin.
Paused connections remain paused in both apps; failed decryptions never fall
back to another bot or chat.

API behavior follows the [Telegram Bot API](https://core.telegram.org/bots/api):
`getMe` validates the bot, `getUpdates` discovers chats, `getChat` verifies the
selected destination, and `sendMessage` delivers tests and ready alerts. Calls time
out after eight seconds and report useful errors without exposing bot tokens.
