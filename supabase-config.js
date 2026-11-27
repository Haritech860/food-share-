// FOODSHARE - SUPABASE CONFIGURATION
// Browser-safe credentials: Project URL + publishable key only.

const SUPABASE_URL = "https://apcgvwybmxezwuybzrlb.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_gjsA9Pi3v3yKtWo8mk6wqw_ZWaHfOgY";

if (!window.supabase) {
  throw new Error("Supabase JS library did not load. Check the CDN script in index.html.");
}

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
window.supabaseClient = supabaseClient;
console.log("FoodShare Supabase client initialized.");
