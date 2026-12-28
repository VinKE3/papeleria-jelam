"use client";

import { useCallback, useMemo, useState } from "react";

export const PAGE_SIZE_OPTIONS = [10, 15, 25, 50] as const;

export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number];

export function usePagination<T>(items: T[], defaultPageSize: number = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(page, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, currentPage, pageSize]);

  const rangeStart = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, totalItems);

  const handlePageSizeChange = useCallback((nextSize: number) => {
    setPageSize(nextSize);
    setPage(1);
  }, []);

  const resetPage = useCallback(() => {
    setPage(1);
  }, []);

  return {
    page: currentPage,
    setPage,
    pageSize,
    handlePageSizeChange,
    totalItems,
    totalPages,
    rangeStart,
    rangeEnd,
    paginatedItems,
    resetPage,
  };
}
