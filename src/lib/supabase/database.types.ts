export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      activity_events: {
        Row: {
          action: string;
          actor_id: string;
          created_at: string;
          entity_id: string | null;
          entity_type: string;
          id: string;
          metadata: NonNullable<Json>;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type: string;
          id?: string;
          metadata?: NonNullable<Json>;
          workspace_id: string;
        };
        Update: {
          action?: string;
          actor_id?: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_events_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_events_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      business_expenses: {
        Row: {
          amount: number;
          category: string;
          client_id: string | null;
          created_at: string;
          created_by: string;
          currency: string;
          date: string;
          decision_reason: string | null;
          details: NonNullable<Json>;
          id: string;
          name: string;
          paid_date: string | null;
          project_id: string | null;
          status: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          category: string;
          client_id?: string | null;
          created_at?: string;
          created_by: string;
          currency: string;
          date: string;
          decision_reason?: string | null;
          details?: NonNullable<Json>;
          id: string;
          name: string;
          paid_date?: string | null;
          project_id?: string | null;
          status?: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          amount?: number;
          category?: string;
          client_id?: string | null;
          created_at?: string;
          created_by?: string;
          currency?: string;
          date?: string;
          decision_reason?: string | null;
          details?: NonNullable<Json>;
          id?: string;
          name?: string;
          paid_date?: string | null;
          project_id?: string | null;
          status?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_expenses_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "business_expenses_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_expenses_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "business_expenses_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      business_profiles: {
        Row: {
          active: boolean;
          created_at: string;
          created_by: string;
          currency: string;
          details: NonNullable<Json>;
          id: string;
          name: string;
          prefix: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          created_by: string;
          currency: string;
          details?: NonNullable<Json>;
          id: string;
          name: string;
          prefix: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          created_by?: string;
          currency?: string;
          details?: NonNullable<Json>;
          id?: string;
          name?: string;
          prefix?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_profiles_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "business_profiles_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      business_recurring: {
        Row: {
          amount: number;
          anchor_day: number;
          anchor_month: number;
          cadence: string;
          category: string;
          client_id: string | null;
          created_at: string;
          created_by: string;
          currency: string;
          details: NonNullable<Json>;
          enabled: boolean;
          ends_on: string | null;
          id: string;
          kind: string;
          last_error: string | null;
          last_run_at: string | null;
          name: string;
          next_due: string;
          profile_id: string | null;
          project_id: string | null;
          starts_on: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          anchor_day: number;
          anchor_month: number;
          cadence: string;
          category?: string;
          client_id?: string | null;
          created_at?: string;
          created_by: string;
          currency: string;
          details?: NonNullable<Json>;
          enabled?: boolean;
          ends_on?: string | null;
          id: string;
          kind: string;
          last_error?: string | null;
          last_run_at?: string | null;
          name: string;
          next_due: string;
          profile_id?: string | null;
          project_id?: string | null;
          starts_on: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          amount?: number;
          anchor_day?: number;
          anchor_month?: number;
          cadence?: string;
          category?: string;
          client_id?: string | null;
          created_at?: string;
          created_by?: string;
          currency?: string;
          details?: NonNullable<Json>;
          enabled?: boolean;
          ends_on?: string | null;
          id?: string;
          kind?: string;
          last_error?: string | null;
          last_run_at?: string | null;
          name?: string;
          next_due?: string;
          profile_id?: string | null;
          project_id?: string | null;
          starts_on?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_recurring_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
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
        ];
      };
      business_recurring_runs: {
        Row: {
          attempts: number;
          created_at: string;
          created_by: string;
          error: string | null;
          id: string;
          name: string;
          occurrence: string;
          recurring_id: string;
          result_id: string | null;
          status: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          created_by: string;
          error?: string | null;
          id?: string;
          name?: string;
          occurrence: string;
          recurring_id: string;
          result_id?: string | null;
          status: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          created_by?: string;
          error?: string | null;
          id?: string;
          name?: string;
          occurrence?: string;
          recurring_id?: string;
          result_id?: string | null;
          status?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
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
          {
            foreignKeyName: "business_recurring_runs_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      business_settings: {
        Row: {
          currency: string;
          enabled: boolean;
          revision: number;
          timezone: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          currency?: string;
          enabled?: boolean;
          revision?: number;
          timezone?: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          currency?: string;
          enabled?: boolean;
          revision?: number;
          timezone?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_settings_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: true;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      client_contacts: {
        Row: {
          client_id: string;
          created_at: string;
          created_by: string;
          details: NonNullable<Json>;
          id: string;
          name: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          created_at?: string;
          created_by: string;
          details?: NonNullable<Json>;
          id: string;
          name: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          client_id?: string;
          created_at?: string;
          created_by?: string;
          details?: NonNullable<Json>;
          id?: string;
          name?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_contacts_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "client_contacts_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "client_contacts_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      client_documents: {
        Row: {
          client_id: string | null;
          content_type: string;
          created_at: string;
          created_by: string;
          details: NonNullable<Json>;
          entity_id: string;
          entity_type: string;
          id: string;
          name: string;
          object_path: string;
          project_id: string | null;
          sha256: string;
          size_bytes: number;
          state: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_id?: string | null;
          content_type: string;
          created_at?: string;
          created_by: string;
          details?: NonNullable<Json>;
          entity_id: string;
          entity_type: string;
          id: string;
          name: string;
          object_path: string;
          project_id?: string | null;
          sha256: string;
          size_bytes: number;
          state?: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          client_id?: string | null;
          content_type?: string;
          created_at?: string;
          created_by?: string;
          details?: NonNullable<Json>;
          entity_id?: string;
          entity_type?: string;
          id?: string;
          name?: string;
          object_path?: string;
          project_id?: string | null;
          sha256?: string;
          size_bytes?: number;
          state?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_documents_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "client_documents_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "client_documents_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "client_documents_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      clients: {
        Row: {
          created_at: string;
          created_by: string;
          details: NonNullable<Json>;
          id: string;
          kind: string;
          name: string;
          status: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          details?: NonNullable<Json>;
          id: string;
          kind: string;
          name: string;
          status: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          details?: NonNullable<Json>;
          id?: string;
          kind?: string;
          name?: string;
          status?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clients_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "clients_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      commercial_documents: {
        Row: {
          accepted_at: string | null;
          client_id: string;
          created_at: string;
          created_by: string;
          currency: string;
          date: string;
          decision_reason: string | null;
          details: NonNullable<Json>;
          discount_rate: number;
          discount_total: number;
          document_number: string | null;
          due_date: string | null;
          grand_total: number;
          id: string;
          invoice_type: string;
          issued_at: string | null;
          kind: string;
          lead_id: string | null;
          name: string;
          previous_id: string | null;
          profile_id: string;
          project_id: string | null;
          root_id: string;
          snapshot: Json | null;
          source_id: string | null;
          status: string;
          subtotal: number;
          tax_total: number;
          updated_at: string;
          version: number;
          voided_at: string | null;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          client_id: string;
          created_at?: string;
          created_by: string;
          currency: string;
          date: string;
          decision_reason?: string | null;
          details?: NonNullable<Json>;
          discount_rate?: number;
          discount_total?: number;
          document_number?: string | null;
          due_date?: string | null;
          grand_total?: number;
          id: string;
          invoice_type?: string;
          issued_at?: string | null;
          kind: string;
          lead_id?: string | null;
          name?: string;
          previous_id?: string | null;
          profile_id: string;
          project_id?: string | null;
          root_id: string;
          snapshot?: Json | null;
          source_id?: string | null;
          status?: string;
          subtotal?: number;
          tax_total?: number;
          updated_at?: string;
          version?: number;
          voided_at?: string | null;
          workspace_id: string;
        };
        Update: {
          accepted_at?: string | null;
          client_id?: string;
          created_at?: string;
          created_by?: string;
          currency?: string;
          date?: string;
          decision_reason?: string | null;
          details?: NonNullable<Json>;
          discount_rate?: number;
          discount_total?: number;
          document_number?: string | null;
          due_date?: string | null;
          grand_total?: number;
          id?: string;
          invoice_type?: string;
          issued_at?: string | null;
          kind?: string;
          lead_id?: string | null;
          name?: string;
          previous_id?: string | null;
          profile_id?: string;
          project_id?: string | null;
          root_id?: string;
          snapshot?: Json | null;
          source_id?: string | null;
          status?: string;
          subtotal?: number;
          tax_total?: number;
          updated_at?: string;
          version?: number;
          voided_at?: string | null;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "commercial_documents_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "commercial_documents_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "commercial_documents_lead_id_workspace_id_fkey";
            columns: ["lead_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "opportunities";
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
            foreignKeyName: "commercial_documents_profile_id_workspace_id_fkey";
            columns: ["profile_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "business_profiles";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "commercial_documents_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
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
            foreignKeyName: "commercial_documents_source_id_workspace_id_fkey";
            columns: ["source_id", "workspace_id"];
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
        ];
      };
      commercial_items: {
        Row: {
          created_at: string;
          created_by: string;
          description: string;
          document_id: string;
          id: string;
          line_discount: number;
          line_total: number;
          position: number;
          quantity: number;
          service_id: string | null;
          tax_rate: number;
          unit: string;
          unit_price: number;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          description: string;
          document_id: string;
          id: string;
          line_discount: number;
          line_total: number;
          position: number;
          quantity: number;
          service_id?: string | null;
          tax_rate: number;
          unit: string;
          unit_price: number;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          description?: string;
          document_id?: string;
          id?: string;
          line_discount?: number;
          line_total?: number;
          position?: number;
          quantity?: number;
          service_id?: string | null;
          tax_rate?: number;
          unit?: string;
          unit_price?: number;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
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
          {
            foreignKeyName: "commercial_items_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      crm_activities: {
        Row: {
          client_id: string | null;
          created_at: string;
          created_by: string;
          follow_up_at: string | null;
          id: string;
          lead_id: string | null;
          name: string;
          occurred_at: string;
          type: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_id?: string | null;
          created_at?: string;
          created_by: string;
          follow_up_at?: string | null;
          id: string;
          lead_id?: string | null;
          name: string;
          occurred_at: string;
          type: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          client_id?: string | null;
          created_at?: string;
          created_by?: string;
          follow_up_at?: string | null;
          id?: string;
          lead_id?: string | null;
          name?: string;
          occurred_at?: string;
          type?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crm_activities_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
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
            foreignKeyName: "crm_activities_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_plan_blocks: {
        Row: {
          created_at: string;
          ends_at: string;
          id: string;
          kind: string;
          locked: boolean;
          plan_id: string;
          starts_at: string;
          task_id: string | null;
          title: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          ends_at: string;
          id: string;
          kind: string;
          locked?: boolean;
          plan_id: string;
          starts_at: string;
          task_id?: string | null;
          title: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          ends_at?: string;
          id?: string;
          kind?: string;
          locked?: boolean;
          plan_id?: string;
          starts_at?: string;
          task_id?: string | null;
          title?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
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
          {
            foreignKeyName: "daily_plan_blocks_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_plans: {
        Row: {
          capacity: number;
          created_at: string;
          id: string;
          plan_date: string;
          revision: number;
          timezone: string;
          updated_at: string;
          user_id: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          capacity: number;
          created_at?: string;
          id?: string;
          plan_date: string;
          revision?: number;
          timezone: string;
          updated_at?: string;
          user_id: string;
          workspace_id: string;
        };
        Update: {
          capacity?: number;
          created_at?: string;
          id?: string;
          plan_date?: string;
          revision?: number;
          timezone?: string;
          updated_at?: string;
          user_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "daily_plans_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "daily_plans_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      daily_reflections: {
        Row: {
          carry_forward: string[];
          created_at: string;
          id: string;
          notes: string;
          reflection_date: string;
          updated_at: string;
          user_id: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          carry_forward?: string[];
          created_at?: string;
          id?: string;
          notes?: string;
          reflection_date: string;
          updated_at?: string;
          user_id: string;
          workspace_id: string;
        };
        Update: {
          carry_forward?: string[];
          created_at?: string;
          id?: string;
          notes?: string;
          reflection_date?: string;
          updated_at?: string;
          user_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "daily_reflections_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "daily_reflections_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      financial_audit_events: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          entity_id: string | null;
          entity_type: string;
          id: string;
          metadata: NonNullable<Json>;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type: string;
          id?: string;
          metadata?: NonNullable<Json>;
          workspace_id: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "financial_audit_events_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "financial_audit_events_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      focus_segments: {
        Row: {
          duration_seconds: number;
          ended_at: string;
          id: string;
          session_id: string;
          started_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          duration_seconds: number;
          ended_at: string;
          id?: string;
          session_id: string;
          started_at: string;
          workspace_id: string;
        };
        Update: {
          duration_seconds?: number;
          ended_at?: string;
          id?: string;
          session_id?: string;
          started_at?: string;
          workspace_id?: string;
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
          created_at: string;
          duration_seconds: number;
          ended_at: string | null;
          id: string;
          lease_until: string | null;
          planned_seconds: number;
          recorded_date: string | null;
          running_since: string | null;
          source: string;
          started_at: string;
          status: string;
          task_id: string | null;
          updated_at: string;
          user_id: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          duration_seconds?: number;
          ended_at?: string | null;
          id?: string;
          lease_until?: string | null;
          planned_seconds?: number;
          recorded_date?: string | null;
          running_since?: string | null;
          source?: string;
          started_at?: string;
          status?: string;
          task_id?: string | null;
          updated_at?: string;
          user_id: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          duration_seconds?: number;
          ended_at?: string | null;
          id?: string;
          lease_until?: string | null;
          planned_seconds?: number;
          recorded_date?: string | null;
          running_since?: string | null;
          source?: string;
          started_at?: string;
          status?: string;
          task_id?: string | null;
          updated_at?: string;
          user_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "focus_sessions_task_id_workspace_id_fkey";
            columns: ["task_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "focus_sessions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "focus_sessions_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      goals: {
        Row: {
          category: string;
          created_at: string;
          created_by: string;
          current_value: number;
          description: string;
          id: string;
          status: string;
          target_date: string | null;
          target_value: number;
          title: string;
          unit: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string;
          created_by?: string;
          current_value?: number;
          description?: string;
          id?: string;
          status?: string;
          target_date?: string | null;
          target_value: number;
          title: string;
          unit: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          created_by?: string;
          current_value?: number;
          description?: string;
          id?: string;
          status?: string;
          target_date?: string | null;
          target_value?: number;
          title?: string;
          unit?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goals_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goals_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_actions: {
        Row: {
          action: string;
          created_at: string;
          event_id: string;
          id: string;
          until_at: string | null;
          updated_at: string;
          user_id: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          event_id: string;
          id?: string;
          until_at?: string | null;
          updated_at?: string;
          user_id: string;
          workspace_id: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          event_id?: string;
          id?: string;
          until_at?: string | null;
          updated_at?: string;
          user_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_actions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_actions_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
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
          created_at: string;
          id: string;
          updated_at: string;
          user_id: string;
          values: NonNullable<Json>;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          updated_at?: string;
          user_id: string;
          values?: NonNullable<Json>;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          updated_at?: string;
          user_id?: string;
          values?: NonNullable<Json>;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notification_preferences_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      opportunities: {
        Row: {
          amount: number;
          client_id: string | null;
          converted_at: string | null;
          created_at: string;
          created_by: string;
          currency: string;
          details: NonNullable<Json>;
          follow_up_at: string | null;
          id: string;
          last_interaction_at: string | null;
          lost_at: string | null;
          name: string;
          priority: string;
          stage: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount?: number;
          client_id?: string | null;
          converted_at?: string | null;
          created_at?: string;
          created_by: string;
          currency: string;
          details?: NonNullable<Json>;
          follow_up_at?: string | null;
          id: string;
          last_interaction_at?: string | null;
          lost_at?: string | null;
          name: string;
          priority?: string;
          stage: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          amount?: number;
          client_id?: string | null;
          converted_at?: string | null;
          created_at?: string;
          created_by?: string;
          currency?: string;
          details?: NonNullable<Json>;
          follow_up_at?: string | null;
          id?: string;
          last_interaction_at?: string | null;
          lost_at?: string | null;
          name?: string;
          priority?: string;
          stage?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "opportunities_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "opportunities_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "opportunities_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_allocations: {
        Row: {
          amount: number;
          created_at: string;
          created_by: string;
          id: string;
          invoice_id: string;
          payment_id: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          created_by: string;
          id?: string;
          invoice_id: string;
          payment_id: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          created_by?: string;
          id?: string;
          invoice_id?: string;
          payment_id?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payment_allocations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_allocations_invoice_id_workspace_id_fkey";
            columns: ["invoice_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "commercial_documents";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "payment_allocations_payment_id_workspace_id_fkey";
            columns: ["payment_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "payment_allocations_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_refunds: {
        Row: {
          amount: number;
          created_at: string;
          created_by: string;
          currency: string;
          date: string;
          details: NonNullable<Json>;
          id: string;
          is_reversal: boolean;
          name: string;
          payment_id: string;
          reason: string;
          reference: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          created_by: string;
          currency: string;
          date: string;
          details?: NonNullable<Json>;
          id: string;
          is_reversal?: boolean;
          name?: string;
          payment_id: string;
          reason: string;
          reference?: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          created_by?: string;
          currency?: string;
          date?: string;
          details?: NonNullable<Json>;
          id?: string;
          is_reversal?: boolean;
          name?: string;
          payment_id?: string;
          reason?: string;
          reference?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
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
          {
            foreignKeyName: "payment_refunds_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          client_id: string;
          confirmed_at: string | null;
          created_at: string;
          created_by: string;
          currency: string;
          details: NonNullable<Json>;
          fee: number;
          id: string;
          method: string;
          name: string;
          profile_id: string;
          received_at: string;
          reference: string;
          snapshot: Json | null;
          status: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          client_id: string;
          confirmed_at?: string | null;
          created_at?: string;
          created_by: string;
          currency: string;
          details?: NonNullable<Json>;
          fee?: number;
          id: string;
          method: string;
          name: string;
          profile_id: string;
          received_at: string;
          reference?: string;
          snapshot?: Json | null;
          status?: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          amount?: number;
          client_id?: string;
          confirmed_at?: string | null;
          created_at?: string;
          created_by?: string;
          currency?: string;
          details?: NonNullable<Json>;
          fee?: number;
          id?: string;
          method?: string;
          name?: string;
          profile_id?: string;
          received_at?: string;
          reference?: string;
          snapshot?: Json | null;
          status?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_client_id_workspace_id_fkey";
            columns: ["client_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "payments_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_profile_id_workspace_id_fkey";
            columns: ["profile_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "business_profiles";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "payments_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      planning_settings: {
        Row: {
          created_at: string;
          id: string;
          updated_at: string;
          user_id: string;
          values: NonNullable<Json>;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          updated_at?: string;
          user_id: string;
          values?: NonNullable<Json>;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          updated_at?: string;
          user_id?: string;
          values?: NonNullable<Json>;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "planning_settings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "planning_settings_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string;
          id: string;
          timezone: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          display_name: string;
          id: string;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_change_requests: {
        Row: {
          amount: number;
          approval_reason: string | null;
          approved_at: string | null;
          created_at: string;
          created_by: string;
          currency: string;
          deadline: string | null;
          details: NonNullable<Json>;
          estimated_minutes: number;
          id: string;
          name: string;
          project_id: string;
          status: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          approval_reason?: string | null;
          approved_at?: string | null;
          created_at?: string;
          created_by: string;
          currency: string;
          deadline?: string | null;
          details?: NonNullable<Json>;
          estimated_minutes?: number;
          id: string;
          name: string;
          project_id: string;
          status?: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          amount?: number;
          approval_reason?: string | null;
          approved_at?: string | null;
          created_at?: string;
          created_by?: string;
          currency?: string;
          deadline?: string | null;
          details?: NonNullable<Json>;
          estimated_minutes?: number;
          id?: string;
          name?: string;
          project_id?: string;
          status?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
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
          {
            foreignKeyName: "project_change_requests_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      project_milestones: {
        Row: {
          completed_at: string | null;
          created_at: string;
          description: string;
          due_date: string | null;
          id: string;
          position: number;
          project_id: string;
          status: string;
          title: string;
          updated_at: string;
          weight: number;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          description?: string;
          due_date?: string | null;
          id?: string;
          position?: number;
          project_id: string;
          status?: string;
          title: string;
          updated_at?: string;
          weight?: number;
          workspace_id: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          description?: string;
          due_date?: string | null;
          id?: string;
          position?: number;
          project_id?: string;
          status?: string;
          title?: string;
          updated_at?: string;
          weight?: number;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_milestones_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "project_milestones_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          archived_at: string | null;
          base_contract_value: number | null;
          category: string;
          client_id: string | null;
          completed_at: string | null;
          contract_currency: string | null;
          created_at: string;
          created_by: string;
          description: string;
          id: string;
          kind: string;
          name: string;
          notes: string;
          priority: string;
          quote_id: string | null;
          start_date: string | null;
          status: string;
          target_date: string | null;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          base_contract_value?: number | null;
          category?: string;
          client_id?: string | null;
          completed_at?: string | null;
          contract_currency?: string | null;
          created_at?: string;
          created_by?: string;
          description?: string;
          id?: string;
          kind?: string;
          name: string;
          notes?: string;
          priority?: string;
          quote_id?: string | null;
          start_date?: string | null;
          status?: string;
          target_date?: string | null;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          archived_at?: string | null;
          base_contract_value?: number | null;
          category?: string;
          client_id?: string | null;
          completed_at?: string | null;
          contract_currency?: string | null;
          created_at?: string;
          created_by?: string;
          description?: string;
          id?: string;
          kind?: string;
          name?: string;
          notes?: string;
          priority?: string;
          quote_id?: string | null;
          start_date?: string | null;
          status?: string;
          target_date?: string | null;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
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
          {
            foreignKeyName: "projects_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      recurrence_exceptions: {
        Row: {
          action: string;
          created_at: string;
          id: string;
          occurrence_key: string;
          rescheduled_at: string | null;
          rule_id: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          id?: string;
          occurrence_key: string;
          rescheduled_at?: string | null;
          rule_id: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          id?: string;
          occurrence_key?: string;
          rescheduled_at?: string | null;
          rule_id?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recurrence_exceptions_rule_id_workspace_id_fkey";
            columns: ["rule_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "recurrence_rules";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "recurrence_exceptions_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      recurrence_rules: {
        Row: {
          archived_at: string | null;
          config: NonNullable<Json>;
          created_at: string;
          created_by: string;
          enabled: boolean;
          failure_count: number;
          generated_count: number;
          id: string;
          last_error: string | null;
          next_date: string | null;
          project_id: string | null;
          retry_at: string | null;
          template: NonNullable<Json>;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          config: NonNullable<Json>;
          created_at?: string;
          created_by: string;
          enabled?: boolean;
          failure_count?: number;
          generated_count?: number;
          id?: string;
          last_error?: string | null;
          next_date?: string | null;
          project_id?: string | null;
          retry_at?: string | null;
          template: NonNullable<Json>;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          archived_at?: string | null;
          config?: NonNullable<Json>;
          created_at?: string;
          created_by?: string;
          enabled?: boolean;
          failure_count?: number;
          generated_count?: number;
          id?: string;
          last_error?: string | null;
          next_date?: string | null;
          project_id?: string | null;
          retry_at?: string | null;
          template?: NonNullable<Json>;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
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
          {
            foreignKeyName: "recurrence_rules_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      reminder_events: {
        Row: {
          browser_claimed_at: string | null;
          created_at: string;
          delivered_at: string | null;
          detail: string;
          expires_at: string | null;
          href: string;
          id: string;
          kind: string;
          logical_key: string;
          milestone_id: string | null;
          plan_id: string | null;
          project_id: string | null;
          read_at: string | null;
          scheduled_at: string;
          score: number;
          snoozed_until: string | null;
          status: string;
          task_epoch: number | null;
          task_id: string | null;
          title: string;
          updated_at: string;
          user_id: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          browser_claimed_at?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          detail: string;
          expires_at?: string | null;
          href: string;
          id?: string;
          kind: string;
          logical_key: string;
          milestone_id?: string | null;
          plan_id?: string | null;
          project_id?: string | null;
          read_at?: string | null;
          scheduled_at: string;
          score?: number;
          snoozed_until?: string | null;
          status?: string;
          task_epoch?: number | null;
          task_id?: string | null;
          title: string;
          updated_at?: string;
          user_id: string;
          workspace_id: string;
        };
        Update: {
          browser_claimed_at?: string | null;
          created_at?: string;
          delivered_at?: string | null;
          detail?: string;
          expires_at?: string | null;
          href?: string;
          id?: string;
          kind?: string;
          logical_key?: string;
          milestone_id?: string | null;
          plan_id?: string | null;
          project_id?: string | null;
          read_at?: string | null;
          scheduled_at?: string;
          score?: number;
          snoozed_until?: string | null;
          status?: string;
          task_epoch?: number | null;
          task_id?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
          workspace_id?: string;
        };
        Relationships: [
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
          {
            foreignKeyName: "reminder_events_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "reminder_events_task_id_workspace_id_fkey";
            columns: ["task_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "reminder_events_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reminder_events_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      reminder_state: {
        Row: {
          action: string;
          created_at: string;
          id: string;
          project_id: string | null;
          reminder_key: string;
          task_id: string | null;
          until_at: string;
          updated_at: string;
          user_id: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          created_at?: string;
          id?: string;
          project_id?: string | null;
          reminder_key: string;
          task_id?: string | null;
          until_at: string;
          updated_at?: string;
          user_id: string;
          workspace_id: string;
        };
        Update: {
          action?: string;
          created_at?: string;
          id?: string;
          project_id?: string | null;
          reminder_key?: string;
          task_id?: string | null;
          until_at?: string;
          updated_at?: string;
          user_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reminder_state_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "reminder_state_task_id_workspace_id_fkey";
            columns: ["task_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "reminder_state_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reminder_state_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      service_catalog: {
        Row: {
          active: boolean;
          amount: number | null;
          billing_model: string;
          category: string;
          created_at: string;
          created_by: string;
          currency: string;
          details: NonNullable<Json>;
          id: string;
          name: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          amount?: number | null;
          billing_model: string;
          category: string;
          created_at?: string;
          created_by: string;
          currency: string;
          details?: NonNullable<Json>;
          id: string;
          name: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          active?: boolean;
          amount?: number | null;
          billing_model?: string;
          category?: string;
          created_at?: string;
          created_by?: string;
          currency?: string;
          details?: NonNullable<Json>;
          id?: string;
          name?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_catalog_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_catalog_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      subtasks: {
        Row: {
          completed_at: string | null;
          created_at: string;
          id: string;
          is_completed: boolean;
          position: number;
          task_id: string;
          title: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          id?: string;
          is_completed?: boolean;
          position: number;
          task_id: string;
          title: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          id?: string;
          is_completed?: boolean;
          position?: number;
          task_id?: string;
          title?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subtasks_task_id_workspace_id_fkey";
            columns: ["task_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "subtasks_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      task_intelligence: {
        Row: {
          created_at: string;
          id: string;
          milestone_id: string | null;
          needs_review: boolean;
          pinned: boolean;
          task_id: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          milestone_id?: string | null;
          needs_review?: boolean;
          pinned?: boolean;
          task_id: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          milestone_id?: string | null;
          needs_review?: boolean;
          pinned?: boolean;
          task_id?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_intelligence_milestone_id_workspace_id_fkey";
            columns: ["milestone_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "project_milestones";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "task_intelligence_task_id_workspace_id_fkey";
            columns: ["task_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "task_intelligence_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          archived_at: string | null;
          assigned_to: string | null;
          category: string;
          completed_at: string | null;
          created_at: string;
          created_by: string;
          description: string;
          due_at: string | null;
          due_date: string | null;
          estimated_minutes: number;
          id: string;
          notification_epoch: number;
          occurrence_key: string | null;
          original_scheduled_at: string | null;
          priority: string;
          project_id: string | null;
          recurrence_rule_id: string | null;
          repeat: string;
          status: string;
          tags: string[];
          title: string;
          updated_at: string;
          visibility: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          assigned_to?: string | null;
          category?: string;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string;
          description?: string;
          due_at?: string | null;
          due_date?: string | null;
          estimated_minutes?: number;
          id?: string;
          notification_epoch?: number;
          occurrence_key?: string | null;
          original_scheduled_at?: string | null;
          priority?: string;
          project_id?: string | null;
          recurrence_rule_id?: string | null;
          repeat?: string;
          status?: string;
          tags?: string[];
          title: string;
          updated_at?: string;
          visibility?: string;
          workspace_id: string;
        };
        Update: {
          archived_at?: string | null;
          assigned_to?: string | null;
          category?: string;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string;
          description?: string;
          due_at?: string | null;
          due_date?: string | null;
          estimated_minutes?: number;
          id?: string;
          notification_epoch?: number;
          occurrence_key?: string | null;
          original_scheduled_at?: string | null;
          priority?: string;
          project_id?: string | null;
          recurrence_rule_id?: string | null;
          repeat?: string;
          status?: string;
          tags?: string[];
          title?: string;
          updated_at?: string;
          visibility?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_recurrence_scope";
            columns: ["recurrence_rule_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "recurrence_rules";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "tasks_assigned_to_fkey";
            columns: ["assigned_to"];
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
            foreignKeyName: "tasks_project_id_workspace_id_fkey";
            columns: ["project_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "tasks_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      user_preferences: {
        Row: {
          created_at: string;
          updated_at: string;
          user_id: string;
          values: NonNullable<Json>;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          updated_at?: string;
          user_id: string;
          values?: NonNullable<Json>;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          updated_at?: string;
          user_id?: string;
          values?: NonNullable<Json>;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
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
          action_index: number;
          action_type: string;
          created_at: string;
          id: string;
          result_id: string | null;
          run_id: string;
          status: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          action_index: number;
          action_type: string;
          created_at?: string;
          id?: string;
          result_id?: string | null;
          run_id: string;
          status: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          action_index?: number;
          action_type?: string;
          created_at?: string;
          id?: string;
          result_id?: string | null;
          run_id?: string;
          status?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workflow_action_executions_run_id_workspace_id_fkey";
            columns: ["run_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "workflow_runs";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "workflow_action_executions_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workflow_events: {
        Row: {
          created_at: string;
          depth: number;
          id: string;
          kind: string;
          occurred_at: string;
          origin: string;
          payload: NonNullable<Json>;
          processed_at: string | null;
          project_id: string | null;
          source_key: string;
          subject_id: string | null;
          subject_type: string;
          target_rule_id: string | null;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          depth?: number;
          id?: string;
          kind: string;
          occurred_at?: string;
          origin: string;
          payload?: NonNullable<Json>;
          processed_at?: string | null;
          project_id?: string | null;
          source_key: string;
          subject_id?: string | null;
          subject_type: string;
          target_rule_id?: string | null;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          depth?: number;
          id?: string;
          kind?: string;
          occurred_at?: string;
          origin?: string;
          payload?: NonNullable<Json>;
          processed_at?: string | null;
          project_id?: string | null;
          source_key?: string;
          subject_id?: string | null;
          subject_type?: string;
          target_rule_id?: string | null;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workflow_events_target_rule_id_workspace_id_fkey";
            columns: ["target_rule_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "workflow_rules";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "workflow_events_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workflow_rules: {
        Row: {
          activated_at: string;
          config: NonNullable<Json>;
          created_at: string;
          created_by: string;
          enabled: boolean;
          id: string;
          name: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          activated_at?: string;
          config: NonNullable<Json>;
          created_at?: string;
          created_by: string;
          enabled?: boolean;
          id?: string;
          name: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          activated_at?: string;
          config?: NonNullable<Json>;
          created_at?: string;
          created_by?: string;
          enabled?: boolean;
          id?: string;
          name?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workflow_rules_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workflow_rules_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workflow_runs: {
        Row: {
          action_count: number;
          attempts: number;
          created_at: string;
          event_id: string | null;
          finished_at: string | null;
          id: string;
          reason: string | null;
          retry_at: string | null;
          rule_id: string;
          source_key: string;
          started_at: string;
          status: string;
          trigger_kind: string;
          updated_at: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          action_count?: number;
          attempts?: number;
          created_at?: string;
          event_id?: string | null;
          finished_at?: string | null;
          id?: string;
          reason?: string | null;
          retry_at?: string | null;
          rule_id: string;
          source_key: string;
          started_at?: string;
          status?: string;
          trigger_kind: string;
          updated_at?: string;
          workspace_id: string;
        };
        Update: {
          action_count?: number;
          attempts?: number;
          created_at?: string;
          event_id?: string | null;
          finished_at?: string | null;
          id?: string;
          reason?: string | null;
          retry_at?: string | null;
          rule_id?: string;
          source_key?: string;
          started_at?: string;
          status?: string;
          trigger_kind?: string;
          updated_at?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workflow_runs_event_id_workspace_id_fkey";
            columns: ["event_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "workflow_events";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "workflow_runs_rule_id_workspace_id_fkey";
            columns: ["rule_id", "workspace_id"];
            isOneToOne: false;
            referencedRelation: "workflow_rules";
            referencedColumns: ["id", "workspace_id"];
          },
          {
            foreignKeyName: "workflow_runs_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_memberships: {
        Row: {
          created_at: string;
          id: string;
          role: string;
          status: string;
          updated_at: string;
          user_id: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          role: string;
          status?: string;
          updated_at?: string;
          user_id: string;
          workspace_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_memberships_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workspace_memberships_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workspaces: {
        Row: {
          created_at: string;
          data_revision: number;
          id: string;
          name: string;
          owner_id: string;
          slug: string;
          type: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          data_revision?: number;
          id?: string;
          name: string;
          owner_id: string;
          slug: string;
          type?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          data_revision?: number;
          id?: string;
          name?: string;
          owner_id?: string;
          slug?: string;
          type?: string;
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
    Views: {
      [_ in never]: never;
    };
    Functions: {
      hamid_approve_intelligence: {
        Args: {
          p_command: Json;
          p_feature: string;
          p_operation: string;
          p_revision: number;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_business_command: {
        Args: {
          p_command: Json;
          p_operation: string;
          p_revision: number;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_business_copilot: {
        Args: { p_message?: string; p_workspace: string };
        Returns: Json;
      };
      hamid_business_read: {
        Args: {
          p_filters?: Json;
          p_id?: string;
          p_page?: number;
          p_query?: string;
          p_resource: string;
          p_sort?: string;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_commit_workspace: {
        Args: {
          p_changes: Json;
          p_kind?: string;
          p_operation: string;
          p_revision: number;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_focus_transition: {
        Args: {
          p_action: string;
          p_operation: string;
          p_planned?: number;
          p_session?: string;
          p_task?: string;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_import_workspace: {
        Args: {
          p_changes: Json;
          p_operation: string;
          p_revision: number;
          p_sessions?: Json;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_intelligence_health: {
        Args: { p_workspace: string };
        Returns: Json;
      };
      hamid_intelligence_snapshot: {
        Args: { p_revision: number; p_workspace: string };
        Returns: Json;
      };
      hamid_notification_command: {
        Args: {
          p_command: Json;
          p_operation: string;
          p_revision: number;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_planner_command: {
        Args: {
          p_command: Json;
          p_operation: string;
          p_revision: number;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_provision_founder: {
        Args: { p_display_name: string; p_user_id: string };
        Returns: string;
      };
      hamid_recurrence_command: {
        Args: {
          p_command: Json;
          p_operation: string;
          p_revision: number;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_reflection_command: {
        Args: {
          p_command: Json;
          p_operation: string;
          p_revision: number;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_workflow_command: {
        Args: {
          p_command: Json;
          p_operation: string;
          p_revision: number;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_workflow_history: {
        Args: {
          p_before?: string;
          p_before_id?: string;
          p_limit?: number;
          p_workspace: string;
        };
        Returns: Json;
      };
      hamid_workspace_snapshot: {
        Args: {
          p_after?: string;
          p_limit?: number;
          p_revision?: number;
          p_workspace: string;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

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
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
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
    Enums: {},
  },
} as const;
