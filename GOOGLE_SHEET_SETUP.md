# FoodShare – Optional Google Sheets Guide

## Current data storage
FoodShare now uses **Supabase** for authentication, profiles, and donations. Google Sheets is optional and is not required for the website to work. View the live records in the Supabase Dashboard → Table Editor (`profiles` and `donations`).

## Important security change
The older Google Sheets instructions and Apps Script examples that collected passwords are obsolete. **Do not store, send, log, or export passwords.** Supabase Auth handles passwords securely. If you use a spreadsheet for reporting, include only non-sensitive operational fields and restrict spreadsheet access.

## Optional manual reporting
1. Open the Supabase Dashboard for your FoodShare project.
2. Go to Table Editor.
3. Open `profiles` or `donations`.
4. Export only the fields needed for your report, and protect the exported file.

The current website's “Open Google Sheet” option only opens a spreadsheet URL that an administrator manually saves in the browser. It does not automatically sync data to Google Sheets.
