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
    PostgrestVersion: "12.2.3"
  }
  public: {
    Tables: {
      access_logs: {
        Row: {
          accessed_at: string | null
          action_type: string
          id: number
          record_id: number | null
          table_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accessed_at?: string | null
          action_type: string
          id?: never
          record_id?: number | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          accessed_at?: string | null
          action_type?: string
          id?: never
          record_id?: number | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      activity_logs: {
        Row: {
          action_type: string
          amount: number | null
          created_at: string
          id: number
          item_description: string | null
          location: string | null
          quantity: number | null
          table_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          amount?: number | null
          created_at?: string
          id?: number
          item_description?: string | null
          location?: string | null
          quantity?: number | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          action_type?: string
          amount?: number | null
          created_at?: string
          id?: number
          item_description?: string | null
          location?: string | null
          quantity?: number | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      bank_transactions: {
        Row: {
          account_id: string
          account_name: string
          amount: number
          created_at: string
          description: string
          id: string
          matched_expense_id: string | null
          matched_sale_id: string | null
          payment_method: string
          reconciled: boolean
          reference: string
          transaction_date: string
          type: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          account_name?: string
          amount: number
          created_at?: string
          description?: string
          id?: string
          matched_expense_id?: string | null
          matched_sale_id?: string | null
          payment_method?: string
          reconciled?: boolean
          reference?: string
          transaction_date?: string
          type: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          account_id?: string
          account_name?: string
          amount?: number
          created_at?: string
          description?: string
          id?: string
          matched_expense_id?: string | null
          matched_sale_id?: string | null
          payment_method?: string
          reconciled?: boolean
          reference?: string
          transaction_date?: string
          type?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "company_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      company_accounts: {
        Row: {
          account_number: string
          bank_name: string
          created_at: string
          current_balance: number
          id: string
          name: string
          opening_balance: number
          type: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_number: string
          bank_name?: string
          created_at?: string
          current_balance?: number
          id?: string
          name: string
          opening_balance?: number
          type?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          account_number?: string
          bank_name?: string
          created_at?: string
          current_balance?: number
          id?: string
          name?: string
          opening_balance?: number
          type?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      customers: {
        Row: {
          address: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          description: string
          expense_date: string
          id: number
          location: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          created_at?: string
          description: string
          expense_date?: string
          id?: never
          location: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          description?: string
          expense_date?: string
          id?: never
          location?: string
          user_id?: string
        }
        Relationships: []
      }
      installation_requests: {
        Row: {
          created_at: string
          expenses: number
          id: number
          installation_cost: number
          installed_at: string | null
          location: string
          notes: string | null
          price: number
          product_name: string
          sale_id: number | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expenses?: number
          id?: never
          installation_cost?: number
          installed_at?: string | null
          location?: string
          notes?: string | null
          price?: number
          product_name: string
          sale_id?: number | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expenses?: number
          id?: never
          installation_cost?: number
          installed_at?: string | null
          location?: string
          notes?: string | null
          price?: number
          product_name?: string
          sale_id?: number | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "installation_requests_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      installations: {
        Row: {
          amount: number
          created_at: string
          description: string
          id: number
          installation_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          description: string
          id?: number
          installation_date?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          id?: number
          installation_date?: string
          user_id?: string
        }
        Relationships: []
      }
      "inventory list": {
        Row: {
          features: string[] | null
          id: number
          image_url: string | null
          "Item Description": string
          location: string
          Price: number | null
          Quantity: number | null
          Total: number | null
        }
        ComputedFields: never
        Insert: {
          features?: string[] | null
          id?: number
          image_url?: string | null
          "Item Description": string
          location?: string
          Price?: number | null
          Quantity?: number | null
          Total?: number | null
        }
        Update: {
          features?: string[] | null
          id?: number
          image_url?: string | null
          "Item Description"?: string
          location?: string
          Price?: number | null
          Quantity?: number | null
          Total?: number | null
        }
        Relationships: []
      }
      invoice_items: {
        Row: {
          amount: number
          created_at: string
          description: string
          id: number
          invoice_id: number | null
          item_id: number | null
          quantity: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          description: string
          id?: number
          invoice_id?: number | null
          item_id?: number | null
          quantity: number
          unit_price: number
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          id?: number
          invoice_id?: number | null
          item_id?: number | null
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          created_at: string
          customer_address: string | null
          customer_id: string | null
          customer_name: string
          customer_phone: string | null
          due_date: string | null
          id: number
          invoice_date: string
          invoice_number: string
          notes: string | null
          subtotal: number
          tax_amount: number
          tax_rate: number | null
          total_amount: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_address?: string | null
          customer_id?: string | null
          customer_name: string
          customer_phone?: string | null
          due_date?: string | null
          id?: number
          invoice_date?: string
          invoice_number: string
          notes?: string | null
          subtotal?: number
          tax_amount?: number
          tax_rate?: number | null
          total_amount?: number
          user_id: string
        }
        Update: {
          created_at?: string
          customer_address?: string | null
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string | null
          due_date?: string | null
          id?: number
          invoice_date?: string
          invoice_number?: string
          notes?: string | null
          subtotal?: number
          tax_amount?: number
          tax_rate?: number | null
          total_amount?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_assignments: {
        Row: {
          assigned_by: string | null
          created_at: string
          id: number
          profile_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          created_at?: string
          id?: number
          profile_id?: string | null
        }
        Update: {
          assigned_by?: string | null
          created_at?: string
          id?: number
          profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_assignments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id: string
          role?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          role?: string
        }
        Relationships: []
      }
      purchases: {
        Row: {
          created_at: string
          id: string
          inventory_id: number | null
          invoice_ref: string
          item_name: string
          location: string
          notes: string | null
          payment_account: string
          purchase_date: string
          quantity: number
          retail_price: number
          total_cost: number
          unit_cost_price: number
          updated_at: string
          user_id: string | null
          vendor_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inventory_id?: number | null
          invoice_ref?: string
          item_name: string
          location?: string
          notes?: string | null
          payment_account?: string
          purchase_date?: string
          quantity: number
          retail_price?: number
          total_cost: number
          unit_cost_price: number
          updated_at?: string
          user_id?: string | null
          vendor_name: string
        }
        Update: {
          created_at?: string
          id?: string
          inventory_id?: number | null
          invoice_ref?: string
          item_name?: string
          location?: string
          notes?: string | null
          payment_account?: string
          purchase_date?: string
          quantity?: number
          retail_price?: number
          total_cost?: number
          unit_cost_price?: number
          updated_at?: string
          user_id?: string | null
          vendor_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchases_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          actual_purchase_price: number | null
          amount_paid: number
          customer_id: string | null
          id: number
          item_id: number | null
          notes: string | null
          payment_status: string
          quantity: number
          sale_date: string
          sale_price: number
          total_amount: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_purchase_price?: number | null
          amount_paid?: number
          customer_id?: string | null
          id?: number
          item_id?: number | null
          notes?: string | null
          payment_status?: string
          quantity: number
          sale_date?: string
          sale_price: number
          total_amount: number
          user_id: string
        }
        Update: {
          actual_purchase_price?: number | null
          amount_paid?: number
          customer_id?: string | null
          id?: number
          item_id?: number | null
          notes?: string | null
          payment_status?: string
          quantity?: number
          sale_date?: string
          sale_price?: number
          total_amount?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory list"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      inventory_items: {
        Row: {
          features: string[] | null
          id: number | null
          image_url: string | null
          "Item Description": string | null
          location: string | null
          Price: number | null
          Quantity: number | null
          Total: number | null
        }
        ComputedFields: never
        Insert: {
          features?: string[] | null
          id?: number | null
          image_url?: string | null
          "Item Description"?: string | null
          location?: string | null
          Price?: number | null
          Quantity?: number | null
          Total?: number | null
        }
        Update: {
          features?: string[] | null
          id?: number | null
          image_url?: string | null
          "Item Description"?: string | null
          location?: string | null
          Price?: number | null
          Quantity?: number | null
          Total?: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      delete_multiple_inventory_items: {
        Args: { item_ids: number[] }
        Returns: undefined
      }
      get_current_user_role: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_dashboard_summary: {
        Args: {
          p_cost_overrides?: Json
          p_end_at?: string
          p_location?: string
          p_prev_end_at?: string
          p_prev_start_at?: string
          p_start_at?: string
          p_time_range?: string
          p_timezone?: string
        }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      record_stock_purchase: {
        Args: {
          p_inventory_id?: number
          p_invoice_ref?: string
          p_item_name: string
          p_location?: string
          p_notes?: string
          p_payment_account?: string
          p_purchase_date?: string
          p_quantity: number
          p_retail_price?: number
          p_unit_cost_price: number
          p_update_retail_price?: boolean
          p_vendor_name: string
        }
        Returns: Json
      }
      upsert_inventory_item: {
        Args: {
          p_item_description: string
          p_location?: string
          p_price: number
          p_quantity: number
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "uploader" | "user" | "inventory_manager"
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
      app_role: ["admin", "uploader", "user", "inventory_manager"],
    },
  },
} as const
