This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
## Subscription plan publishing

Apply [the plan pricing migration](database/PLAN-PRICING-SETUP.sql) in Supabase
before creating one-time system builds or optional maintenance/support services.
Offers can be priced once, monthly, or yearly. Existing plans remain monthly.
Super admins manage the public pricing catalog at `/platform/plans`, the public
subscription contact email at `/platform/settings`, and manual shop subscriptions
at `/platform/subscriptions`. Active plans appear on the public website's `/pricing`
page; archived plans are hidden. Set `NEXT_PUBLIC_SITE_URL` to the public website
origin to enable the dashboard preview link. Both apps must use the same Supabase
project. See [the subscription setup guide](../public-website/database/SUBSCRIPTION-SETUP.md)
for publishing and manual activation instructions.

Apply [the plan enforcement migration](database/PLAN-ENFORCEMENT-SETUP.sql) before
deploying plan enforcement. It enforces each shop's table/staff allowances and
closes the workspace and table ordering 3 days after the subscription period ends.

## Separate public websites

`NEXT_PUBLIC_SITE_URL` points to the general service/pricing website (port 3000).
Set `NEXT_PUBLIC_OWNER_SITE_URL` to the owner shop website (port 3003) for QR codes,
restaurant website links, and tracking links. Rebuild the admin dashboard after
setting it. See [website setup](../WEBSITES-SETUP.md) for the full deployment guide.
