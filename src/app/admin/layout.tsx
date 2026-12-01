import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/modules/auth/session";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") {
    redirect("/auth?next=%2Fadmin");
  }
  return <>{children}</>;
}
