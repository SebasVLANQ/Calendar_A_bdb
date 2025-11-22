import React, { useState, useEffect } from 'react';
import { X, Users, Calendar, Plus, Eye, CreditCard as Edit3, Trash2 } from 'lucide-react';
import { Event, UserProfile, EventRegistration } from '../types';
import { supabase, getProviderIdByUserId } from '../lib/supabase';
import AddEventModal from './AddEventModal';
import EventRegistrationsModal from './EventRegistrationsModal';
import { useTranslation } from '../i18n/i18n';

interface ProviderPanelProps {
  events: Event[];
  currentUser: UserProfile;
  onClose: () => void;
  onEventsUpdate: () => void;
}

const ProviderPanel: React.FC<ProviderPanelProps> = ({
  events,
  currentUser,
  onClose,
  onEventsUpdate
}) => {
  const { t } = useTranslation();
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddEventModal, setShowAddEventModal] = useState(false);
  const [showRegistrationsModal, setShowRegistrationsModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [actualProviderId, setActualProviderId] = useState<string | null>(null);

  // Filter events owned by the current provider
  const providerEvents = actualProviderId
    ? events.filter(event => event.provider_id === actualProviderId)
    : [];

  useEffect(() => {
    loadProviderData();
  }, []);

  const loadProviderData = async () => {
    try {
      const provId = await getProviderIdByUserId(currentUser.id);
      if (!provId) {
        console.error('Provider record not found for user:', currentUser.id);
        setLoading(false);
        return;
      }
      setActualProviderId(provId);

      const [registrationsResponse, usersResponse] = await Promise.all([
        supabase.from('event_registrations').select('*'),
        supabase.from('user_profiles').select('*').order('created_at', { ascending: false })
      ]);

      if (registrationsResponse.error) throw registrationsResponse.error;
      if (usersResponse.error) throw usersResponse.error;

      setRegistrations(registrationsResponse.data || []);
      setUsers(usersResponse.data || []);
    } catch (error) {
      console.error('Error loading provider data:', error);
    } finally {
      setLoading(false);
    }
  };


  const handleDeleteEvent = async (eventId: string) => {
    if (!confirm('Are you sure you want to delete this event? This action cannot be undone.')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('events')
        .delete()
        .eq('id', eventId);

      if (error) throw error;
      onEventsUpdate();
      alert(t('messages.success.eventDeleted'));
    } catch (error) {
      console.error('Error deleting event:', error);
      alert(t('messages.errors.deleteError'));
    }
  };

  const handleViewRegistrations = (event: Event) => {
    setSelectedEvent(event);
    setShowRegistrationsModal(true);
  };

  const getEventRegistrations = (eventId: string) => {
    return registrations.filter(reg => reg.event_id === eventId);
  };

  const totalEvents = providerEvents.length;
  const openEvents = providerEvents.filter(e => e.status === 'open' || e.status === 'confirmed').length;
  const totalRegistrations = registrations.filter(reg =>
    providerEvents.some(event => event.id === reg.event_id)
  ).length;

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-xl p-8">
          <p>{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  if (!actualProviderId) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-8">
          <div className="text-center">
            <X className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Provider Record Not Found</h3>
            <p className="text-gray-600 mb-6">
              Your provider account needs to be set up. Please contact an administrator.
            </p>
            <button
              onClick={onClose}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-t-xl">
          <h2 className="text-xl font-semibold">{t('provider.providerPanel')}</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Statistics */}
        <div className="p-6 border-b bg-gray-50">
          <div className="grid grid-cols-3 gap-6">
            <div className="text-center">
              <div className="bg-green-100 text-green-800 p-3 rounded-lg">
                <Calendar className="h-6 w-6 mx-auto mb-2" />
                <p className="text-2xl font-bold">{totalEvents}</p>
                <p className="text-sm">{t('provider.myEvents')}</p>
              </div>
            </div>
            <div className="text-center">
              <div className="bg-blue-100 text-blue-800 p-3 rounded-lg">
                <Calendar className="h-6 w-6 mx-auto mb-2" />
                <p className="text-2xl font-bold">{openEvents}</p>
                <p className="text-sm">{t('provider.availableEvents')}</p>
              </div>
            </div>
            <div className="text-center">
              <div className="bg-purple-100 text-purple-800 p-3 rounded-lg">
                <Users className="h-6 w-6 mx-auto mb-2" />
                <p className="text-2xl font-bold">{totalRegistrations}</p>
                <p className="text-sm">{t('provider.totalBookings')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-semibold">{t('provider.eventManagement')}</h3>
            <button 
              onClick={() => setShowAddEventModal(true)}
              className="flex items-center space-x-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>{t('provider.addEvent')}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            {providerEvents.length === 0 ? (
              <div className="text-center py-12">
                <Calendar className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">{t('provider.noEvents')}</h3>
                <p className="text-gray-500 mb-4">{t('provider.noEventsDescription')}</p>
                <button 
                  onClick={() => setShowAddEventModal(true)}
                  className="flex items-center space-x-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors mx-auto"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t('provider.createFirstEvent')}</span>
                </button>
              </div>
            ) : (
              <table className="w-full border-collapse border border-gray-300">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="border border-gray-300 px-4 py-2 text-left">Event</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Date</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Seats</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Status</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Registrations</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {providerEvents.map(event => {
                    const eventRegistrations = getEventRegistrations(event.id);
                    const totalSeatsBooked = eventRegistrations.reduce((sum, reg) => sum + reg.seats_requested, 0);
                    
                    return (
                      <tr key={event.id} className="hover:bg-gray-50">
                        <td className="border border-gray-300 px-4 py-2">
                          <div>
                            <p className="font-medium">{event.title}</p>
                          </div>
                        </td>
                        <td className="border border-gray-300 px-4 py-2">
                          <div>
                            <p className="text-sm">{new Date(event.start_time).toLocaleDateString()}</p>
                            <p className="text-xs text-gray-600">
                              {new Date(event.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </td>
                        <td className="border border-gray-300 px-4 py-2">
                          <p>{event.seats_available} / {event.total_seats}</p>
                          <p className="text-xs text-gray-600">Booked: {totalSeatsBooked}</p>
                        </td>
                        <td className="border border-gray-300 px-4 py-2">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${
                            event.status === 'planned' ? 'bg-gray-100 text-gray-800' :
                            event.status === 'open' ? 'bg-green-100 text-green-800' :
                            event.status === 'confirmed' ? 'bg-blue-100 text-blue-800' :
                            event.status === 'fully-booked' ? 'bg-yellow-100 text-yellow-800' :
                            event.status === 'closed' ? 'bg-purple-100 text-purple-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {event.status.replace('-', ' ')}
                          </span>
                        </td>
                        <td className="border border-gray-300 px-4 py-2">
                          <button
                            onClick={() => handleViewRegistrations(event)}
                            className="text-blue-600 hover:text-blue-800 text-sm"
                          >
                            {eventRegistrations.length} users
                          </button>
                        </td>
                        <td className="border border-gray-300 px-4 py-2">
                          <div className="flex space-x-1">
                            <button
                              onClick={() => handleViewRegistrations(event)}
                              className="flex items-center space-x-1 bg-blue-600 text-white px-2 py-1 rounded text-xs hover:bg-blue-700 transition-colors"
                            >
                              <Eye className="h-3 w-3" />
                              <span>View</span>
                            </button>
                            <button
                              onClick={() => handleDeleteEvent(event.id)}
                              className="flex items-center space-x-1 bg-red-600 text-white px-2 py-1 rounded text-xs hover:bg-red-700 transition-colors"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Add Event Modal */}
      {showAddEventModal && (
        <AddEventModal
          providerId={currentUser.id}
          onClose={() => setShowAddEventModal(false)}
          onEventAdded={onEventsUpdate}
        />
      )}

      {/* Event Registrations Modal */}
      {showRegistrationsModal && selectedEvent && (
        <EventRegistrationsModal
          event={selectedEvent}
          registrations={registrations}
          users={users}
          onClose={() => {
            setShowRegistrationsModal(false);
            setSelectedEvent(null);
          }}
        />
      )}
    </div>
  );
};

export default ProviderPanel;