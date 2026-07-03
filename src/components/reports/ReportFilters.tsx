import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listReportDepartments, listReportEmployees } from "@/lib/reports.functions";

export interface FiltersState {
  from: string;
  to: string;
  departmentId: string | null;
  employeeId: string | null;
}

export function defaultFilters(): FiltersState {
  const to = new Date();
  const from = new Date(Date.now() - 90 * 86400000);
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
    departmentId: null,
    employeeId: null,
  };
}

interface Props {
  value: FiltersState;
  onChange: (next: FiltersState) => void;
  onApply: () => void;
  showDepartment?: boolean;
  showEmployee?: boolean;
  isApplying?: boolean;
}

export function ReportFilters({ value, onChange, onApply, showDepartment = true, showEmployee = false, isApplying }: Props) {
  const { t, lang } = useI18n();
  const { user, roles, profile } = useAuth();
  const isAdmin = roles.includes("super_admin") || roles.includes("admin");

  const { data: depts = [] } = useQuery({
    queryKey: ["reports", "depts"],
    queryFn: () => listReportDepartments(),
    enabled: !!user && showDepartment,
  });

  // For managers, lock dept to their own and prefill
  useEffect(() => {
    if (!isAdmin && showDepartment && !value.departmentId && profile?.department_id) {
      onChange({ ...value, departmentId: profile.department_id });
    }
  }, [isAdmin, showDepartment, value, profile?.department_id, onChange]);

  const { data: employees = [] } = useQuery({
    queryKey: ["reports", "emps", value.departmentId ?? "all"],
    queryFn: () => listReportEmployees({ data: { departmentId: value.departmentId ?? null } }),
    enabled: !!user && showEmployee,
  });

  const nameOf = (p: { full_name_ar: string | null; full_name_en: string | null }) =>
    (lang === "ar" ? p.full_name_ar : p.full_name_en) ?? p.full_name_en ?? p.full_name_ar ?? "—";
  const deptName = (d: { name_ar: string; name_en: string }) => (lang === "ar" ? d.name_ar : d.name_en);

  return (
    <div className="surface-card p-4 flex flex-wrap items-end gap-3">
      <div className="space-y-1.5">
        <Label className="text-xs">{t("reports.filter.from")}</Label>
        <Input
          type="date"
          className="h-9 w-[150px]"
          value={value.from}
          onChange={(e) => onChange({ ...value, from: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">{t("reports.filter.to")}</Label>
        <Input
          type="date"
          className="h-9 w-[150px]"
          value={value.to}
          onChange={(e) => onChange({ ...value, to: e.target.value })}
        />
      </div>

      {showDepartment && (
        <div className="space-y-1.5">
          <Label className="text-xs">{t("reports.filter.department")}</Label>
          <Select
            value={value.departmentId ?? "_all"}
            onValueChange={(v) =>
              onChange({ ...value, departmentId: v === "_all" ? null : v, employeeId: null })
            }
            disabled={!isAdmin && !!profile?.department_id}
          >
            <SelectTrigger className="h-9 w-[200px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {isAdmin && <SelectItem value="_all">{t("common.all")}</SelectItem>}
              {depts.map((d) => (
                <SelectItem key={d.id} value={d.id}>{deptName(d)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {showEmployee && (
        <div className="space-y-1.5">
          <Label className="text-xs">{t("reports.filter.employee")}</Label>
          <Select
            value={value.employeeId ?? "_none"}
            onValueChange={(v) => onChange({ ...value, employeeId: v === "_none" ? null : v })}
          >
            <SelectTrigger className="h-9 w-[220px]"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_none">—</SelectItem>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>{nameOf(e)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="ms-auto flex gap-2">
        <Button variant="outline" size="sm" onClick={() => onChange(defaultFilters())}>{t("reports.filter.reset")}</Button>
        <Button size="sm" onClick={onApply} disabled={isApplying}>{t("reports.filter.apply")}</Button>
      </div>
    </div>
  );
}