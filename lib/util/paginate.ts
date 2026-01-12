/**
 * Simple paginator for arrays.
 * Returns:
 * - pageItems: items for the current page
 * - totalPages: total number of pages (always at least 1)
 * - clampedPage: page clamped into [1..totalPages]
 */
export function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const clampedPage = Math.min(Math.max(1, page), totalPages);

  const start = (clampedPage - 1) * pageSize;
  const end = start + pageSize;

  return {
    pageItems: items.slice(start, end),
    totalPages,
    clampedPage,
  };
}
