"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatPEN } from "@/lib/format";
import {
  createPurchaseAction,
  createStockAdjustmentAction,
} from "../actions/purchases.actions";
import type {
  CreatePurchaseInput,
  StockAdjustmentInput,
} from "../schemas/purchase.schema";
import type {
  KardexMovementRecord,
  PurchaseSummaryRecord,
} from "../services/purchases.service";

export type PurchasesTab = "purchases" | "restock" | "kardex";
export type KardexTypeFilter = "all" | KardexMovementRecord["type"];

export function usePurchasesManager(
  kardex: KardexMovementRecord[],
  initialTab: PurchasesTab = "purchases"
) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<PurchasesTab>(initialTab);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [prefillProductId, setPrefillProductId] = useState<string | null>(null);
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);
  const [detailPurchase, setDetailPurchase] = useState<PurchaseSummaryRecord | null>(null);

  const [kardexSearch, setKardexSearch] = useState("");
  const [kardexType, setKardexType] = useState<KardexTypeFilter>("all");

  const filteredKardex = useMemo(() => {
    const query = kardexSearch.trim().toLowerCase();
    return kardex.filter((row) => {
      if (kardexType !== "all" && row.type !== kardexType) return false;
      if (!query) return true;
      return (
        row.productName.toLowerCase().includes(query) ||
        row.productSku.toLowerCase().includes(query) ||
        (row.reason?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [kardex, kardexSearch, kardexType]);

  const openPurchaseModal = (productId: string | null = null) => {
    setPrefillProductId(productId);
    setPurchaseOpen(true);
  };

  const handleCreatePurchase = async (
    input: CreatePurchaseInput
  ): Promise<boolean> => {
    const result = await createPurchaseAction(input);
    if (!result.success) {
      toast.error(result.error);
      return false;
    }

    toast.success(
      result.data.paidFromCashRegister
        ? `Compra registrada (${formatPEN(result.data.totalAmount)}) y descontada de Caja Chica.`
        : `Compra registrada (${formatPEN(result.data.totalAmount)}). Stock y costos actualizados.`
    );
    setPurchaseOpen(false);
    setPrefillProductId(null);
    router.refresh();
    return true;
  };

  const handleCreateAdjustment = async (
    input: StockAdjustmentInput
  ): Promise<boolean> => {
    const result = await createStockAdjustmentAction(input);
    if (!result.success) {
      toast.error(result.error);
      return false;
    }

    toast.success(
      `Ajuste aplicado a "${result.data.productName}". Stock actual: ${result.data.stockAfter}.`
    );
    setAdjustmentOpen(false);
    router.refresh();
    return true;
  };

  return {
    activeTab,
    setActiveTab,
    purchaseOpen,
    setPurchaseOpen,
    prefillProductId,
    openPurchaseModal,
    adjustmentOpen,
    setAdjustmentOpen,
    detailPurchase,
    setDetailPurchase,
    kardexSearch,
    setKardexSearch,
    kardexType,
    setKardexType,
    filteredKardex,
    handleCreatePurchase,
    handleCreateAdjustment,
  };
}
