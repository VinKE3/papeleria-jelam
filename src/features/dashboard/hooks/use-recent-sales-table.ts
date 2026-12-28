"use client";

import { useMemo, useState } from "react";
import { usePagination } from "@/hooks/use-pagination";
import type {
  PaymentMethodKey,
  RecentSaleRow,
  SaleRowStatus,
} from "../types/dashboard.types";

export type StatusFilter = "all" | SaleRowStatus;
export type PaymentFilter = "all" | PaymentMethodKey;

export function useRecentSalesTable(rows: RecentSaleRow[]) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>("all");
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

  const pagination = usePagination(filteredRows, 10);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    pagination.resetPage();
  };

  const handleStatusChange = (value: StatusFilter) => {
    setStatusFilter(value);
    pagination.resetPage();
  };

  const handlePaymentChange = (value: PaymentFilter) => {
    setPaymentFilter(value);
    pagination.resetPage();
  };

  return {
    search,
    statusFilter,
    paymentFilter,
    currentPage: pagination.page,
    pageSize: pagination.pageSize,
    totalPages: pagination.totalPages,
    totalFiltered: pagination.totalItems,
    rangeStart: pagination.rangeStart,
    rangeEnd: pagination.rangeEnd,
    paginatedRows: pagination.paginatedItems,
    selectedSale,
    setSelectedSale,
    handleSearchChange,
    handleStatusChange,
    handlePaymentChange,
    setPage: pagination.setPage,
    handlePageSizeChange: pagination.handlePageSizeChange,
  };
}
