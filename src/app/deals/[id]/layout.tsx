import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/modules/auth/session";

export default async function DealRoomLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    const { id } = await params;
    redirect(`/auth?next=${encodeURIComponent(`/deals/${id}`)}`);
  }
  return <>{children}</>;
}
