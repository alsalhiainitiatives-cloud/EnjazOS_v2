# Reports Module — Plan

## 1. Access Control (RBAC)

- Route `/reports` is already gated to `MANAGER_PLUS` (manager + admin + super_admin). Employee role can't see the link or open the route. No change required to permissions matrix.
- Server-side gating: every report server function uses `requireRolesMiddleware(["super_admin","admin","manager"])`.
- **Scope rules enforced server-side** (prevents IDOR):
  - `super_admin` / `admin` (المدير التنفيذي): full org scope — any department, any employee.
  - `manager`: scope clamped to their own `profile.department_id`; employee filter limited to profiles in that department; cross-department requests return `Forbidden`.
- UI mirrors the same scope: filter dropdowns for managers are pre-filtered to their department; the department selector is locked.

## 2. Report Levels & Data

Three report types, each driven by one server function returning a typed DTO. Filters: `from`, `to`, `departmentId?`, `employeeId?`, `projectId?` (placeholder, no project table yet), `status?`.

### A. Institutional (`getInstitutionalReport`) — admin/super_admin only
- Header KPIs: total tasks, completed, in progress, overdue, completion rate %, avg cycle time (created → done), on-time rate.
- Department comparison table: per-department counts + completion %, avg progress, overdue count.
- Status funnel: draft / pending / in_progress / blocked / done / cancelled.
- Top contributors (org-wide): top 10 by accepted contributions / approved tasks.
- Activity timeline: counts per day in range.

### B. Departmental (`getDepartmentReport`) — manager (own dept) + admin
- Header KPIs scoped to department: same KPI set as institutional.
- Employee leaderboard within department: tasks completed, on-time %, contribution share %.
- Bottleneck list: tasks `in_progress` > X days, or status `blocked`.
- Collaboration metrics: inbound/outbound collaborator invites, accept/decline ratio.

### C. Employee (`getEmployeeReport`) — manager (own dept members) + admin
- Profile header (name, dept, role).
- Productivity curve: tasks completed per month over selected range (line).
- Task list: all tasks in range with status, priority, due, completed_at, on-time flag.
- Quality: approvals approved / rejected / needs_review counts.
- Peer-support: count of tasks where they are an accepted collaborator (not assignee).

Data sources are existing tables (`tasks`, `task_contributions`, `task_approvals`, `task_collaborators`, `profiles`, `departments`). No new tables.

## 3. UI Structure

`src/routes/_authenticated/reports.tsx` → tabs:

1. **مؤسسي** (hidden for managers)
2. **إدارة** (default for managers; admins can switch department)
3. **موظف**

Shared components:
- `ReportFilters` — date range, department select (locked for manager), employee select (dependent on department), status multi-select. Apply button triggers React Query refetch.
- `ReportHeader` — title + active filter chips + Export PDF / Export Excel buttons.
- `KpiGrid`, `DataTable`, `BarChart`, `LineChart`, `FunnelList` (reuse dashboard widgets where possible).
- Loading skeletons, empty states, and error fallback.

## 4. Export Engine

Client-side rendering keeps the worker runtime free of native deps (Puppeteer / Sharp are not supported on the edge worker).

- **PDF**: `jspdf` + `jspdf-autotable` + `html2canvas-pro` (RTL safe; embeds an Amiri Arabic font from `src/assets/fonts/`). Renders the on-screen report container to a vector-ish image plus structured tables; header has logo + org name; footer has page numbers and generation timestamp; A4 portrait.
- **Excel**: `exceljs`. One workbook per report:
  - Sheet "ملخص" with KPIs (labelled rows, number formats).
  - Sheet per data section (e.g., "الإدارات", "الموظفون", "المهام"): bold header row, frozen first row, autofit column widths, proper types (dates as date cells, percentages with `0.0%` format, numbers with `#,##0`).
  - RTL view: `worksheet.views = [{ rightToLeft: true }]`.
- Both exports trigger from the same DTO already on screen — no extra server round-trip, no large-range timeout risk.

## 5. Performance

- Server functions accept a date window; default = last 90 days. Hard cap = 365 days (validated server-side) to prevent unbounded scans.
- Heavy aggregations done in SQL via Supabase queries with `count: 'exact'` and `select` projections; only summary rows returned, not raw task arrays except for the explicit employee task list (capped to 500 rows / paginated).
- React Query caches per `{type, filters}` key for 60s.

## 6. Files

New:
- `src/lib/reports.functions.ts` — `getInstitutionalReport`, `getDepartmentReport`, `getEmployeeReport` (all under `requireRolesMiddleware`).
- `src/lib/reports-export.ts` — `exportReportPdf(dto, meta)`, `exportReportXlsx(dto, meta)`.
- `src/components/reports/ReportFilters.tsx`
- `src/components/reports/InstitutionalReport.tsx`
- `src/components/reports/DepartmentReport.tsx`
- `src/components/reports/EmployeeReport.tsx`
- `src/assets/fonts/Amiri-Regular.ttf` (fetched once during install) — for Arabic PDF text.

Edited:
- `src/routes/_authenticated/reports.tsx` — replace placeholder with the new tabbed UI.
- `src/lib/i18n.tsx` — add report-related keys (AR + EN).

Dependencies added: `jspdf`, `jspdf-autotable`, `html2canvas-pro`, `exceljs`.

## 7. Out of Scope (will note to user)

- Project-level filter (no `projects` table yet).
- Async background export pipeline (current sync export is fine up to ~5k rows; will add later if needed).
- Configurable report templates UI for super_admin (the three report types above are the templates).
