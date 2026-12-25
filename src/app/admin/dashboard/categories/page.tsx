import React from "react";
import { CategoryManager } from "@/components/admin/CategoryManager";
import { listCategories, listProducts } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const [categories, products] = await Promise.all([
    listCategories(true),
    listProducts({ includeUnpublished: true }),
  ]);

  const counts: Record<string, number> = {};
  for (const p of products) {
    counts[p.category_id] = (counts[p.category_id] ?? 0) + 1;
  }

  return <CategoryManager initialCategories={categories} productCounts={counts} />;
}
