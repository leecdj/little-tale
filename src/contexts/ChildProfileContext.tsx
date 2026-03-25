import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

export interface ChildProfile {
  id: string;
  parent_id: string;
  name: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface ChildProfileContextType {
  profiles: ChildProfile[];
  activeProfile: ChildProfile | null;
  setActiveProfile: (profile: ChildProfile) => Promise<void>;
  addProfile: (name: string) => Promise<void>;
  updateProfile: (id: string, name: string) => Promise<void>;
  loadProfiles: () => Promise<void>;
  loading: boolean;
}

const ChildProfileContext = createContext<ChildProfileContextType | undefined>(undefined);

export const ChildProfileProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<ChildProfile[]>([]);
  const [activeProfile, setActiveProfileState] = useState<ChildProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfiles = async () => {
    if (!user) {
      setProfiles([]);
      setActiveProfileState(null);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('child_profiles')
        .select('*')
        .eq('parent_id', user.id)
        .order('created_at', { ascending: true });

      if (error) throw error;

      setProfiles(data || []);
      
      // Set active profile to the first active one, or the first profile
      const active = (data || []).find(p => p.is_active) || (data || [])[0] || null;
      setActiveProfileState(active);
    } catch (error) {
      console.error('Error loading child profiles:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, [user]);

  const setActiveProfile = async (profile: ChildProfile) => {
    if (!user) return;

    try {
      // Set all profiles to inactive
      await supabase
        .from('child_profiles')
        .update({ is_active: false })
        .eq('parent_id', user.id);

      // Set selected profile to active
      const { error } = await supabase
        .from('child_profiles')
        .update({ is_active: true })
        .eq('id', profile.id);

      if (error) throw error;

      setActiveProfileState(profile);
      await loadProfiles();
    } catch (error) {
      console.error('Error setting active profile:', error);
      throw error;
    }
  };

  const addProfile = async (name: string) => {
    if (!user) return;

    if (profiles.length >= 2) {
      throw new Error("최대 2개의 프로필만 생성할 수 있습니다");
    }

    try {
      const { data, error } = await supabase
        .from('child_profiles')
        .insert({
          parent_id: user.id,
          name,
          is_active: profiles.length === 0 // First profile is active by default
        })
        .select()
        .single();

      if (error) throw error;

      await loadProfiles();
    } catch (error) {
      console.error('Error adding profile:', error);
      throw error;
    }
  };

  const updateProfile = async (id: string, name: string) => {
    try {
      const { error } = await supabase
        .from('child_profiles')
        .update({ name })
        .eq('id', id);

      if (error) throw error;

      await loadProfiles();
    } catch (error) {
      console.error('Error updating profile:', error);
      throw error;
    }
  };

  return (
    <ChildProfileContext.Provider
      value={{
        profiles,
        activeProfile,
        setActiveProfile,
        addProfile,
        updateProfile,
        loadProfiles,
        loading
      }}
    >
      {children}
    </ChildProfileContext.Provider>
  );
};

export const useChildProfile = () => {
  const context = useContext(ChildProfileContext);
  if (!context) {
    throw new Error('useChildProfile must be used within ChildProfileProvider');
  }
  return context;
};
