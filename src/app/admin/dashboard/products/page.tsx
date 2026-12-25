import React from "react";
import { ProductManager } from "@/components/admin/ProductManager";
import { listCategories, listProducts } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const [products, categories] = await Promise.all([
    listProducts({ includeUnpublished: true }),
    listCategories(true),
  ]);
  return <ProductManager initialProducts={products} categories={categories} />;
}
