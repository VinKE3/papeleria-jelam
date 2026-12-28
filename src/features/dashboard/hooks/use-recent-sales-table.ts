"use client";

import { useMemo, useState } from "react";
import type {
  PaymentMethodKey,
  RecentSaleRow,
  SaleRowStatus,
} from "../types/dashboard.types";

const PAGE_SIZE = 6;

export type StatusFilter = "all" | SaleRowStatus;
export type PaymentFilter = "all" | PaymentMethodKey;

export function useRecentSalesTable(rows: RecentSaleRow[]) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>("all");
  const [page, setPage] = useState(1);
  const [selectedSale, setSelectedSale] = useState<RecentSaleRow | null>(null);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (paymentFilter !== "all" && row.paymentMethod !== paymentFilter) return false;
      if (!query) return true;
      return (
        row.ticketCode.toLowerCase().includes(query) ||
        row.itemsSummary.toLowerCase().includes(query) ||
        row.cashierName.toLowerCase().includes(query)
      );
    });
  }, [rows, search, statusFilter, paymentFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, currentPage]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleStatusChange = (value: StatusFilter) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handlePaymentChange = (value: PaymentFilter) => {
    setPaymentFilter(value);
    setPage(1);
  };

  const rangeStart = filteredRows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, filteredRows.length);

  return {
    search,
    statusFilter,
    paymentFilter,
    currentPage,
    totalPages,
    totalFiltered: filteredRows.length,
    rangeStart,
    rangeEnd,
    paginatedRows,
    selectedSale,
    setSelectedSale,
    handleSearchChange,
    handleStatusChange,
    handlePaymentChange,
    setPage,
  };
}
