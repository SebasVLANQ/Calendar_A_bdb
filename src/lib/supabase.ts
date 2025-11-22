import { createClient } from '@supabase/supabase-js';
import { Database } from './database.types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey);

export const signUpInitial = async (email: string, password: string, username: string) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: window.location.origin,
      data: {
        username: username
      }
    }
  });

  if (error) throw error;

  return data;
};

export const signUp = async (email: string, password: string, userData: {
  username: string;
  fullName: string;
  phone?: string;
  age?: number;
  countryOfResidence?: string;
  cityTownName?: string;
}) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) throw error;

  if (data.user) {
    const { error: profileError } = await supabase
      .from('user_profiles')
      .insert({
        id: data.user.id,
        username: userData.username,
        full_name: userData.fullName,
        email: email,
        phone: userData.phone || null,
        age: userData.age || null,
        country_of_residence: userData.countryOfResidence || '',
        city_town_name: userData.cityTownName || '',
        is_admin: false,
        is_provider: false,
        profile_completed: true,
        account_status: 'active'
      });

    if (profileError) throw profileError;
  }

  return data;
};

export const signIn = async (email: string, password: string) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) throw error;

  if (data.user) {
    const profile = await getUserProfile(data.user.id);
    if (profile?.is_provider) {
      try {
        await ensureProviderRecord(data.user.id);
      } catch (providerError) {
        console.error('Error ensuring provider record:', providerError);
      }
    }
  }

  return data;
};

export const completeUserProfile = async (userId: string, username: string, email: string, profileData: {
  full_name: string;
  phone: string;
  age: number;
  country_of_residence: string;
  city_town_name: string;
}) => {
  const { data, error } = await supabase
    .from('user_profiles')
    .insert({
      id: userId,
      username: username,
      email: email,
      full_name: profileData.full_name,
      phone: profileData.phone,
      age: profileData.age,
      country_of_residence: profileData.country_of_residence,
      city_town_name: profileData.city_town_name,
      is_admin: false,
      is_provider: false,
      profile_completed: true,
      account_status: 'active'
    })
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const updateUserProfile = async (userId: string, profileData: {
  username?: string;
  full_name?: string;
  phone?: string;
  age?: number;
  country_of_residence?: string;
  city_town_name?: string;
}) => {
  const { is_admin, is_provider, ...allowedData } = profileData as any;

  const { data, error } = await supabase
    .from('user_profiles')
    .update(allowedData)
    .eq('id', userId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const updateUserPassword = async (newPassword: string) => {
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword
  });

  if (error) throw error;
  return data;
};
export const signOut = async () => {
  try {
    const { error } = await supabase.auth.signOut({ scope: 'local' });

    if (error) {
      if (error.name === 'AuthSessionMissingError' || error.message?.includes('Auth session missing')) {
        console.log('Session already cleared, proceeding with local cleanup');
        await forceLocalSessionCleanup();
        return;
      }
      throw error;
    }
  } catch (error: any) {
    if (error.name === 'AuthSessionMissingError' || error.message?.includes('Auth session missing')) {
      console.log('Session already cleared, proceeding with local cleanup');
      await forceLocalSessionCleanup();
      return;
    }
    console.error('Error during sign out:', error);
    await forceLocalSessionCleanup();
    throw error;
  }
};

const forceLocalSessionCleanup = async () => {
  try {
    if (typeof window !== 'undefined') {
      const storageKeys = [
        'supabase.auth.token',
        'sb-auth-token',
        'sb-refresh-token',
        'sb-access-token'
      ];

      storageKeys.forEach(key => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
      });

      Object.keys(localStorage).forEach(key => {
        if (key.startsWith('sb-') || key.includes('supabase')) {
          localStorage.removeItem(key);
        }
      });
    }
  } catch (error) {
    console.error('Error during local cleanup:', error);
  }
};

export const getCurrentUser = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  return user;
};

export const getUserProfile = async (userId: string) => {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .eq('account_status', 'active')
    .maybeSingle();

  if (error) throw error;
  return data;
};

export const ensureProviderRecord = async (userId: string): Promise<string> => {
  const { data: existingProvider, error: fetchError } = await supabase
    .from('event_providers')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();

  if (fetchError) throw fetchError;

  if (existingProvider) {
    return existingProvider.id;
  }

  const { data: newProvider, error: createError } = await supabase
    .from('event_providers')
    .insert({
      user_id: userId,
      verification_status: 'verified',
      is_active: true
    })
    .select('id')
    .single();

  if (createError) throw createError;
  return newProvider.id;
};

export const getProviderIdByUserId = async (userId: string): Promise<string | null> => {
  const { data, error } = await supabase
    .from('event_providers')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return data?.id || null;
};
