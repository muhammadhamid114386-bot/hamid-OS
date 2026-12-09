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
      business_expenses: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          category: string;
          currency: string;
          amount: number;
          date: string;
          paid_date: string | null;
          status: string;
          client_id: string | null;
          project_id: string | null;
          details: Json;
          decision_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          category: string;
          currency: string;
          amount: number;
          date: string;
          paid_date?: string | null;
          status?: string;
          client_id?: string | null;
          project_id?: string | null;
          details?: Json;
          decision_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          name?: string;
          category?: string;
          currency?: string;
          amount?: number;
          date?: string;
          paid_date?: string | null;
          status?: string;
          client_id?: string | null;
          project_id?: string | null;
          details?: Json;
          decision_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_expenses_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_expenses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_expenses_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "business_expenses_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      business_profiles: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          currency: string;
          prefix: string;
          active: boolean;
          details: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          currency: string;
          prefix: string;
          active?: boolean;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          name?: string;
          currency?: string;
          prefix?: string;
          active?: boolean;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_profiles_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_profiles_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      business_recurring: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          kind: string;
          currency: string;
          amount: number;
          profile_id: string | null;
          client_id: string | null;
          project_id: string | null;
          category: string;
          starts_on: string;
          next_due: string;
          ends_on: string | null;
          cadence: string;
          anchor_day: number;
          anchor_month: number;
          enabled: boolean;
          details: Json;
          last_error: string | null;
          last_run_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          kind: string;
          currency: string;
          amount: number;
          profile_id?: string | null;
          client_id?: string | null;
          project_id?: string | null;
          category?: string;
          starts_on: string;
          next_due: string;
          ends_on?: string | null;
          cadence: string;
          anchor_day: number;
          anchor_month: number;
          enabled?: boolean;
          details?: Json;
          last_error?: string | null;
          last_run_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          name?: string;
          kind?: string;
          currency?: string;
          amount?: number;
          profile_id?: string | null;
          client_id?: string | null;
          project_id?: string | null;
          category?: string;
          starts_on?: string;
          next_due?: string;
          ends_on?: string | null;
          cadence?: string;
          anchor_day?: number;
          anchor_month?: number;
          enabled?: boolean;
          details?: Json;
          last_error?: string | null;
          last_run_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_recurring_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "business_recurring_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_recurring_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_recurring_profile_id_workspace_id_fkey";
            columns: ["profile_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "business_profiles";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "business_recurring_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      business_recurring_runs: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          recurring_id: string;
          occurrence: string;
          name: string;
          status: string;
          attempts: number;
          error: string | null;
          result_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          created_by: string;
          recurring_id: string;
          occurrence: string;
          name?: string;
          status: string;
          attempts?: number;
          error?: string | null;
          result_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          recurring_id?: string;
          occurrence?: string;
          name?: string;
          status?: string;
          attempts?: number;
          error?: string | null;
          result_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_recurring_runs_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_recurring_runs_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_recurring_runs_recurring_id_workspace_id_fkey";
            columns: ["recurring_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "business_recurring";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      business_settings: {
        Row: {
          workspace_id: string;
          revision: number;
          currency: string;
          timezone: string;
          enabled: boolean;
          updated_at: string;
        };
        Insert: {
          workspace_id: string;
          revision?: number;
          currency?: string;
          timezone?: string;
          enabled?: boolean;
          updated_at?: string;
        };
        Update: {
          workspace_id?: string;
          revision?: number;
          currency?: string;
          timezone?: string;
          enabled?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_settings_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      client_contacts: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          client_id: string;
          name: string;
          details: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          client_id: string;
          name: string;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          client_id?: string;
          name?: string;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_contacts_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "client_contacts_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "client_contacts_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      client_documents: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          entity_type: string;
          entity_id: string;
          client_id: string | null;
          project_id: string | null;
          object_path: string;
          content_type: string;
          size_bytes: number;
          sha256: string;
          state: string;
          details: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          entity_type: string;
          entity_id: string;
          client_id?: string | null;
          project_id?: string | null;
          object_path: string;
          content_type: string;
          size_bytes: number;
          sha256: string;
          state?: string;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          name?: string;
          entity_type?: string;
          entity_id?: string;
          client_id?: string | null;
          project_id?: string | null;
          object_path?: string;
          content_type?: string;
          size_bytes?: number;
          sha256?: string;
          state?: string;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_documents_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "client_documents_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "client_documents_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "client_documents_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      clients: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          kind: string;
          status: string;
          details: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          kind: string;
          status: string;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          name?: string;
          kind?: string;
          status?: string;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clients_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "clients_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      commercial_documents: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          kind: string;
          name: string;
          profile_id: string;
          client_id: string;
          project_id: string | null;
          lead_id: string | null;
          source_id: string | null;
          root_id: string;
          version: number;
          previous_id: string | null;
          status: string;
          document_number: string | null;
          currency: string;
          date: string;
          due_date: string | null;
          invoice_type: string;
          discount_rate: number;
          subtotal: number;
          discount_total: number;
          tax_total: number;
          grand_total: number;
          details: Json;
          snapshot: Json | null;
          issued_at: string | null;
          accepted_at: string | null;
          voided_at: string | null;
          decision_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          kind: string;
          name?: string;
          profile_id: string;
          client_id: string;
          project_id?: string | null;
          lead_id?: string | null;
          source_id?: string | null;
          root_id: string;
          version?: number;
          previous_id?: string | null;
          status?: string;
          document_number?: string | null;
          currency: string;
          date: string;
          due_date?: string | null;
          invoice_type?: string;
          discount_rate?: number;
          subtotal?: number;
          discount_total?: number;
          tax_total?: number;
          grand_total?: number;
          details?: Json;
          snapshot?: Json | null;
          issued_at?: string | null;
          accepted_at?: string | null;
          voided_at?: string | null;
          decision_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          kind?: string;
          name?: string;
          profile_id?: string;
          client_id?: string;
          project_id?: string | null;
          lead_id?: string | null;
          source_id?: string | null;
          root_id?: string;
          version?: number;
          previous_id?: string | null;
          status?: string;
          document_number?: string | null;
          currency?: string;
          date?: string;
          due_date?: string | null;
          invoice_type?: string;
          discount_rate?: number;
          subtotal?: number;
          discount_total?: number;
          tax_total?: number;
          grand_total?: number;
          details?: Json;
          snapshot?: Json | null;
          issued_at?: string | null;
          accepted_at?: string | null;
          voided_at?: string | null;
          decision_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_documents_lead_id_workspace_id_fkey";
            columns: ["lead_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "opportunities";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "commercial_documents_source_id_workspace_id_fkey";
            columns: ["source_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "commercial_documents";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "commercial_documents_root_id_workspace_id_fkey";
            columns: ["root_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "commercial_documents";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "commercial_documents_previous_id_workspace_id_fkey";
            columns: ["previous_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "commercial_documents";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "commercial_documents_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "commercial_documents_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "commercial_documents_profile_id_workspace_id_fkey";
            columns: ["profile_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "business_profiles";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "commercial_documents_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "commercial_documents_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      commercial_items: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          document_id: string;
          service_id: string | null;
          description: string;
          quantity: number;
          unit: string;
          unit_price: number;
          line_discount: number;
          tax_rate: number;
          line_total: number;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          document_id: string;
          service_id?: string | null;
          description: string;
          quantity: number;
          unit: string;
          unit_price: number;
          line_discount: number;
          tax_rate: number;
          line_total: number;
          position: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          document_id?: string;
          service_id?: string | null;
          description?: string;
          quantity?: number;
          unit?: string;
          unit_price?: number;
          line_discount?: number;
          tax_rate?: number;
          line_total?: number;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_items_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "commercial_items_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "commercial_items_document_id_workspace_id_fkey";
            columns: ["document_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "commercial_documents";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "commercial_items_service_id_workspace_id_fkey";
            columns: ["service_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "service_catalog";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      crm_activities: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          lead_id: string | null;
          client_id: string | null;
          name: string;
          type: string;
          occurred_at: string;
          follow_up_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          lead_id?: string | null;
          client_id?: string | null;
          name: string;
          type: string;
          occurred_at: string;
          follow_up_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          lead_id?: string | null;
          client_id?: string | null;
          name?: string;
          type?: string;
          occurred_at?: string;
          follow_up_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crm_activities_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "crm_activities_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "crm_activities_lead_id_workspace_id_fkey";
            columns: ["lead_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "opportunities";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "crm_activities_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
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
      daily_reflections: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          reflection_date: string;
          notes: string;
          carry_forward: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          user_id: string;
          reflection_date: string;
          notes?: string;
          carry_forward?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          user_id?: string;
          reflection_date?: string;
          notes?: string;
          carry_forward?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "daily_reflections_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "daily_reflections_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      financial_audit_events: {
        Row: {
          id: string;
          workspace_id: string;
          actor_id: string | null;
          entity_type: string;
          entity_id: string | null;
          action: string;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          actor_id?: string | null;
          entity_type: string;
          entity_id?: string | null;
          action: string;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          actor_id?: string | null;
          entity_type?: string;
          entity_id?: string | null;
          action?: string;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "financial_audit_events_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "financial_audit_events_actor_id_fkey";
            columns: ["actor_id"];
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
      mobile_devices: {
        Row: {
          user_id: string;
          workspace_id: string;
          installation_id: string;
          expo_push_token: string;
          platform: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          workspace_id: string;
          installation_id: string;
          expo_push_token: string;
          platform: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          workspace_id?: string;
          installation_id?: string;
          expo_push_token?: string;
          platform?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mobile_devices_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mobile_devices_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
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
      opportunities: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          stage: string;
          currency: string;
          amount: number;
          priority: string;
          follow_up_at: string | null;
          last_interaction_at: string | null;
          client_id: string | null;
          converted_at: string | null;
          lost_at: string | null;
          details: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          stage: string;
          currency: string;
          amount?: number;
          priority?: string;
          follow_up_at?: string | null;
          last_interaction_at?: string | null;
          client_id?: string | null;
          converted_at?: string | null;
          lost_at?: string | null;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          name?: string;
          stage?: string;
          currency?: string;
          amount?: number;
          priority?: string;
          follow_up_at?: string | null;
          last_interaction_at?: string | null;
          client_id?: string | null;
          converted_at?: string | null;
          lost_at?: string | null;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "opportunities_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "opportunities_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "opportunities_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      payment_allocations: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          payment_id: string;
          invoice_id: string;
          amount: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id: string;
          created_by: string;
          payment_id: string;
          invoice_id: string;
          amount: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          payment_id?: string;
          invoice_id?: string;
          amount?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payment_allocations_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_allocations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_allocations_payment_id_workspace_id_fkey";
            columns: ["payment_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "payment_allocations_invoice_id_workspace_id_fkey";
            columns: ["invoice_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "commercial_documents";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      payment_refunds: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          payment_id: string;
          name: string;
          amount: number;
          currency: string;
          date: string;
          reason: string;
          reference: string;
          is_reversal: boolean;
          details: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          payment_id: string;
          name?: string;
          amount: number;
          currency: string;
          date: string;
          reason: string;
          reference?: string;
          is_reversal?: boolean;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          payment_id?: string;
          name?: string;
          amount?: number;
          currency?: string;
          date?: string;
          reason?: string;
          reference?: string;
          is_reversal?: boolean;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payment_refunds_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_refunds_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_refunds_payment_id_workspace_id_fkey";
            columns: ["payment_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id", "workspace_id"];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          client_id: string;
          profile_id: string;
          name: string;
          status: string;
          currency: string;
          amount: number;
          fee: number;
          method: string;
          reference: string;
          received_at: string;
          confirmed_at: string | null;
          details: Json;
          snapshot: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          client_id: string;
          profile_id: string;
          name: string;
          status?: string;
          currency: string;
          amount: number;
          fee?: number;
          method: string;
          reference?: string;
          received_at: string;
          confirmed_at?: string | null;
          details?: Json;
          snapshot?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          client_id?: string;
          profile_id?: string;
          name?: string;
          status?: string;
          currency?: string;
          amount?: number;
          fee?: number;
          method?: string;
          reference?: string;
          received_at?: string;
          confirmed_at?: string | null;
          details?: Json;
          snapshot?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "payments_profile_id_workspace_id_fkey";
            columns: ["profile_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "business_profiles";
            referencedColumns: ["id", "workspace_id"];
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
      project_change_requests: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          project_id: string;
          name: string;
          status: string;
          currency: string;
          amount: number;
          estimated_minutes: number;
          deadline: string | null;
          details: Json;
          approved_at: string | null;
          approval_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          project_id: string;
          name: string;
          status?: string;
          currency: string;
          amount: number;
          estimated_minutes?: number;
          deadline?: string | null;
          details?: Json;
          approved_at?: string | null;
          approval_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          project_id?: string;
          name?: string;
          status?: string;
          currency?: string;
          amount?: number;
          estimated_minutes?: number;
          deadline?: string | null;
          details?: Json;
          approved_at?: string | null;
          approval_reason?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_change_requests_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_change_requests_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_change_requests_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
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
          kind: string;
          client_id: string | null;
          quote_id: string | null;
          contract_currency: string | null;
          base_contract_value: number | null;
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
          kind?: string;
          client_id?: string | null;
          quote_id?: string | null;
          contract_currency?: string | null;
          base_contract_value?: number | null;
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
          kind?: string;
          client_id?: string | null;
          quote_id?: string | null;
          contract_currency?: string | null;
          base_contract_value?: number | null;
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
          {
            foreignKeyName: "project_client_scope";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "project_quote_scope";
            columns: ["quote_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "commercial_documents";
            referencedColumns: ["id", "workspace_id"];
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
      service_catalog: {
        Row: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          category: string;
          billing_model: string;
          currency: string;
          amount: number | null;
          active: boolean;
          details: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          workspace_id: string;
          created_by: string;
          name: string;
          category: string;
          billing_model: string;
          currency: string;
          amount?: number | null;
          active?: boolean;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_id?: string;
          created_by?: string;
          name?: string;
          category?: string;
          billing_model?: string;
          currency?: string;
          amount?: number | null;
          active?: boolean;
          details?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_catalog_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_catalog_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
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
      hamid_approve_intelligence: {
        Args: {
          p_workspace: string;
          p_revision: number;
          p_operation: string;
          p_feature: string;
          p_command: Json;
        };
        Returns: Json;
      };
      hamid_business_command: {
        Args: {
          p_workspace: string;
          p_revision: number;
          p_operation: string;
          p_command: Json;
        };
        Returns: Json;
      };
      hamid_business_copilot: {
        Args: { p_workspace: string; p_message?: string };
        Returns: Json;
      };
      hamid_business_read: {
        Args: {
          p_workspace: string;
          p_resource: string;
          p_id?: string;
          p_page?: number;
          p_query?: string;
          p_filters?: Json;
          p_sort?: string;
        };
        Returns: Json;
      };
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
      hamid_intelligence_health: {
        Args: { p_workspace: string };
        Returns: Json;
      };
      hamid_intelligence_snapshot: {
        Args: { p_workspace: string; p_revision: number };
        Returns: Json;
      };
      hamid_mobile_device_command: {
        Args: {
          p_workspace: string;
          p_installation: string;
          p_action: string;
          p_token?: string;
          p_platform?: string;
        };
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
      hamid_reflection_command: {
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
