export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '14.18'
  }
  public: {
    Tables: {
      assignments: {
        Row: { giver_id: string; group_id: string; receiver_id: string }
        Insert: { giver_id: string; group_id: string; receiver_id: string }
        Update: { giver_id?: string; group_id?: string; receiver_id?: string }
        Relationships: []
      }
      exclusions: {
        Row: { group_id: string; participant_a: string; participant_b: string }
        Insert: { group_id: string; participant_a: string; participant_b: string }
        Update: { group_id?: string; participant_a?: string; participant_b?: string }
        Relationships: []
      }
      groups: {
        Row: {
          admin_token: string
          budget_cents: number | null
          created_at: string
          drawn_at: string | null
          event_date: string | null
          id: string
          invite_code: string
          name: string
          notes: string | null
          status: string
        }
        Insert: {
          admin_token?: string
          budget_cents?: number | null
          created_at?: string
          drawn_at?: string | null
          event_date?: string | null
          id?: string
          invite_code: string
          name: string
          notes?: string | null
          status?: string
        }
        Update: Partial<Database['public']['Tables']['groups']['Row']>
        Relationships: []
      }
      participants: {
        Row: {
          access_token: string
          added_by_organizer: boolean
          created_at: string
          group_id: string
          id: string
          is_organizer: boolean
          name: string
          revealed_at: string | null
          wishlist: string | null
        }
        Insert: {
          access_token?: string
          added_by_organizer?: boolean
          created_at?: string
          group_id: string
          id?: string
          is_organizer?: boolean
          name: string
          revealed_at?: string | null
          wishlist?: string | null
        }
        Update: Partial<Database['public']['Tables']['participants']['Row']>
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      add_exclusion: {
        Args: { p_admin_token: string; p_participant_a: string; p_participant_b: string }
        Returns: undefined
      }
      add_participant: { Args: { p_admin_token: string; p_name: string }; Returns: Json }
      create_group: {
        Args: {
          p_budget_cents?: number
          p_event_date?: string
          p_name: string
          p_notes?: string
          p_organizer_name: string
        }
        Returns: Json
      }
      delete_group: { Args: { p_admin_token: string }; Returns: undefined }
      draw: { Args: { p_admin_token: string }; Returns: Json }
      get_admin_view: { Args: { p_admin_token: string }; Returns: Json }
      get_group_preview: { Args: { p_invite_code: string }; Returns: Json }
      get_participant_view: { Args: { p_token: string }; Returns: Json }
      join_group: { Args: { p_invite_code: string; p_name: string }; Returns: Json }
      remove_exclusion: {
        Args: { p_admin_token: string; p_participant_a: string; p_participant_b: string }
        Returns: undefined
      }
      remove_participant: { Args: { p_admin_token: string; p_participant_id: string }; Returns: undefined }
      reveal_match: { Args: { p_token: string }; Returns: Json }
      undo_draw: { Args: { p_admin_token: string }; Returns: undefined }
      update_group: {
        Args: {
          p_admin_token: string
          p_budget_cents?: number
          p_event_date?: string
          p_name: string
          p_notes?: string
        }
        Returns: undefined
      }
      update_wishlist: { Args: { p_token: string; p_wishlist: string }; Returns: undefined }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
