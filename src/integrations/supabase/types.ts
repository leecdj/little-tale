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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      child_profiles: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          parent_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          parent_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          parent_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      emotion_journals: {
        Row: {
          child_profile_id: string
          content: string
          created_at: string
          emotion: string
          id: string
          image_url: string | null
          is_published: boolean | null
          journal_date: string
          title: string
          updated_at: string
          weather: string
        }
        Insert: {
          child_profile_id: string
          content: string
          created_at?: string
          emotion: string
          id?: string
          image_url?: string | null
          is_published?: boolean | null
          journal_date?: string
          title: string
          updated_at?: string
          weather: string
        }
        Update: {
          child_profile_id?: string
          content?: string
          created_at?: string
          emotion?: string
          id?: string
          image_url?: string | null
          is_published?: boolean | null
          journal_date?: string
          title?: string
          updated_at?: string
          weather?: string
        }
        Relationships: [
          {
            foreignKeyName: "emotion_journals_child_profile_id_fkey"
            columns: ["child_profile_id"]
            isOneToOne: false
            referencedRelation: "child_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          terms_agreed_at: string | null
          terms_version: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          id: string
          terms_agreed_at?: string | null
          terms_version?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          terms_agreed_at?: string | null
          terms_version?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      story_shares: {
        // F9 공유 링크 원장(20260731000000). 쓰기는 service_role(Edge) 전용이라
        // 클라는 SELECT만 한다 — Insert/Update는 타입상으로도 노출하지 않는다.
        Row: {
          created_at: string
          first_viewed_at: string | null
          id: string
          revoked_at: string | null
          story_id: string
          token: string
          view_count: number
        }
        Insert: never
        Update: never
        Relationships: []
      }
      stories: {
        Row: {
          animation_metadata: Json | null
          answers: Json
          character_data: Json
          chat_phase: string | null
          chat_summary: string | null
          child_profile_id: string
          cover_image_url: string | null
          cover_metadata: Json | null
          created_at: string
          current_question: number
          fact_pack: Json | null
          final_title: string | null
          id: string
          language: string | null
          last_saved_at: string | null
          messages: Json
          music_metadata: Json | null
          outline_20: Json | null
          pages: Json | null
          payment_status: string
          status: string
          story_bible: Json | null
          theme: string | null
          title: string
          updated_at: string
          variation_seed: number | null
        }
        Insert: {
          animation_metadata?: Json | null
          answers: Json
          character_data: Json
          chat_phase?: string | null
          chat_summary?: string | null
          child_profile_id: string
          cover_image_url?: string | null
          cover_metadata?: Json | null
          created_at?: string
          current_question?: number
          fact_pack?: Json | null
          final_title?: string | null
          id?: string
          language?: string | null
          last_saved_at?: string | null
          messages: Json
          music_metadata?: Json | null
          outline_20?: Json | null
          pages?: Json | null
          payment_status?: string
          status?: string
          story_bible?: Json | null
          theme?: string | null
          title: string
          updated_at?: string
          variation_seed?: number | null
        }
        Update: {
          animation_metadata?: Json | null
          answers?: Json
          character_data?: Json
          chat_phase?: string | null
          chat_summary?: string | null
          child_profile_id?: string
          cover_image_url?: string | null
          cover_metadata?: Json | null
          created_at?: string
          current_question?: number
          fact_pack?: Json | null
          final_title?: string | null
          id?: string
          language?: string | null
          last_saved_at?: string | null
          messages?: Json
          music_metadata?: Json | null
          outline_20?: Json | null
          pages?: Json | null
          payment_status?: string
          status?: string
          story_bible?: Json | null
          theme?: string | null
          title?: string
          updated_at?: string
          variation_seed?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stories_child_profile_id_fkey"
            columns: ["child_profile_id"]
            isOneToOne: false
            referencedRelation: "child_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      merge_story_pages: {
        Args: { p_story_id: string; p_pages: Json }
        Returns: number
      }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
