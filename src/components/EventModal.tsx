import React, { useState } from 'react';
import { X, Clock, Users, Calendar, CreditCard as Edit3 } from 'lucide-react';
import { Event, UserProfile, EventRegistration } from '../types';
import { useTranslation } from '../i18n/i18n';

interface EventModalProps {
  event: Event;
  currentUser: UserProfile | null;
  userRegistrations: EventRegistration[];
  onClose: () => void;
  onBook: (eventId: string, seatsRequested: number) => void;
  onUpdate: (event: Event) => void;
}

const EventModal: React.FC<EventModalProps> = ({
  event,
  currentUser,
  userRegistrations,
  onClose,
  onBook,
  onUpdate
}) => {
  const [seatsRequested, setSeatsRequested] = useState(1);
  const [isEditing, setIsEditing] = useState(false);
  const [editedEvent, setEditedEvent] = useState(event);
  const { t } = useTranslation();

  const isUserRegistered = userRegistrations.some(reg => reg.event_id === event.id);

  const handleBooking = () => {
    if (!currentUser) {
      alert(t('messages.errors.loginRequired'));
      return;
    }

    if (isUserRegistered) {
      alert(t('messages.errors.alreadyRegistered'));
      return;
    }

    if (seatsRequested > event.seats_available) {
      alert(t('messages.errors.notEnoughSeats'));
      return;
    }

    if (seatsRequested < 1 || seatsRequested > 4) {
      alert(t('messages.errors.seatLimit'));
      return;
    }

    onBook(event.id, seatsRequested);
  };

  const handleStatusChange = (newStatus: 'planned' | 'open' | 'confirmed' | 'fully-booked' | 'closed' | 'cancelled') => {
    onUpdate({
      ...event,
      status: newStatus
    });
  };

  const handleEventUpdate = () => {
    const updatedEvent = {
      ...editedEvent,
      start_time: new Date(editedEvent.start_time).toISOString(),
      end_time: new Date(editedEvent.end_time).toISOString()
    };
    onUpdate(updatedEvent);
    setIsEditing(false);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'planned': return 'bg-gray-100 text-gray-800';
      case 'open': return 'bg-green-100 text-green-800';
      case 'confirmed': return 'bg-blue-100 text-blue-800';
      case 'fully-booked': return 'bg-yellow-100 text-yellow-800';
      case 'closed': return 'bg-purple-100 text-purple-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusMessage = (status: string) => {
    return t(`events.statusMessages.${status}`);
  };

  const canRegister = (status: string) => {
    return status === 'open' || status === 'confirmed';
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-xl">
          <h2 className="text-xl font-semibold">{event.title}</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {isEditing ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('eventModal.title')}</label>
                <input
                  type="text"
                  value={editedEvent.title}
                  onChange={(e) => setEditedEvent({ ...editedEvent, title: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('events.description')}</label>
                <textarea
                  value={editedEvent.description}
                  onChange={(e) => setEditedEvent({ ...editedEvent, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('eventModal.startTime')}</label>
                  <input
                    type="datetime-local"
                    value={new Date(editedEvent.start_time).toISOString().slice(0, 16)}
                    onChange={(e) => setEditedEvent({ ...editedEvent, start_time: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('eventModal.endTime')}</label>
                  <input
                    type="datetime-local"
                    value={new Date(editedEvent.end_time).toISOString().slice(0, 16)}
                    onChange={(e) => setEditedEvent({ ...editedEvent, end_time: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('eventModal.totalSeats')}</label>
                  <input
                    type="number"
                    value={editedEvent.total_seats}
                    onChange={(e) => setEditedEvent({ ...editedEvent, total_seats: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('eventModal.availableSeats')}</label>
                  <input
                    type="number"
                    value={editedEvent.seats_available}
                    onChange={(e) => setEditedEvent({ ...editedEvent, seats_available: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('eventModal.eventStartLocation')}</label>
                <input
                  type="url"
                  value={editedEvent.event_start_location || ''}
                  onChange={(e) => setEditedEvent({ ...editedEvent, event_start_location: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder={t('eventModal.locationPlaceholder')}
                />
                <p className="text-xs text-gray-500 mt-1">{t('eventModal.locationHelper')}</p>
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={handleEventUpdate}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  {t('eventModal.saveChanges')}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <p className="text-gray-600 leading-relaxed">{event.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <Calendar className="h-5 w-5 text-blue-600" />
                    <div>
                      <p className="text-sm text-gray-500">{t('events.date')}</p>
                      <p className="font-medium">{new Date(event.start_time).toLocaleDateString()}</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    <Clock className="h-5 w-5 text-blue-600" />
                    <div>
                      <p className="text-sm text-gray-500">{t('events.time')}</p>
                      <p className="font-medium">
                        {new Date(event.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(event.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      <p className="text-sm text-gray-500">{event.duration} {t('events.minutes')}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <Users className="h-5 w-5 text-blue-600" />
                    <div>
                      <p className="text-sm text-gray-500">{t('events.seatsAvailable')}</p>
                      <p className="font-medium">{event.seats_available} / {event.total_seats}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-500">{t('events.status')}:</span>
                <span className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${getStatusColor(event.status)}`}>
                  {t(`events.statuses.${event.status.replace('-', '')}`)}
                </span>
              </div>

              <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
                <p className="text-sm text-blue-900">{getStatusMessage(event.status)}</p>
              </div>

              {event.event_start_location && (
                <div className="bg-gray-50 p-4 rounded-lg">
                  <div className="flex items-start space-x-3">
                    <img
                      src="/google_map_icon.png"
                      alt="Google Maps"
                      className="h-6 w-6 mt-0.5 flex-shrink-0"
                    />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-700 mb-1">{t('eventModal.eventStartLocationLabel')}</p>
                      <p className="text-sm text-gray-500 select-text cursor-text break-all">
                        {event.event_start_location}
                      </p>
                      <p className="text-xs text-gray-400 mt-1">{t('eventModal.locationCopyHelper')}</p>
                    </div>
                  </div>
                </div>
              )}

              {isUserRegistered && (
                <div className="bg-green-50 p-4 rounded-lg">
                  <p className="text-green-800 font-medium">✓ {t('events.alreadyRegistered')}</p>
                </div>
              )}

              {currentUser && canRegister(event.status) && event.seats_available > 0 && !isUserRegistered && (
                <div className="bg-blue-50 p-4 rounded-lg">
                  <h3 className="font-medium text-blue-900 mb-3">{t('events.registerForEvent')}</h3>
                  <div className="flex items-center space-x-4">
                    <div>
                      <label className="block text-sm text-blue-700 mb-1">{t('events.seatsRequested')}:</label>
                      <select
                        value={seatsRequested}
                        onChange={(e) => setSeatsRequested(parseInt(e.target.value))}
                        className="px-3 py-2 border border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      >
                        {[1, 2, 3, 4].filter(n => n <= event.seats_available).map(n => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={handleBooking}
                      className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
                    >
                      {t('events.registerNow')}
                    </button>
                  </div>
                </div>
              )}

              {(currentUser?.is_admin || (currentUser?.is_provider && currentUser.id === event.provider_id)) && (
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="font-medium text-gray-900 mb-3">{t('eventModal.adminControls')}</h3>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setIsEditing(true)}
                      className="flex items-center space-x-1 bg-blue-600 text-white px-3 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      <Edit3 className="h-4 w-4" />
                      <span>{t('eventModal.editEvent')}</span>
                    </button>

                    <button
                      onClick={() => handleStatusChange('planned')}
                      style={{ backgroundColor: '#bcbcbc' }}
                      className="text-white px-3 py-2 rounded-lg hover:opacity-90 transition-opacity"
                    >
                      {t('events.statuses.planned')}
                    </button>

                    <button
                      onClick={() => handleStatusChange('open')}
                      style={{ backgroundColor: '#8fce00' }}
                      className="text-white px-3 py-2 rounded-lg hover:opacity-90 transition-opacity"
                    >
                      {t('events.statuses.open')}
                    </button>

                    <button
                      onClick={() => handleStatusChange('confirmed')}
                      style={{ backgroundColor: '#3d85c6' }}
                      className="text-white px-3 py-2 rounded-lg hover:opacity-90 transition-opacity"
                    >
                      {t('events.statuses.confirmed')}
                    </button>

                    <button
                      onClick={() => handleStatusChange('fully-booked')}
                      style={{ backgroundColor: '#ffd966' }}
                      className="text-gray-900 px-3 py-2 rounded-lg hover:opacity-90 transition-opacity"
                    >
                      {t('events.statuses.fullybooked')}
                    </button>

                    <button
                      onClick={() => handleStatusChange('closed')}
                      style={{ backgroundColor: '#CBC3E3' }}
                      className="text-gray-900 px-3 py-2 rounded-lg hover:opacity-90 transition-opacity"
                    >
                      {t('events.statuses.closed')}
                    </button>

                    <button
                      onClick={() => handleStatusChange('cancelled')}
                      style={{ backgroundColor: '#f44336' }}
                      className="text-white px-3 py-2 rounded-lg hover:opacity-90 transition-opacity"
                    >
                      {t('events.statuses.cancelled')}
                    </button>
                  </div>
                </div>
              )}

              {!currentUser && canRegister(event.status) && (
                <div className="bg-yellow-50 p-4 rounded-lg">
                  <p className="text-yellow-800">{t('events.loginToRegister')}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EventModal;
