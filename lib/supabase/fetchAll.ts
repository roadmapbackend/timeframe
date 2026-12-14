interface Page<T> {
  data: T[] | null;
  error: { message?: string; code?: string; hint?: string } | null;
  count: number | null;
}

const PAGE_SIZE = 1000;

/**
 * Loads every row of a query. Supabase caps a single response (1,000 rows by default),
 * so one plain select silently drops older history.
 *
 * The query must ask for `{ count: 'exact' }` and have a stable order (end with `id`).
 */
export async function fetchAll<T>(
  getPage: (from: number, to: number) => PromiseLike<Page<T>>,
  keyOf: (row: T) => string
): Promise<{ data: T[] | null; error: Page<T>['error'] }> {
  // Keyed so a row that shifts between pages while loading is not counted twice
  const rows = new Map<string, T>();
  let from = 0;

  for (;;) {
    const { data, error, count } = await getPage(from, from + PAGE_SIZE - 1);
    if (error) return { data: null, error };
    if (!data || data.length === 0) break;
    data.forEach((row) => rows.set(keyOf(row), row));
    // Advance by what arrived: the server's cap may be lower than PAGE_SIZE
    from += data.length;
    if (count !== null && from >= count) break;
  }

  return { data: Array.from(rows.values()), error: null };
}
