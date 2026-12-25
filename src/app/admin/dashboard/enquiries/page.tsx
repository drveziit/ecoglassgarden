import React from "react";
import { EnquiryInbox } from "@/components/admin/EnquiryInbox";
import { listEnquiriesForAdmin } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function AdminEnquiriesPage() {
  const enquiries = await listEnquiriesForAdmin();
  return <EnquiryInbox initialEnquiries={enquiries} />;
}
