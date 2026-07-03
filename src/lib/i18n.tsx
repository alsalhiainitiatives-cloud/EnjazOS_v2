import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Lang = "ar" | "en";

type Dict = Record<string, { ar: string; en: string }>;

export const dict = {
  // App
  "app.name": { ar: "إنجاز", en: "EnjazOS" },
  "app.tagline": { ar: "منصة إدارة المهام والأداء", en: "Task & Performance Platform" },
  "org.name": {
    ar: "الجمعية الأهلية الصالحية بعنيزة",
    en: "Al-Salehiya National Association — Unaizah",
  },
  "org.short": { ar: "الجمعية الصالحية", en: "Al-Salehiya" },

  // Common
  "common.loading": { ar: "جارٍ التحميل...", en: "Loading..." },
  "common.save": { ar: "حفظ", en: "Save" },
  "common.saving": { ar: "جارٍ الحفظ...", en: "Saving..." },
  "common.cancel": { ar: "إلغاء", en: "Cancel" },
  "common.continue": { ar: "متابعة", en: "Continue" },
  "common.back": { ar: "رجوع", en: "Back" },
  "common.search": { ar: "بحث", en: "Search" },
  "common.actions": { ar: "إجراءات", en: "Actions" },
  "common.signout": { ar: "تسجيل الخروج", en: "Sign out" },
  "common.language": { ar: "اللغة", en: "Language" },
  "common.create": { ar: "إنشاء", en: "Create" },
  "common.edit": { ar: "تعديل", en: "Edit" },
  "common.delete": { ar: "حذف", en: "Delete" },
  "common.confirm": { ar: "تأكيد", en: "Confirm" },
  "common.all": { ar: "الكل", en: "All" },
  "common.none": { ar: "بدون", en: "None" },
  "common.empty": { ar: "لا توجد بيانات", en: "No data" },
  "common.error": { ar: "حدث خطأ", en: "An error occurred" },
  "common.unassigned": { ar: "غير معيّن", en: "Unassigned" },
  "common.required": { ar: "مطلوب", en: "Required" },
  "common.optional": { ar: "اختياري", en: "Optional" },

  // Auth
  "auth.signin": { ar: "تسجيل الدخول", en: "Sign in" },
  "auth.signup": { ar: "إنشاء حساب", en: "Sign up" },
  "auth.welcome": { ar: "مرحباً بعودتك", en: "Welcome back" },
  "auth.create_account": { ar: "أنشئ حسابك", en: "Create your account" },
  "auth.signin_subtitle": {
    ar: "أدخل بياناتك للوصول إلى منصة إنجاز",
    en: "Enter your credentials to access EnjazOS",
  },
  "auth.signup_subtitle": {
    ar: "انضم إلى فريق الجمعية الأهلية الصالحية",
    en: "Join the Al-Salehiya team",
  },
  "auth.email": { ar: "البريد الإلكتروني", en: "Email" },
  "auth.password": { ar: "كلمة المرور", en: "Password" },
  "auth.full_name": { ar: "الاسم الكامل", en: "Full name" },
  "auth.google": { ar: "المتابعة عبر Google", en: "Continue with Google" },
  "auth.or": { ar: "أو", en: "or" },
  "auth.no_account": { ar: "ليس لديك حساب؟", en: "No account?" },
  "auth.have_account": { ar: "لديك حساب بالفعل؟", en: "Already have an account?" },
  "auth.forgot": { ar: "نسيت كلمة المرور؟", en: "Forgot password?" },
  "auth.signing_in": { ar: "جارٍ تسجيل الدخول...", en: "Signing in..." },
  "auth.creating": { ar: "جارٍ إنشاء الحساب...", en: "Creating account..." },
  "auth.signup_success": {
    ar: "تم إنشاء الحساب بنجاح. مرحباً بك!",
    en: "Account created successfully. Welcome!",
  },

  // Navigation
  "nav.dashboard": { ar: "لوحة التحكم", en: "Dashboard" },
  "nav.tasks": { ar: "المهام", en: "Tasks" },
  "nav.projects": { ar: "المشاريع", en: "Projects" },
  "nav.team": { ar: "الفريق", en: "Team" },
  "nav.reports": { ar: "التقارير", en: "Reports" },
  "nav.analytics": { ar: "التحليلات", en: "Analytics" },
  "nav.settings": { ar: "الإعدادات", en: "Settings" },
  "nav.admin": { ar: "الإدارة", en: "Administration" },

  // Dashboard
  "dash.welcome": { ar: "مرحباً", en: "Welcome" },
  "dash.overview": {
    ar: "نظرة عامة على أدائك ومهامك اليوم",
    en: "Overview of your performance and tasks today",
  },
  "dash.active_tasks": { ar: "المهام النشطة", en: "Active Tasks" },
  "dash.completed": { ar: "المهام المكتملة", en: "Completed" },
  "dash.overdue": { ar: "متأخرة", en: "Overdue" },
  "dash.performance": { ar: "مؤشر الأداء", en: "Performance Score" },
  "dash.recent_activity": { ar: "النشاط الأخير", en: "Recent Activity" },
  "dash.coming_soon": {
    ar: "ستتوفر البيانات الفعلية فور تفعيل وحدة المهام.",
    en: "Real data will appear once the Tasks module is enabled.",
  },
  "dash.my_tasks": { ar: "مهامي القادمة", en: "My Upcoming Tasks" },
  "dash.no_tasks": { ar: "لا توجد مهام نشطة حالياً", en: "No active tasks right now" },
  "dash.view_all": { ar: "عرض كل المهام", en: "View all tasks" },
  "dash.in_progress": { ar: "قيد التنفيذ", en: "In Progress" },
  "dash.delayed": { ar: "متأخرة", en: "Delayed" },
  "dash.draft": { ar: "قيد الإنشاء", en: "Draft" },
  "dash.to_do": { ar: "قيد الانتظار", en: "To Do" },
  "dash.in_review": { ar: "قيد المراجعة", en: "In Review" },
  "dash.done": { ar: "مكتملة", en: "Done" },
  "dash.subtitle.system": {
    ar: "حالة النظام وإدارة المستخدمين والسجلات الأمنية",
    en: "System health, user management, and audit trail",
  },
  "dash.subtitle.executive": {
    ar: "أداء المؤسسة والمؤشرات الاستراتيجية",
    en: "Institutional performance and strategic indicators",
  },
  "dash.subtitle.manager": {
    ar: "أداء الإدارة وتوازن أحمال الفريق",
    en: "Department performance and team workload balance",
  },
  "dash.subtitle.employee": {
    ar: "نظرة عامة على أدائك ومهامك اليوم",
    en: "Overview of your performance and tasks today",
  },
  // Sections
  "dash.section.users": { ar: "المستخدمون", en: "Users" },
  "dash.section.security": { ar: "حالة الأمان والدعوات", en: "Security & Invitations" },
  "dash.section.activity": { ar: "سجل النشاط الأخير", en: "Recent Audit Trail" },
  "dash.section.modules": { ar: "حجم البيانات في النظام", en: "Platform Data Volume" },
  "dash.section.dept_matrix": { ar: "أداء الإدارات المقارن", en: "Departments Performance Matrix" },
  "dash.section.projects": { ar: "حالة المشاريع والمبادرات", en: "Projects & Initiatives Status" },
  "dash.section.workforce": { ar: "تحليلات القوى العاملة", en: "Workforce Analytics" },
  "dash.section.hidden": {
    ar: "المساهمات الخفية ودعم الزملاء",
    en: "Hidden Contributions & Peer Support",
  },
  "dash.section.bottlenecks": { ar: "اختناقات حرجة في المهام", en: "Critical Task Bottlenecks" },
  "dash.section.kpis": { ar: "مؤشرات الإدارة الرئيسية", en: "Departmental KPIs" },
  "dash.section.workload": { ar: "توازن أحمال الفريق", en: "Team Workload Balance" },
  "dash.section.funnel": { ar: "قمع حالة المهام", en: "Task Status Funnel" },
  "dash.section.members": { ar: "أداء أعضاء الفريق", en: "Team Members Performance" },
  "dash.section.scorecard": { ar: "بطاقة أدائي", en: "My Performance Scorecard" },
  "dash.section.timeline": { ar: "الجدول الزمني لمهامي", en: "My Task Timeline" },
  "dash.section.focus": { ar: "أهداف التركيز والمواعيد", en: "Focus & Deadlines" },
  "dash.section.impact": { ar: "تأثيري وترتيبي", en: "My Impact & Rank" },
  "dash.section.quick": { ar: "إجراءات سريعة", en: "Quick Actions" },
  "dash.section.points": {
    ar: "لوحة التحفيز — نقاط حفظ الحق",
    en: "Motivation Board — Recognition Points",
  },
  "points.empty": {
    ar: "لا نقاط بعد — أنجز مهمة أو ساهم مع زميل لتبدأ",
    en: "No points yet — complete a task or support a colleague to start",
  },
  "points.you": { ar: "أنت", en: "you" },
  "points.this_month": { ar: "هذا الشهر", en: "This month" },
  "points.pts": { ar: "نقطة", en: "pts" },
  // Labels
  "dash.label.total_users": { ar: "إجمالي المستخدمين", en: "Total Users" },
  "dash.label.active_30d": { ar: "نشطون خلال 30 يوماً", en: "Active (30d)" },
  "dash.label.suspended": { ar: "موقوفون", en: "Suspended" },
  "dash.label.unread_notif": { ar: "إشعارات غير مقروءة", en: "Unread Notifications" },
  "dash.label.pending_invites": { ar: "دعوات معلّقة", en: "Pending Invites" },
  "dash.label.declined_invites": { ar: "دعوات مرفوضة", en: "Declined Invites" },
  "dash.label.tasks_total": { ar: "إجمالي المهام", en: "Total Tasks" },
  "dash.label.departments_total": { ar: "الإدارات", en: "Departments" },
  "dash.label.comments_total": { ar: "التعليقات", en: "Comments" },
  "dash.label.evidence_total": { ar: "أدلة وإثباتات", en: "Evidence Items" },
  "dash.label.perf_index": { ar: "مؤشر الأداء المؤسسي", en: "Institutional Performance" },
  "dash.label.productivity": { ar: "معدل الإنتاجية", en: "Productivity Rate" },
  "dash.label.headcount": { ar: "الكادر النشط", en: "Active Headcount" },
  "dash.label.active_projects": { ar: "نشطة", en: "Active" },
  "dash.label.completed_projects": { ar: "مكتملة", en: "Completed" },
  "dash.label.delayed_projects": { ar: "متأخرة", en: "Delayed" },
  "dash.label.draft_projects": { ar: "مسودات", en: "Drafts" },
  "dash.label.success_rate": { ar: "نسبة النجاح", en: "Success Rate" },
  "dash.label.on_time": { ar: "نسبة الالتزام بالموعد", en: "On-time Rate" },
  "dash.label.avg_progress": { ar: "متوسط التقدم", en: "Avg Progress" },
  "dash.label.month": { ar: "هذا الشهر", en: "This Month" },
  "dash.label.quarter": { ar: "هذا الربع", en: "This Quarter" },
  "dash.label.year": { ar: "هذا العام", en: "This Year" },
  "dash.label.next_deadline": { ar: "أقرب موعد نهائي", en: "Next deadline" },
  "dash.label.rank": { ar: "ترتيبي في الإدارة", en: "Rank in dept" },
  "dash.label.contributions": { ar: "المساهمات المسجّلة", en: "Logged Contributions" },
  "dash.label.share_pct": { ar: "نسبة المساهمة الإجمالية", en: "Overall contribution share" },
  "dash.label.support": { ar: "دعوات دعم", en: "Support invites" },
  "dash.label.no_dept": { ar: "لم يتم تعيين قسم لك بعد", en: "No department assigned yet" },
  "dash.label.days_overdue": { ar: "أيام تأخير", en: "days overdue" },
  // Workload levels
  "dash.load.over": { ar: "مُثقَل", en: "Overloaded" },
  "dash.load.balanced": { ar: "متوازن", en: "Balanced" },
  "dash.load.under": { ar: "غير مستغل", en: "Underutilized" },
  // Timeline tabs
  "dash.tl.past": { ar: "السابقة", en: "Past" },
  "dash.tl.current": { ar: "الحالية", en: "Current" },
  "dash.tl.future": { ar: "المستقبلية", en: "Upcoming" },
  // Focus
  "dash.focus.today": { ar: "اليوم", en: "Today" },
  "dash.focus.week": { ar: "هذا الأسبوع", en: "This Week" },
  "dash.focus.none": { ar: "لا توجد مهام عاجلة", en: "Nothing urgent" },
  // Quick actions
  "dash.quick.manage_users": { ar: "إدارة المستخدمين", en: "Manage Users" },
  "dash.quick.manage_depts": { ar: "إدارة الإدارات", en: "Manage Departments" },
  "dash.quick.view_reports": { ar: "عرض التقارير", en: "View Reports" },
  "dash.quick.create_task": { ar: "إنشاء مهمة", en: "Create Task" },
  "dash.quick.inbox": { ar: "صندوق الطلبات", en: "Inbox" },

  // Landing
  "landing.cta_signin": { ar: "الدخول إلى المنصة", en: "Enter Platform" },
  "landing.cta_get_started": { ar: "ابدأ الآن", en: "Get Started" },
  "landing.hero_title": { ar: "منصة إنجاز", en: "EnjazOS" },
  "landing.hero_subtitle": {
    ar: "المنصة الداخلية لإدارة المهام وتحليل الأداء — الجمعية الأهلية الصالحية بعنيزة",
    en: "Internal task management and performance analytics — Al-Salehiya National Association",
  },
  "landing.feature1_t": { ar: "إدارة مركزية", en: "Centralized Management" },
  "landing.feature1_d": {
    ar: "نظّم المهام والمشاريع عبر جميع الأقسام في مكان واحد.",
    en: "Organize tasks and projects across all departments in one place.",
  },
  "landing.feature2_t": { ar: "تحليلات احترافية", en: "Professional Analytics" },
  "landing.feature2_d": {
    ar: "مؤشرات أداء لحظية وتقارير قابلة للتصدير.",
    en: "Real-time KPIs and exportable reports.",
  },
  "landing.feature3_t": { ar: "أمان مؤسسي", en: "Enterprise Security" },
  "landing.feature3_d": {
    ar: "تحكم دقيق بالصلاحيات حسب الدور والقسم.",
    en: "Granular role and department-based access control.",
  },

  // Tasks
  "tasks.title": { ar: "المهام", en: "Tasks" },
  "tasks.subtitle": { ar: "إدارة وتتبع مهام الفريق", en: "Manage and track team tasks" },
  "tasks.new": { ar: "مهمة جديدة", en: "New Task" },
  "tasks.create": { ar: "إنشاء مهمة", en: "Create Task" },
  "tasks.edit": { ar: "تعديل المهمة", en: "Edit Task" },
  "tasks.field_title": { ar: "العنوان", en: "Title" },
  "tasks.field_description": { ar: "الوصف", en: "Description" },
  "tasks.field_status": { ar: "الحالة", en: "Status" },
  "tasks.field_priority": { ar: "الأولوية", en: "Priority" },
  "tasks.field_assignee": { ar: "المسؤول", en: "Assignee" },
  "tasks.field_department": { ar: "القسم", en: "Department" },
  "tasks.field_due": { ar: "تاريخ الاستحقاق", en: "Due date" },
  "tasks.field_progress": { ar: "نسبة الإنجاز", en: "Progress" },
  "tasks.status.draft": { ar: "قيد الإنشاء", en: "Draft" },
  "tasks.status.todo": { ar: "قيد الانتظار", en: "To do" },
  "tasks.status.in_progress": { ar: "قيد التنفيذ", en: "In progress" },
  "tasks.status.in_review": { ar: "قيد المراجعة", en: "In review" },
  "tasks.status.revision_requested": { ar: "طلب تعديل", en: "Revision requested" },
  "tasks.status.done": { ar: "مكتملة", en: "Done" },
  "tasks.status.cancelled": { ar: "ملغاة", en: "Cancelled" },
  "claim.button": { ar: "إثبات دور ومساعدة", en: "Claim contribution" },
  "claim.title": { ar: "إثبات مساهمة خفية", en: "Claim hidden contribution" },
  "claim.desc": {
    ar: "صف دورك في هذه المهمة وارفع ما يثبت مشاركتك.",
    en: "Describe your role in this task and upload proof of your work.",
  },
  "claim.role_note": { ar: "وصف الدور والمساهمة", en: "Role & contribution" },
  "claim.role_placeholder": {
    ar: "مثال: صياغة الخطة، مراجعة المستندات، تنسيق مع الجهة...",
    en: "e.g. drafted the plan, reviewed documents, coordinated with the party...",
  },
  "claim.share_pct": { ar: "نسبة المشاركة المقترحة (%)", en: "Proposed share (%)" },
  "claim.attachments": { ar: "مرفقات إثبات", en: "Proof attachments" },
  "claim.attachments_hint": {
    ar: "ارفع أي ملفات (مستندات، صور، لقطات محادثات) تدعم مطالبتك.",
    en: "Upload any files (documents, screenshots) that support your claim.",
  },
  "claim.submit": { ar: "إرسال للاعتماد", en: "Submit for approval" },
  "claim.submitted": { ar: "تم إرسال طلب إثبات المساهمة.", en: "Claim submitted for approval." },
  "claim.error_share": { ar: "أدخل نسبة بين 1 و 100.", en: "Enter a share between 1 and 100." },
  "claim.pending_badge": { ar: "قيد الاعتماد", en: "Pending approval" },
  "claim.approved_badge": { ar: "معتمدة", en: "Approved" },
  "claim.rejected_badge": { ar: "مرفوضة", en: "Rejected" },
  "claim.decision_note": { ar: "ملاحظة القرار (اختياري)", en: "Decision note (optional)" },
  "claim.approve_confirm": {
    ar: "اعتماد المطالبة وإضافة المساهمة",
    en: "Approve & add contribution",
  },
  "claim.reject_confirm": { ar: "رفض المطالبة", en: "Reject claim" },
  "claim.approved_share_pct": { ar: "نسبة معتمدة (يمكن تعديلها)", en: "Approved share (editable)" },
  "claim.review_title": { ar: "طلبات إثبات المساهمة", en: "Contribution claims" },
  "claim.review_empty": {
    ar: "لا توجد طلبات إثبات معلّقة.",
    en: "No pending contribution claims.",
  },
  "claim.attachment_count": { ar: "مرفق", en: "attachment(s)" },
  "verbal.origin_label": { ar: "منشأ المهمة", en: "Task origin" },
  "verbal.origin_platform": { ar: "منصة إنجاز (إسناد رسمي)", en: "Platform (official assignment)" },
  "verbal.origin_verbal": { ar: "بناءً على طلب شفهي من مدير", en: "Verbal request from a manager" },
  "verbal.manager": { ar: "المدير الطالب", en: "Requesting manager" },
  "verbal.pick_manager": {
    ar: "اختر المدير الذي وجّه الطلب",
    en: "Select the manager who requested",
  },
  "verbal.note": { ar: "ملاحظة (تفاصيل الطلب الشفهي)", en: "Note (verbal request details)" },
  "verbal.pending_hint": {
    ar: "المهمة ستُرسل للمدير للاعتماد قبل التفعيل.",
    en: "This task will be sent to the manager for approval before activation.",
  },
  "verbal.review_title": { ar: "طلبات اعتماد التكاليف الشفهية", en: "Verbal request activations" },
  "verbal.review_empty": {
    ar: "لا توجد طلبات شفهية بانتظار اعتمادك.",
    en: "No verbal requests awaiting your approval.",
  },
  "verbal.activate": { ar: "اعتماد وتفعيل", en: "Approve & activate" },
  "verbal.dismiss": { ar: "رفض/إهمال", en: "Dismiss" },
  "verbal.requested_by": { ar: "طلبها الموظف", en: "Submitted by employee" },
  "tasks.priority.low": { ar: "منخفضة", en: "Low" },
  "tasks.priority.medium": { ar: "متوسطة", en: "Medium" },
  "tasks.priority.high": { ar: "عالية", en: "High" },
  "tasks.priority.urgent": { ar: "عاجلة", en: "Urgent" },
  "tasks.view.list": { ar: "قائمة", en: "List" },
  "tasks.view.board": { ar: "لوحة", en: "Board" },
  "tasks.filter.status": { ar: "كل الحالات", en: "All statuses" },
  "tasks.filter.priority": { ar: "كل الأولويات", en: "All priorities" },
  "tasks.filter.assignee": { ar: "كل المسؤولين", en: "All assignees" },
  "tasks.filter.mine": { ar: "مهامي فقط", en: "My tasks only" },
  "tasks.scope.all": { ar: "مهام المؤسسة", en: "Organization" },
  "tasks.scope.direct": { ar: "مهامي المباشرة", en: "My direct tasks" },
  "tasks.scope.supporting": { ar: "أساعد فيها", en: "Supporting" },
  "tasks.scope.others": { ar: "مهام الآخرين", en: "Others' tasks" },
  "tasks.scope.direct_hint": {
    ar: "المهام الموكلة إليك أو التي أنشأتها.",
    en: "Tasks assigned to you or that you created.",
  },
  "tasks.scope.supporting_hint": {
    ar: "المهام التي قبلت المشاركة فيها.",
    en: "Tasks you accepted to collaborate on.",
  },
  "tasks.scope.others_hint": {
    ar: "مهام زملائك في نفس الإدارة.",
    en: "Tasks assigned to peers in your department.",
  },
  "tasks.scope.all_hint": {
    ar: "جميع مهام المؤسسة — يمكنك إثبات دور خفي.",
    en: "All organization tasks — claim a hidden contribution.",
  },
  "tasks.empty.title": { ar: "لا توجد مهام بعد", en: "No tasks yet" },
  "tasks.empty.desc": {
    ar: "ابدأ بإنشاء أول مهمة لفريقك.",
    en: "Start by creating the first task for your team.",
  },
  "tasks.placeholder.title": { ar: "اكتب عنوان المهمة...", en: "Enter task title..." },
  "tasks.placeholder.desc": {
    ar: "أضف وصفاً أو ملاحظات اختيارية",
    en: "Add description or notes (optional)",
  },
  "tasks.created_at": { ar: "أُنشئت", en: "Created" },
  "tasks.updated_at": { ar: "آخر تحديث", en: "Last updated" },
  "tasks.created_by": { ar: "أنشأها", en: "Created by" },
  "tasks.no_due": { ar: "بلا تاريخ", en: "No due date" },
  "tasks.overdue": { ar: "متأخرة", en: "Overdue" },
  "tasks.due_today": { ar: "اليوم", en: "Today" },
  "tasks.due_tomorrow": { ar: "غداً", en: "Tomorrow" },
  "tasks.details": { ar: "تفاصيل المهمة", en: "Task Details" },
  "tasks.comments": { ar: "التعليقات", en: "Comments" },
  "tasks.activity": { ar: "سجل النشاط", en: "Activity" },
  "tasks.comment_placeholder": { ar: "أضف تعليقاً...", en: "Add a comment..." },
  "tasks.send_comment": { ar: "إرسال", en: "Send" },
  "tasks.no_comments": { ar: "لا توجد تعليقات بعد", en: "No comments yet" },
  "tasks.confirm_delete": {
    ar: "هل أنت متأكد من حذف هذه المهمة؟",
    en: "Are you sure you want to delete this task?",
  },
  "tasks.deleted": { ar: "تم حذف المهمة", en: "Task deleted" },
  "tasks.saved": { ar: "تم حفظ المهمة", en: "Task saved" },
  "tasks.created": { ar: "تم إنشاء المهمة", en: "Task created" },

  // Subtasks
  "tasks.subtasks": { ar: "المهام الفرعية", en: "Subtasks" },
  "tasks.subtask_add": { ar: "إضافة مهمة فرعية", en: "Add subtask" },
  "tasks.subtask_title_placeholder": { ar: "عنوان المهمة الفرعية...", en: "Subtask title..." },
  "tasks.subtask_save": { ar: "إضافة", en: "Add" },
  "tasks.subtask_empty": { ar: "لا توجد مهام فرعية.", en: "No subtasks yet." },
  "tasks.subtask_added": { ar: "تمت إضافة المهمة الفرعية", en: "Subtask added" },
  "tasks.share_summary": { ar: "نسب المشاركة", en: "Contribution shares" },

  // Activity kinds
  "activity.created": { ar: "أنشأ المهمة", en: "created the task" },
  "activity.status_changed": { ar: "غيّر الحالة", en: "changed status" },
  "activity.assigned": { ar: "أعاد التعيين", en: "reassigned" },
  "activity.priority_changed": { ar: "غيّر الأولوية", en: "changed priority" },
  "activity.due_changed": { ar: "غيّر تاريخ الاستحقاق", en: "changed due date" },
  "activity.completed": { ar: "أكمل المهمة", en: "completed the task" },
  "activity.reopened": { ar: "أعاد فتح المهمة", en: "reopened the task" },
  "activity.commented": { ar: "أضاف تعليقاً", en: "added a comment" },
  "activity.contribution_logged": { ar: "سجّل مساهمة", en: "logged a contribution" },
  "activity.evidence_added": { ar: "أرفق دليلاً", en: "attached evidence" },
  "activity.approval_approved": { ar: "اعتمد المهمة", en: "approved the task" },
  "activity.approval_rejected": { ar: "رفض الاعتماد", en: "rejected the approval" },
  "activity.approval_needs_review": { ar: "طلب مراجعة", en: "requested review" },

  // Inbox + ledger nav
  "nav.inbox": { ar: "صندوق الطلبات", en: "Inbox" },
  "nav.my_contributions": { ar: "رصيد مساهماتي", en: "My Contributions" },

  // Notifications
  "notif.title": { ar: "الإشعارات", en: "Notifications" },
  "notif.empty": { ar: "لا توجد إشعارات", en: "No notifications" },
  "notif.mark_all": { ar: "تعليم الكل كمقروء", en: "Mark all as read" },
  "notif.view_all": { ar: "عرض كل الإشعارات", en: "View all" },
  "notif.unread": { ar: "غير مقروءة", en: "Unread" },
  "notif.kind.collab_invited": { ar: "دعوة للمشاركة في مهمة", en: "Collaboration invitation" },
  "notif.kind.collab_accepted": { ar: "تم قبول دعوة المشاركة", en: "Invitation accepted" },
  "notif.kind.collab_declined": { ar: "تم رفض دعوة المشاركة", en: "Invitation declined" },
  "notif.kind.task_assigned": { ar: "إسناد مهمة", en: "Task assigned" },
  "notif.kind.subtask_assigned": { ar: "إسناد مهمة فرعية", en: "Subtask assigned" },
  "notif.kind.subtask_added": { ar: "إضافة مهمة فرعية", en: "Subtask added" },
  "notif.kind.task_status_changed": { ar: "تغيير حالة مهمة", en: "Task status changed" },
  "notif.kind.comment_added": { ar: "تعليق جديد", en: "New comment" },
  "notif.kind.contribution_logged": { ar: "مساهمة جديدة", en: "New contribution" },
  "notif.kind.evidence_added": { ar: "دليل/مرفق جديد", en: "New evidence" },
  "notif.kind.approval_approved": { ar: "تم اعتماد المهمة", en: "Task approved" },
  "notif.kind.approval_rejected": { ar: "تم رفض الاعتماد", en: "Approval rejected" },
  "notif.kind.approval_needs_review": { ar: "بحاجة لمراجعة", en: "Needs review" },

  // Inbox / decline
  "inbox.full_details": { ar: "تفاصيل المهمة الكاملة", en: "Full task details" },
  "inbox.description": { ar: "الوصف", en: "Description" },
  "inbox.department": { ar: "الإدارة / القسم", en: "Department" },
  "inbox.assignee": { ar: "المسؤول الرئيسي", en: "Primary assignee" },
  "inbox.start_date": { ar: "تاريخ البدء", en: "Start date" },
  "inbox.due_date": { ar: "تاريخ الاستحقاق", en: "Due date" },
  "inbox.estimated_hours": { ar: "الساعات التقديرية", en: "Estimated hours" },
  "inbox.progress": { ar: "نسبة الإنجاز", en: "Progress" },
  "inbox.role_in_task": { ar: "دورك المقترح", en: "Your proposed role" },
  "inbox.no_description": { ar: "لا يوجد وصف", en: "No description provided" },
  "decline.title": { ar: "رفض الدعوة", en: "Decline invitation" },
  "decline.desc": {
    ar: "يرجى ذكر سبب الرفض حتى يتمكن مرسل الدعوة من معرفة المبررات.",
    en: "Please provide a reason so the inviter understands your decision.",
  },
  "decline.reason_label": { ar: "سبب الرفض / المبررات", en: "Reason / justification" },
  "decline.reason_placeholder": {
    ar: "اكتب مبررات الرفض هنا...",
    en: "Type your justification here...",
  },
  "decline.confirm": { ar: "تأكيد الرفض", en: "Confirm decline" },
  "inbox.filter.pending": { ar: "بانتظار الرد", en: "Pending" },
  "inbox.filter.accepted": { ar: "تم القبول", en: "Accepted" },
  "inbox.filter.declined": { ar: "تم الرفض", en: "Declined" },
  "inbox.filter.all": { ar: "الكل", en: "All" },
  "inbox.decline_reason": { ar: "سبب الرفض", en: "Decline reason" },
  "inbox.responded_at": { ar: "تاريخ الرد", en: "Responded" },
  "inbox.no_results": { ar: "لا توجد طلبات في هذا التصنيف.", en: "No requests in this view." },

  // Collaborators
  "collab.title": { ar: "المشاركون في التنفيذ", en: "Collaborators" },
  "collab.invite": { ar: "دعوة مشارك", en: "Invite collaborator" },
  "collab.invite_desc": {
    ar: "أرسل طلب مشاركة لزميل لمساعدتك في تنفيذ المهمة.",
    en: "Send a sharing request to help execute this task.",
  },
  "collab.role.helper": { ar: "مساعد", en: "Helper" },
  "collab.role.co_owner": { ar: "شريك تنفيذ", en: "Co-owner" },
  "collab.status.pending": { ar: "بانتظار الرد", en: "Pending" },
  "collab.status.accepted": { ar: "قبل", en: "Accepted" },
  "collab.status.declined": { ar: "رفض", en: "Declined" },
  "collab.status.revoked": { ar: "ملغاة", en: "Revoked" },
  "collab.accept": { ar: "قبول", en: "Accept" },
  "collab.decline": { ar: "رفض", en: "Decline" },
  "collab.message": { ar: "رسالة (اختياري)", en: "Message (optional)" },
  "collab.empty": { ar: "لا يوجد مشاركون بعد.", en: "No collaborators yet." },
  "collab.invited": { ar: "تم إرسال الدعوة", en: "Invitation sent" },
  "collab.responded": { ar: "تم تسجيل ردّك", en: "Response recorded" },

  // Tabs
  "tabs.details": { ar: "التفاصيل", en: "Details" },
  "tabs.contributions": { ar: "المساهمات", en: "Contributions" },
  "tabs.evidence": { ar: "الأدلة", en: "Evidence" },
  "tabs.approval": { ar: "الاعتماد", en: "Approval" },

  // Contributions
  "contrib.title": { ar: "سجل المساهمات", en: "Evidence Log" },
  "contrib.log_new": { ar: "تسجيل مساهمة", en: "Log Contribution" },
  "contrib.log_desc": {
    ar: "وثّق مساهمتك في هذه المهمة وارفق الأدلة الرقمية.",
    en: "Document your contribution and attach digital evidence.",
  },
  "contrib.note": { ar: "وصف المساهمة", en: "Contribution note" },
  "contrib.note_ph": {
    ar: "مثال: بناءً على طلب أ. محمد قمت بإعداد التقرير المرفق...",
    en: "Example: At Mr. Mohamed's request I prepared the attached report...",
  },
  "contrib.hours": { ar: "ساعات العمل", en: "Hours spent" },
  "contrib.started_at": { ar: "وقت البدء", en: "Started at" },
  "contrib.ended_at": { ar: "وقت الانتهاء", en: "Ended at" },
  "contrib.evidence_files": { ar: "الأدلة (ملفات/صور)", en: "Evidence (files/images)" },
  "contrib.external_links": {
    ar: "روابط خارجية (سطر لكل رابط)",
    en: "External links (one per line)",
  },
  "contrib.submit": { ar: "تسجيل وحفظ", en: "Save Contribution" },
  "contrib.saved": { ar: "تم تسجيل مساهمتك", en: "Contribution recorded" },
  "contrib.empty": { ar: "لم تُسجَّل مساهمات بعد.", en: "No contributions logged yet." },
  "contrib.immutable_notice": {
    ar: "ملاحظة: المساهمات والأدلة لا يمكن تعديلها بعد الحفظ — لضمان الموثوقية.",
    en: "Note: contributions and evidence are immutable after saving — for trust.",
  },
  "contrib.by": { ar: "بواسطة", en: "By" },
  "contrib.hours_label": { ar: "ساعات", en: "hours" },
  "contrib.kind.self_logged": { ar: "مساهمة ذاتية", en: "Self-logged" },
  "contrib.kind.requested": { ar: "بناءً على طلب", en: "Requested" },
  "contrib.kind.assigned": { ar: "ضمن التكليف", en: "Assigned" },

  // Evidence
  "evidence.title": { ar: "الأدلة الرقمية", en: "Digital Evidence" },
  "evidence.empty": { ar: "لا توجد أدلة مرفوعة بعد.", en: "No evidence uploaded yet." },
  "evidence.uploaded_at": { ar: "رُفع في", en: "Uploaded" },
  "evidence.hash": { ar: "بصمة الملف", en: "File hash" },
  "evidence.download": { ar: "تحميل", en: "Download" },
  "evidence.open_link": { ar: "فتح الرابط", en: "Open link" },

  // Approval
  "approval.title": {
    ar: "اعتماد المهمة وتوزيع نسب الإنجاز",
    en: "Task Approval & Contribution Distribution",
  },
  "approval.contributors": { ar: "المساهمون", en: "Contributors" },
  "approval.suggested": { ar: "نسب مقترحة آلياً", en: "Auto-suggested split" },
  "approval.percentage": { ar: "النسبة %", en: "Percent %" },
  "approval.total": { ar: "المجموع", en: "Total" },
  "approval.notes": { ar: "ملاحظات الاعتماد", en: "Approval notes" },
  "approval.approve": { ar: "اعتماد نهائي", en: "Approve" },
  "approval.needs_review": { ar: "يحتاج مراجعة", en: "Needs review" },
  "approval.reject": { ar: "رفض", en: "Reject" },
  "approval.approved_msg": {
    ar: "تم اعتماد المهمة وقفل المساهمات.",
    en: "Task approved and contributions locked.",
  },
  "approval.locked": { ar: "هذه المهمة معتمدة ومقفلة.", en: "This task is approved and locked." },
  "approval.must_total": {
    ar: "يجب أن يكون مجموع النسب 100%.",
    en: "Percentages must total 100%.",
  },
  "approval.only_managers": {
    ar: "الاعتماد متاح للمدير المباشر أو الإدارة فقط.",
    en: "Approval is restricted to managers/admins.",
  },
  "approval.no_contributors": {
    ar: "لا توجد مساهمات لتوزيعها.",
    en: "No contributors to distribute.",
  },

  // Rights alert
  "rights.alert_title": { ar: "تنبيه — حفظ الحق", en: "Rights Notice" },
  "rights.alert_body": {
    ar: "تم تسجيل مساهمات من موظفين غير المكلَّف الرسمي. يرجى مراجعة الأدلة وتوزيع النسب قبل الاعتماد.",
    en: "Contributions were logged by employees other than the official assignee. Review the evidence and distribute percentages before approving.",
  },

  // Inbox
  "inbox.title": { ar: "صندوق الطلبات", en: "Inbox" },
  "inbox.subtitle": {
    ar: "طلبات المشاركة في المهام بانتظار ردّك.",
    en: "Pending collaboration requests awaiting your response.",
  },
  "inbox.empty": { ar: "لا توجد طلبات معلّقة.", en: "No pending requests." },
  "inbox.invited_by": { ar: "من", en: "From" },

  // Ledger
  "ledger.title": { ar: "رصيد مساهماتي", en: "My Contribution Ledger" },
  "ledger.subtitle": {
    ar: "كل مساهماتك — الرسمية والخفية — موثّقة ومحفوظة لتقييمك.",
    en: "Every contribution you've made — official and hidden — preserved for your review.",
  },
  "ledger.year": { ar: "السنة", en: "Year" },
  "ledger.tasks_owned": { ar: "مهام باسمي", en: "Owned tasks" },
  "ledger.tasks_owned_done": { ar: "مكتملة", en: "Completed" },
  "ledger.tasks_contributed": { ar: "مهام ساهمت بها", en: "Contributed tasks" },
  "ledger.total_hours": { ar: "إجمالي الساعات", en: "Total hours" },
  "ledger.hidden": { ar: "مساهمات خفيّة", en: "Hidden contributions" },
  "ledger.hidden_desc": {
    ar: "مهام أنجزت فيها عملاً دون أن يكون اسمك المكلَّف الرسمي.",
    en: "Tasks you worked on without being the official assignee.",
  },
  "ledger.score": { ar: "النقاط الإجمالية", en: "Overall score" },

  // Reports
  "reports.title": { ar: "التقارير", en: "Reports" },
  "reports.subtitle": {
    ar: "تقارير مؤسسية وإدارية وفردية مع تصدير احترافي",
    en: "Institutional, departmental, and individual reports with professional export",
  },
  "reports.tab.institutional": { ar: "مؤسسي", en: "Institutional" },
  "reports.tab.department": { ar: "إدارة", en: "Department" },
  "reports.tab.employee": { ar: "موظف", en: "Employee" },
  "reports.filter.from": { ar: "من", en: "From" },
  "reports.filter.to": { ar: "إلى", en: "To" },
  "reports.filter.department": { ar: "الإدارة", en: "Department" },
  "reports.filter.employee": { ar: "الموظف", en: "Employee" },
  "reports.filter.status": { ar: "الحالة", en: "Status" },
  "reports.filter.apply": { ar: "تطبيق", en: "Apply" },
  "reports.filter.reset": { ar: "إعادة ضبط", en: "Reset" },
  "reports.export.pdf": { ar: "تصدير PDF", en: "Export PDF" },
  "reports.export.xlsx": { ar: "تصدير Excel", en: "Export Excel" },
  "reports.export.preparing": { ar: "جارٍ التحضير...", en: "Preparing..." },
  "reports.kpi.total": { ar: "إجمالي المهام", en: "Total tasks" },
  "reports.kpi.done": { ar: "مكتملة", en: "Completed" },
  "reports.kpi.in_progress": { ar: "قيد التنفيذ", en: "In progress" },
  "reports.kpi.overdue": { ar: "متأخرة", en: "Overdue" },
  "reports.kpi.completion": { ar: "نسبة الإنجاز", en: "Completion rate" },
  "reports.kpi.on_time": { ar: "الالتزام بالموعد", en: "On-time rate" },
  "reports.kpi.cycle": { ar: "متوسط زمن الإنجاز (يوم)", en: "Avg cycle (days)" },
  "reports.section.depts": { ar: "أداء الإدارات", en: "Departments Performance" },
  "reports.section.contributors": { ar: "أفضل المساهمين", en: "Top Contributors" },
  "reports.section.funnel": { ar: "توزيع حالات المهام", en: "Status Distribution" },
  "reports.section.timeline": { ar: "النشاط الزمني", en: "Activity Timeline" },
  "reports.section.leaderboard": { ar: "أداء الموظفين", en: "Employee Leaderboard" },
  "reports.section.bottlenecks": { ar: "اختناقات حرجة", en: "Critical Bottlenecks" },
  "reports.section.collab": { ar: "مؤشرات التعاون", en: "Collaboration Metrics" },
  "reports.section.productivity": { ar: "الإنتاجية الشهرية", en: "Monthly Productivity" },
  "reports.section.tasks": { ar: "قائمة المهام", en: "Task List" },
  "reports.section.quality": { ar: "الجودة والدعم", en: "Quality & Support" },
  "reports.col.department": { ar: "الإدارة", en: "Department" },
  "reports.col.employee": { ar: "الموظف", en: "Employee" },
  "reports.col.total": { ar: "إجمالي", en: "Total" },
  "reports.col.done": { ar: "مكتملة", en: "Done" },
  "reports.col.in_progress": { ar: "قيد التنفيذ", en: "In progress" },
  "reports.col.overdue": { ar: "متأخرة", en: "Overdue" },
  "reports.col.completion_pct": { ar: "نسبة الإنجاز", en: "Completion %" },
  "reports.col.avg_progress": { ar: "متوسط التقدم", en: "Avg progress %" },
  "reports.col.contributions": { ar: "المساهمات", en: "Contributions" },
  "reports.col.approvals": { ar: "الاعتمادات", en: "Approvals" },
  "reports.col.title": { ar: "العنوان", en: "Title" },
  "reports.col.status": { ar: "الحالة", en: "Status" },
  "reports.col.priority": { ar: "الأولوية", en: "Priority" },
  "reports.col.due": { ar: "موعد الاستحقاق", en: "Due" },
  "reports.col.completed_at": { ar: "أُنجزت في", en: "Completed at" },
  "reports.col.on_time": { ar: "في الوقت", en: "On time" },
  "reports.col.days_open": { ar: "أيام مفتوحة", en: "Days open" },
  "reports.col.owner": { ar: "المسؤول", en: "Owner" },
  "reports.col.month": { ar: "الشهر", en: "Month" },
  "reports.col.created": { ar: "منشأة", en: "Created" },
  "reports.col.share_pct": { ar: "حصة المساهمة", en: "Contribution share %" },
  "reports.empty.no_employee": {
    ar: "اختر موظفاً لعرض التقرير",
    en: "Select an employee to view the report",
  },
  "reports.empty.no_dept": { ar: "لم يتم تعيين قسم", en: "No department assigned" },
  "reports.forbidden": { ar: "غير مخوّل لهذا التقرير", en: "You don't have access to this report" },
  "reports.collab.sent": { ar: "دعوات مُرسلة", en: "Invites sent" },
  "reports.collab.received": { ar: "دعوات مستلمة", en: "Invites received" },
  "reports.collab.accepted": { ar: "مقبولة", en: "Accepted" },
  "reports.collab.declined": { ar: "مرفوضة", en: "Declined" },
  "reports.quality.approved": { ar: "اعتمادات قُبلت", en: "Approved" },
  "reports.quality.rejected": { ar: "اعتمادات رُفضت", en: "Rejected" },
  "reports.quality.needs_review": { ar: "بحاجة لمراجعة", en: "Needs review" },
  "reports.quality.collab_tasks": { ar: "مهام بصفة مساعد", en: "Collaborator tasks" },

  // Team
  "team.title": { ar: "الفريق", en: "Team" },
  "team.subtitle_admin": {
    ar: "جميع موظفي الجمعية وأحمالهم الحالية",
    en: "All association members and their current workload",
  },
  "team.subtitle_dept": {
    ar: "زملاؤك في الإدارة وأحمالهم الحالية",
    en: "Your department teammates and their current workload",
  },
  "team.search_ph": { ar: "ابحث باسم الموظف...", en: "Search by name..." },
  "team.filter.dept": { ar: "كل الإدارات", en: "All departments" },
  "team.col.member": { ar: "الموظف", en: "Member" },
  "team.col.department": { ar: "الإدارة", en: "Department" },
  "team.col.active": { ar: "مهام نشطة", en: "Active tasks" },
  "team.col.in_progress": { ar: "قيد التنفيذ", en: "In progress" },
  "team.col.overdue": { ar: "متأخرة", en: "Overdue" },
  "team.empty": { ar: "لا يوجد أعضاء لعرضهم.", en: "No members to display." },
  "team.no_dept": { ar: "—", en: "—" },
  "team.select_hint": {
    ar: "اختر عضوًا أو أكثر لإنشاء مهمة مشتركة",
    en: "Select members to create a joint task",
  },
  "team.selected": { ar: "محدد", en: "selected" },
  "team.create_joint": { ar: "إنشاء مهمة مشتركة", en: "Create joint task" },
  "team.clear_selection": { ar: "إلغاء التحديد", en: "Clear" },
  "team.network.title": { ar: "غرف العمل المشتركة", en: "Shared task rooms" },
  "team.network.subtitle": {
    ar: "رؤية بصرية للمهام التي يعمل عليها المسؤول والمساهمون معاً",
    en: "Visual map of tasks where owners and contributors work together",
  },
  "team.network.empty": {
    ar: "لا توجد غرف عمل مشتركة مطابقة للمرشحات الحالية.",
    en: "No shared workspaces match the current filters.",
  },
  "team.tab.members": { ar: "أعضاء الفريق", en: "Team members" },
  "team.tab.workspaces": { ar: "غرف العمل المشتركة", en: "Shared workspaces" },
  "team.ws.filter_task": { ar: "تصفية حسب المهمة", en: "Filter by task" },
  "team.ws.filter_dept": { ar: "تصفية حسب الإدارة", en: "Filter by department" },
  "team.ws.all_tasks": { ar: "كل المهام", en: "All tasks" },
  "team.ws.all_depts": { ar: "كل الإدارات", en: "All departments" },

  // Joint task dialog
  "joint.title": { ar: "مهمة مشتركة جديدة", en: "New joint task" },
  "joint.desc": {
    ar: "أنشئ مهمة يشترك في تنفيذها عدد من أعضاء الفريق، مع إمكانية الاستعانة بزملاء من إدارات أخرى لفترة محددة.",
    en: "Create a task executed jointly by several members, with the option to add helpers from other departments for a fixed period.",
  },
  "joint.section.core": { ar: "تفاصيل المهمة", en: "Task details" },
  "joint.section.members": { ar: "أعضاء الفريق المختارون", en: "Selected team members" },
  "joint.section.external": {
    ar: "الاستعانة بزملاء من إدارات أخرى",
    en: "Add helpers from other departments",
  },
  "joint.external_ph": {
    ar: "أضف موظفاً من خارج الإدارة...",
    en: "Add an employee from another department...",
  },
  "joint.primary_owner": { ar: "المسؤول الرئيسي", en: "Primary owner" },
  "joint.role.helper": { ar: "مساعد (مؤقت)", en: "Helper (temporary)" },
  "joint.role.co_owner": { ar: "شريك تنفيذ", en: "Co-owner" },
  "joint.create": { ar: "إنشاء المهمة وإرسال الدعوات", en: "Create & invite" },
  "joint.creating": { ar: "جارٍ الإنشاء...", en: "Creating..." },
  "joint.created": {
    ar: "تم إنشاء المهمة وإرسال دعوات المشاركة.",
    en: "Joint task created and invitations sent.",
  },
  "joint.need_members": { ar: "اختر عضواً واحداً على الأقل.", en: "Select at least one member." },
  "joint.remove": { ar: "إزالة", en: "Remove" },
} satisfies Dict;

export type DictKey = keyof typeof dict;

interface I18nCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: DictKey) => string;
  dir: "rtl" | "ltr";
}

const Ctx = createContext<I18nCtx | null>(null);

const STORAGE_KEY = "enjaz.lang";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    if (typeof window === "undefined") return "ar";
    return (window.localStorage.getItem(STORAGE_KEY) as Lang) ?? "ar";
  });

  const setLang = (l: Lang) => {
    setLangState(l);
    if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, l);
  };

  const dir = lang === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const value = useMemo<I18nCtx>(
    () => ({
      lang,
      setLang,
      dir,
      t: (k) => dict[k]?.[lang] ?? String(k),
    }),
    [lang, dir],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}

export function formatNumber(n: number, lang: Lang) {
  return new Intl.NumberFormat(lang === "ar" ? "ar-SA" : "en-US").format(n);
}

export function formatDate(d: Date | string, lang: Lang) {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA" : "en-US", {
    dateStyle: "medium",
  }).format(date);
}

export function formatDateTime(d: Date | string, lang: Lang) {
  const date = typeof d === "string" ? new Date(d) : d;
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function relativeTime(d: Date | string, lang: Lang) {
  const date = typeof d === "string" ? new Date(d) : d;
  const diff = (date.getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(lang === "ar" ? "ar-SA" : "en-US", { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 2592000) return rtf.format(Math.round(diff / 86400), "day");
  if (abs < 31536000) return rtf.format(Math.round(diff / 2592000), "month");
  return rtf.format(Math.round(diff / 31536000), "year");
}
