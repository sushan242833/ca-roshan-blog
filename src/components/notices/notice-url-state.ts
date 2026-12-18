// The open notice lives in the URL as ?n=<slug>. These helpers change it with
// the History API, which Next.js keeps in step with useSearchParams, so
// opening a notice does not re-render the page on the server.
//
// - open: pushes a new entry, so the browser's Back button closes the popup.
// - previous/next: replace that entry, so Back still closes the popup rather
//   than stepping back through every notice viewed.
// - close: goes back when the popup was opened here (leaving no stray history
//   entry), otherwise (a shared link) removes ?n= in place.

let openedByPush = false;

function urlWith(slug: string | null): string {
  const url = new URL(window.location.href);
  if (slug) url.searchParams.set("n", slug);
  else url.searchParams.delete("n");
  return `${url.pathname}${url.search}${url.hash}`;
}

export function openNotice(slug: string): void {
  window.history.pushState(null, "", urlWith(slug));
  openedByPush = true;
}

export function switchNotice(slug: string): void {
  window.history.replaceState(null, "", urlWith(slug));
}

export function closeNotice(): void {
  if (openedByPush) {
    openedByPush = false;
    window.history.back();
    return;
  }
  window.history.replaceState(null, "", urlWith(null));
}

/** The popup closed some other way (e.g. the browser's Back button). */
export function forgetOpenedNotice(): void {
  openedByPush = false;
}
