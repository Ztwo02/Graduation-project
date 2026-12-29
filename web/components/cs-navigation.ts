"use client"
// Hash fragments keep local IDs out of server requests. The title, notes,
// typed filters and other private fields never appear in a link.
export const locationPart = () => (location.hash.startsWith("#cs-") ? location.hash.slice(4) : "")
export function watch(callback: () => void) {
  const events = ["hashchange", "popstate", "csview"]
  events.forEach((name) => window.addEventListener(name, callback))
  return () => events.forEach((name) => window.removeEventListener(name, callback))
}
export function openView(destination: string) {
  const hash = "#cs-" + (destination || "browse")
  if (location.hash === hash) return
  // Next's history integration preserves the fragment during route refreshes.
  window.history.pushState(null, "", hash)
  window.dispatchEvent(new Event("csview"))
}

// Next may replace a fragment on the same page without a hashchange.
// Notify the existing workspace on a same-tab return. Modified clicks still
// open the normal canonical link, without a browser-local design key.
export function returnToDirections(event: { preventDefault: () => void }) {
  if (location.pathname !== "/desk" || location.search !== "?tab=cs" || !locationPart()) return
  event.preventDefault()
  window.history.pushState(null, "", "/desk?tab=cs")
  window.dispatchEvent(new Event("csview"))
}
