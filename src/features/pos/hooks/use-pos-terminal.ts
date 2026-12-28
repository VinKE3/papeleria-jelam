"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatPEN } from "@/lib/format";
import { createSaleAction, voidSaleAction } from "../actions/pos.actions";
import type {
  PosPaymentMethod,
  SinglePaymentMethod,
} from "../schemas/pos.schema";
import type { PosCatalogItem, PosShiftSale } from "../services/pos.service";

export type CartItem = {
  productId: string;
  name: string;
  sku: string;
  type: "product" | "service";
  unitLabel: string;
  unitPrice: number;
  maxStock: number;
  quantity: number;
};

export type MixedPaymentRow = {
  id: string;
  method: SinglePaymentMethod;
  amount: string;
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function usePosTerminal(products: PosCatalogItem[], hasOpenRegister: boolean) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountInput, setDiscountInput] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>("cash");
  const [cashReceivedInput, setCashReceivedInput] = useState("");
  const [mixedPayments, setMixedPayments] = useState<MixedPaymentRow[]>([
    { id: "mp-1", method: "cash", amount: "" },
    { id: "mp-2", method: "yape", amount: "" },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [receiptSale, setReceiptSale] = useState<PosShiftSale | null>(null);
  const [receiptJustCreated, setReceiptJustCreated] = useState(false);
  const [voidTarget, setVoidTarget] = useState<PosShiftSale | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [isVoiding, setIsVoiding] = useState(false);

  // Atajo F2 para volver al lector de código de barras
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        document.getElementById("pos-scanner-input")?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const quickAccessItems = useMemo(
    () => products.filter((p) => p.isQuickAccess),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((item) => {
      if (categoryFilter !== "all" && item.categoryId !== categoryFilter) return false;
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        item.sku.toLowerCase().includes(query) ||
        (item.barcode?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [products, search, categoryFilter]);

  const subtotal = useMemo(
    () => round2(cart.reduce((acc, item) => acc + round2(item.unitPrice * item.quantity), 0)),
    [cart]
  );
  const discount = useMemo(() => {
    const parsed = Number.parseFloat(discountInput);
    return Number.isFinite(parsed) && parsed > 0 ? round2(Math.min(parsed, subtotal)) : 0;
  }, [discountInput, subtotal]);
  const total = round2(Math.max(0, subtotal - discount));

  const cashReceivedParsed = Number.parseFloat(cashReceivedInput);
  const hasCashReceived = cashReceivedInput.trim() !== "" && Number.isFinite(cashReceivedParsed);

  const mixedCashAmount = useMemo(() => {
    return round2(
      mixedPayments
        .filter((r) => r.method === "cash")
        .reduce((acc, r) => acc + (Number.parseFloat(r.amount) || 0), 0)
    );
  }, [mixedPayments]);

  const mixedTotalEntered = useMemo(() => {
    return round2(
      mixedPayments.reduce((acc, r) => acc + (Number.parseFloat(r.amount) || 0), 0)
    );
  }, [mixedPayments]);

  const mixedRemaining = round2(total - mixedTotalEntered);

  const changeDue = useMemo(() => {
    if (paymentMethod === "cash") {
      if (!hasCashReceived) return 0;
      return round2(cashReceivedParsed - total);
    }
    if (paymentMethod === "mixed" && mixedCashAmount > 0 && hasCashReceived) {
      return round2(cashReceivedParsed - mixedCashAmount);
    }
    return 0;
  }, [paymentMethod, hasCashReceived, cashReceivedParsed, total, mixedCashAmount]);

  const addToCart = (product: PosCatalogItem) => {
    if (product.type === "product" && product.stock <= 0) {
      toast.error(`"${product.name}" está agotado.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (product.type === "product" && existing.quantity >= product.stock) {
          toast.warning(`Stock máximo disponible: ${product.stock} ${product.unitLabel}`);
          return prev;
        }
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          type: product.type,
          unitLabel: product.unitLabel,
          unitPrice: product.salePrice,
          maxStock: product.stock,
          quantity: 1,
        },
      ];
    });
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    setCart((prev) => {
      if (nextQty <= 0) return prev.filter((item) => item.productId !== productId);
      return prev.map((item) => {
        if (item.productId !== productId) return item;
        if (item.type === "product" && nextQty > item.maxStock) {
          toast.warning(`Stock máximo disponible: ${item.maxStock}`);
          return { ...item, quantity: item.maxStock };
        }
        return { ...item, quantity: nextQty };
      });
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setDiscountInput("");
    setCashReceivedInput("");
    setPaymentMethod("cash");
    setMixedPayments([
      { id: "mp-1", method: "cash", amount: "" },
      { id: "mp-2", method: "yape", amount: "" },
    ]);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const raw = search.trim();
    if (!raw) return;

    e.preventDefault();
    const exact = products.find(
      (p) =>
        p.barcode?.toLowerCase() === raw.toLowerCase() ||
        p.sku.toLowerCase() === raw.toLowerCase()
    );

    if (exact) {
      addToCart(exact);
      setSearch("");
      return;
    }

    if (filteredProducts.length === 1) {
      addToCart(filteredProducts[0]);
      setSearch("");
      return;
    }

    toast.error(`No se encontró ningún producto con código "${raw}".`);
  };

  const updateMixedPayment = (
    id: string,
    patch: Partial<Pick<MixedPaymentRow, "method" | "amount">>
  ) => {
    setMixedPayments((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const addMixedPaymentRow = () => {
    setMixedPayments((prev) => [
      ...prev,
      { id: `mp-${Date.now()}`, method: "plin", amount: "" },
    ]);
  };

  const removeMixedPaymentRow = (id: string) => {
    setMixedPayments((prev) => (prev.length <= 2 ? prev : prev.filter((r) => r.id !== id)));
  };

  const fillRemainingInRow = (id: string) => {
    const current = mixedPayments.find((r) => r.id === id);
    if (!current) return;
    const currentVal = Number.parseFloat(current.amount) || 0;
    const target = round2(Math.max(0, currentVal + mixedRemaining));
    updateMixedPayment(id, { amount: target.toFixed(2) });
  };

  const handleCheckout = async () => {
    if (!hasOpenRegister) {
      toast.error("Abre la Caja Chica antes de cobrar.");
      return;
    }
    if (cart.length === 0) {
      toast.error("Agrega al menos un producto o servicio al carrito.");
      return;
    }

    let payloadCashReceived: number | null = null;
    let payloadPayments:
      | { method: SinglePaymentMethod; amount: number }[]
      | undefined = undefined;

    if (paymentMethod === "cash") {
      if (hasCashReceived) {
        if (cashReceivedParsed < total) {
          toast.error(
            `El efectivo recibido es menor al total (${formatPEN(total)}).`
          );
          return;
        }
        payloadCashReceived = round2(cashReceivedParsed);
      } else {
        payloadCashReceived = total;
      }
    } else if (paymentMethod === "mixed") {
      const cleaned = mixedPayments
        .map((r) => ({ method: r.method, amount: round2(Number.parseFloat(r.amount) || 0) }))
        .filter((r) => r.amount > 0);
      if (cleaned.length < 2) {
        toast.error("En pago mixto ingresa montos en al menos 2 medios.");
        return;
      }
      if (Math.abs(mixedRemaining) >= 0.005) {
        toast.error(
          `El pago mixto debe sumar exactamente ${formatPEN(total)} (falta ${formatPEN(mixedRemaining)}).`
        );
        return;
      }
      payloadPayments = cleaned;
      if (mixedCashAmount > 0 && hasCashReceived) {
        if (cashReceivedParsed < mixedCashAmount) {
          toast.error("El efectivo recibido no cubre la parte en efectivo.");
          return;
        }
        payloadCashReceived = round2(cashReceivedParsed);
      }
    }

    setIsSubmitting(true);
    try {
      const result = await createSaleAction({
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
        discount,
        paymentMethod,
        payments: payloadPayments,
        cashReceived: payloadCashReceived,
      });

      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(`Venta ${result.data.ticketCode} registrada (${formatPEN(result.data.total)}).`);
      clearCart();
      setReceiptSale(result.data);
      setReceiptJustCreated(true);
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  };

  const openExistingReceipt = (sale: PosShiftSale) => {
    setReceiptSale(sale);
    setReceiptJustCreated(false);
  };

  const closeReceipt = () => {
    setReceiptSale(null);
    setReceiptJustCreated(false);
    requestAnimationFrame(() => document.getElementById("pos-scanner-input")?.focus());
  };

  const handleConfirmVoid = async () => {
    if (!voidTarget) return;
    if (voidReason.trim().length < 3) {
      toast.error("Escribe el motivo de la anulación.");
      return;
    }

    setIsVoiding(true);
    try {
      const result = await voidSaleAction({
        saleId: voidTarget.id,
        reason: voidReason.trim(),
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(`Venta ${result.data.ticketCode} anulada y stock devuelto.`);
      setVoidTarget(null);
      setVoidReason("");
      router.refresh();
    } finally {
      setIsVoiding(false);
    }
  };

  return {
    search,
    setSearch,
    categoryFilter,
    setCategoryFilter,
    quickAccessItems,
    filteredProducts,
    cart,
    subtotal,
    discount,
    discountInput,
    setDiscountInput,
    total,
    paymentMethod,
    setPaymentMethod,
    cashReceivedInput,
    setCashReceivedInput,
    hasCashReceived,
    mixedPayments,
    mixedCashAmount,
    mixedRemaining,
    changeDue,
    isSubmitting,
    receiptSale,
    receiptJustCreated,
    voidTarget,
    setVoidTarget,
    voidReason,
    setVoidReason,
    isVoiding,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    handleSearchKeyDown,
    updateMixedPayment,
    addMixedPaymentRow,
    removeMixedPaymentRow,
    fillRemainingInRow,
    handleCheckout,
    openExistingReceipt,
    closeReceipt,
    handleConfirmVoid,
  };
}
