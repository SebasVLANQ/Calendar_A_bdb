import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { Resend } from "npm:resend@4.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface EventRegistrationEmailRequest {
  event: {
    title: string;
    description: string;
    start_time: string;
    end_time: string;
    difficulty: string;
    status: string;
    event_start_location?: string;
  };
  userProfile: {
    full_name: string;
    email: string;
  };
  seatsRequested: number;
  language?: string;
}

const formatEventDate = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

const formatEventTime = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
};

const generateHtmlEmail = (data: EventRegistrationEmailRequest): string => {
  const { event, userProfile, seatsRequested } = data;

  const formattedDate = formatEventDate(event.start_time);
  const formattedStartTime = formatEventTime(event.start_time);
  const formattedEndTime = formatEventTime(event.end_time);

  const locationHtml = event.event_start_location
    ? `
      <tr>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
          <strong style="color: #374151;">Event Start Location:</strong>
        </td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
          <a href="${event.event_start_location}"
             style="color: #2563eb; text-decoration: none; word-break: break-all;"
             target="_blank">
            ${event.event_start_location}
          </a>
        </td>
      </tr>
    `
    : "";

  const difficultyColors: Record<string, { bg: string; text: string }> = {
    Beginner: { bg: '#d1fae5', text: '#065f46' },
    Intermediate: { bg: '#fef3c7', text: '#92400e' },
    Advanced: { bg: '#fee2e2', text: '#991b1b' }
  };

  const difficultyColor = difficultyColors[event.difficulty] || { bg: '#e5e7eb', text: '#374151' };

  const statusColors: Record<string, { bg: string; text: string }> = {
    available: { bg: '#d1fae5', text: '#065f46' },
    'fully-booked': { bg: '#fef3c7', text: '#92400e' },
    cancelled: { bg: '#fee2e2', text: '#991b1b' },
    completed: { bg: '#e5e7eb', text: '#374151' }
  };

  const statusColor = statusColors[event.status] || { bg: '#e5e7eb', text: '#374151' };

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Event Registration Confirmation</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f3f4f6;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1); overflow: hidden;">
      <div style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); padding: 32px 24px; text-align: center;">
        <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 600;">
          Registration Confirmed!
        </h1>
        <p style="margin: 8px 0 0; color: #e0e7ff; font-size: 16px;">
          You're all set for the event
        </p>
      </div>

      <div style="padding: 32px 24px;">
        <p style="margin: 0 0 24px; color: #374151; font-size: 16px; line-height: 1.5;">
          Hello <strong>${userProfile.full_name}</strong>,
        </p>

        <p style="margin: 0 0 24px; color: #374151; font-size: 16px; line-height: 1.5;">
          Thank you for registering! Your booking has been confirmed for the following event:
        </p>

        <div style="background-color: #f9fafb; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
          <h2 style="margin: 0 0 16px; color: #1f2937; font-size: 22px; font-weight: 600;">
            ${event.title}
          </h2>
          <p style="margin: 0; color: #4b5563; font-size: 15px; line-height: 1.6;">
            ${event.description}
          </p>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <strong style="color: #374151;">Date:</strong>
            </td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; color: #1f2937;">
              ${formattedDate}
            </td>
          </tr>
          <tr>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <strong style="color: #374151;">Time:</strong>
            </td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; color: #1f2937;">
              ${formattedStartTime} - ${formattedEndTime}
            </td>
          </tr>
          <tr>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <strong style="color: #374151;">Difficulty:</strong>
            </td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <span style="display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 13px; font-weight: 500; background-color: ${difficultyColor.bg}; color: ${difficultyColor.text};">
                ${event.difficulty}
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <strong style="color: #374151;">Status:</strong>
            </td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <span style="display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 13px; font-weight: 500; background-color: ${statusColor.bg}; color: ${statusColor.text}; text-transform: capitalize;">
                ${event.status.replace('-', ' ')}
              </span>
            </td>
          </tr>
          ${locationHtml}
          <tr>
            <td style="padding: 12px;">
              <strong style="color: #374151;">Seats Booked:</strong>
            </td>
            <td style="padding: 12px; color: #1f2937;">
              <strong style="font-size: 18px; color: #2563eb;">${seatsRequested}</strong>
            </td>
          </tr>
        </table>

        <div style="background-color: #eff6ff; border-left: 4px solid #2563eb; padding: 16px; margin-bottom: 24px; border-radius: 4px;">
          <p style="margin: 0; color: #1e40af; font-size: 14px; line-height: 1.5;">
            <strong>Important:</strong> Please arrive 10 minutes before the scheduled start time. If you need to cancel your registration, please contact us as soon as possible.
          </p>
        </div>

        <p style="margin: 0; color: #6b7280; font-size: 14px; line-height: 1.5;">
          We look forward to seeing you at the event!
        </p>
      </div>

      <div style="background-color: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">
          This is an automated confirmation email.
        </p>
        <p style="margin: 0; color: #9ca3af; font-size: 12px;">
          If you have any questions, please contact our support team.
        </p>
      </div>
    </div>
  </div>
</body>
</html>
  `;
};

const generateTextEmail = (data: EventRegistrationEmailRequest): string => {
  const { event, userProfile, seatsRequested } = data;

  const formattedDate = formatEventDate(event.start_time);
  const formattedStartTime = formatEventTime(event.start_time);
  const formattedEndTime = formatEventTime(event.end_time);

  return `
Event Registration Confirmation

Hello ${userProfile.full_name},

Thank you for registering! Your booking has been confirmed for the following event:

EVENT DETAILS
=============

${event.title}

${event.description}

Date: ${formattedDate}
Time: ${formattedStartTime} - ${formattedEndTime}
Difficulty: ${event.difficulty}
Status: ${event.status}
${event.event_start_location ? `Event Start Location: ${event.event_start_location}` : ''}
Seats Booked: ${seatsRequested}

IMPORTANT: Please arrive 10 minutes before the scheduled start time. If you need to cancel your registration, please contact us as soon as possible.

We look forward to seeing you at the event!

---
This is an automated confirmation email.
If you have any questions, please contact our support team.
  `.trim();
};

const generateHtmlEmailEs = (data: EventRegistrationEmailRequest): string => {
  const { event, userProfile, seatsRequested } = data;

  const formattedDate = formatEventDate(event.start_time);
  const formattedStartTime = formatEventTime(event.start_time);
  const formattedEndTime = formatEventTime(event.end_time);

  const locationHtml = event.event_start_location
    ? `
      <tr>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
          <strong style="color: #374151;">Ubicación de Inicio del Evento:</strong>
        </td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
          <a href="${event.event_start_location}"
             style="color: #2563eb; text-decoration: none; word-break: break-all;"
             target="_blank">
            ${event.event_start_location}
          </a>
        </td>
      </tr>
    `
    : "";

  const difficultyColors: Record<string, { bg: string; text: string }> = {
    Beginner: { bg: '#d1fae5', text: '#065f46' },
    Intermediate: { bg: '#fef3c7', text: '#92400e' },
    Advanced: { bg: '#fee2e2', text: '#991b1b' }
  };

  const difficultyColor = difficultyColors[event.difficulty] || { bg: '#e5e7eb', text: '#374151' };

  const difficultyTranslations: Record<string, string> = {
    'Beginner': 'Principiante',
    'Intermediate': 'Intermedio',
    'Advanced': 'Avanzado'
  };

  const difficultyText = difficultyTranslations[event.difficulty] || event.difficulty;

  const statusColors: Record<string, { bg: string; text: string }> = {
    available: { bg: '#d1fae5', text: '#065f46' },
    'fully-booked': { bg: '#fef3c7', text: '#92400e' },
    cancelled: { bg: '#fee2e2', text: '#991b1b' },
    completed: { bg: '#e5e7eb', text: '#374151' }
  };

  const statusColor = statusColors[event.status] || { bg: '#e5e7eb', text: '#374151' };

  const statusTranslations: Record<string, string> = {
    'available': 'Disponible',
    'fully-booked': 'Completamente Reservado',
    'cancelled': 'Cancelado',
    'completed': 'Completado'
  };

  const statusText = statusTranslations[event.status] || event.status.replace('-', ' ');

  return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Confirmación de Registro de Evento</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f3f4f6;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1); overflow: hidden;">
      <div style="background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); padding: 32px 24px; text-align: center;">
        <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 600;">
          ¡Registro Confirmado!
        </h1>
        <p style="margin: 8px 0 0; color: #e0e7ff; font-size: 16px;">
          Estás listo para el evento
        </p>
      </div>

      <div style="padding: 32px 24px;">
        <p style="margin: 0 0 24px; color: #374151; font-size: 16px; line-height: 1.5;">
          Hola <strong>${userProfile.full_name}</strong>,
        </p>

        <p style="margin: 0 0 24px; color: #374151; font-size: 16px; line-height: 1.5;">
          ¡Gracias por registrarte! Tu reserva ha sido confirmada para el siguiente evento:
        </p>

        <div style="background-color: #f9fafb; border-radius: 8px; padding: 20px; margin-bottom: 24px;">
          <h2 style="margin: 0 0 16px; color: #1f2937; font-size: 22px; font-weight: 600;">
            ${event.title}
          </h2>
          <p style="margin: 0; color: #4b5563; font-size: 15px; line-height: 1.6;">
            ${event.description}
          </p>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <strong style="color: #374151;">Fecha:</strong>
            </td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; color: #1f2937;">
              ${formattedDate}
            </td>
          </tr>
          <tr>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <strong style="color: #374151;">Hora:</strong>
            </td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; color: #1f2937;">
              ${formattedStartTime} - ${formattedEndTime}
            </td>
          </tr>
          <tr>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <strong style="color: #374151;">Dificultad:</strong>
            </td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <span style="display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 13px; font-weight: 500; background-color: ${difficultyColor.bg}; color: ${difficultyColor.text};">
                ${difficultyText}
              </span>
            </td>
          </tr>
          <tr>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <strong style="color: #374151;">Estado:</strong>
            </td>
            <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
              <span style="display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 13px; font-weight: 500; background-color: ${statusColor.bg}; color: ${statusColor.text}; text-transform: capitalize;">
                ${statusText}
              </span>
            </td>
          </tr>
          ${locationHtml}
          <tr>
            <td style="padding: 12px;">
              <strong style="color: #374151;">Asientos Reservados:</strong>
            </td>
            <td style="padding: 12px; color: #1f2937;">
              <strong style="font-size: 18px; color: #2563eb;">${seatsRequested}</strong>
            </td>
          </tr>
        </table>

        <div style="background-color: #eff6ff; border-left: 4px solid #2563eb; padding: 16px; margin-bottom: 24px; border-radius: 4px;">
          <p style="margin: 0; color: #1e40af; font-size: 14px; line-height: 1.5;">
            <strong>Importante:</strong> Por favor llega 10 minutos antes de la hora de inicio programada. Si necesitas cancelar tu registro, por favor contáctanos lo antes posible.
          </p>
        </div>

        <p style="margin: 0; color: #6b7280; font-size: 14px; line-height: 1.5;">
          ¡Esperamos verte en el evento!
        </p>
      </div>

      <div style="background-color: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0 0 8px; color: #6b7280; font-size: 14px;">
          Este es un correo electrónico de confirmación automático.
        </p>
        <p style="margin: 0; color: #9ca3af; font-size: 12px;">
          Si tienes alguna pregunta, por favor contacta a nuestro equipo de soporte.
        </p>
      </div>
    </div>
  </div>
</body>
</html>
  `;
};

const generateTextEmailEs = (data: EventRegistrationEmailRequest): string => {
  const { event, userProfile, seatsRequested } = data;

  const formattedDate = formatEventDate(event.start_time);
  const formattedStartTime = formatEventTime(event.start_time);
  const formattedEndTime = formatEventTime(event.end_time);

  const difficultyTranslations: Record<string, string> = {
    'Beginner': 'Principiante',
    'Intermediate': 'Intermedio',
    'Advanced': 'Avanzado'
  };

  const statusTranslations: Record<string, string> = {
    'available': 'Disponible',
    'fully-booked': 'Completamente Reservado',
    'cancelled': 'Cancelado',
    'completed': 'Completado'
  };

  const difficultyText = difficultyTranslations[event.difficulty] || event.difficulty;
  const statusText = statusTranslations[event.status] || event.status;

  return `
Confirmación de Registro de Evento

Hola ${userProfile.full_name},

¡Gracias por registrarte! Tu reserva ha sido confirmada para el siguiente evento:

DETALLES DEL EVENTO
===================

${event.title}

${event.description}

Fecha: ${formattedDate}
Hora: ${formattedStartTime} - ${formattedEndTime}
Dificultad: ${difficultyText}
Estado: ${statusText}
${event.event_start_location ? `Ubicación de Inicio del Evento: ${event.event_start_location}` : ''}
Asientos Reservados: ${seatsRequested}

IMPORTANTE: Por favor llega 10 minutos antes de la hora de inicio programada. Si necesitas cancelar tu registro, por favor contáctanos lo antes posible.

¡Esperamos verte en el evento!

---
Este es un correo electrónico de confirmación automático.
Si tienes alguna pregunta, por favor contacta a nuestro equipo de soporte.
  `.trim();
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    const fromEmail = Deno.env.get('FROM_EMAIL');

    if (!resendApiKey) {
      throw new Error('RESEND_API_KEY environment variable is not set');
    }

    if (!fromEmail) {
      throw new Error('FROM_EMAIL environment variable is not set');
    }

    const requestData: EventRegistrationEmailRequest = await req.json();

    if (!requestData.event || !requestData.userProfile || !requestData.seatsRequested) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Missing required fields: event, userProfile, or seatsRequested' 
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    const resend = new Resend(resendApiKey);

    const language = requestData.language || 'es';

    const htmlContent = language === 'es'
      ? generateHtmlEmailEs(requestData)
      : generateHtmlEmail(requestData);

    const textContent = language === 'es'
      ? generateTextEmailEs(requestData)
      : generateTextEmail(requestData);

    const subject = language === 'es'
      ? `Registro de Evento Confirmado: ${requestData.event.title}`
      : `Event Registration Confirmed: ${requestData.event.title}`;

    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [requestData.userProfile.email],
      subject: subject,
      html: htmlContent,
      text: textContent,
    });

    if (error) {
      console.error('Resend API error:', error);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: error.message || 'Failed to send email' 
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        emailId: data?.id 
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error in send-event-confirmation function:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error occurred' 
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
