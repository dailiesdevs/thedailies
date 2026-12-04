// Website analytics events (Umami, cookie-free; the script is only on the page when the server has
// UMAMI_SRC and UMAMI_WEBSITE_ID set, see server/meta.js). Anything shown here goes to Umami as an
// event name only: never a username, email or score. Does nothing when Umami isn't loaded.
export function track(event) {
  try {
    window.umami?.track(event)
  } catch {
    // analytics must never break the page
  }
}
