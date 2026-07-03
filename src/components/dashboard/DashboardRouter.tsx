import { useAuth } from "@/lib/auth-context";
import { highestRole } from "@/lib/permissions";
import { SystemAdminDashboard } from "./SystemAdminDashboard";
import { ExecutiveDashboard } from "./ExecutiveDashboard";
import { DepartmentDashboard } from "./DepartmentDashboard";
import { EmployeeDashboard } from "./EmployeeDashboard";
import { Skeleton } from "@/components/ui/skeleton";

export function DashboardRouter() {
  const { roles, loading, user } = useAuth();
  if (loading || !user) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  const top = highestRole(roles);
  switch (top) {
    case "super_admin":
      return <SystemAdminDashboard />;
    case "admin":
      return <ExecutiveDashboard />;
    case "manager":
      return <DepartmentDashboard />;
    default:
      return <EmployeeDashboard />;
  }
}