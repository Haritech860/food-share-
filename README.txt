FOODSHARE - UPDATED SUPABASE VERSION

FILES
- index.html / style.css: website layout and styling
- script.js: login, registration, donation, claiming, activity history, admin metrics
- supabase-config.js: Supabase project URL and browser-safe publishable key
- supabase-setup.sql: database tables, signup trigger, profile repair, and RLS policies

IMPORTANT: WHAT WAS FIXED
1. Login errors now show useful guidance for invalid credentials, unverified email, and rate limits.
2. Existing Auth users missing a profiles row are repaired by the SQL script.
3. A signed-in donor/receiver sees their own donated and received/claimed records.
4. Account dashboard shows Donated, Received/Claimed, Active, and Completed counts.
5. Receivers can mark their own claimed donations as completed. The RLS update policy now permits this.
6. Admin dashboard continues to show users, total donations, available donations, completed donations, and receiver count.
7. Google Sheets link is described honestly as an optional external link; it is NOT automatic synchronization.

SETUP / DEPLOYMENT
1. Open the Supabase project matching the URL in supabase-config.js.
2. Supabase Dashboard > SQL Editor. Run the FULL supabase-setup.sql file.
3. If you already have an account, the SQL backfill creates a missing profile with donor role.
4. Promote your own account to admin by running this separately, replacing the email:
   update public.profiles set role='admin' where email='YOUR_EMAIL@example.com';
5. Supabase Dashboard > Authentication > URL Configuration: add your local development URL and deployed website URL to Site URL / Redirect URLs.
6. Confirm the email address if email confirmation is enabled. Then sign in with the exact registered email and password.
7. Deploy the complete FoodShare folder together. Keep all four files in the same directory. Do not open via file://; use a local web server or hosted HTTPS site.

IF LOGIN STILL SAYS INVALID EMAIL OR PASSWORD
- This response comes from Supabase Auth. Confirm that the email is registered in Authentication > Users in THIS exact Supabase project.
- Use Forgot password to set a new password, then verify email if required.
- Make sure the project URL and publishable key in supabase-config.js belong to the same project.
- Do not share your password or any Supabase secret/service_role key. The publishable key in the browser is expected; RLS protects the database.

DATA VISIBILITY
- Public visitors see available donations.
- Donors see their own donations in My Account > Donation Activity.
- Receivers see donations they claimed in My Account > Donation Activity.
- Admins see the user directory and platform-wide totals.
- Records are stored in Supabase. This package does not implement automatic Google Sheets synchronization.

NOTE
I can inspect and update the project files, but cannot log in to your Supabase account or execute SQL in your dashboard. Run the SQL and deployment steps above to activate the fixes.
