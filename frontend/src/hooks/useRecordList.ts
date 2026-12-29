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
 * Shared search, filter, and pagination state for vault ledger pages.
 */
export function useRecordList<T>({
  queryKey,
  endpoint,
  filterParamName,
  limit = 100,
}: UseRecordListOptions) {
  const [search, setSearchState] = useState("");
  const [filterValue, setFilterValueState] = useState("all");
  const [offset, setOffset] = useState(0);

  const setSearch = (value: string) => {
    setSearchState(value);
    setOffset(0);
  };

  const setFilterValue = (value: string) => {
    setFilterValueState(value);
    setOffset(0);
  };

  const clearFilters = () => {
    setSearchState("");
    setFilterValueState("all");
    setOffset(0);
  };

  const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (search.trim()) qs.set("search", search.trim());
  if (filterParamName && filterValue !== "all") {
    qs.set(filterParamName, filterValue);
  }

  const query = useQuery({
    queryKey: [queryKey, search, filterValue, offset, limit],
    queryFn: () => apiFetch<Paginated<T>>(`${endpoint}?${qs.toString()}`),
  });

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? 0;

  return {
    search,
    setSearch,
    filterValue,
    setFilterValue,
    offset,
    setOffset,
    hasNextPage: offset + limit < total,
    hasPrevPage: offset > 0,
    hasActiveFilters: Boolean(search.trim()) || filterValue !== "all",
    clearFilters,
    query,
    items,
    total,
  };
}
