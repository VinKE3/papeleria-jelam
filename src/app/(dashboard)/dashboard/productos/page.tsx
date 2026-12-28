import { redirect } from "next/navigation";
import { ProductsManager } from "@/features/products/components/products-manager";
import { listCategories, listProducts } from "@/features/products/services/products.service";
import { getSession, isAdminRole } from "@/lib/security/action-guard";

type ProductsPageProps = {
  searchParams: Promise<{ q?: string }>;
};

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const params = await searchParams;
  const initialQuery = typeof params.q === "string" ? params.q : "";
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
    />
  );
}
