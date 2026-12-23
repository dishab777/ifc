export function appendUniqueProducts<T extends { id: string }>(current: T[], next: T[]) {
  const seen = new Set(current.map(product => product.id));
  return [...current, ...next.filter(product => !seen.has(product.id))];
}

export function catalogueRequest(query: Record<string, string>, page: number, limit: number) {
  const params = new URLSearchParams({ ...query, page: String(page), limit: String(limit), includeTotal: "false" });
  return `/api/catalogue?${params.toString()}`;
}
