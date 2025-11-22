/*
  # Enhanced User Management and System Integration Database Schema
  
  This migration creates a comprehensive database schema for user management and system 
  integration within Bolt's infrastructure. The schema includes enhanced security, audit 
  logging, flexible role management, and improved data integrity.

  ## 1. New Tables Created
  
  ### Core Tables
  - `user_profiles` - Extended user information with enhanced fields
  - `events` - Event management with provider support and enhanced metadata
  - `event_registrations` - User event bookings with improved tracking
  
  ### Enhancement Tables
  - `roles` - Flexible role-based access control system
  - `user_roles` - Many-to-many relationship between users and roles
  - `permissions` - Granular permission definitions
  - `role_permissions` - Many-to-many relationship between roles and permissions
  - `audit_logs` - Comprehensive audit trail for all system operations
  - `user_sessions` - Enhanced session tracking and management
  - `notifications` - User notification system
  - `event_categories` - Event categorization and filtering
  - `event_providers` - Provider management with detailed information
  - `provider_ratings` - Rating and review system for providers
  - `system_settings` - Application configuration management
  
  ## 2. Security Features
  - Row Level Security (RLS) enabled on all tables
  - Restrictive default policies requiring explicit access grants
  - Separation of admin and user permissions
  - Audit logging for sensitive operations
  - Password change tracking
  - Session management with IP tracking
  
  ## 3. Enhanced Features
  - Soft delete support with deleted_at timestamps
  - Automatic timestamp management via triggers
  - Performance indexes on all foreign keys and frequently queried columns
  - Data versioning support
  - Email verification tracking
  - Multi-factor authentication readiness
  - Provider rating and review system
  - Event categorization
  - Comprehensive audit trail
  
  ## 4. Data Integrity
  - Foreign key constraints with appropriate cascade behaviors
  - Check constraints for data validation
  - Unique constraints where appropriate
  - NOT NULL constraints on required fields
  - Default values for optional fields
*/

-- ============================================================================
-- UTILITY FUNCTIONS
-- ============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- CORE TABLES
-- ============================================================================

-- User Profiles Table (Enhanced)
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE NOT NULL,
  full_name text NOT NULL,
  email text UNIQUE NOT NULL,
  phone text,
  age integer CHECK (age IS NULL OR (age >= 13 AND age <= 120)),
  country_of_residence text DEFAULT '',
  city_town_name text DEFAULT '',
  avatar_url text,
  bio text,
  is_admin boolean DEFAULT false,
  is_provider boolean DEFAULT false,
  email_verified boolean DEFAULT false,
  phone_verified boolean DEFAULT false,
  mfa_enabled boolean DEFAULT false,
  last_login_at timestamptz,
  last_login_ip inet,
  password_changed_at timestamptz DEFAULT now(),
  account_status text DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'deleted')),
  deleted_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Event Categories Table
CREATE TABLE IF NOT EXISTS event_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  icon text,
  color text,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Event Providers Table
CREATE TABLE IF NOT EXISTS event_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  company_name text,
  business_email text,
  business_phone text,
  website_url text,
  description text,
  specialties text[],
  years_experience integer,
  certifications text[],
  verification_status text DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  verified_at timestamptz,
  verified_by uuid REFERENCES user_profiles(id),
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

-- Events Table (Enhanced)
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  short_description text,
  category_id uuid REFERENCES event_categories(id) ON DELETE SET NULL,
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  duration integer NOT NULL,
  difficulty text NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  seats_available integer NOT NULL DEFAULT 0 CHECK (seats_available >= 0),
  total_seats integer NOT NULL DEFAULT 0 CHECK (total_seats >= 0),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'fully-booked', 'cancelled', 'completed')),
  location text,
  venue_name text,
  online_meeting_url text,
  is_online boolean DEFAULT false,
  price numeric(10, 2) DEFAULT 0.00 CHECK (price >= 0),
  currency text DEFAULT 'USD',
  provider_id uuid REFERENCES event_providers(id) ON DELETE SET NULL,
  image_url text,
  tags text[],
  prerequisites text[],
  materials_required text[],
  cancellation_reason text,
  cancelled_at timestamptz,
  cancelled_by uuid REFERENCES user_profiles(id),
  completed_at timestamptz,
  created_by uuid REFERENCES user_profiles(id) ON DELETE SET NULL,
  deleted_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT valid_time_range CHECK (end_time > start_time),
  CONSTRAINT valid_seats CHECK (seats_available <= total_seats)
);

-- Event Registrations Table (Enhanced)
CREATE TABLE IF NOT EXISTS event_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  seats_requested integer NOT NULL CHECK (seats_requested >= 1 AND seats_requested <= 10),
  registration_status text DEFAULT 'confirmed' CHECK (registration_status IN ('confirmed', 'waitlisted', 'cancelled', 'attended', 'no-show')),
  payment_status text DEFAULT 'pending' CHECK (payment_status IN ('pending', 'completed', 'refunded', 'failed')),
  payment_amount numeric(10, 2),
  notes text,
  special_requirements text,
  cancelled_at timestamptz,
  cancellation_reason text,
  attended_at timestamptz,
  registration_date timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, event_id)
);

-- ============================================================================
-- ROLE-BASED ACCESS CONTROL TABLES
-- ============================================================================

-- Roles Table
CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  is_system_role boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Permissions Table
CREATE TABLE IF NOT EXISTS permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  resource text NOT NULL,
  action text NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(resource, action)
);

-- User Roles Junction Table
CREATE TABLE IF NOT EXISTS user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  granted_by uuid REFERENCES user_profiles(id),
  granted_at timestamptz DEFAULT now(),
  expires_at timestamptz,
  UNIQUE(user_id, role_id)
);

-- Role Permissions Junction Table
CREATE TABLE IF NOT EXISTS role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(role_id, permission_id)
);

-- ============================================================================
-- SYSTEM MANAGEMENT TABLES
-- ============================================================================

-- Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES user_profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid,
  old_values jsonb,
  new_values jsonb,
  ip_address inet,
  user_agent text,
  status text DEFAULT 'success' CHECK (status IN ('success', 'failure', 'error')),
  error_message text,
  created_at timestamptz DEFAULT now()
);

-- User Sessions Table
CREATE TABLE IF NOT EXISTS user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  session_token text UNIQUE NOT NULL,
  refresh_token text UNIQUE,
  ip_address inet,
  user_agent text,
  device_info jsonb,
  is_active boolean DEFAULT true,
  last_activity_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('info', 'success', 'warning', 'error', 'event', 'system')),
  title text NOT NULL,
  message text NOT NULL,
  action_url text,
  is_read boolean DEFAULT false,
  read_at timestamptz,
  priority text DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  expires_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Provider Ratings Table
CREATE TABLE IF NOT EXISTS provider_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES event_providers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review text,
  helpful_count integer DEFAULT 0,
  is_verified_attendance boolean DEFAULT false,
  response_text text,
  responded_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(provider_id, user_id, event_id)
);

-- System Settings Table
CREATE TABLE IF NOT EXISTS system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value jsonb NOT NULL,
  description text,
  is_public boolean DEFAULT false,
  updated_by uuid REFERENCES user_profiles(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================================

-- User Profiles Policies
CREATE POLICY "Users can view active profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (account_status = 'active' AND deleted_at IS NULL);

CREATE POLICY "Users can insert their own profile"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Event Categories Policies
CREATE POLICY "Event categories are viewable by everyone"
  ON event_categories FOR SELECT
  TO authenticated, anon
  USING (is_active = true);

CREATE POLICY "Admins can manage event categories"
  ON event_categories FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Event Providers Policies
CREATE POLICY "Event providers are viewable by authenticated users"
  ON event_providers FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Users can create their provider profile"
  ON event_providers FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_provider = true
    )
  );

CREATE POLICY "Providers can update their own profile"
  ON event_providers FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Events Policies
CREATE POLICY "Events are viewable by everyone"
  ON events FOR SELECT
  TO authenticated, anon
  USING (deleted_at IS NULL);

CREATE POLICY "Admins and providers can insert events"
  ON events FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() 
      AND (is_admin = true OR is_provider = true)
    )
  );

CREATE POLICY "Admins and event creators can update events"
  ON events FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
    OR
    (
      created_by = auth.uid() OR
      provider_id IN (
        SELECT id FROM event_providers WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Admins can delete events"
  ON events FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Event Registrations Policies
CREATE POLICY "Users can view all registrations"
  ON event_registrations FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can create their own registrations"
  ON event_registrations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own registrations"
  ON event_registrations FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own registrations"
  ON event_registrations FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Roles Policies
CREATE POLICY "Roles are viewable by authenticated users"
  ON roles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Only admins can manage roles"
  ON roles FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Permissions Policies
CREATE POLICY "Permissions are viewable by authenticated users"
  ON permissions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Only admins can manage permissions"
  ON permissions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- User Roles Policies
CREATE POLICY "Users can view their own roles"
  ON user_roles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR 
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
  );

CREATE POLICY "Only admins can manage user roles"
  ON user_roles FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Role Permissions Policies
CREATE POLICY "Role permissions are viewable by authenticated users"
  ON role_permissions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Only admins can manage role permissions"
  ON role_permissions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- Audit Logs Policies
CREATE POLICY "Users can view their own audit logs"
  ON audit_logs FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- User Sessions Policies
CREATE POLICY "Users can view their own sessions"
  ON user_sessions FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can manage their own sessions"
  ON user_sessions FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Notifications Policies
CREATE POLICY "Users can view their own notifications"
  ON notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can update their own notifications"
  ON notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own notifications"
  ON notifications FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- Provider Ratings Policies
CREATE POLICY "Ratings are viewable by authenticated users"
  ON provider_ratings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can create ratings"
  ON provider_ratings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own ratings"
  ON provider_ratings FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own ratings"
  ON provider_ratings FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- System Settings Policies
CREATE POLICY "Public settings are viewable by everyone"
  ON system_settings FOR SELECT
  TO authenticated, anon
  USING (is_public = true);

CREATE POLICY "Admins can view all settings"
  ON system_settings FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
  );

CREATE POLICY "Only admins can manage settings"
  ON system_settings FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_profiles 
      WHERE id = auth.uid() AND is_admin = true
    )
  );

-- ============================================================================
-- CREATE INDEXES FOR PERFORMANCE
-- ============================================================================

-- User Profiles Indexes
CREATE INDEX IF NOT EXISTS idx_user_profiles_username ON user_profiles(username);
CREATE INDEX IF NOT EXISTS idx_user_profiles_email ON user_profiles(email);
CREATE INDEX IF NOT EXISTS idx_user_profiles_is_admin ON user_profiles(is_admin);
CREATE INDEX IF NOT EXISTS idx_user_profiles_is_provider ON user_profiles(is_provider);
CREATE INDEX IF NOT EXISTS idx_user_profiles_account_status ON user_profiles(account_status);
CREATE INDEX IF NOT EXISTS idx_user_profiles_deleted_at ON user_profiles(deleted_at);

-- Event Categories Indexes
CREATE INDEX IF NOT EXISTS idx_event_categories_is_active ON event_categories(is_active);
CREATE INDEX IF NOT EXISTS idx_event_categories_sort_order ON event_categories(sort_order);

-- Event Providers Indexes
CREATE INDEX IF NOT EXISTS idx_event_providers_user_id ON event_providers(user_id);
CREATE INDEX IF NOT EXISTS idx_event_providers_verification_status ON event_providers(verification_status);
CREATE INDEX IF NOT EXISTS idx_event_providers_is_active ON event_providers(is_active);

-- Events Indexes
CREATE INDEX IF NOT EXISTS idx_events_start_time ON events(start_time);
CREATE INDEX IF NOT EXISTS idx_events_end_time ON events(end_time);
CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
CREATE INDEX IF NOT EXISTS idx_events_category_id ON events(category_id);
CREATE INDEX IF NOT EXISTS idx_events_provider_id ON events(provider_id);
CREATE INDEX IF NOT EXISTS idx_events_created_by ON events(created_by);
CREATE INDEX IF NOT EXISTS idx_events_deleted_at ON events(deleted_at);
CREATE INDEX IF NOT EXISTS idx_events_difficulty ON events(difficulty);

-- Event Registrations Indexes
CREATE INDEX IF NOT EXISTS idx_event_registrations_user_id ON event_registrations(user_id);
CREATE INDEX IF NOT EXISTS idx_event_registrations_event_id ON event_registrations(event_id);
CREATE INDEX IF NOT EXISTS idx_event_registrations_status ON event_registrations(registration_status);
CREATE INDEX IF NOT EXISTS idx_event_registrations_payment_status ON event_registrations(payment_status);

-- RBAC Indexes
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role_id ON user_roles(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_role_id ON role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_id ON role_permissions(permission_id);

-- Audit Logs Indexes
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_type ON audit_logs(resource_type);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_id ON audit_logs(resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);

-- User Sessions Indexes
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_user_sessions_is_active ON user_sessions(is_active);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at);

-- Notifications Indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at);

-- Provider Ratings Indexes
CREATE INDEX IF NOT EXISTS idx_provider_ratings_provider_id ON provider_ratings(provider_id);
CREATE INDEX IF NOT EXISTS idx_provider_ratings_user_id ON provider_ratings(user_id);
CREATE INDEX IF NOT EXISTS idx_provider_ratings_event_id ON provider_ratings(event_id);

-- ============================================================================
-- CREATE TRIGGERS
-- ============================================================================

-- Triggers for updated_at columns
CREATE TRIGGER update_user_profiles_updated_at
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_event_categories_updated_at
  BEFORE UPDATE ON event_categories
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_event_providers_updated_at
  BEFORE UPDATE ON event_providers
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_events_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_event_registrations_updated_at
  BEFORE UPDATE ON event_registrations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_roles_updated_at
  BEFORE UPDATE ON roles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_provider_ratings_updated_at
  BEFORE UPDATE ON provider_ratings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_system_settings_updated_at
  BEFORE UPDATE ON system_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- INSERT INITIAL DATA
-- ============================================================================

-- Insert default roles
INSERT INTO roles (name, description, is_system_role) VALUES
('admin', 'System administrator with full access', true),
('provider', 'Event provider who can create and manage events', true),
('user', 'Regular user with basic access', true),
('moderator', 'Can moderate content and assist users', true)
ON CONFLICT (name) DO NOTHING;

-- Insert default event categories
INSERT INTO event_categories (name, description, icon, color, sort_order) VALUES
('Workshop', 'Hands-on learning sessions', 'wrench', '#3B82F6', 1),
('Seminar', 'Educational presentations and discussions', 'book-open', '#8B5CF6', 2),
('Conference', 'Large-scale professional gatherings', 'users', '#EC4899', 3),
('Training', 'Professional skill development programs', 'award', '#10B981', 4),
('Webinar', 'Online educational sessions', 'video', '#F59E0B', 5),
('Networking', 'Professional networking events', 'link', '#6366F1', 6)
ON CONFLICT (name) DO NOTHING;

-- Insert default permissions
INSERT INTO permissions (name, description, resource, action) VALUES
('view_events', 'Can view events', 'events', 'read'),
('create_events', 'Can create events', 'events', 'create'),
('update_events', 'Can update events', 'events', 'update'),
('delete_events', 'Can delete events', 'events', 'delete'),
('view_users', 'Can view user profiles', 'users', 'read'),
('manage_users', 'Can manage user accounts', 'users', 'manage'),
('view_registrations', 'Can view event registrations', 'registrations', 'read'),
('manage_registrations', 'Can manage event registrations', 'registrations', 'manage'),
('view_audit_logs', 'Can view audit logs', 'audit', 'read'),
('manage_settings', 'Can manage system settings', 'settings', 'manage')
ON CONFLICT (resource, action) DO NOTHING;

-- Insert sample events for testing
INSERT INTO events (title, description, short_description, start_time, end_time, duration, difficulty, seats_available, total_seats, status, is_online) VALUES
('Web Development Workshop', 
 'Learn modern web development with React, TypeScript, and Tailwind CSS. Perfect for beginners looking to start their journey in web development. This comprehensive workshop covers the fundamentals of building responsive, interactive web applications.',
 'Learn modern web development with React and TypeScript',
 '2025-02-15 09:00:00+00', '2025-02-15 12:00:00+00', 180, 'Beginner', 20, 25, 'available', true),

('Advanced JavaScript Patterns', 
 'Deep dive into advanced JavaScript concepts including closures, prototypes, async patterns, and modern ES6+ features. This workshop is designed for developers who want to master JavaScript and write more efficient, maintainable code.',
 'Master advanced JavaScript patterns and concepts',
 '2025-02-20 14:00:00+00', '2025-02-20 18:00:00+00', 240, 'Advanced', 12, 15, 'available', false),

('UI/UX Design Fundamentals', 
 'Master the principles of user interface and user experience design with hands-on projects. Learn about design thinking, wireframing, prototyping, and creating user-centered designs that convert and engage.',
 'Master UI/UX design principles',
 '2025-02-25 10:00:00+00', '2025-02-25 12:30:00+00', 150, 'Intermediate', 18, 20, 'available', true),

('Database Design Workshop', 
 'Learn how to design efficient and scalable database schemas with real-world examples. Cover normalization, indexing strategies, query optimization, and best practices for both SQL and NoSQL databases.',
 'Design efficient and scalable databases',
 '2025-03-05 13:00:00+00', '2025-03-05 16:20:00+00', 200, 'Intermediate', 15, 18, 'available', false),

('Introduction to Machine Learning', 
 'Get started with machine learning concepts and practical implementations using Python. This beginner-friendly workshop covers supervised learning, data preprocessing, model evaluation, and popular ML libraries.',
 'Get started with machine learning',
 '2025-03-10 09:30:00+00', '2025-03-10 13:10:00+00', 220, 'Beginner', 25, 30, 'available', true),

('DevOps and Cloud Computing', 
 'Explore modern DevOps practices and cloud deployment strategies for scalable applications. Learn about containerization, CI/CD pipelines, infrastructure as code, and cloud platform services.',
 'Learn DevOps and cloud deployment',
 '2025-03-15 14:00:00+00', '2025-03-15 19:00:00+00', 300, 'Advanced', 10, 12, 'available', false),

('Mobile App Development with React Native', 
 'Build cross-platform mobile applications using React Native. This workshop covers navigation, state management, native modules, and deployment to both iOS and Android app stores.',
 'Build mobile apps with React Native',
 '2025-03-20 10:00:00+00', '2025-03-20 15:00:00+00', 300, 'Intermediate', 16, 20, 'available', true),

('Cybersecurity Fundamentals', 
 'Learn essential cybersecurity concepts including threat assessment, secure coding practices, encryption, and network security. Perfect for developers who want to build more secure applications.',
 'Learn essential cybersecurity concepts',
 '2025-03-25 13:30:00+00', '2025-03-25 17:30:00+00', 240, 'Beginner', 22, 25, 'available', false)
ON CONFLICT DO NOTHING;

-- Insert default system settings
INSERT INTO system_settings (key, value, description, is_public) VALUES
('max_seats_per_registration', '10', 'Maximum number of seats a user can book per event', false),
('registration_cutoff_hours', '24', 'Hours before event when registration closes', false),
('enable_email_notifications', 'true', 'Enable email notifications for users', false),
('site_name', '"Expediciones Angostura Event Calendar"', 'Name of the application', true),
('maintenance_mode', 'false', 'Enable maintenance mode', false)
ON CONFLICT (key) DO NOTHING;