export interface Event {
  id: string;
  title: string;
  description: string;
  short_description?: string | null;
  category_id?: string | null;
  start_time: string;
  end_time: string;
  duration: number;
  seats_available: number;
  total_seats: number;
  status: 'planned' | 'open' | 'confirmed' | 'fully-booked' | 'closed' | 'cancelled';
  location?: string | null;
  venue_name?: string | null;
  online_meeting_url?: string | null;
  is_online?: boolean;
  event_start_location?: string | null;
  price?: number;
  currency?: string;
  provider_id?: string | null;
  image_url?: string | null;
  tags?: string[] | null;
  prerequisites?: string[] | null;
  materials_required?: string[] | null;
  cancellation_reason?: string | null;
  cancelled_at?: string | null;
  cancelled_by?: string | null;
  completed_at?: string | null;
  created_by?: string | null;
  deleted_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface UserProfile {
  id: string;
  username: string;
  full_name: string;
  email: string;
  phone?: string | null;
  age?: number | null;
  country_of_residence?: string;
  city_town_name?: string;
  avatar_url?: string | null;
  bio?: string | null;
  is_admin: boolean;
  is_provider?: boolean;
  email_verified?: boolean;
  phone_verified?: boolean;
  mfa_enabled?: boolean;
  profile_completed?: boolean;
  last_login_at?: string | null;
  last_login_ip?: string | null;
  password_changed_at?: string;
  account_status?: 'active' | 'suspended' | 'deleted';
  deleted_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface EventRegistration {
  id: string;
  user_id: string;
  event_id: string;
  seats_requested: number;
  registration_status?: 'confirmed' | 'waitlisted' | 'cancelled' | 'attended' | 'no-show';
  payment_status?: 'pending' | 'completed' | 'refunded' | 'failed';
  payment_amount?: number | null;
  notes?: string | null;
  special_requirements?: string | null;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  attended_at?: string | null;
  registration_date: string;
  created_at?: string;
  updated_at?: string;
}

export interface EventCategory {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EventProvider {
  id: string;
  user_id: string;
  company_name?: string | null;
  business_email?: string | null;
  business_phone?: string | null;
  website_url?: string | null;
  description?: string | null;
  specialties?: string[] | null;
  years_experience?: number | null;
  certifications?: string[] | null;
  verification_status: 'pending' | 'verified' | 'rejected';
  verified_at?: string | null;
  verified_by?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Role {
  id: string;
  name: string;
  description?: string | null;
  is_system_role: boolean;
  created_at: string;
  updated_at: string;
}

export interface Permission {
  id: string;
  name: string;
  description?: string | null;
  resource: string;
  action: string;
  created_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role_id: string;
  granted_by?: string | null;
  granted_at: string;
  expires_at?: string | null;
}

export interface AuditLog {
  id: string;
  user_id?: string | null;
  action: string;
  resource_type: string;
  resource_id?: string | null;
  old_values?: any | null;
  new_values?: any | null;
  ip_address?: string | null;
  user_agent?: string | null;
  status: 'success' | 'failure' | 'error';
  error_message?: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'event' | 'system';
  title: string;
  message: string;
  action_url?: string | null;
  is_read: boolean;
  read_at?: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  expires_at?: string | null;
  created_at: string;
}

export interface ProviderRating {
  id: string;
  provider_id: string;
  user_id: string;
  event_id?: string | null;
  rating: number;
  review?: string | null;
  helpful_count: number;
  is_verified_attendance: boolean;
  response_text?: string | null;
  responded_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SystemSetting {
  id: string;
  key: string;
  value: any;
  description?: string | null;
  is_public: boolean;
  updated_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingData {
}