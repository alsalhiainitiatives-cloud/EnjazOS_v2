import { createFileRoute } from "@tanstack/react-router";
import { DashboardRouter } from "@/components/dashboard/DashboardRouter";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "لوحة التحكم — إنجاز" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <DashboardRouter />
    </div>
  );
}
