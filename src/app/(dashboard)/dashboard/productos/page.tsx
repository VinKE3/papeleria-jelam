import { redirect } from "next/navigation";
import { ProductsManager } from "@/features/products/components/products-manager";
import type { StockFilter } from "@/features/products/hooks/use-products-manager";
import { listCategories, listProducts } from "@/features/products/services/products.service";
import { getSession, isAdminRole } from "@/lib/security/action-guard";

type ProductsPageProps = {
  searchParams: Promise<{ q?: string; stock?: string }>;
};

function parseStockFilter(raw?: string): StockFilter {
  if (raw === "low" || raw === "out" || raw === "quick" || raw === "all") {
    return raw;
  }
  return "all";
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const params = await searchParams;
  const initialQuery = typeof params.q === "string" ? params.q : "";
  const initialStockFilter = parseStockFilter(
    typeof params.stock === "string" ? params.stock : undefined
  );
  const isOwner = isAdminRole(session.role);

  const [{ products, summary }, categories] = await Promise.all([
    listProducts(isOwner),
    listCategories(),
  ]);

  return (
    <ProductsManager
      products={products}
      categories={categories}
      summary={summary}
      isOwner={isOwner}
      initialQuery={initialQuery}
      initialStockFilter={initialStockFilter}
    />
  );
}
