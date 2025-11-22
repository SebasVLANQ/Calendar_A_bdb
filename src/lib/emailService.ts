import { Event, UserProfile } from '../types';

interface EventRegistrationData {
  event: Event;
  userProfile: UserProfile;
  seatsRequested: number;
}

export const sendEventRegistrationConfirmation = async (
  data: EventRegistrationData
): Promise<{ success: boolean; error?: string }> => {
  try {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error('Supabase configuration is missing');
    }

    const edgeFunctionUrl = `${supabaseUrl}/functions/v1/send-event-confirmation`;

    const response = await fetch(edgeFunctionUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${supabaseAnonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      console.error('Edge function error:', result.error);
      return { success: false, error: result.error || 'Failed to send email' };
    }

    console.log('Confirmation email sent successfully via Edge Function');
    return { success: true };
  } catch (error) {
    console.error('Error sending confirmation email:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    };
  }
};
