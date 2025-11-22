import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { completeUserProfile } from '../lib/supabase';
import { useTranslation } from '../i18n/i18n';

interface ProfileCompletionModalProps {
  userId: string;
  username: string;
  email: string;
  onProfileCompleted: () => void;
}

const ProfileCompletionModal: React.FC<ProfileCompletionModalProps> = ({
  userId,
  username,
  email,
  onProfileCompleted
}) => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    age: 18,
    countryOfResidence: '',
    cityTownName: ''
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.fullName.trim()) {
      newErrors.fullName = t('messages.validation.fullNameRequired');
    }

    const phoneRegex = /^\+?[\d\s-()]{10,}$/;
    if (!formData.phone.trim()) {
      newErrors.phone = t('messages.validation.phoneRequired');
    } else if (!phoneRegex.test(formData.phone)) {
      newErrors.phone = t('messages.validation.phoneInvalid');
    }

    if (formData.age < 13 || formData.age > 120) {
      newErrors.age = t('messages.validation.ageRange');
    }

    if (!formData.countryOfResidence.trim()) {
      newErrors.countryOfResidence = t('messages.validation.countryRequired');
    }

    if (!formData.cityTownName.trim()) {
      newErrors.cityTownName = t('messages.validation.cityRequired');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      setLoading(true);
      try {
        await completeUserProfile(userId, username, email, {
          full_name: formData.fullName,
          phone: formData.phone,
          age: formData.age,
          country_of_residence: formData.countryOfResidence,
          city_town_name: formData.cityTownName
        });
        onProfileCompleted();
      } catch (error: any) {
        setErrors({ general: error.message || t('messages.errors.profileUpdateFailed') });
      } finally {
        setLoading(false);
      }
    }
  };

  const handleChange = (field: string, value: any) => {
    setFormData({ ...formData, [field]: value });
    if (errors[field]) {
      setErrors({ ...errors, [field]: '' });
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b bg-gradient-to-r from-green-600 to-teal-600 text-white rounded-t-xl">
          <div className="flex items-center space-x-2">
            <UserPlus className="h-5 w-5" />
            <h2 className="text-xl font-semibold">{t('auth.completeProfile')}</h2>
          </div>
        </div>

        <div className="p-6">
          <div className="mb-6 p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-800">
              {t('auth.profileCompletionRequired')}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('auth.username')}
              </label>
              <input
                type="text"
                value={username}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-600 cursor-not-allowed"
              />
              <p className="text-xs text-gray-500 mt-1">Username cannot be changed</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('auth.email')}
              </label>
              <input
                type="email"
                value={email}
                readOnly
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-600 cursor-not-allowed"
              />
              <p className="text-xs text-gray-500 mt-1">Email address is verified</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('auth.fullName')} *
                </label>
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => handleChange('fullName', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 ${
                    errors.fullName
                      ? 'border-red-500 focus:ring-red-500'
                      : 'border-gray-300 focus:ring-green-500'
                  }`}
                  placeholder={t('auth.fullName')}
                />
                {errors.fullName && <p className="text-red-500 text-xs mt-1">{errors.fullName}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('auth.age')} *
                </label>
                <input
                  type="number"
                  value={formData.age}
                  onChange={(e) => handleChange('age', parseInt(e.target.value))}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 ${
                    errors.age
                      ? 'border-red-500 focus:ring-red-500'
                      : 'border-gray-300 focus:ring-green-500'
                  }`}
                  min="13"
                  max="120"
                />
                {errors.age && <p className="text-red-500 text-xs mt-1">{errors.age}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Phone Number *
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 ${
                  errors.phone
                    ? 'border-red-500 focus:ring-red-500'
                    : 'border-gray-300 focus:ring-green-500'
                }`}
                placeholder={t('auth.phone')}
              />
              {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('auth.countryOfResidence')} *
                </label>
                <input
                  type="text"
                  value={formData.countryOfResidence}
                  onChange={(e) => handleChange('countryOfResidence', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 ${
                    errors.countryOfResidence
                      ? 'border-red-500 focus:ring-red-500'
                      : 'border-gray-300 focus:ring-green-500'
                  }`}
                  placeholder={t('auth.countryOfResidence')}
                />
                {errors.countryOfResidence && <p className="text-red-500 text-xs mt-1">{errors.countryOfResidence}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t('auth.cityTownName')} *
                </label>
                <input
                  type="text"
                  value={formData.cityTownName}
                  onChange={(e) => handleChange('cityTownName', e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 ${
                    errors.cityTownName
                      ? 'border-red-500 focus:ring-red-500'
                      : 'border-gray-300 focus:ring-green-500'
                  }`}
                  placeholder={t('auth.cityTownName')}
                />
                {errors.cityTownName && <p className="text-red-500 text-xs mt-1">{errors.cityTownName}</p>}
              </div>
            </div>

            {errors.general && (
              <div className="bg-red-50 p-3 rounded-lg">
                <p className="text-sm text-red-800">{errors.general}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-green-600 text-white py-3 rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50"
            >
              {loading ? t('auth.completingProfile') : t('auth.completeProfile')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ProfileCompletionModal;
