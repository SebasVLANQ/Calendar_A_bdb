import React, { useState, useEffect, useRef } from 'react';
import { Calendar, User, LogIn, UserPlus, Settings, LogOut, Globe } from 'lucide-react';
import CalendarView from './components/CalendarView';
import EventModal from './components/EventModal';
import LoginModal from './components/LoginModal';
import RegisterModal from './components/RegisterModal';
import AdminPanel from './components/AdminPanel';
import ProviderPanel from './components/ProviderPanel';
import UserProfileModal from './components/UserProfileModal';
import ProfileCompletionModal from './components/ProfileCompletionModal';
import { Event, UserProfile, EventRegistration } from './types';
import { supabase, signOut, getCurrentUser, getUserProfile, ensureProviderRecord } from './lib/supabase';
import { useTranslation } from './i18n/i18n';
import { sendEventRegistrationConfirmation } from './lib/emailService';

function App() {
  const { t, language, changeLanguage } = useTranslation();
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showProviderPanel, setShowProviderPanel] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showProfileCompletionModal, setShowProfileCompletionModal] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [userRegistrations, setUserRegistrations] = useState<EventRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const isInitialLoadRef = useRef(true);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log('App initialization: Starting...');

        // Check for existing session
        const user = await getCurrentUser();
        console.log('App initialization: User check complete', { hasUser: !!user });

        if (user) {
          try {
            const profile = await getUserProfile(user.id);

            if (profile) {
              // Profile exists - combine with email from auth user
              setCurrentUser({ ...profile, email: user.email || profile.email });

              // Ensure provider record exists if user is a provider
              if (profile.is_provider) {
                try {
                  await ensureProviderRecord(user.id);
                } catch (providerError) {
                  console.error('Error ensuring provider record:', providerError);
                }
              }

              // Check if profile needs completion
              if (!profile.profile_completed) {
                setShowProfileCompletionModal(true);
              } else {
                await loadUserRegistrations(user.id);
              }
            } else {
              // Profile doesn't exist - extract username from metadata and show completion modal
              const username = user.user_metadata?.username || 'user';
              setCurrentUser({
                id: user.id,
                username: username,
                email: user.email || '',
                full_name: '',
                phone: null,
                age: null,
                country_of_residence: '',
                city_town_name: '',
                is_admin: false,
                is_provider: false,
                profile_completed: false,
                account_status: 'active',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
              } as any);
              setShowProfileCompletionModal(true);
            }
          } catch (error) {
            console.error('Error loading user profile:', error);
            // On error, assume profile doesn't exist
            const username = user.user_metadata?.username || 'user';
            setCurrentUser({
              id: user.id,
              username: username,
              email: user.email || '',
              full_name: '',
              phone: null,
              age: null,
              country_of_residence: '',
              city_town_name: '',
              is_admin: false,
              is_provider: false,
              profile_completed: false,
              account_status: 'active',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            } as any);
            setShowProfileCompletionModal(true);
          }
        }

        // Load events AFTER auth state is determined
        console.log('App initialization: Loading events...');
        await loadEvents();
        console.log('App initialization: Complete');
      } catch (error) {
        console.error('App initialization: Fatal error', error);
      } finally {
        setLoading(false);
        isInitialLoadRef.current = false;
      }
    };

    // Start initialization
    initializeApp();

    // Listen for auth changes (but skip if it's the initial load)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('Auth state change:', event, { hasSession: !!session, isInitialLoad: isInitialLoadRef.current });

      // Skip processing during initial load to avoid duplicate operations
      if (isInitialLoadRef.current) {
        console.log('Auth state change: Skipping during initial load');
        return;
      }

      if (event === 'SIGNED_IN' && session?.user) {
        try {
          const profile = await getUserProfile(session.user.id);

          if (profile) {
            // Profile exists - combine with email from auth user
            setCurrentUser({ ...profile, email: session.user.email || profile.email });

            // Ensure provider record exists if user is a provider
            if (profile.is_provider) {
              try {
                await ensureProviderRecord(session.user.id);
              } catch (providerError) {
                console.error('Error ensuring provider record:', providerError);
              }
            }

            // Check if profile needs completion
            if (!profile.profile_completed) {
              setShowProfileCompletionModal(true);
            } else {
              await loadUserRegistrations(session.user.id);
            }
          } else {
            // Profile doesn't exist - extract username from metadata and show completion modal
            const username = session.user.user_metadata?.username || 'user';
            setCurrentUser({
              id: session.user.id,
              username: username,
              email: session.user.email || '',
              full_name: '',
              phone: null,
              age: null,
              country_of_residence: '',
              city_town_name: '',
              is_admin: false,
              is_provider: false,
              profile_completed: false,
              account_status: 'active',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            } as any);
            setShowProfileCompletionModal(true);
          }

          // Reload events after sign in
          await loadEvents();
        } catch (error) {
          console.error('Error loading user profile:', error);
          // On error, assume profile doesn't exist
          const username = session.user.user_metadata?.username || 'user';
          setCurrentUser({
            id: session.user.id,
            username: username,
            email: session.user.email || '',
            full_name: '',
            phone: null,
            age: null,
            country_of_residence: '',
            city_town_name: '',
            is_admin: false,
            is_provider: false,
            profile_completed: false,
            account_status: 'active',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          } as any);
          setShowProfileCompletionModal(true);
        }
      } else if (event === 'SIGNED_OUT' || event === 'USER_DELETED') {
        forceCleanupAppState();
        // Reload events after a delay to allow session cleanup
        setTimeout(async () => {
          try {
            await loadEvents();
          } catch (error) {
            console.error('Error loading events after logout:', error);
            // Ensure events are at least empty on error
            setEvents([]);
          }
        }, 200);
      } else if (event === 'TOKEN_REFRESHED') {
        console.log('Token refreshed, continuing...');
        // Don't do anything on token refresh, just let it continue
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadEvents = async () => {
    console.log('loadEvents: Starting to load events...');

    // Create a timeout promise to prevent indefinite hanging
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Query timeout after 10 seconds')), 10000);
    });

    try {
      console.log('loadEvents: Making Supabase query...');

      // Race between the query and timeout
      const queryPromise = supabase
        .from('events')
        .select('*')
        .order('start_time', { ascending: true });

      const { data, error } = await Promise.race([
        queryPromise,
        timeoutPromise
      ]) as any;

      console.log('loadEvents: Supabase query completed', { data, error });

      if (error) throw error;
      console.log('loadEvents: Setting events data', data);
      setEvents(data || []);
      console.log('loadEvents: Events loaded successfully, count:', data?.length || 0);
    } catch (error: any) {
      console.error('loadEvents: Error loading events:', error);
      console.error('loadEvents: Error details:', {
        message: error?.message,
        name: error?.name,
        stack: error?.stack,
        cause: error?.cause
      });

      // If timeout, try to force sign out stale sessions
      if (error?.message?.includes('timeout')) {
        console.error('loadEvents: Query timed out - possible stale auth session');
        // Set empty events array so UI doesn't break
        setEvents([]);
      }
    }
  };

  const loadUserRegistrations = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('event_registrations')
        .select('*')
        .eq('user_id', userId);

      if (error) throw error;
      setUserRegistrations(data || []);
    } catch (error) {
      console.error('Error loading user registrations:', error);
    }
  };

  const handleEventClick = (event: Event) => {
    setSelectedEvent(event);
    setShowEventModal(true);
  };

  const handleBooking = async (eventId: string, seatsRequested: number) => {
    if (!currentUser) return;

    try {
      // Insert registration - database triggers will automatically handle seat updates
      const { error: registrationError } = await supabase
        .from('event_registrations')
        .insert({
          user_id: currentUser.id,
          event_id: eventId,
          seats_requested: seatsRequested
        });

      if (registrationError) throw registrationError;

      // Reload data to reflect updated seat counts
      await loadEvents();
      await loadUserRegistrations(currentUser.id);
      setShowEventModal(false);

      // Send confirmation email asynchronously
      try {
        const { data: eventData, error: eventError } = await supabase
          .from('events')
          .select('*')
          .eq('id', eventId)
          .single();

        if (eventError) throw eventError;

        const emailResult = await sendEventRegistrationConfirmation({
          event: eventData,
          userProfile: currentUser,
          seatsRequested: seatsRequested
        });

        if (emailResult.success) {
          alert(t('messages.success.registrationSuccess', { count: seatsRequested }));
        } else {
          console.error('Email sending failed:', emailResult.error);
          alert(t('messages.success.registrationSuccessNoEmail'));
        }
      } catch (emailError) {
        console.error('Error sending confirmation email:', emailError);
        alert(t('messages.success.registrationSuccessNoEmail'));
      }
    } catch (error: any) {
      console.error('Error booking event:', error);
      if (error.code === '23505') {
        alert(t('messages.errors.alreadyRegistered'));
      } else if (error.message?.includes('Insufficient seats available')) {
        alert(t('messages.errors.insufficientSeats'));
      } else if (error.message?.includes('cancelled event')) {
        alert(t('messages.errors.cancelledEvent'));
      } else if (error.message?.includes('completed event')) {
        alert(t('messages.errors.completedEvent'));
      } else {
        alert(t('messages.errors.bookingError'));
      }
    }
  };

  const handleEventUpdate = async (updatedEvent: Event) => {
    try {
      const { error } = await supabase
        .from('events')
        .update({
          title: updatedEvent.title,
          description: updatedEvent.description,
          start_time: updatedEvent.start_time,
          end_time: updatedEvent.end_time,
          duration: updatedEvent.duration,
          difficulty: updatedEvent.difficulty,
          seats_available: updatedEvent.seats_available,
          total_seats: updatedEvent.total_seats,
          status: updatedEvent.status,
          event_start_location: updatedEvent.event_start_location || null
        })
        .eq('id', updatedEvent.id);

      if (error) throw error;

      await loadEvents();
      setShowEventModal(false);
      alert(t('messages.success.eventUpdated'));
    } catch (error) {
      console.error('Error updating event:', error);
      alert(t('messages.errors.updateError'));
    }
  };

  const handleProfileUpdate = (updatedProfile: UserProfile) => {
    setCurrentUser(updatedProfile);
  };

  const handleProfileCompleted = async () => {
    setShowProfileCompletionModal(false);
    if (currentUser) {
      try {
        const updatedProfile = await getUserProfile(currentUser.id);
        setCurrentUser({ ...updatedProfile, email: currentUser.email || updatedProfile.email });
        await loadUserRegistrations(currentUser.id);
        alert(t('messages.success.profileCompleted'));
      } catch (error) {
        console.error('Error loading updated profile:', error);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await signOut();
      forceCleanupAppState();
    } catch (error: any) {
      console.error('Error signing out:', error);
      forceCleanupAppState();

      if (error.name !== 'AuthSessionMissingError' && !error.message?.includes('Auth session missing')) {
        console.error('Unexpected logout error:', error);
      }
    }
  };

  const forceCleanupAppState = () => {
    setCurrentUser(null);
    setUserRegistrations([]);
    setShowProfileCompletionModal(false);
    setShowProfileModal(false);
    setShowAdminPanel(false);
    setShowProviderPanel(false);
    setShowEventModal(false);
    setSelectedEvent(null);
    // Clear events immediately to show empty state
    setEvents([]);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <Calendar className="h-12 w-12 text-blue-600 mx-auto mb-4 animate-spin" />
          <p className="text-gray-600">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-[auto_1fr] gap-x-4 py-2 lg:flex lg:justify-between lg:items-center lg:h-16 lg:py-0">
            {/* Brand Icon - spans both rows on small screens */}
            <div className="row-span-2 flex items-center lg:row-span-1">
              <a 
                href="http://www.expedicionesangostura.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="transition-transform hover:scale-110"
              >
                <img 
                  src="/1logo-ea-bolt.png" 
                  alt="Expediciones Angostura Logo" 
                  className="h-16 w-16 object-contain"
                />
              </a>
            </div>
            
            {/* Top row content - Title and subtitle */}
            <div className="flex items-center lg:space-x-4">
              <div>
                <h1 className="text-3xl font-caveat font-semibold text-gray-900">{t('header.title')}</h1>
                <p className="text-sm text-gray-500 hidden sm:block">{t('header.subtitle')}</p>
              </div>
            </div>
            
            {/* Bottom row content - Language switcher and auth */}
            <div className="flex items-center justify-end space-x-4 mt-2 lg:mt-0">
              {/* Language Switcher */}
              <div className="flex items-center space-x-2 border-r border-gray-300 pr-4">
                <Globe className="h-4 w-4 text-gray-600" />
                {language === 'en' ? (
                  <button
                    onClick={() => changeLanguage('es')}
                    className="px-2 py-1 text-sm rounded transition-colors text-gray-600 hover:text-blue-600"
                  >
                    {t('languages.spanish')}
                  </button>
                ) : (
                  <button
                    onClick={() => changeLanguage('en')}
                    className="px-2 py-1 text-sm rounded transition-colors text-gray-600 hover:text-blue-600"
                  >
                    {t('languages.english')}
                  </button>
                )}
              </div>

              {currentUser ? (
                <div className="flex items-center space-x-4">
                  <button
                    onClick={() => setShowProfileModal(true)}
                    className="flex items-center space-x-2 bg-blue-50 hover:bg-blue-100 text-gray-700 hover:text-blue-700 px-3 py-2 rounded-lg transition-colors"
                  >
                    <User className="h-5 w-5" />
                    <span>{currentUser.full_name}</span>
                  </button>
                  {currentUser.is_admin && (
                    <button
                      onClick={() => setShowAdminPanel(true)}
                      className="flex items-center space-x-1 bg-blue-600 text-white px-3 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      <Settings className="h-4 w-4" />
                      <span>{t('header.adminPanel')}</span>
                    </button>
                  )}
                  {currentUser.is_provider && (
                    <button
                      onClick={() => setShowProviderPanel(true)}
                      className="flex items-center space-x-1 bg-green-600 text-white px-3 py-2 rounded-lg hover:bg-green-700 transition-colors"
                    >
                      <Settings className="h-4 w-4" />
                      <span>{t('header.providerPanel')}</span>
                    </button>
                  )}
                  <button
                    onClick={handleLogout}
                    className="flex items-center space-x-1 text-gray-600 hover:text-gray-800 transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{t('header.logout')}</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setShowLoginModal(true)}
                    className="flex items-center space-x-1 text-gray-600 hover:text-blue-600 transition-colors"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{t('header.login')}</span>
                  </button>
                  <button
                    onClick={() => setShowRegisterModal(true)}
                    className="flex items-center space-x-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>{t('header.register')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <CalendarView events={events} onEventClick={handleEventClick} />
      </main>

      {/* Modals */}
      {showEventModal && selectedEvent && (
        <EventModal
          event={selectedEvent}
          currentUser={currentUser}
          userRegistrations={userRegistrations}
          onClose={() => setShowEventModal(false)}
          onBook={handleBooking}
          onUpdate={handleEventUpdate}
        />
      )}

      {showLoginModal && (
        <LoginModal
          onClose={() => setShowLoginModal(false)}
          onSwitchToRegister={() => {
            setShowLoginModal(false);
            setShowRegisterModal(true);
          }}
        />
      )}

      {showRegisterModal && (
        <RegisterModal
          onClose={() => setShowRegisterModal(false)}
          onSwitchToLogin={() => {
            setShowRegisterModal(false);
            setShowLoginModal(true);
          }}
        />
      )}

      {showAdminPanel && currentUser?.is_admin && (
        <AdminPanel
          events={events}
          onClose={() => setShowAdminPanel(false)}
          onEventsUpdate={loadEvents}
        />
      )}

      {showProviderPanel && currentUser?.is_provider && (
        <ProviderPanel
          events={events}
          currentUser={currentUser}
          onClose={() => setShowProviderPanel(false)}
          onEventsUpdate={loadEvents}
        />
      )}

      {showProfileModal && currentUser && (
        <UserProfileModal
          currentUser={currentUser}
          onClose={() => setShowProfileModal(false)}
          onProfileUpdated={handleProfileUpdate}
        />
      )}

      {showProfileCompletionModal && currentUser && (
        <ProfileCompletionModal
          userId={currentUser.id}
          username={currentUser.username}
          email={currentUser.email}
          onProfileCompleted={handleProfileCompleted}
        />
      )}
    </div>
  );
}

export default App;