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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      customers: {
        Row: {
          address: string | null
          created_at: string | null
          email: string | null
          enterprise_id: string
          first_seen_at: string | null
          id: string
          last_seen_at: string | null
          name: string | null
          phone_number: string
          synced_at: string | null
          total_purchases_amount: number | null
          total_purchases_count: number | null
          updated_at: string | null
          version: number | null
        }
        Insert: {
          address?: string | null
          created_at?: string | null
          email?: string | null
          enterprise_id: string
          first_seen_at?: string | null
          id?: string
          last_seen_at?: string | null
          name?: string | null
          phone_number: string
          synced_at?: string | null
          total_purchases_amount?: number | null
          total_purchases_count?: number | null
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          address?: string | null
          created_at?: string | null
          email?: string | null
          enterprise_id?: string
          first_seen_at?: string | null
          id?: string
          last_seen_at?: string | null
          name?: string | null
          phone_number?: string
          synced_at?: string | null
          total_purchases_amount?: number | null
          total_purchases_count?: number | null
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_enterprise_id_fkey"
            columns: ["enterprise_id"]
            isOneToOne: false
            referencedRelation: "enterprises"
            referencedColumns: ["id"]
          },
        ]
      }
      enterprises: {
        Row: {
          address: string | null
          business_name: string | null
          category: string | null
          created_at: string | null
          id: string
          last_sync_at: string | null
          payment_methods_details: Json | null
          phone_number: string
          tagline: string | null
          theme_color: string | null
          updated_at: string | null
        }
        Insert: {
          address?: string | null
          business_name?: string | null
          category?: string | null
          created_at?: string | null
          id: string
          last_sync_at?: string | null
          payment_methods_details?: Json | null
          phone_number: string
          tagline?: string | null
          theme_color?: string | null
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          business_name?: string | null
          category?: string | null
          created_at?: string | null
          id?: string
          last_sync_at?: string | null
          payment_methods_details?: Json | null
          phone_number?: string
          tagline?: string | null
          theme_color?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      invoices: {
        Row: {
          converted_receipt_id: string | null
          created_at: string | null
          customer_id: string
          customer_name: string
          customer_phone: string
          discount: number | null
          due_date: string | null
          enterprise_id: string
          id: string
          invoice_number: string
          items: Json
          notes: string | null
          payment_method_label: string | null
          payment_method_type: string | null
          status: Database["public"]["Enums"]["invoice_status"] | null
          subtotal: number
          synced_at: string | null
          tax: number | null
          total_amount: number
          updated_at: string | null
          version: number | null
        }
        Insert: {
          converted_receipt_id?: string | null
          created_at?: string | null
          customer_id: string
          customer_name: string
          customer_phone: string
          discount?: number | null
          due_date?: string | null
          enterprise_id: string
          id?: string
          invoice_number: string
          items: Json
          notes?: string | null
          payment_method_label?: string | null
          payment_method_type?: string | null
          status?: Database["public"]["Enums"]["invoice_status"] | null
          subtotal: number
          synced_at?: string | null
          tax?: number | null
          total_amount: number
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          converted_receipt_id?: string | null
          created_at?: string | null
          customer_id?: string
          customer_name?: string
          customer_phone?: string
          discount?: number | null
          due_date?: string | null
          enterprise_id?: string
          id?: string
          invoice_number?: string
          items?: Json
          notes?: string | null
          payment_method_label?: string | null
          payment_method_type?: string | null
          status?: Database["public"]["Enums"]["invoice_status"] | null
          subtotal?: number
          synced_at?: string | null
          tax?: number | null
          total_amount?: number
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_converted_receipt_id_fkey"
            columns: ["converted_receipt_id"]
            isOneToOne: false
            referencedRelation: "receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_enterprise_id_fkey"
            columns: ["enterprise_id"]
            isOneToOne: false
            referencedRelation: "enterprises"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          created_at: string | null
          description: string | null
          enterprise_id: string
          id: string
          is_active: boolean | null
          low_stock_threshold: number | null
          name: string
          price: number
          sku: string | null
          stock_quantity: number
          synced_at: string | null
          updated_at: string | null
          version: number | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          enterprise_id: string
          id?: string
          is_active?: boolean | null
          low_stock_threshold?: number | null
          name: string
          price: number
          sku?: string | null
          stock_quantity?: number
          synced_at?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          enterprise_id?: string
          id?: string
          is_active?: boolean | null
          low_stock_threshold?: number | null
          name?: string
          price?: number
          sku?: string | null
          stock_quantity?: number
          synced_at?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_enterprise_id_fkey"
            columns: ["enterprise_id"]
            isOneToOne: false
            referencedRelation: "enterprises"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          last_seen_at: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          id: string
          last_seen_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          last_seen_at?: string | null
        }
        Relationships: []
      }
      receipts: {
        Row: {
          created_at: string | null
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          discount: number | null
          enterprise_id: string
          id: string
          items: Json
          notes: string | null
          payment_method_label: string
          payment_method_type: string
          receipt_number: string
          status: Database["public"]["Enums"]["receipt_status"] | null
          subtotal: number
          synced_at: string | null
          tax: number | null
          total_amount: number
          updated_at: string | null
          version: number | null
        }
        Insert: {
          created_at?: string | null
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          discount?: number | null
          enterprise_id: string
          id?: string
          items: Json
          notes?: string | null
          payment_method_label: string
          payment_method_type: string
          receipt_number: string
          status?: Database["public"]["Enums"]["receipt_status"] | null
          subtotal: number
          synced_at?: string | null
          tax?: number | null
          total_amount: number
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          created_at?: string | null
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          discount?: number | null
          enterprise_id?: string
          id?: string
          items?: Json
          notes?: string | null
          payment_method_label?: string
          payment_method_type?: string
          receipt_number?: string
          status?: Database["public"]["Enums"]["receipt_status"] | null
          subtotal?: number
          synced_at?: string | null
          tax?: number | null
          total_amount?: number
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "receipts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_enterprise_id_fkey"
            columns: ["enterprise_id"]
            isOneToOne: false
            referencedRelation: "enterprises"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_log: {
        Row: {
          conflict_resolution: string | null
          enterprise_id: string | null
          id: string
          operation: string
          record_id: string | null
          synced_at: string | null
          table_name: string
        }
        Insert: {
          conflict_resolution?: string | null
          enterprise_id?: string | null
          id?: string
          operation: string
          record_id?: string | null
          synced_at?: string | null
          table_name: string
        }
        Update: {
          conflict_resolution?: string | null
          enterprise_id?: string | null
          id?: string
          operation?: string
          record_id?: string | null
          synced_at?: string | null
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_log_enterprise_id_fkey"
            columns: ["enterprise_id"]
            isOneToOne: false
            referencedRelation: "enterprises"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      generate_invoice_number: {
        Args: { p_enterprise_id: string }
        Returns: string
      }
      generate_receipt_number: {
        Args: { p_enterprise_id: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      invoice_status: "draft" | "sent" | "confirmed" | "cancelled" | "expired"
      receipt_status: "completed" | "voided" | "refunded"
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
      app_role: ["admin", "moderator", "user"],
      invoice_status: ["draft", "sent", "confirmed", "cancelled", "expired"],
      receipt_status: ["completed", "voided", "refunded"],
    },
  },
} as const
