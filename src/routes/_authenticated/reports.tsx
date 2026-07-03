import { createFileRoute } from "@tanstack/react-router";
import { requireRoles } from "@/lib/route-guards";
import { MANAGER_PLUS } from "@/lib/permissions";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { InstitutionalReport } from "@/components/reports/InstitutionalReport";
import { DepartmentReport } from "@/components/reports/DepartmentReport";
import { EmployeeReport } from "@/components/reports/EmployeeReport";

export const Route = createFileRoute("/_authenticated/reports")({
  beforeLoad: requireRoles(MANAGER_PLUS),
  component: ReportsPage,
});

function ReportsPage() {
  const { t } = useI18n();
  const { roles } = useAuth();
  const isAdmin = roles.includes("super_admin") || roles.includes("admin");
  const defaultTab = isAdmin ? "institutional" : "department";

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">{t("reports.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("reports.subtitle")}</p>
      </header>
      <Tabs defaultValue={defaultTab} className="space-y-4">
        <TabsList>
          {isAdmin && <TabsTrigger value="institutional">{t("reports.tab.institutional")}</TabsTrigger>}
          <TabsTrigger value="department">{t("reports.tab.department")}</TabsTrigger>
          <TabsTrigger value="employee">{t("reports.tab.employee")}</TabsTrigger>
        </TabsList>
        {isAdmin && (
          <TabsContent value="institutional"><InstitutionalReport /></TabsContent>
        )}
        <TabsContent value="department"><DepartmentReport /></TabsContent>
        <TabsContent value="employee"><EmployeeReport /></TabsContent>
      </Tabs>
    </div>
  );
}
