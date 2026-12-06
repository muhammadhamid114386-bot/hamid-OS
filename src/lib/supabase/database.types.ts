// Generated from the actual migration catalogue by scripts/generate-database-types.mjs.
// Hosted verification/regeneration: npx supabase gen types --remote=sdpzblhoweupdcnopzrk --schema public
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];
export type Database = {
  public: {
    Tables: {
      activity_events: {
        Row: {
          id: string;
          workspace_id: string;
          actor_id: string;
          entity_type: string;
          entity_id: string | null;
          action: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          actor_id: string;
          entity_type: string;
          entity_id?: string | null;
          action: string;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          actor_id?: string;
          entity_type?: string;
          entity_id?: string | null;
          action?: string;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_events_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_events_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_plan_blocks: {
        Row: {
          id: string;
          workspace_id: string;
          plan_id: string;
          task_id: string | null;
          kind: string;
          title: string;
          starts_at: string;
          ends_at: string;
          locked: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          plan_id: string;
          task_id?: string | null;
          kind: string;
          title: string;
          starts_at: string;
          ends_at: string;
          locked?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          plan_id?: string;
          task_id?: string | null;
          kind?: string;
          title?: string;
          starts_at?: string;
          ends_at?: string;
          locked?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "daily_plan_blocks_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "daily_plan_blocks_plan_id_workspace_id_fkey";
            columns: ["plan_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "daily_plans";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "daily_plan_blocks_task_id_workspace_id_fkey";
            columns: ["task_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      daily_plans: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          plan_date: string;
          timezone: string;
          revision: number;
          capacity: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          user_id: string;
          plan_date: string;
          timezone: string;
          revision?: number;
          capacity: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          user_id?: string;
          plan_date?: string;
          timezone?: string;
          revision?: number;
          capacity?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "daily_plans_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "daily_plans_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      focus_segments: {
        Row: {
          id: string;
          workspace_id: string;
          session_id: string;
          started_at: string;
          ended_at: string;
          duration_seconds: number;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          session_id: string;
          started_at: string;
          ended_at: string;
          duration_seconds: number;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          session_id?: string;
          started_at?: string;
          ended_at?: string;
          duration_seconds?: number;
        };
        Relationships: [
          {
            foreignKeyName: "focus_segments_session_id_workspace_id_fkey";
            columns: ["session_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "focus_sessions";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "focus_segments_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      focus_sessions: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          task_id: string | null;
          status: string;
          started_at: string;
          ended_at: string | null;
          running_since: string | null;
          lease_until: string | null;
          planned_seconds: number;
          duration_seconds: number;
          source: string;
          recorded_date: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          user_id: string;
          task_id?: string | null;
          status?: string;
          started_at?: string;
          ended_at?: string | null;
          running_since?: string | null;
          lease_until?: string | null;
          planned_seconds?: number;
          duration_seconds?: number;
          source?: string;
          recorded_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          user_id?: string;
          task_id?: string | null;
          status?: string;
          started_at?: string;
          ended_at?: string | null;
          running_since?: string | null;
          lease_until?: string | null;
          planned_seconds?: number;
          duration_seconds?: number;
          source?: string;
          recorded_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "focus_sessions_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "focus_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "focus_sessions_task_id_workspace_id_fkey";
            columns: ["task_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      goals: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          title: string;
          description: string;
          category: string;
          current_value: number;
          target_value: number;
          unit: string;
          target_date: string | null;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          created_by?: string;
          title: string;
          description?: string;
          category: string;
          current_value?: number;
          target_value: number;
          unit: string;
          target_date?: string | null;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          title?: string;
          description?: string;
          category?: string;
          current_value?: number;
          target_value?: number;
          unit?: string;
          target_date?: string | null;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goals_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goals_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_actions: {
        Row: {
          id: string;
          workspace_id: string;
          event_id: string;
          user_id: string;
          action: string;
          until_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          event_id: string;
          user_id: string;
          action: string;
          until_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          event_id?: string;
          user_id?: string;
          action?: string;
          until_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_actions_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_actions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_event_scope";
            columns: ["event_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "reminder_events";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      notification_preferences: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          values: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          user_id: string;
          values?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          user_id?: string;
          values?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_preferences_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      planning_settings: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          values: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          user_id: string;
          values?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          user_id?: string;
          values?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "planning_settings_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "planning_settings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          timezone: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          avatar_url?: string | null;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          avatar_url?: string | null;
          timezone?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_id_fkey";
            columns: ["id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      project_milestones: {
        Row: {
          id: string;
          workspace_id: string;
          project_id: string;
          title: string;
          description: string;
          status: string;
          weight: number;
          due_date: string | null;
          position: number;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          project_id: string;
          title: string;
          description?: string;
          status?: string;
          weight?: number;
          due_date?: string | null;
          position?: number;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          project_id?: string;
          title?: string;
          description?: string;
          status?: string;
          weight?: number;
          due_date?: string | null;
          position?: number;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_milestones_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_milestones_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      projects: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          description: string;
          category: string;
          status: string;
          priority: string;
          start_date: string | null;
          target_date: string | null;
          completed_at: string | null;
          archived_at: string | null;
          notes: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          created_by?: string;
          name: string;
          description?: string;
          category?: string;
          status?: string;
          priority?: string;
          start_date?: string | null;
          target_date?: string | null;
          completed_at?: string | null;
          archived_at?: string | null;
          notes?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          name?: string;
          description?: string;
          category?: string;
          status?: string;
          priority?: string;
          start_date?: string | null;
          target_date?: string | null;
          completed_at?: string | null;
          archived_at?: string | null;
          notes?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "projects_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      recurrence_exceptions: {
        Row: {
          id: string;
          workspace_id: string;
          rule_id: string;
          occurrence_key: string;
          action: string;
          rescheduled_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          rule_id: string;
          occurrence_key: string;
          action: string;
          rescheduled_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          rule_id?: string;
          occurrence_key?: string;
          action?: string;
          rescheduled_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recurrence_exceptions_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recurrence_exceptions_rule_id_workspace_id_fkey";
            columns: ["rule_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "recurrence_rules";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      recurrence_rules: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          project_id: string | null;
          template: Json;
          config: Json;
          enabled: boolean;
          archived_at: string | null;
          generated_count: number;
          next_date: string | null;
          failure_count: number;
          retry_at: string | null;
          last_error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          created_by: string;
          project_id?: string | null;
          template: Json;
          config: Json;
          enabled?: boolean;
          archived_at?: string | null;
          generated_count?: number;
          next_date?: string | null;
          failure_count?: number;
          retry_at?: string | null;
          last_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          project_id?: string | null;
          template?: Json;
          config?: Json;
          enabled?: boolean;
          archived_at?: string | null;
          generated_count?: number;
          next_date?: string | null;
          failure_count?: number;
          retry_at?: string | null;
          last_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recurrence_rules_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recurrence_rules_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recurrence_rules_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      reminder_events: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          logical_key: string;
          kind: string;
          title: string;
          detail: string;
          href: string;
          task_id: string | null;
          project_id: string | null;
          milestone_id: string | null;
          plan_id: string | null;
          task_epoch: number | null;
          score: number;
          status: string;
          scheduled_at: string;
          delivered_at: string | null;
          read_at: string | null;
          snoozed_until: string | null;
          browser_claimed_at: string | null;
          expires_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          user_id: string;
          logical_key: string;
          kind: string;
          title: string;
          detail: string;
          href: string;
          task_id?: string | null;
          project_id?: string | null;
          milestone_id?: string | null;
          plan_id?: string | null;
          task_epoch?: number | null;
          score?: number;
          status?: string;
          scheduled_at: string;
          delivered_at?: string | null;
          read_at?: string | null;
          snoozed_until?: string | null;
          browser_claimed_at?: string | null;
          expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          user_id?: string;
          logical_key?: string;
          kind?: string;
          title?: string;
          detail?: string;
          href?: string;
          task_id?: string | null;
          project_id?: string | null;
          milestone_id?: string | null;
          plan_id?: string | null;
          task_epoch?: number | null;
          score?: number;
          status?: string;
          scheduled_at?: string;
          delivered_at?: string | null;
          read_at?: string | null;
          snoozed_until?: string | null;
          browser_claimed_at?: string | null;
          expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reminder_events_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reminder_events_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reminder_events_task_id_workspace_id_fkey";
            columns: ["task_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "reminder_events_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "reminder_events_milestone_id_workspace_id_fkey";
            columns: ["milestone_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "project_milestones";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "reminder_events_plan_id_workspace_id_fkey";
            columns: ["plan_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "daily_plans";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      reminder_state: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          reminder_key: string;
          task_id: string | null;
          project_id: string | null;
          action: string;
          until_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          user_id: string;
          reminder_key: string;
          task_id?: string | null;
          project_id?: string | null;
          action: string;
          until_at: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          user_id?: string;
          reminder_key?: string;
          task_id?: string | null;
          project_id?: string | null;
          action?: string;
          until_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reminder_state_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reminder_state_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reminder_state_task_id_workspace_id_fkey";
            columns: ["task_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "reminder_state_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      subtasks: {
        Row: {
          id: string;
          workspace_id: string;
          task_id: string;
          title: string;
          position: number;
          is_completed: boolean;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          task_id: string;
          title: string;
          position: number;
          is_completed?: boolean;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          task_id?: string;
          title?: string;
          position?: number;
          is_completed?: boolean;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subtasks_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subtasks_task_id_workspace_id_fkey";
            columns: ["task_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      task_intelligence: {
        Row: {
          id: string;
          workspace_id: string;
          task_id: string;
          pinned: boolean;
          needs_review: boolean;
          milestone_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          task_id: string;
          pinned?: boolean;
          needs_review?: boolean;
          milestone_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          task_id?: string;
          pinned?: boolean;
          needs_review?: boolean;
          milestone_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_intelligence_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_intelligence_task_id_workspace_id_fkey";
            columns: ["task_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "task_intelligence_milestone_id_workspace_id_fkey";
            columns: ["milestone_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "project_milestones";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      tasks: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          project_id: string | null;
          assigned_to: string | null;
          title: string;
          description: string;
          status: string;
          priority: string;
          due_date: string | null;
          due_at: string | null;
          estimated_minutes: number;
          category: string;
          tags: string[];
          repeat: string;
          visibility: string;
          completed_at: string | null;
          archived_at: string | null;
          created_at: string;
          updated_at: string;
          recurrence_rule_id: string | null;
          occurrence_key: string | null;
          original_scheduled_at: string | null;
          notification_epoch: number;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          created_by?: string;
          project_id?: string | null;
          assigned_to?: string | null;
          title: string;
          description?: string;
          status?: string;
          priority?: string;
          due_date?: string | null;
          due_at?: string | null;
          estimated_minutes?: number;
          category?: string;
          tags?: string[];
          repeat?: string;
          visibility?: string;
          completed_at?: string | null;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
          recurrence_rule_id?: string | null;
          occurrence_key?: string | null;
          original_scheduled_at?: string | null;
          notification_epoch?: number;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          project_id?: string | null;
          assigned_to?: string | null;
          title?: string;
          description?: string;
          status?: string;
          priority?: string;
          due_date?: string | null;
          due_at?: string | null;
          estimated_minutes?: number;
          category?: string;
          tags?: string[];
          repeat?: string;
          visibility?: string;
          completed_at?: string | null;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
          recurrence_rule_id?: string | null;
          occurrence_key?: string | null;
          original_scheduled_at?: string | null;
          notification_epoch?: number;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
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
            foreignKeyName: "tasks_assigned_to_fkey";
            columns: ["assigned_to"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "task_recurrence_scope";
            columns: ["recurrence_rule_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "recurrence_rules";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      user_preferences: {
        Row: {
          user_id: string;
          workspace_id: string;
          values: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          workspace_id: string;
          values?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          workspace_id?: string;
          values?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_preferences_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workflow_action_executions: {
        Row: {
          id: string;
          workspace_id: string;
          run_id: string;
          action_index: number;
          action_type: string;
          result_id: string | null;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          run_id: string;
          action_index: number;
          action_type: string;
          result_id?: string | null;
          status: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          run_id?: string;
          action_index?: number;
          action_type?: string;
          result_id?: string | null;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workflow_action_executions_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workflow_action_executions_run_id_workspace_id_fkey";
            columns: ["run_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "workflow_runs";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      workflow_events: {
        Row: {
          id: string;
          workspace_id: string;
          source_key: string;
          kind: string;
          subject_id: string | null;
          subject_type: string;
          project_id: string | null;
          target_rule_id: string | null;
          payload: Json;
          origin: string;
          depth: number;
          occurred_at: string;
          processed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          source_key: string;
          kind: string;
          subject_id?: string | null;
          subject_type: string;
          project_id?: string | null;
          target_rule_id?: string | null;
          payload?: Json;
          origin: string;
          depth?: number;
          occurred_at?: string;
          processed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          source_key?: string;
          kind?: string;
          subject_id?: string | null;
          subject_type?: string;
          project_id?: string | null;
          target_rule_id?: string | null;
          payload?: Json;
          origin?: string;
          depth?: number;
          occurred_at?: string;
          processed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workflow_events_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workflow_events_target_rule_id_workspace_id_fkey";
            columns: ["target_rule_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "workflow_rules";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      workflow_rules: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          config: Json;
          enabled: boolean;
          activated_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          created_by: string;
          name: string;
          config: Json;
          enabled?: boolean;
          activated_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          name?: string;
          config?: Json;
          enabled?: boolean;
          activated_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workflow_rules_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workflow_rules_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      workflow_runs: {
        Row: {
          id: string;
          workspace_id: string;
          rule_id: string;
          event_id: string | null;
          source_key: string;
          trigger_kind: string;
          status: string;
          attempts: number;
          reason: string | null;
          action_count: number;
          started_at: string;
          finished_at: string | null;
          retry_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          rule_id: string;
          event_id?: string | null;
          source_key: string;
          trigger_kind: string;
          status?: string;
          attempts?: number;
          reason?: string | null;
          action_count?: number;
          started_at?: string;
          finished_at?: string | null;
          retry_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          rule_id?: string;
          event_id?: string | null;
          source_key?: string;
          trigger_kind?: string;
          status?: string;
          attempts?: number;
          reason?: string | null;
          action_count?: number;
          started_at?: string;
          finished_at?: string | null;
          retry_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workflow_runs_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workflow_runs_rule_id_workspace_id_fkey";
            columns: ["rule_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "workflow_rules";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "workflow_runs_event_id_workspace_id_fkey";
            columns: ["event_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "workflow_events";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      workspace_memberships: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          role: string;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          user_id: string;
          role: string;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          user_id?: string;
          role?: string;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_memberships_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workspace_memberships_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      workspaces: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          slug: string;
          type: string;
          data_revision: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          slug: string;
          type?: string;
          data_revision?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          name?: string;
          slug?: string;
          type?: string;
          data_revision?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspaces_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      hamid_commit_workspace: {
        Args: {
          p_workspace: string;
          p_revision: number;
          p_operation: string;
          p_changes: Json;
          p_kind?: string;
        };
        Returns: Json;
      };
      hamid_focus_transition: {
        Args: {
          p_workspace: string;
          p_action: string;
          p_operation: string;
          p_session?: string;
          p_task?: string;
          p_planned?: number;
        };
        Returns: Json;
      };
      hamid_import_workspace: {
        Args: {
          p_workspace: string;
          p_revision: number;
          p_operation: string;
          p_changes: Json;
          p_sessions?: Json;
        };
        Returns: Json;
      };
      hamid_intelligence_snapshot: {
        Args: { p_workspace: string; p_revision: number };
        Returns: Json;
      };
      hamid_notification_command: {
        Args: {
          p_workspace: string;
          p_revision: number;
          p_operation: string;
          p_command: Json;
        };
        Returns: Json;
      };
      hamid_planner_command: {
        Args: {
          p_workspace: string;
          p_revision: number;
          p_operation: string;
          p_command: Json;
        };
        Returns: Json;
      };
      hamid_provision_founder: {
        Args: { p_user_id: string; p_display_name: string };
        Returns: string;
      };
      hamid_recurrence_command: {
        Args: {
          p_workspace: string;
          p_revision: number;
          p_operation: string;
          p_command: Json;
        };
        Returns: Json;
      };
      hamid_workflow_command: {
        Args: {
          p_workspace: string;
          p_revision: number;
          p_operation: string;
          p_command: Json;
        };
        Returns: Json;
      };
      hamid_workflow_history: {
        Args: {
          p_workspace: string;
          p_before?: string;
          p_before_id?: string;
          p_limit?: number;
        };
        Returns: Json;
      };
      hamid_workspace_snapshot: {
        Args: {
          p_workspace: string;
          p_after?: string;
          p_limit?: number;
          p_revision?: number;
        };
        Returns: Json;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
