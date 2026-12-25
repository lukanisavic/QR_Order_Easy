export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      categories: {
        Row: {
          created_at: string
          id: string
          image_url: string | null
          menu_group: string
          name: string
          position: number
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url?: string | null
          menu_group?: string
          name: string
          position?: number
          venue_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string | null
          menu_group?: string
          name?: string
          position?: number
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string | null
          id: string
          message: string
          name: string
          phone: string | null
          read_at: string | null
          venue_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          message: string
          name: string
          phone?: string | null
          read_at?: string | null
          venue_name?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          message?: string
          name?: string
          phone?: string | null
          read_at?: string | null
          venue_name?: string | null
        }
        Relationships: []
      }
      daily_product_stats: {
        Row: {
          day: string
          product_name: string
          quantity: number
          updated_at: string
          venue_id: string
        }
        Insert: {
          day: string
          product_name: string
          quantity?: number
          updated_at?: string
          venue_id: string
        }
        Update: {
          day?: string
          product_name?: string
          quantity?: number
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_product_stats_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_venue_stats: {
        Row: {
          day: string
          orders_count: number
          rejected_count: number
          serve_seconds_sum: number
          served_count: number
          updated_at: string
          venue_id: string
        }
        Insert: {
          day: string
          orders_count?: number
          rejected_count?: number
          serve_seconds_sum?: number
          served_count?: number
          updated_at?: string
          venue_id: string
        }
        Update: {
          day?: string
          orders_count?: number
          rejected_count?: number
          serve_seconds_sum?: number
          served_count?: number
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_venue_stats_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          name_snapshot: string
          note: string | null
          order_id: string
          price_snapshot: number
          product_id: string | null
          quantity: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name_snapshot: string
          note?: string | null
          order_id: string
          price_snapshot: number
          product_id?: string | null
          quantity: number
        }
        Update: {
          created_at?: string
          id?: string
          name_snapshot?: string
          note?: string | null
          order_id?: string
          price_snapshot?: number
          product_id?: string | null
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          accepted_by_name: string | null
          created_at: string
          daily_number: number
          device_token: string
          id: string
          note: string | null
          order_day: string
          preparing_at: string | null
          ready_at: string | null
          reject_reason: string | null
          rejected_at: string | null
          served_at: string | null
          served_by: string | null
          served_by_name: string | null
          stats_counted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          table_id: string | null
          table_name: string | null
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          accepted_by_name?: string | null
          created_at?: string
          daily_number?: number
          device_token: string
          id?: string
          note?: string | null
          order_day?: string
          preparing_at?: string | null
          ready_at?: string | null
          reject_reason?: string | null
          rejected_at?: string | null
          served_at?: string | null
          served_by?: string | null
          served_by_name?: string | null
          stats_counted_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          table_id?: string | null
          table_name?: string | null
          venue_id: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          accepted_by_name?: string | null
          created_at?: string
          daily_number?: number
          device_token?: string
          id?: string
          note?: string | null
          order_day?: string
          preparing_at?: string | null
          ready_at?: string | null
          reject_reason?: string | null
          rejected_at?: string | null
          served_at?: string | null
          served_by?: string | null
          served_by_name?: string | null
          stats_counted_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          table_id?: string | null
          table_name?: string | null
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_served_by_fkey"
            columns: ["served_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_table_fk"
            columns: ["table_id", "venue_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id", "venue_id"]
          },
          {
            foreignKeyName: "orders_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string
          created_at: string
          description: string | null
          id: string
          is_hidden: boolean
          is_unavailable: boolean
          name: string
          position: number
          price: number
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_hidden?: boolean
          is_unavailable?: boolean
          name: string
          position?: number
          price: number
          venue_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_hidden?: boolean
          is_unavailable?: boolean
          name?: string
          position?: number
          price?: number
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_fk"
            columns: ["category_id", "venue_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "venue_id"]
          },
          {
            foreignKeyName: "products_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          role: Database["public"]["Enums"]["user_role"]
          username: string
          venue_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          role: Database["public"]["Enums"]["user_role"]
          username: string
          venue_id?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          username?: string
          venue_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      service_requests: {
        Row: {
          created_at: string
          device_token: string
          id: string
          kind: Database["public"]["Enums"]["service_request_kind"]
          resolved_at: string | null
          resolved_by: string | null
          resolved_by_name: string | null
          table_id: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_token: string
          id?: string
          kind: Database["public"]["Enums"]["service_request_kind"]
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_by_name?: string | null
          table_id: string
          venue_id: string
        }
        Update: {
          created_at?: string
          device_token?: string
          id?: string
          kind?: Database["public"]["Enums"]["service_request_kind"]
          resolved_at?: string | null
          resolved_by?: string | null
          resolved_by_name?: string | null
          table_id?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_table_fk"
            columns: ["table_id", "venue_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id", "venue_id"]
          },
          {
            foreignKeyName: "service_requests_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      tables: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          number: number
          token: string
          venue_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          number: number
          token?: string
          venue_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          number?: number
          token?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tables_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venues: {
        Row: {
          brand_color: string | null
          created_at: string
          first_menu_group: string
          id: string
          logo_url: string | null
          name: string
          paid_until: string | null
          status: Database["public"]["Enums"]["venue_status"]
          trial_ends_at: string | null
        }
        ComputedFields: never
        Insert: {
          brand_color?: string | null
          created_at?: string
          first_menu_group?: string
          id?: string
          logo_url?: string | null
          name: string
          paid_until?: string | null
          status?: Database["public"]["Enums"]["venue_status"]
          trial_ends_at?: string | null
        }
        Update: {
          brand_color?: string | null
          created_at?: string
          first_menu_group?: string
          id?: string
          logo_url?: string | null
          name?: string
          paid_until?: string | null
          status?: Database["public"]["Enums"]["venue_status"]
          trial_ends_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_platform_stats: { Args: never; Returns: Json }
      auth_throttle_blocked: {
        Args: {
          p_ip: string
          p_key: string
          p_max_ip: number
          p_max_key: number
          p_max_pair: number
          p_scope: string
          p_window_seconds: number
        }
        Returns: boolean
      }
      auth_throttle_clear: {
        Args: { p_ip: string; p_key: string; p_scope: string }
        Returns: undefined
      }
      auth_throttle_purge_test: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      auth_throttle_hit: {
        Args: {
          p_ip: string
          p_key: string
          p_max_ip: number
          p_max_key: number
          p_max_pair: number
          p_scope: string
          p_window_seconds: number
        }
        Returns: boolean
      }
      auth_throttle_record: {
        Args: { p_ip: string; p_key: string; p_scope: string }
        Returns: undefined
      }
      cleanup_delete_venue: {
        Args: { p_venue_id: string }
        Returns: undefined
      }
      create_service_request: {
        Args: { p_device_token: string; p_kind: string; p_table_token: string }
        Returns: Json
      }
      cron_job_schedules: {
        Args: never
        Returns: { active: boolean; command: string; jobname: string; schedule: string }[]
      }
      delete_old_orders: { Args: never; Returns: Json }
      get_device_orders: {
        Args: { p_device_token: string; p_table_token: string }
        Returns: Json
      }
      get_guest_menu: { Args: { p_token: string }; Returns: Json }
      orphan_auth_user_id: { Args: { p_email: string }; Returns: string }
      orphan_owner_auth_user_id: { Args: { p_email: string }; Returns: string }
      reorder_categories: {
        Args: { p_ids: string[]; p_venue_id: string }
        Returns: number
      }
      revoke_user_sessions: { Args: { p_user_id: string }; Returns: undefined }
      set_order_status: {
        Args: {
          p_new_status: Database["public"]["Enums"]["order_status"]
          p_order_id: string
          p_reason?: string
        }
        Returns: Json
      }
      stats_product_totals: {
        Args: { p_from: string; p_period: string; p_to: string; p_venue_id: string }
        Returns: { period_start: string; product_name: string; quantity: number }[]
      }
      stats_venue_totals: {
        Args: { p_from: string; p_period: string; p_to: string; p_venue_id: string }
        Returns: {
          orders_count: number
          period_start: string
          rejected_count: number
          serve_seconds_sum: number
          served_count: number
        }[]
      }
      submit_order: {
        Args: {
          p_device_token: string
          p_expected_prices?: Json
          p_idempotency_key?: string
          p_items: Json
          p_note?: string
          p_table_token: string
        }
        Returns: Json
      }
    }
    Enums: {
      order_status:
        | "pending"
        | "accepted"
        | "preparing"
        | "ready"
        | "served"
        | "rejected"
      service_request_kind: "waiter" | "pay_card" | "pay_cash"
      user_role: "superadmin" | "owner" | "staff"
      venue_status: "pending" | "trial" | "active" | "disabled" | "rejected"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      order_status: [
        "pending",
        "accepted",
        "preparing",
        "ready",
        "served",
        "rejected",
      ],
      service_request_kind: ["waiter", "pay_card", "pay_cash"],
      user_role: ["superadmin", "owner", "staff"],
      venue_status: ["pending", "trial", "active", "disabled", "rejected"],
    },
  },
} as const
