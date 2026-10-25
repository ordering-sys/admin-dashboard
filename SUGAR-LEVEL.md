# Coffee sugar levels

Run `SUGAR-LEVEL-SETUP.sql` in the **shared Supabase SQL Editor before deploying** the updated admin dashboard and public website. Deploy the kitchen app too so staff see sugar details. The migration has not been executed from this workspace.

Existing items keep sugar selection disabled. No existing order history is changed. Sugar choices are stored in each order item's JSON snapshot; no additional orders column is needed.

## Configure a drink

1. Open **Menu → Add menu item** or **Edit**.
2. Set its category to **Coffee** (case-insensitive) or **កាហ្វេ**.
3. Enable **Allow sugar selection**, choose the supported levels (0, 25, 50, 75, 100%), and choose a default from that list.
4. Save. Disable the switch for drinks with fixed sweetness. Changing a drink to a noncoffee category clears its sugar settings when saved.

New Coffee items offer sugar selection by default; existing items require opting in. The initial default is 100%. Selecting 0% works as both an allowed level and a default.

## Customer and staff behavior

The product popup shows supported sugar choices in English/Khmer and preselects the configured default. All sugar levels use the same item price. Cart lines combine only when item ID, sugar level and trimmed notes match; different sweetness or notes remain separate. Quantity changes and removal affect only that cart line.

The order server fetches current menu options, availability and prices. It rejects unsupported/missing sugar choices, invalid quantities and stale totals before inserting an order. Saved sugar details appear in the cart, customer tracking, both kitchen displays, printed kitchen tickets and Telegram text/photo captions. Old orders without a sugar value render normally.

## Verify

- Admin: `node --test scripts/test-sugar.cjs`.
- Public site: `node --test tests/sugar.test.cjs tests/table-location.test.cjs`.
- Run `node node_modules/typescript/bin/tsc --noEmit` in all three apps.
- On a phone, scan a valid table QR inside the location radius. Add one coffee at 0%, then the same coffee at 100%. Verify separate cart lines, independent quantity/removal, correct totals, order tracking, staff display, print and Telegram details.
- Change supported levels while a customer's cart is open; submitting a removed level should fail with a request to select again. Also test an ordinary item and a sugar-disabled coffee.

Browser/GPS and actual Supabase/R2/Telegram integration still require the manual check above in the deployed environment.
