export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      departments: {
        Row: {
          created_at: string;
          description_ar: string | null;
          description_en: string | null;
          id: string;
          name_ar: string;
          name_en: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description_ar?: string | null;
          description_en?: string | null;
          id?: string;
          name_ar: string;
          name_en: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description_ar?: string | null;
          description_en?: string | null;
          id?: string;
          name_ar?: string;
          name_en?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          actor_id: string | null;
          body: string | null;
          created_at: string;
          entity_id: string | null;
          id: string;
          kind: string;
          read_at: string | null;
          task_id: string | null;
          title: string;
          url: string | null;
          user_id: string;
        };
        Insert: {
          actor_id?: string | null;
          body?: string | null;
          created_at?: string;
          entity_id?: string | null;
          id?: string;
          kind: string;
          read_at?: string | null;
          task_id?: string | null;
          title: string;
          url?: string | null;
          user_id: string;
        };
        Update: {
          actor_id?: string | null;
          body?: string | null;
          created_at?: string;
          entity_id?: string | null;
          id?: string;
          kind?: string;
          read_at?: string | null;
          task_id?: string | null;
          title?: string;
          url?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_actor_profile_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          department_id: string | null;
          email: string;
          full_name_ar: string | null;
          full_name_en: string | null;
          id: string;
          job_title_ar: string | null;
          job_title_en: string | null;
          phone: string | null;
          preferred_language: string;
          status: Database["public"]["Enums"]["user_status"];
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          department_id?: string | null;
          email: string;
          full_name_ar?: string | null;
          full_name_en?: string | null;
          id: string;
          job_title_ar?: string | null;
          job_title_en?: string | null;
          phone?: string | null;
          preferred_language?: string;
          status?: Database["public"]["Enums"]["user_status"];
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          department_id?: string | null;
          email?: string;
          full_name_ar?: string | null;
          full_name_en?: string | null;
          id?: string;
          job_title_ar?: string | null;
          job_title_en?: string | null;
          phone?: string | null;
          preferred_language?: string;
          status?: Database["public"]["Enums"]["user_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey";
            columns: ["department_id"];
            isOneToOne: false;
            referencedRelation: "departments";
            referencedColumns: ["id"];
          },
        ];
      };
      task_activity: {
        Row: {
          actor_id: string | null;
          created_at: string;
          from_value: string | null;
          id: string;
          kind: Database["public"]["Enums"]["task_activity_kind"];
          task_id: string;
          to_value: string | null;
        };
        Insert: {
          actor_id?: string | null;
          created_at?: string;
          from_value?: string | null;
          id?: string;
          kind: Database["public"]["Enums"]["task_activity_kind"];
          task_id: string;
          to_value?: string | null;
        };
        Update: {
          actor_id?: string | null;
          created_at?: string;
          from_value?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["task_activity_kind"];
          task_id?: string;
          to_value?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "task_activity_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_activity_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      task_approvals: {
        Row: {
          approver_id: string;
          decided_at: string;
          decision: Database["public"]["Enums"]["approval_decision"];
          final_contributions: Json;
          id: string;
          notes: string | null;
          task_id: string;
        };
        Insert: {
          approver_id: string;
          decided_at?: string;
          decision: Database["public"]["Enums"]["approval_decision"];
          final_contributions?: Json;
          id?: string;
          notes?: string | null;
          task_id: string;
        };
        Update: {
          approver_id?: string;
          decided_at?: string;
          decision?: Database["public"]["Enums"]["approval_decision"];
          final_contributions?: Json;
          id?: string;
          notes?: string | null;
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_approvals_approver_id_fkey";
            columns: ["approver_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_approvals_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      task_collaborators: {
        Row: {
          contribution_pct: number | null;
          created_at: string;
          decline_reason: string | null;
          id: string;
          invited_at: string;
          invited_by: string | null;
          message: string | null;
          responded_at: string | null;
          role: Database["public"]["Enums"]["collaborator_role"];
          status: Database["public"]["Enums"]["collaborator_status"];
          task_id: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          contribution_pct?: number | null;
          created_at?: string;
          decline_reason?: string | null;
          id?: string;
          invited_at?: string;
          invited_by?: string | null;
          message?: string | null;
          responded_at?: string | null;
          role?: Database["public"]["Enums"]["collaborator_role"];
          status?: Database["public"]["Enums"]["collaborator_status"];
          task_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          contribution_pct?: number | null;
          created_at?: string;
          decline_reason?: string | null;
          id?: string;
          invited_at?: string;
          invited_by?: string | null;
          message?: string | null;
          responded_at?: string | null;
          role?: Database["public"]["Enums"]["collaborator_role"];
          status?: Database["public"]["Enums"]["collaborator_status"];
          task_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_collaborators_invited_by_fkey";
            columns: ["invited_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_collaborators_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_collaborators_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      task_comments: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          task_id: string;
          updated_at: string;
        };
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
          task_id: string;
          updated_at?: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          task_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_comments_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      task_contribution_claims: {
        Row: {
          approved_share_pct: number | null;
          attachment_urls: string[];
          claimant_id: string;
          created_at: string;
          decision_note: string | null;
          id: string;
          proposed_share_pct: number;
          reviewed_at: string | null;
          reviewer_id: string | null;
          role_note: string;
          status: string;
          task_id: string;
          updated_at: string;
        };
        Insert: {
          approved_share_pct?: number | null;
          attachment_urls?: string[];
          claimant_id: string;
          created_at?: string;
          decision_note?: string | null;
          id?: string;
          proposed_share_pct: number;
          reviewed_at?: string | null;
          reviewer_id?: string | null;
          role_note: string;
          status?: string;
          task_id: string;
          updated_at?: string;
        };
        Update: {
          approved_share_pct?: number | null;
          attachment_urls?: string[];
          claimant_id?: string;
          created_at?: string;
          decision_note?: string | null;
          id?: string;
          proposed_share_pct?: number;
          reviewed_at?: string | null;
          reviewer_id?: string | null;
          role_note?: string;
          status?: string;
          task_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_contribution_claims_claimant_id_fkey";
            columns: ["claimant_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_contribution_claims_reviewer_id_fkey";
            columns: ["reviewer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_contribution_claims_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      task_contributions: {
        Row: {
          completed_at: string | null;
          contributor_id: string;
          created_at: string;
          ended_at: string | null;
          hours_spent: number | null;
          id: string;
          kind: Database["public"]["Enums"]["contribution_kind"];
          note: string;
          started_at: string | null;
          status: Database["public"]["Enums"]["contribution_status"];
          submitted: boolean;
          task_id: string;
        };
        Insert: {
          completed_at?: string | null;
          contributor_id: string;
          created_at?: string;
          ended_at?: string | null;
          hours_spent?: number | null;
          id?: string;
          kind?: Database["public"]["Enums"]["contribution_kind"];
          note: string;
          started_at?: string | null;
          status?: Database["public"]["Enums"]["contribution_status"];
          submitted?: boolean;
          task_id: string;
        };
        Update: {
          completed_at?: string | null;
          contributor_id?: string;
          created_at?: string;
          ended_at?: string | null;
          hours_spent?: number | null;
          id?: string;
          kind?: Database["public"]["Enums"]["contribution_kind"];
          note?: string;
          started_at?: string | null;
          status?: Database["public"]["Enums"]["contribution_status"];
          submitted?: boolean;
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_contributions_contributor_id_fkey";
            columns: ["contributor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_contributions_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      task_disputes: {
        Row: {
          against_user: string | null;
          created_at: string;
          evidence_refs: Json;
          id: string;
          raised_by: string;
          reason: string;
          resolution_notes: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          status: Database["public"]["Enums"]["dispute_status"];
          task_id: string;
        };
        Insert: {
          against_user?: string | null;
          created_at?: string;
          evidence_refs?: Json;
          id?: string;
          raised_by: string;
          reason: string;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: Database["public"]["Enums"]["dispute_status"];
          task_id: string;
        };
        Update: {
          against_user?: string | null;
          created_at?: string;
          evidence_refs?: Json;
          id?: string;
          raised_by?: string;
          reason?: string;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: Database["public"]["Enums"]["dispute_status"];
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_disputes_against_user_fkey";
            columns: ["against_user"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_disputes_raised_by_fkey";
            columns: ["raised_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_disputes_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_disputes_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      task_evidence: {
        Row: {
          caption: string | null;
          contribution_id: string | null;
          external_url: string | null;
          file_name: string | null;
          file_path: string | null;
          id: string;
          kind: Database["public"]["Enums"]["evidence_kind"];
          mime_type: string | null;
          sha256: string | null;
          size_bytes: number | null;
          task_id: string;
          uploaded_at: string;
          uploaded_by: string;
        };
        Insert: {
          caption?: string | null;
          contribution_id?: string | null;
          external_url?: string | null;
          file_name?: string | null;
          file_path?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["evidence_kind"];
          mime_type?: string | null;
          sha256?: string | null;
          size_bytes?: number | null;
          task_id: string;
          uploaded_at?: string;
          uploaded_by: string;
        };
        Update: {
          caption?: string | null;
          contribution_id?: string | null;
          external_url?: string | null;
          file_name?: string | null;
          file_path?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["evidence_kind"];
          mime_type?: string | null;
          sha256?: string | null;
          size_bytes?: number | null;
          task_id?: string;
          uploaded_at?: string;
          uploaded_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_evidence_contribution_id_fkey";
            columns: ["contribution_id"];
            isOneToOne: false;
            referencedRelation: "task_contributions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_evidence_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_evidence_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          assignee_id: string | null;
          completed_at: string | null;
          created_at: string;
          created_by: string;
          department_id: string | null;
          description: string | null;
          due_date: string | null;
          id: string;
          locked_at: string | null;
          origin: Database["public"]["Enums"]["task_origin"];
          parent_task_id: string | null;
          priority: Database["public"]["Enums"]["task_priority"];
          progress: number;
          requires_approval: boolean;
          status: Database["public"]["Enums"]["task_status"];
          title: string;
          updated_at: string;
          verbal_activated_at: string | null;
          verbal_activation: Database["public"]["Enums"]["verbal_activation_status"] | null;
          verbal_manager_id: string | null;
          verbal_note: string | null;
        };
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          assignee_id?: string | null;
          completed_at?: string | null;
          created_at?: string;
          created_by: string;
          department_id?: string | null;
          description?: string | null;
          due_date?: string | null;
          id?: string;
          locked_at?: string | null;
          origin?: Database["public"]["Enums"]["task_origin"];
          parent_task_id?: string | null;
          priority?: Database["public"]["Enums"]["task_priority"];
          progress?: number;
          requires_approval?: boolean;
          status?: Database["public"]["Enums"]["task_status"];
          title: string;
          updated_at?: string;
          verbal_activated_at?: string | null;
          verbal_activation?: Database["public"]["Enums"]["verbal_activation_status"] | null;
          verbal_manager_id?: string | null;
          verbal_note?: string | null;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          assignee_id?: string | null;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string;
          department_id?: string | null;
          description?: string | null;
          due_date?: string | null;
          id?: string;
          locked_at?: string | null;
          origin?: Database["public"]["Enums"]["task_origin"];
          parent_task_id?: string | null;
          priority?: Database["public"]["Enums"]["task_priority"];
          progress?: number;
          requires_approval?: boolean;
          status?: Database["public"]["Enums"]["task_status"];
          title?: string;
          updated_at?: string;
          verbal_activated_at?: string | null;
          verbal_activation?: Database["public"]["Enums"]["verbal_activation_status"] | null;
          verbal_manager_id?: string | null;
          verbal_note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_assignee_id_fkey";
            columns: ["assignee_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_department_id_fkey";
            columns: ["department_id"];
            isOneToOne: false;
            referencedRelation: "departments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_parent_task_id_fkey";
            columns: ["parent_task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_verbal_manager_id_fkey";
            columns: ["verbal_manager_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          granted_by: string | null;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          granted_by?: string | null;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          granted_by?: string | null;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      contribution_ledger: {
        Row: {
          hidden_contributions: number | null;
          score: number | null;
          tasks_contributed: number | null;
          tasks_owned: number | null;
          tasks_owned_done: number | null;
          total_hours: number | null;
          user_id: string | null;
          year: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      can_see_task: {
        Args: { _task_id: string; _user_id: string };
        Returns: boolean;
      };
      get_points_leaderboard: {
        Args: { _department_id?: string | null; _limit?: number };
        Returns: {
          user_id: string;
          full_name_ar: string | null;
          full_name_en: string | null;
          avatar_url: string | null;
          department_id: string | null;
          total_points: number;
          month_points: number;
        }[];
      };
      create_notification: {
        Args: {
          _actor_id: string;
          _body: string;
          _entity_id: string;
          _kind: string;
          _task_id: string;
          _title: string;
          _url: string;
          _user_id: string;
        };
        Returns: undefined;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_admin: { Args: { _user_id: string }; Returns: boolean };
      is_dept_manager: {
        Args: { _dept_id: string; _user_id: string };
        Returns: boolean;
      };
      recalc_task_progress: { Args: { _task_id: string }; Returns: undefined };
    };
    Enums: {
      app_role: "super_admin" | "admin" | "manager" | "employee";
      approval_decision: "approved" | "rejected" | "needs_review";
      collaborator_role: "helper" | "co_owner";
      collaborator_status: "pending" | "accepted" | "declined" | "revoked";
      contribution_kind: "self_logged" | "requested" | "assigned";
      contribution_status: "claimed" | "acknowledged" | "disputed" | "approved";
      dispute_status: "open" | "resolved" | "dismissed";
      evidence_kind: "file" | "image" | "screenshot" | "chat" | "report" | "link";
      task_activity_kind:
        | "created"
        | "status_changed"
        | "assigned"
        | "priority_changed"
        | "due_changed"
        | "completed"
        | "reopened"
        | "commented"
        | "contribution_logged"
        | "evidence_added"
        | "approval_approved"
        | "approval_rejected"
        | "approval_needs_review"
        | "revision_requested"
        | "claim_submitted"
        | "claim_approved"
        | "claim_rejected"
        | "verbal_submitted"
        | "verbal_activated"
        | "verbal_dismissed";
      task_origin: "platform" | "verbal_request";
      task_priority: "low" | "medium" | "high" | "urgent";
      task_status:
        | "draft"
        | "todo"
        | "in_progress"
        | "in_review"
        | "done"
        | "cancelled"
        | "revision_requested";
      user_status: "active" | "inactive" | "suspended";
      verbal_activation_status: "pending" | "approved" | "dismissed";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["super_admin", "admin", "manager", "employee"],
      approval_decision: ["approved", "rejected", "needs_review"],
      collaborator_role: ["helper", "co_owner"],
      collaborator_status: ["pending", "accepted", "declined", "revoked"],
      contribution_kind: ["self_logged", "requested", "assigned"],
      contribution_status: ["claimed", "acknowledged", "disputed", "approved"],
      dispute_status: ["open", "resolved", "dismissed"],
      evidence_kind: ["file", "image", "screenshot", "chat", "report", "link"],
      task_activity_kind: [
        "created",
        "status_changed",
        "assigned",
        "priority_changed",
        "due_changed",
        "completed",
        "reopened",
        "commented",
        "contribution_logged",
        "evidence_added",
        "approval_approved",
        "approval_rejected",
        "approval_needs_review",
        "revision_requested",
        "claim_submitted",
        "claim_approved",
        "claim_rejected",
        "verbal_submitted",
        "verbal_activated",
        "verbal_dismissed",
      ],
      task_origin: ["platform", "verbal_request"],
      task_priority: ["low", "medium", "high", "urgent"],
      task_status: [
        "draft",
        "todo",
        "in_progress",
        "in_review",
        "done",
        "cancelled",
        "revision_requested",
      ],
      user_status: ["active", "inactive", "suspended"],
      verbal_activation_status: ["pending", "approved", "dismissed"],
    },
  },
} as const;
