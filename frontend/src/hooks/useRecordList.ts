"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { Paginated } from "@/types/api";

interface UseRecordListOptions {
  queryKey: string;
  endpoint: string;
  filterParamName?: string;
  limit?: number;
}

/**
 * Shared search, filter, and paginated query state for vault ledger pages.
 */
export function useRecordList<T>({
  queryKey,
  endpoint,
  filterParamName,
  limit = 100,
}: UseRecordListOptions) {
  const [search, setSearch] = useState("");
  const [filterValue, setFilterValue] = useState("all");

  const qs = new URLSearchParams({ limit: String(limit) });
  if (search.trim()) qs.set("search", search.trim());
  if (filterParamName && filterValue !== "all") {
    qs.set(filterParamName, filterValue);
  }

  const query = useQuery({
    queryKey: [queryKey, search, filterValue],
    queryFn: () => apiFetch<Paginated<T>>(`${endpoint}?${qs.toString()}`),
  });

  return {
    search,
    setSearch,
    filterValue,
    setFilterValue,
    query,
    items: query.data?.items ?? [],
    total: query.data?.total ?? 0,
  };
}
