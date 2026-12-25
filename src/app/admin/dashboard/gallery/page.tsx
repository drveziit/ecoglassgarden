import { redirect } from "next/navigation";

export default function LegacyAdminGalleryRedirect() {
  redirect("/admin/dashboard/products");
}
