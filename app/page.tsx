import AppShell from "./app-shell";
import { getAppData } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function Page() {
  const data = await getAppData();
  return <AppShell data={data} />;
}
