"use client";

import { createContext, useContext } from "react";
import { mockData } from "@/lib/mock";
import type { AppData } from "@/lib/types";

const DataContext = createContext<AppData>(mockData);

export function DataProvider({
  value,
  children,
}: {
  value: AppData;
  children: React.ReactNode;
}) {
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  return useContext(DataContext);
}
