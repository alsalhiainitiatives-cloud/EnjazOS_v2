import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import type { InstitutionalDTO, DepartmentReportDTO, EmployeeReportDTO } from "@/lib/reports.functions";
import type { Lang } from "@/lib/i18n";
import { registerArabicFont } from "@/lib/pdf-arabic";

export type ReportKind = "institutional" | "department" | "employee";

export interface ExportMeta {
  kind: ReportKind;
  title: string;
  subtitle?: string;
  lang: Lang;
  generatedBy?: string;
  orgName: string;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function ts() {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
}

// ============================ PDF ============================

// ---- Native (Arabic-safe) PDF generation -------------------------------

const C = {
  primary: [14, 90, 77] as [number, number, number],
  gold: [184, 134, 11] as [number, number, number],
  ink: [30, 41, 59] as [number, number, number],
  muted: [100, 116, 139] as [number, number, number],
  border: [226, 232, 240] as [number, number, number],
  surface: [248, 250, 252] as [number, number, number],
  success: [16, 185, 129] as [number, number, number],
  danger: [239, 68, 68] as [number, number, number],
  info: [59, 130, 246] as [number, number, number],
};

const L = (lang: Lang, ar: string, en: string) => (lang === "ar" ? ar : en);

type PdfCtx = {
  pdf: jsPDF;
  meta: ExportMeta;
  pageW: number;
  pageH: number;
  margin: number;
  headerH: number;
  footerH: number;
  cursorY: number;
};

async function newPdf(meta: ExportMeta): Promise<PdfCtx> {
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  await registerArabicFont(pdf);
  // Important: keep jsPDF's global R2L reversing OFF.
  // jsPDF already runs Arabic shaping + bidi post-processing for Unicode text;
  // enabling setR2L(true) reverses the final glyph order again, which made Arabic
  // appear backwards and also reversed Latin words such as "EnjazOS".
  pdf.setR2L(false);
  const ctx: PdfCtx = {
    pdf,
    meta,
    pageW: pdf.internal.pageSize.getWidth(),
    pageH: pdf.internal.pageSize.getHeight(),
    margin: 12,
    headerH: 22,
    footerH: 12,
    cursorY: 0,
  };
  drawHeader(ctx);
  ctx.cursorY = ctx.headerH + 8;
  return ctx;
}

function drawHeader(ctx: PdfCtx) {
  const { pdf, pageW, headerH, meta } = ctx;
  pdf.setR2L(false);
  pdf.setFillColor(...C.primary);
  pdf.rect(0, 0, pageW, headerH, "F");
  // Gold accent line
  pdf.setFillColor(...C.gold);
  pdf.rect(0, headerH, pageW, 1.2, "F");

  pdf.setFont("Amiri", "bold");
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(13);
  const orgX = meta.lang === "ar" ? pageW - ctx.margin : ctx.margin;
  const orgAlign = meta.lang === "ar" ? "right" : "left";
  pdf.text(meta.orgName, orgX, 10, { align: orgAlign as any });

  pdf.setFont("Amiri", "normal");
  pdf.setFontSize(10);
  pdf.text(meta.title, orgX, 16, { align: orgAlign as any });

  // Brand on opposite side
  pdf.setFont("Amiri", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...C.gold);
  const brandX = meta.lang === "ar" ? ctx.margin : pageW - ctx.margin;
  const brandAlign = meta.lang === "ar" ? "left" : "right";
  pdf.text("EnjazOS", brandX, 12, { align: brandAlign as any });

  if (meta.subtitle) {
    pdf.setFont("Amiri", "normal");
    pdf.setFontSize(8.5);
    pdf.setTextColor(255, 255, 255);
    pdf.text(meta.subtitle, brandX, 18, { align: brandAlign as any });
  }
}

function drawFooter(ctx: PdfCtx, page: number, totalPages: number) {
  const { pdf, pageW, pageH, meta } = ctx;
  pdf.setR2L(false);
  pdf.setDrawColor(...C.border);
  pdf.setLineWidth(0.2);
  pdf.line(ctx.margin, pageH - ctx.footerH + 2, pageW - ctx.margin, pageH - ctx.footerH + 2);

  pdf.setFont("Amiri", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(...C.muted);

  const leftTxt = meta.generatedBy ? `${L(meta.lang, "أعدّه", "Prepared by")}: ${meta.generatedBy}` : "";
  const rightTxt = new Date().toLocaleString(meta.lang === "ar" ? "ar-SA" : "en-US");
  const centerTxt = `${L(meta.lang, "صفحة", "Page")} ${page} / ${totalPages}`;

  // Use absolute positions; text direction is handled by alignment + jsPDF Arabic plugin.
  pdf.text(leftTxt, ctx.margin, pageH - 5, { align: "left" });
  pdf.text(centerTxt, pageW / 2, pageH - 5, { align: "center" });
  pdf.text(rightTxt, pageW - ctx.margin, pageH - 5, { align: "right" });
}

function ensureSpace(ctx: PdfCtx, needed: number) {
  const limit = ctx.pageH - ctx.footerH - 4;
  if (ctx.cursorY + needed > limit) {
    ctx.pdf.addPage();
    drawHeader(ctx);
    ctx.cursorY = ctx.headerH + 8;
  }
}

function sectionTitle(ctx: PdfCtx, text: string) {
  ensureSpace(ctx, 12);
  const { pdf, pageW, margin, meta } = ctx;
  pdf.setR2L(false);
  pdf.setFillColor(...C.surface);
  pdf.rect(margin, ctx.cursorY, pageW - margin * 2, 8, "F");
  pdf.setFillColor(...C.primary);
  if (meta.lang === "ar") {
    pdf.rect(pageW - margin - 1.5, ctx.cursorY, 1.5, 8, "F");
  } else {
    pdf.rect(margin, ctx.cursorY, 1.5, 8, "F");
  }
  pdf.setFont("Amiri", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...C.primary);
  const x = meta.lang === "ar" ? pageW - margin - 3 : margin + 3;
  const align = meta.lang === "ar" ? "right" : "left";
  pdf.text(text, x, ctx.cursorY + 5.5, { align: align as any });
  ctx.cursorY += 12;
}

function kpiGrid(ctx: PdfCtx, items: Array<{ label: string; value: string | number; tone?: keyof typeof C }>) {
  const cols = 4;
  const { pdf, pageW, margin, meta } = ctx;
  pdf.setR2L(false);
  const gap = 3;
  const w = (pageW - margin * 2 - gap * (cols - 1)) / cols;
  const h = 20;
  const rows = Math.ceil(items.length / cols);
  ensureSpace(ctx, rows * (h + gap) + 2);

  items.forEach((it, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    // RTL: lay cards right-to-left to match visual order
    const colIdx = meta.lang === "ar" ? cols - 1 - c : c;
    const x = margin + colIdx * (w + gap);
    const y = ctx.cursorY + r * (h + gap);
    const tone = it.tone ? C[it.tone] : C.primary;
    // Card
    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(...C.border);
    pdf.setLineWidth(0.2);
    pdf.roundedRect(x, y, w, h, 1.5, 1.5, "FD");
    // Tone accent
    pdf.setFillColor(...tone);
    if (meta.lang === "ar") pdf.rect(x + w - 1.2, y, 1.2, h, "F");
    else pdf.rect(x, y, 1.2, h, "F");
    // Label
    pdf.setFont("Amiri", "normal");
    pdf.setFontSize(8.5);
    pdf.setTextColor(...C.muted);
    const labelX = meta.lang === "ar" ? x + w - 3 : x + 3;
    const labelAlign = meta.lang === "ar" ? "right" : "left";
    pdf.text(it.label, labelX, y + 6.5, { align: labelAlign as any, maxWidth: w - 6 });
    // Value
    pdf.setFont("Amiri", "bold");
    pdf.setFontSize(15);
    pdf.setTextColor(...tone);
    pdf.text(String(it.value), labelX, y + 15, { align: labelAlign as any });
  });
  ctx.cursorY += rows * (h + gap) + 2;
}

function addTable(
  ctx: PdfCtx,
  head: string[],
  body: Array<Array<string | number>>,
  opts: { columnStyles?: Record<number, any> } = {},
) {
  const isAr = ctx.meta.lang === "ar";
  ctx.pdf.setR2L(false);
  // RTL: reverse column order so headers/cells align with on-screen layout
  const reversedHead = isAr ? [...head].reverse() : head;
  const reversedBody = isAr ? body.map((r) => [...r].reverse()) : body;
  const reversedColStyles: Record<number, any> = {};
  if (opts.columnStyles && isAr) {
    const n = head.length;
    for (const [k, v] of Object.entries(opts.columnStyles)) {
      reversedColStyles[n - 1 - Number(k)] = v;
    }
  } else if (opts.columnStyles) {
    Object.assign(reversedColStyles, opts.columnStyles);
  }

  ensureSpace(ctx, 20);
  autoTable(ctx.pdf, {
    head: [reversedHead],
    body: reversedBody as any,
    startY: ctx.cursorY,
    margin: { left: ctx.margin, right: ctx.margin, top: ctx.headerH + 4, bottom: ctx.footerH + 4 },
    styles: {
      font: "Amiri",
      fontStyle: "normal",
      fontSize: 9,
      cellPadding: 2.2,
      textColor: C.ink,
      lineColor: C.border,
      lineWidth: 0.15,
      halign: isAr ? "right" : "left",
      valign: "middle",
    },
    headStyles: {
      font: "Amiri",
      fontStyle: "bold",
      fillColor: C.primary,
      textColor: [255, 255, 255],
      halign: isAr ? "right" : "left",
      fontSize: 9.5,
    },
    alternateRowStyles: { fillColor: C.surface },
    columnStyles: reversedColStyles,
    didDrawPage: () => {
      // Re-draw header on auto page breaks
      const cur = (ctx.pdf as any).internal.getCurrentPageInfo?.().pageNumber ?? 1;
      if (cur > 1) drawHeader(ctx);
    },
  });
  // @ts-ignore - lastAutoTable is attached by the plugin
  ctx.cursorY = (ctx.pdf as any).lastAutoTable.finalY + 6;
}

function finalizePdf(ctx: PdfCtx) {
  const total = ctx.pdf.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    ctx.pdf.setPage(i);
    drawFooter(ctx, i, total);
  }
  ctx.pdf.save(`${ctx.meta.kind}-${ts()}.pdf`);
}

function kpisToCards(lang: Lang, k: InstitutionalDTO["kpis"]) {
  return [
    { label: L(lang, "إجمالي المهام", "Total tasks"), value: k.total, tone: "primary" as const },
    { label: L(lang, "المكتملة", "Completed"), value: k.done, tone: "success" as const },
    { label: L(lang, "قيد التنفيذ", "In progress"), value: k.in_progress, tone: "info" as const },
    { label: L(lang, "المتأخرة", "Overdue"), value: k.overdue, tone: "danger" as const },
    { label: L(lang, "نسبة الإنجاز", "Completion %"), value: `${k.completion_rate}%`, tone: "gold" as const },
    { label: L(lang, "نسبة الالتزام", "On-time %"), value: `${k.on_time_rate}%`, tone: "success" as const },
    { label: L(lang, "متوسط زمن الإنجاز (يوم)", "Avg cycle (days)"), value: k.avg_cycle_days, tone: "info" as const },
  ];
}

// ---- Public PDF export functions ---------------------------------------

export async function exportInstitutionalPdf(dto: InstitutionalDTO, meta: ExportMeta) {
  const ctx = await newPdf(meta);
  const lang = meta.lang;

  sectionTitle(ctx, L(lang, "المؤشرات الرئيسية", "Key Performance Indicators"));
  kpiGrid(ctx, kpisToCards(lang, dto.kpis));

  if (dto.departments.length) {
    sectionTitle(ctx, L(lang, "أداء الإدارات", "Departments Performance"));
    addTable(
      ctx,
      [
        L(lang, "الإدارة", "Department"),
        L(lang, "إجمالي", "Total"),
        L(lang, "مكتملة", "Done"),
        L(lang, "قيد التنفيذ", "In progress"),
        L(lang, "متأخرة", "Overdue"),
        L(lang, "الإنجاز %", "Completion %"),
      ],
      dto.departments.map((d) => [
        (lang === "ar" ? d.name_ar : d.name_en) ?? "—",
        d.total,
        d.done,
        d.in_progress,
        d.overdue,
        `${d.completion_rate}%`,
      ]),
      { columnStyles: { 1: { halign: "center" }, 2: { halign: "center" }, 3: { halign: "center" }, 4: { halign: "center" }, 5: { halign: "center" } } },
    );
  }

  if (Object.keys(dto.funnel).length) {
    sectionTitle(ctx, L(lang, "توزيع الحالات", "Status Distribution"));
    addTable(
      ctx,
      [L(lang, "الحالة", "Status"), L(lang, "العدد", "Count")],
      Object.entries(dto.funnel).map(([s, n]) => [s, n]),
      { columnStyles: { 1: { halign: "center", cellWidth: 40 } } },
    );
  }

  if (dto.topContributors.length) {
    sectionTitle(ctx, L(lang, "أفضل المساهمين", "Top Contributors"));
    addTable(
      ctx,
      [L(lang, "الموظف", "Employee"), L(lang, "المساهمات", "Contributions"), L(lang, "اعتمادات", "Approvals")],
      dto.topContributors.map((c) => [
        (lang === "ar" ? c.name_ar : c.name_en) ?? c.name_en ?? c.name_ar ?? "—",
        c.contributions,
        c.approved_tasks,
      ]),
      { columnStyles: { 1: { halign: "center", cellWidth: 35 }, 2: { halign: "center", cellWidth: 35 } } },
    );
  }

  if (dto.timeline.length) {
    sectionTitle(ctx, L(lang, "النشاط الزمني", "Activity Timeline"));
    addTable(
      ctx,
      [L(lang, "التاريخ", "Date"), L(lang, "منشأة", "Created"), L(lang, "مكتملة", "Completed")],
      dto.timeline.map((t) => [t.date, t.created, t.completed]),
      { columnStyles: { 1: { halign: "center", cellWidth: 35 }, 2: { halign: "center", cellWidth: 35 } } },
    );
  }

  finalizePdf(ctx);
}

export async function exportDepartmentPdf(dto: DepartmentReportDTO, meta: ExportMeta) {
  const ctx = await newPdf(meta);
  const lang = meta.lang;

  sectionTitle(ctx, L(lang, "المؤشرات الرئيسية", "Key Performance Indicators"));
  kpiGrid(ctx, kpisToCards(lang, dto.kpis));

  sectionTitle(ctx, L(lang, "ملخص التعاون", "Collaboration Summary"));
  kpiGrid(ctx, [
    { label: L(lang, "مُرسلة", "Sent"), value: dto.collaboration.sent, tone: "info" },
    { label: L(lang, "مستلَمة", "Received"), value: dto.collaboration.received, tone: "primary" },
    { label: L(lang, "مقبولة", "Accepted"), value: dto.collaboration.accepted, tone: "success" },
    { label: L(lang, "مرفوضة", "Declined"), value: dto.collaboration.declined, tone: "danger" },
  ]);

  if (dto.leaderboard.length) {
    sectionTitle(ctx, L(lang, "أداء الموظفين", "Employee Leaderboard"));
    addTable(
      ctx,
      [
        L(lang, "الموظف", "Employee"),
        L(lang, "إجمالي", "Total"),
        L(lang, "مكتملة", "Done"),
        L(lang, "الالتزام %", "On-time %"),
        L(lang, "حصة المساهمة %", "Share %"),
      ],
      dto.leaderboard.map((m) => [
        (lang === "ar" ? m.name_ar : m.name_en) ?? m.name_en ?? m.name_ar ?? "—",
        m.total,
        m.done,
        `${m.on_time_rate}%`,
        `${m.contribution_pct}%`,
      ]),
      { columnStyles: { 1: { halign: "center" }, 2: { halign: "center" }, 3: { halign: "center" }, 4: { halign: "center" } } },
    );
  }

  if (dto.bottlenecks.length) {
    sectionTitle(ctx, L(lang, "الاختناقات", "Bottlenecks"));
    addTable(
      ctx,
      [
        L(lang, "المهمة", "Task"),
        L(lang, "الحالة", "Status"),
        L(lang, "الأولوية", "Priority"),
        L(lang, "أيام مفتوحة", "Days open"),
        L(lang, "المسؤول", "Owner"),
      ],
      dto.bottlenecks.map((b) => [b.title, b.status, b.priority, b.days_in_progress, b.owner_name ?? "—"]),
      { columnStyles: { 3: { halign: "center", cellWidth: 25 } } },
    );
  }

  finalizePdf(ctx);
}

export async function exportEmployeePdf(dto: EmployeeReportDTO, meta: ExportMeta) {
  const ctx = await newPdf(meta);
  const lang = meta.lang;

  if (dto.employee) {
    ctx.pdf.setFont("Amiri", "normal");
    ctx.pdf.setFontSize(10);
    ctx.pdf.setTextColor(...C.muted);
    const nm = (lang === "ar" ? dto.employee.name_ar : dto.employee.name_en) ?? "—";
    const dept = (lang === "ar" ? dto.employee.department_name_ar : dto.employee.department_name_en) ?? "—";
    const txt = `${L(lang, "الموظف", "Employee")}: ${nm}  •  ${L(lang, "الإدارة", "Department")}: ${dept}`;
    const x = lang === "ar" ? ctx.pageW - ctx.margin : ctx.margin;
    ctx.pdf.text(txt, x, ctx.cursorY, { align: (lang === "ar" ? "right" : "left") as any });
    ctx.cursorY += 6;
  }

  sectionTitle(ctx, L(lang, "المؤشرات الرئيسية", "Key Performance Indicators"));
  kpiGrid(ctx, kpisToCards(lang, dto.kpis));

  sectionTitle(ctx, L(lang, "الجودة والدعم", "Quality & Peer Support"));
  kpiGrid(ctx, [
    { label: L(lang, "اعتمادات قُبلت", "Approved"), value: dto.quality.approved, tone: "success" },
    { label: L(lang, "اعتمادات رُفضت", "Rejected"), value: dto.quality.rejected, tone: "danger" },
    { label: L(lang, "بحاجة لمراجعة", "Needs review"), value: dto.quality.needs_review, tone: "info" },
    { label: L(lang, "مهام بصفة مساعد", "Collaborator tasks"), value: dto.peer_support.collaborator_tasks, tone: "gold" },
  ]);

  if (dto.productivity.length) {
    sectionTitle(ctx, L(lang, "الإنتاجية الشهرية", "Monthly Productivity"));
    addTable(
      ctx,
      [L(lang, "الشهر", "Month"), L(lang, "منشأة", "Created"), L(lang, "مكتملة", "Completed")],
      dto.productivity.map((m) => [m.month, m.created, m.completed]),
      { columnStyles: { 1: { halign: "center", cellWidth: 35 }, 2: { halign: "center", cellWidth: 35 } } },
    );
  }

  if (dto.tasks.length) {
    sectionTitle(ctx, L(lang, "قائمة المهام", "Tasks"));
    addTable(
      ctx,
      [
        L(lang, "العنوان", "Title"),
        L(lang, "الحالة", "Status"),
        L(lang, "الأولوية", "Priority"),
        L(lang, "تاريخ الاستحقاق", "Due"),
        L(lang, "تاريخ الإنجاز", "Completed"),
        L(lang, "في الوقت", "On-time"),
        L(lang, "نسبة %", "Progress %"),
      ],
      dto.tasks.map((t) => [
        t.title,
        t.status,
        t.priority,
        t.due_date?.slice(0, 10) ?? "—",
        t.completed_at?.slice(0, 10) ?? "—",
        t.on_time == null ? "—" : t.on_time ? "✓" : "✗",
        `${t.progress}%`,
      ]),
      { columnStyles: { 5: { halign: "center", cellWidth: 18 }, 6: { halign: "center", cellWidth: 22 } } },
    );
  }

  finalizePdf(ctx);
}

// ============================ Excel ============================

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E5A4D" } } as any;
  row.alignment = { horizontal: "center", vertical: "middle" };
  row.height = 22;
}

function autoFit(ws: ExcelJS.Worksheet) {
  ws.columns.forEach((col) => {
    let max = 10;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const v = cell.value;
      const s = v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
      if (s.length > max) max = s.length;
    });
    col.width = Math.min(max + 2, 50);
  });
}

function pickName(o: { name_ar?: string | null; name_en?: string | null; full_name_ar?: string | null; full_name_en?: string | null }, lang: Lang) {
  if (lang === "ar") return o.full_name_ar ?? o.name_ar ?? o.full_name_en ?? o.name_en ?? "—";
  return o.full_name_en ?? o.name_en ?? o.full_name_ar ?? o.name_ar ?? "—";
}

async function finalizeWorkbook(wb: ExcelJS.Workbook, kind: ReportKind, lang: Lang) {
  wb.eachSheet((ws) => {
    ws.views = [{ rightToLeft: lang === "ar" }];
  });
  const buf = await wb.xlsx.writeBuffer();
  triggerDownload(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${kind}-${ts()}.xlsx`);
}

function summarySheet(wb: ExcelJS.Workbook, lang: Lang, rows: Array<[string, string | number]>) {
  const ws = wb.addWorksheet(lang === "ar" ? "ملخص" : "Summary");
  ws.addRow([lang === "ar" ? "المؤشر" : "Metric", lang === "ar" ? "القيمة" : "Value"]);
  styleHeader(ws.getRow(1));
  rows.forEach((r) => ws.addRow(r));
  ws.getColumn(2).numFmt = "#,##0.0";
  autoFit(ws);
}

function kpiRows(kpis: InstitutionalDTO["kpis"], lang: Lang): Array<[string, string | number]> {
  const L = (ar: string, en: string) => (lang === "ar" ? ar : en);
  return [
    [L("إجمالي المهام", "Total tasks"), kpis.total],
    [L("المكتملة", "Completed"), kpis.done],
    [L("قيد التنفيذ", "In progress"), kpis.in_progress],
    [L("المتأخرة", "Overdue"), kpis.overdue],
    [L("نسبة الإنجاز %", "Completion rate %"), kpis.completion_rate],
    [L("نسبة الالتزام %", "On-time rate %"), kpis.on_time_rate],
    [L("متوسط زمن الإنجاز (يوم)", "Avg cycle (days)"), kpis.avg_cycle_days],
  ];
}

export async function exportInstitutionalXlsx(dto: InstitutionalDTO, meta: ExportMeta) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "EnjazOS";
  wb.created = new Date();
  summarySheet(wb, meta.lang, kpiRows(dto.kpis, meta.lang));

  const deptsWs = wb.addWorksheet(meta.lang === "ar" ? "الإدارات" : "Departments");
  deptsWs.addRow(
    meta.lang === "ar"
      ? ["الإدارة", "إجمالي", "مكتملة", "قيد التنفيذ", "متأخرة", "نسبة الإنجاز %", "متوسط التقدم %"]
      : ["Department", "Total", "Done", "In progress", "Overdue", "Completion %", "Avg progress %"],
  );
  styleHeader(deptsWs.getRow(1));
  dto.departments.forEach((d) => {
    deptsWs.addRow([pickName(d, meta.lang), d.total, d.done, d.in_progress, d.overdue, d.completion_rate, d.avg_progress]);
  });
  deptsWs.views = [{ state: "frozen", ySplit: 1 }];
  autoFit(deptsWs);

  const cWs = wb.addWorksheet(meta.lang === "ar" ? "أفضل المساهمين" : "Top Contributors");
  cWs.addRow(meta.lang === "ar" ? ["الموظف", "المساهمات", "اعتمادات"] : ["Employee", "Contributions", "Approvals"]);
  styleHeader(cWs.getRow(1));
  dto.topContributors.forEach((c) => cWs.addRow([pickName(c, meta.lang), c.contributions, c.approved_tasks]));
  autoFit(cWs);

  const tWs = wb.addWorksheet(meta.lang === "ar" ? "النشاط الزمني" : "Activity Timeline");
  tWs.addRow(meta.lang === "ar" ? ["التاريخ", "منشأة", "مكتملة"] : ["Date", "Created", "Completed"]);
  styleHeader(tWs.getRow(1));
  dto.timeline.forEach((t) => tWs.addRow([new Date(t.date), t.created, t.completed]));
  tWs.getColumn(1).numFmt = "yyyy-mm-dd";
  autoFit(tWs);

  await finalizeWorkbook(wb, "institutional", meta.lang);
}

export async function exportDepartmentXlsx(dto: DepartmentReportDTO, meta: ExportMeta) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "EnjazOS";
  wb.created = new Date();
  summarySheet(wb, meta.lang, kpiRows(dto.kpis, meta.lang));

  const lWs = wb.addWorksheet(meta.lang === "ar" ? "أداء الموظفين" : "Leaderboard");
  lWs.addRow(
    meta.lang === "ar"
      ? ["الموظف", "إجمالي", "مكتملة", "الالتزام %", "حصة المساهمة %"]
      : ["Employee", "Total", "Done", "On-time %", "Contribution share %"],
  );
  styleHeader(lWs.getRow(1));
  dto.leaderboard.forEach((m) => lWs.addRow([pickName(m, meta.lang), m.total, m.done, m.on_time_rate, m.contribution_pct]));
  autoFit(lWs);

  const bWs = wb.addWorksheet(meta.lang === "ar" ? "الاختناقات" : "Bottlenecks");
  bWs.addRow(meta.lang === "ar" ? ["المهمة", "الحالة", "الأولوية", "أيام منذ الإنشاء", "المسؤول"] : ["Task", "Status", "Priority", "Days open", "Owner"]);
  styleHeader(bWs.getRow(1));
  dto.bottlenecks.forEach((b) => bWs.addRow([b.title, b.status, b.priority, b.days_in_progress, b.owner_name ?? "—"]));
  autoFit(bWs);

  await finalizeWorkbook(wb, "department", meta.lang);
}

export async function exportEmployeeXlsx(dto: EmployeeReportDTO, meta: ExportMeta) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "EnjazOS";
  wb.created = new Date();
  summarySheet(wb, meta.lang, kpiRows(dto.kpis, meta.lang));

  const pWs = wb.addWorksheet(meta.lang === "ar" ? "الإنتاجية الشهرية" : "Monthly Productivity");
  pWs.addRow(meta.lang === "ar" ? ["الشهر", "منشأة", "مكتملة"] : ["Month", "Created", "Completed"]);
  styleHeader(pWs.getRow(1));
  dto.productivity.forEach((m) => pWs.addRow([m.month, m.created, m.completed]));
  autoFit(pWs);

  const tWs = wb.addWorksheet(meta.lang === "ar" ? "المهام" : "Tasks");
  tWs.addRow(
    meta.lang === "ar"
      ? ["العنوان", "الحالة", "الأولوية", "تاريخ الاستحقاق", "تاريخ الإنجاز", "في الوقت", "نسبة الإنجاز %"]
      : ["Title", "Status", "Priority", "Due date", "Completed at", "On time", "Progress %"],
  );
  styleHeader(tWs.getRow(1));
  dto.tasks.forEach((t) =>
    tWs.addRow([
      t.title,
      t.status,
      t.priority,
      t.due_date ? new Date(t.due_date) : null,
      t.completed_at ? new Date(t.completed_at) : null,
      t.on_time == null ? "—" : t.on_time ? "✓" : "✗",
      t.progress,
    ]),
  );
  tWs.getColumn(4).numFmt = "yyyy-mm-dd";
  tWs.getColumn(5).numFmt = "yyyy-mm-dd hh:mm";
  tWs.views = [{ state: "frozen", ySplit: 1, rightToLeft: meta.lang === "ar" }];
  autoFit(tWs);

  const qWs = wb.addWorksheet(meta.lang === "ar" ? "الجودة والدعم" : "Quality & Support");
  qWs.addRow(meta.lang === "ar" ? ["المؤشر", "القيمة"] : ["Metric", "Value"]);
  styleHeader(qWs.getRow(1));
  const L = (ar: string, en: string) => (meta.lang === "ar" ? ar : en);
  [
    [L("اعتمادات قُبلت", "Approved"), dto.quality.approved],
    [L("اعتمادات رُفضت", "Rejected"), dto.quality.rejected],
    [L("بحاجة لمراجعة", "Needs review"), dto.quality.needs_review],
    [L("مهام بصفة مساعد", "Collaborator tasks"), dto.peer_support.collaborator_tasks],
    [L("مساهمات مسجّلة", "Logged contributions"), dto.peer_support.contributions],
  ].forEach((r) => qWs.addRow(r));
  autoFit(qWs);

  await finalizeWorkbook(wb, "employee", meta.lang);
}