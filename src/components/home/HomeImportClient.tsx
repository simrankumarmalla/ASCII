"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { PhotoImportZone } from "@/components/upload/PhotoImportZone";

export function HomeImportClient() {
  const router = useRouter();
  return <PhotoImportZone onImported={() => router.push("/editor")} />;
}
