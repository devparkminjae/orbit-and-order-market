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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          blocked_reason: string | null
          blocked_until: string | null
          bot_active: boolean
          cash: number
          country: string | null
          created_at: string
          currency: string
          id: string
          is_admin: boolean
          is_bot: boolean
          language: string | null
          last_seen_at: string | null
          plan: string
          plan_expires_at: string | null
          username: string
        }
        ComputedFields: never
        Insert: {
          blocked_reason?: string | null
          blocked_until?: string | null
          bot_active?: boolean
          cash?: number
          country?: string | null
          created_at?: string
          currency?: string
          id: string
          is_admin?: boolean
          is_bot?: boolean
          language?: string | null
          last_seen_at?: string | null
          plan?: string
          plan_expires_at?: string | null
          username: string
        }
        Update: {
          blocked_reason?: string | null
          blocked_until?: string | null
          bot_active?: boolean
          cash?: number
          country?: string | null
          created_at?: string
          currency?: string
          id?: string
          is_admin?: boolean
          is_bot?: boolean
          language?: string | null
          last_seen_at?: string | null
          plan?: string
          plan_expires_at?: string | null
          username?: string
        }
        Relationships: []
      }
      ai_candle_decisions: {
        Row: {
          bucket: number
          chosen_side: string | null
          stock_id: string
          trigger_side: string | null
        }
        ComputedFields: never
        Insert: {
          bucket: number
          chosen_side?: string | null
          stock_id: string
          trigger_side?: string | null
        }
        Update: {
          bucket?: number
          chosen_side?: string | null
          stock_id?: string
          trigger_side?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_candle_decisions_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: true
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_stock_controls: {
        Row: {
          direction: string | null
          reference_price: number | null
          stock_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          direction?: string | null
          reference_price?: number | null
          stock_id: string
          updated_at?: string
        }
        Update: {
          direction?: string | null
          reference_price?: number | null
          stock_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_stock_controls_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: true
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          enabled: boolean
          key: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled: boolean
          key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "app_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_transfers: {
        Row: {
          amount: number
          created_at: string
          id: string
          kind: string
          recipient_id: string
          recipient_name: string
          sender_id: string
          sender_name: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id: string
          kind: string
          recipient_id: string
          recipient_name: string
          sender_id: string
          sender_name: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          kind?: string
          recipient_id?: string
          recipient_name?: string
          sender_id?: string
          sender_name?: string
        }
        Relationships: []
      }
      companies: {
        Row: {
          created_at: string
          id: string
          logo_path: string | null
          name: string
          owner_id: string
          stock_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          logo_path?: string | null
          name: string
          owner_id: string
          stock_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          logo_path?: string | null
          name?: string
          owner_id?: string
          stock_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: true
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      company_inventory: {
        Row: {
          company_id: string
          product: string
          qty: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          product: string
          qty?: number
        }
        Update: {
          company_id?: string
          product?: string
          qty?: number
        }
        Relationships: [
          {
            foreignKeyName: "company_inventory_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_sales: {
        Row: {
          company_id: string
          created_at: string
          id: string
          offered: number
          price: number
          product: string
          revenue: number
          sold: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          offered: number
          price: number
          product: string
          revenue: number
          sold: number
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          offered?: number
          price?: number
          product?: string
          revenue?: number
          sold?: number
        }
        Relationships: [
          {
            foreignKeyName: "company_sales_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_dividends: {
        Row: {
          amount: number
          created_at: string
          dividend_date: string
          id: string
          plan: string
          rate: number
          stock_value: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          dividend_date: string
          id?: string
          plan: string
          rate: number
          stock_value: number
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          dividend_date?: string
          id?: string
          plan?: string
          rate?: number
          stock_value?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_dividends_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      holdings: {
        Row: {
          avg_cost: number
          qty: number
          stock_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avg_cost?: number
          qty?: number
          stock_id: string
          user_id: string
        }
        Update: {
          avg_cost?: number
          qty?: number
          stock_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "holdings_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      leveraged_positions: {
        Row: {
          closed_at: string | null
          created_at: string
          entry_price: number
          exit_price: number | null
          id: string
          margin: number
          multiplier: number
          payout: number | null
          state: string
          stock_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          entry_price: number
          exit_price?: number | null
          id?: string
          margin: number
          multiplier: number
          payout?: number | null
          state?: string
          stock_id: string
          user_id: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          entry_price?: number
          exit_price?: number | null
          id?: string
          margin?: number
          multiplier?: number
          payout?: number | null
          state?: string
          stock_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leveraged_positions_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leveraged_positions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      market_index_members: {
        Row: {
          index_id: string
          stock_id: string
        }
        ComputedFields: never
        Insert: {
          index_id: string
          stock_id: string
        }
        Update: {
          index_id?: string
          stock_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_index_members_index_id_fkey"
            columns: ["index_id"]
            isOneToOne: false
            referencedRelation: "market_indices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "market_index_members_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      market_indices: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      market_treemaps: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          stock_ids: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          stock_ids: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          stock_ids?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      news: {
        Row: {
          body: string
          created_at: string
          id: string
          stock_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          stock_id?: string | null
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          stock_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      news_stock_impacts: {
        Row: {
          news_id: string
          publication_price: number
          reason: string
          sentiment: string
          stock_id: string
        }
        ComputedFields: never
        Insert: {
          news_id: string
          publication_price: number
          reason?: string
          sentiment: string
          stock_id: string
        }
        Update: {
          news_id?: string
          publication_price?: number
          reason?: string
          sentiment?: string
          stock_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_stock_impacts_news_id_fkey"
            columns: ["news_id"]
            isOneToOne: false
            referencedRelation: "news"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_stock_impacts_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          fee_reserved: number
          id: string
          price: number
          qty: number
          remaining: number
          side: string
          status: string
          stock_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fee_reserved?: number
          id?: string
          price: number
          qty: number
          remaining: number
          side: string
          status?: string
          stock_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          fee_reserved?: number
          id?: string
          price?: number
          qty?: number
          remaining?: number
          side?: string
          status?: string
          stock_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_krw: number
          created_at: string
          entitlement_ends_at: string | null
          entitlement_starts_at: string | null
          id: string
          payapp_mul_no: string | null
          plan: string
          provider: string
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_krw: number
          created_at?: string
          entitlement_ends_at?: string | null
          entitlement_starts_at?: string | null
          id: string
          payapp_mul_no?: string | null
          plan: string
          provider?: string
          state?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_krw?: number
          created_at?: string
          entitlement_ends_at?: string | null
          entitlement_starts_at?: string | null
          id?: string
          payapp_mul_no?: string | null
          plan?: string
          provider?: string
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      sim_meta: {
        Row: {
          k: string
          ts: string
        }
        ComputedFields: never
        Insert: {
          k: string
          ts?: string
        }
        Update: {
          k?: string
          ts?: string
        }
        Relationships: []
      }
      stock_asset_reports: {
        Row: {
          assets: number
          created_at: string
          quarter: number
          stock_id: string
        }
        ComputedFields: never
        Insert: {
          assets: number
          created_at?: string
          quarter: number
          stock_id: string
        }
        Update: {
          assets?: number
          created_at?: string
          quarter?: number
          stock_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_asset_reports_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_managers: {
        Row: {
          manager_id: string
          stock_id: string
        }
        ComputedFields: never
        Insert: {
          manager_id: string
          stock_id: string
        }
        Update: {
          manager_id?: string
          stock_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_managers_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: true
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      stocks: {
        Row: {
          created_at: string
          delisted: boolean
          id: string
          last_price: number
          logo_url: string | null
          market: string
          name: string
          owner_id: string | null
          symbol: string
          total_shares: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delisted?: boolean
          id?: string
          last_price: number
          logo_url?: string | null
          market?: string
          name: string
          owner_id?: string | null
          symbol: string
          total_shares: number
        }
        Update: {
          created_at?: string
          delisted?: boolean
          id?: string
          last_price?: number
          logo_url?: string | null
          market?: string
          name?: string
          owner_id?: string | null
          symbol?: string
          total_shares?: number
        }
        Relationships: []
      }
      trades: {
        Row: {
          buyer_fee: number
          buyer_id: string
          created_at: string
          id: number
          price: number
          qty: number
          seller_id: string
          stock_id: string
        }
        ComputedFields: never
        Insert: {
          buyer_fee?: number
          buyer_id: string
          created_at?: string
          id?: number
          price: number
          qty: number
          seller_id: string
          stock_id: string
        }
        Update: {
          buyer_fee?: number
          buyer_id?: string
          created_at?: string
          id?: number
          price?: number
          qty?: number
          seller_id?: string
          stock_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trades_stock_id_fkey"
            columns: ["stock_id"]
            isOneToOne: false
            referencedRelation: "stocks"
            referencedColumns: ["id"]
          },
        ]
      }
      technical_admin_audit_log: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          details: Json
          id: number
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          details?: Json
          id?: number
          target_user_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          details?: Json
          id?: number
          target_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "technical_admin_audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "technical_admin_audit_log_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role: string
          user_id: string
        }
        Update: {
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _ai_completed_candle_signal: {
        Args: { p_bucket: number; p_stock: string }
        Returns: string
      }
      _cancel_order: {
        Args: { p_order: string; p_user: string }
        Returns: undefined
      }
      _clear_ai_orders: {
        Args: { p_before?: string; p_bot?: string; p_buy_only?: boolean }
        Returns: undefined
      }
      _distribute_buyer_fee: {
        Args: { p_fee: number; p_stock: string }
        Returns: undefined
      }
      _leveraged_value: {
        Args: {
          p_current: number
          p_entry: number
          p_margin: number
          p_multiplier: number
        }
        Returns: number
      }
      _paid_plan_at: { Args: { p_at: string; p_user: string }; Returns: string }
      _place_order: {
        Args: {
          p_price: number
          p_qty: number
          p_side: string
          p_stock: string
          p_type: string
          p_user: string
        }
        Returns: Json
      }
      _sync_paid_plan: { Args: { p_user: string }; Returns: undefined }
      admin_ai_list: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_ai_status: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_delete_company: { Args: { p_company: string }; Returns: Json }
      admin_issue_more_shares: {
        Args: { p_shares: number; p_stock: string }
        Returns: number
      }
      admin_issue_stock: {
        Args: {
          p_logo_path?: string
          p_market?: string
          p_name: string
          p_price: number
          p_shares: number
        }
        Returns: string
      }
      admin_reset_ai_cash: { Args: { p_cash: number }; Returns: Json }
      admin_reset_one_ai: { Args: { p_bot: string }; Returns: undefined }
      admin_set_ai_count: { Args: { p_count: number }; Returns: undefined }
      admin_set_ai_stock_control: {
        Args: { p_direction: string; p_reference: number; p_stock: string }
        Returns: undefined
      }
      admin_set_delisted: {
        Args: { p_delisted: boolean; p_stock: string }
        Returns: undefined
      }
      admin_toggle_ai: {
        Args: { p_active: boolean; p_bot: string }
        Returns: undefined
      }
      ai_candle_choose: {
        Args: { p_draw: number; p_trigger: string }
        Returns: string
      }
      ai_candle_flow_side: {
        Args: { p_bias: string; p_draw: number }
        Returns: string
      }
      ai_candle_reversal: {
        Args: { p_closes: number[]; p_opens: number[] }
        Returns: string
      }
      ai_control_price_allowed: {
        Args: { p_price: number; p_reference: number }
        Returns: boolean
      }
      ai_control_side: {
        Args: { p_direction: string; p_price: number; p_reference: number }
        Returns: string
      }
      ai_fair_price: {
        Args: { p_last: number; p_median: number }
        Returns: number
      }
      ai_inventory_side: {
        Args: { p_cash: number; p_draw: number; p_shares_value: number }
        Returns: string
      }
      ai_quote_step: { Args: { p_price: number }; Returns: number }
      ai_reversion_probability: {
        Args: { p_price: number; p_target: number }
        Returns: number
      }
      ai_reversion_side: {
        Args: { p_price: number; p_target: number }
        Returns: string
      }
      ai_reversion_target: {
        Args: { p_anchor: number; p_signal: string }
        Returns: number
      }
      ai_status: { Args: Record<PropertyKey, never>; Returns: Json }
      ai_trade_bias: {
        Args: {
          p_previous: number
          p_price: number
          p_reference: number
          p_signal: string
        }
        Returns: string
      }
      announce_stock_assets: {
        Args: { p_assets: number; p_stock: string }
        Returns: Json
      }
      apply_payapp_feedback: {
        Args: { p_mul_no: string; p_payment: string; p_state: string }
        Returns: undefined
      }
      asset_change_pct: {
        Args: { p_current: number; p_previous: number }
        Returns: number
      }
      assign_stock_manager: {
        Args: { p_stock: string; p_user: string }
        Returns: undefined
      }
      bot_tick: { Args: Record<PropertyKey, never>; Returns: undefined }
      can_publish_world_news: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      cancel_order: { Args: { p_order: string }; Returns: undefined }
      candles: {
        Args: { p_bucket: number; p_count: number; p_stock: string }
        Returns: {
          bucket: number
          c: number
          h: number
          l: number
          o: number
          v: number
        }[]
      }
      close_leveraged_position: {
        Args: { p_position: string }
        Returns: number
      }
      create_market_index: {
        Args: { p_name: string; p_stocks: string[] }
        Returns: string
      }
      distribute_daily_dividends: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      donate_cash: {
        Args: { p_amount: number; p_recipient: string; p_request: string }
        Returns: Json
      }
      economic_market_metrics: {
        Args: Record<PropertyKey, never>
        Returns: {
          change_pct: number
          stock_id: string
          trading_value: number
          volume: number
        }[]
      }
      found_company: {
        Args: { p_logo_path?: string; p_name: string }
        Returns: string
      }
      has_active_plan: {
        Args: { _required: string; _uid: string }
        Returns: boolean
      }
      is_admin: { Args: { _uid: string }; Returns: boolean }
      list_company: {
        Args: { p_market?: string; p_price: number; p_shares: number }
        Returns: string
      }
      open_leveraged_position: {
        Args: { p_margin: number; p_multiplier: number; p_stock: string }
        Returns: string
      }
      order_book: {
        Args: { p_stock: string }
        Returns: {
          price: number
          qty: number
          side: string
        }[]
      }
      place_order: {
        Args: {
          p_price: number
          p_qty: number
          p_side: string
          p_stock: string
          p_type: string
        }
        Returns: Json
      }
      player_wealth_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          cash: number
          is_self: boolean
          rank: number
          reserved_cash: number
          stock_value: number
          total_wealth: number
          username: string
        }[]
      }
      player_wealth_leaderboard_with_country: {
        Args: Record<PropertyKey, never>
        Returns: {
          cash: number
          country: string
          is_self: boolean
          rank: number
          reserved_cash: number
          stock_value: number
          total_wealth: number
          username: string
        }[]
      }
      premium_status: { Args: Record<PropertyKey, never>; Returns: Json }
      produce_product: {
        Args: { p_product: string; p_qty: number }
        Returns: undefined
      }
      product_cost: { Args: { p_product: string }; Returns: number }
      publish_world_news: {
        Args: {
          p_author: string
          p_body: string
          p_impacts: Json
          p_title: string
        }
        Returns: string
      }
      purchase_probability: { Args: { p_markup: number }; Returns: number }
      record_account_visit: {
        Args: Record<PropertyKey, never>
        Returns: string | null
      }
      save_market_treemap: {
        Args: { p_id?: string; p_name: string; p_stocks: string[] }
        Returns: string
      }
      sell_product: {
        Args: { p_price: number; p_product: string; p_qty: number }
        Returns: Json
      }
      set_deputy_role: {
        Args: { p_enabled: boolean; p_user: string }
        Returns: undefined
      }
      set_prefs: {
        Args: { p_currency: string; p_language: string }
        Returns: undefined
      }
      shared_market_treemaps: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          name: string
          stock_ids: string[]
        }[]
      }
      spectator_market_read: {
        Args: {
          p_bucket?: number
          p_count?: number
          p_kind: string
          p_stock?: string
        }
        Returns: Json
      }
      stock_info: { Args: { p_stock: string }; Returns: Json }
      world_news_feed: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
