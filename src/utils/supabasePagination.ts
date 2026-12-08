export function dedupeRowsById<T extends { id?: string | number | null }>(
  rows: T[]
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const row of rows) {
    if (row && row.id !== null && row.id !== undefined) {
      const key = String(row.id);
      if (seen.has(key)) continue;
      seen.add(key);
    }
    result.push(row);
  }

  return result;
}

export async function fetchAllPaginatedRows<
  T extends { id?: string | number | null }
>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
  pageSize = 1000
): Promise<T[]> {
  let from = 0;
  const allRows: T[] = [];

  while (true) {
    const to = from + pageSize - 1;
    const { data, error } = await fetchPage(from, to);

    if (error) {
      throw error;
    }

    if (!data || data.length === 0) {
      break;
    }

    allRows.push(...data);

    if (data.length < pageSize) {
      break;
    }

    from += pageSize;
  }

  return dedupeRowsById(allRows);
}
