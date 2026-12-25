import React from "react";
import { ContentEditor } from "@/components/admin/ContentEditor";
import { getSiteContent, listCategories } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const [content, categories] = await Promise.all([
    getSiteContent(),
    listCategories(true),
  ]);
  return <ContentEditor initialContent={content} categories={categories} />;
}
