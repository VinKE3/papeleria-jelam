"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatPEN } from "@/lib/format";
import {
  archiveProductAction,
  createCategoryAction,
  createProductAction,
  toggleProductActiveAction,
  toggleProductQuickAccessAction,
  updateProductAction,
} from "../actions/products.actions";
import type {
  CreateCategoryInput,
  CreateProductInput,
  UpdateProductInput,
} from "../schemas/product.schema";
import type { CatalogProduct } from "../services/products.service";

const PAGE_SIZE = 10;

export type ProductTypeFilter = "all" | "product" | "service";
export type StockFilter = "all" | "low" | "out" | "quick";
export type StatusFilter = "active" | "inactive" | "all";

export function useProductsManager(
  products: CatalogProduct[],
  initialQuery: string,
  isOwner: boolean
) {
  const router = useRouter();
  const [search, setSearch] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<ProductTypeFilter>("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<CatalogProduct | null>(null);
  const [prefillBarcode, setPrefillBarcode] = useState("");
  const [unmatchedBarcode, setUnmatchedBarcode] = useState<string | null>(null);

  const [quickScanOpen, setQuickScanOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<CatalogProduct | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((item) => {
      if (statusFilter === "active" && !item.isActive) return false;
      if (statusFilter === "inactive" && item.isActive) return false;
      if (categoryFilter !== "all" && item.categoryId !== categoryFilter) return false;
      if (typeFilter !== "all" && item.type !== typeFilter) return false;

      if (stockFilter === "quick" && !item.isQuickAccess) return false;
      if (stockFilter === "out" && (item.type !== "product" || item.stock > 0)) {
        return false;
      }
      if (
        stockFilter === "low" &&
        (item.type !== "product" || item.stock <= 0 || item.stock > item.minStock)
      ) {
        return false;
      }

      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        item.sku.toLowerCase().includes(query) ||
        (item.barcode?.toLowerCase().includes(query) ?? false) ||
        (item.categoryName?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [products, search, categoryFilter, typeFilter, stockFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, currentPage]);

  const rangeStart = filteredProducts.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, filteredProducts.length);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setUnmatchedBarcode(null);
    setPage(1);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const raw = search.trim();
    if (!raw) return;

    const exact = products.find(
      (p) => p.barcode?.toLowerCase() === raw.toLowerCase() || p.sku.toLowerCase() === raw.toLowerCase()
    );

    if (exact) {
      setUnmatchedBarcode(null);
      const stockInfo =
        exact.type === "service" ? "Servicio" : `Stock: ${exact.stock} ${exact.unitLabel}`;
      toast.success(`${exact.name} — ${formatPEN(exact.salePrice)} (${stockInfo})`);
      return;
    }

    if (isOwner) {
      e.preventDefault();
      setUnmatchedBarcode(raw);
    }
  };

  const openCreateDialog = (barcode = "") => {
    setEditingProduct(null);
    setPrefillBarcode(barcode);
    setFormOpen(true);
    setUnmatchedBarcode(null);
  };

  const openEditDialog = (product: CatalogProduct) => {
    setEditingProduct(product);
    setPrefillBarcode("");
    setFormOpen(true);
  };

  const handleCreateProduct = async (input: CreateProductInput): Promise<boolean> => {
    const result = await createProductAction(input);
    if (!result.success) {
      toast.error(result.error);
      return false;
    }
    toast.success(`"${result.data.name}" registrado (${result.data.sku}).`);
    router.refresh();
    return true;
  };

  const handleUpdateProduct = async (input: UpdateProductInput): Promise<boolean> => {
    const result = await updateProductAction(input);
    if (!result.success) {
      toast.error(result.error);
      return false;
    }
    toast.success(`"${result.data.name}" actualizado.`);
    router.refresh();
    return true;
  };

  const handleToggleActive = async (product: CatalogProduct) => {
    setBusyId(product.id);
    try {
      const result = await toggleProductActiveAction({
        id: product.id,
        isActive: !product.isActive,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(
        result.data.isActive
          ? `"${result.data.name}" reactivado.`
          : `"${result.data.name}" desactivado.`
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleQuickAccess = async (product: CatalogProduct) => {
    setBusyId(product.id);
    try {
      const result = await toggleProductQuickAccessAction({
        id: product.id,
        isQuickAccess: !product.isQuickAccess,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(
        result.data.isQuickAccess
          ? `"${result.data.name}" añadido a acceso rápido del POS.`
          : `"${result.data.name}" quitado de acceso rápido.`
      );
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleArchiveProduct = async () => {
    if (!archiveTarget) return;
    setBusyId(archiveTarget.id);
    try {
      const result = await archiveProductAction({ id: archiveTarget.id });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(`"${result.data.name}" archivado del catálogo.`);
      setArchiveTarget(null);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateCategory = async (input: CreateCategoryInput): Promise<boolean> => {
    const result = await createCategoryAction(input);
    if (!result.success) {
      toast.error(result.error);
      return false;
    }
    toast.success(`Categoría "${result.data.name}" creada.`);
    router.refresh();
    return true;
  };

  const resetFilters = () => {
    setSearch("");
    setCategoryFilter("all");
    setTypeFilter("all");
    setStockFilter("all");
    setStatusFilter("active");
    setUnmatchedBarcode(null);
    setPage(1);
  };

  return {
    search,
    categoryFilter,
    setCategoryFilter: (val: string) => {
      setCategoryFilter(val);
      setPage(1);
    },
    typeFilter,
    setTypeFilter: (val: ProductTypeFilter) => {
      setTypeFilter(val);
      setPage(1);
    },
    stockFilter,
    setStockFilter: (val: StockFilter) => {
      setStockFilter(val);
      setPage(1);
    },
    statusFilter,
    setStatusFilter: (val: StatusFilter) => {
      setStatusFilter(val);
      setPage(1);
    },
    currentPage,
    totalPages,
    totalFiltered: filteredProducts.length,
    rangeStart,
    rangeEnd,
    paginatedProducts,
    setPage,
    formOpen,
    setFormOpen,
    editingProduct,
    prefillBarcode,
    unmatchedBarcode,
    setUnmatchedBarcode,
    quickScanOpen,
    setQuickScanOpen,
    categoriesOpen,
    setCategoriesOpen,
    archiveTarget,
    setArchiveTarget,
    busyId,
    handleSearchChange,
    handleSearchKeyDown,
    openCreateDialog,
    openEditDialog,
    handleCreateProduct,
    handleUpdateProduct,
    handleToggleActive,
    handleToggleQuickAccess,
    handleArchiveProduct,
    handleCreateCategory,
    resetFilters,
  };
}
