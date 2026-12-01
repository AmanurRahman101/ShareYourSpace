import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/modules/auth/session";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth?next=%2Fdashboard");
  }
  return <>{children}</>;
}
