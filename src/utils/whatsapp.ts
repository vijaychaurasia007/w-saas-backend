import fetch from 'node-fetch';
import { MetaMessageResponse } from '../types';

const GRAPH_URL = 'https://graph.facebook.com/v20.0';

export async function sendTextMessage(
  accessToken:   string,
  phoneNumberId: string,
  to:            string,
  body:          string
): Promise<MetaMessageResponse> {
  const resp = await fetch(`${GRAPH_URL}/${phoneNumberId}/messages`, {
    method:  'POST',
    headers: {
      Authorization:  `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'text',
      text: { body },
    }),
  });
  return resp.json() as Promise<MetaMessageResponse>;
}

/**
 * Send a WhatsApp template message.
 * Matches the exact Meta Cloud API payload:
 * {
 *   "messaging_product": "whatsapp",
 *   "to": "918004484739",
 *   "type": "template",
 *   "template": { "name": "hello_world", "language": { "code": "en_US" }, "components": [] }
 * }
 */
export async function sendTemplateMessage(
  accessToken:   string,
  phoneNumberId: string,
  to:            string,
  templateName:  string = 'hello_world',
  languageCode:  string = 'en_US',
  components:    unknown[] = []
): Promise<MetaMessageResponse> {
  const payload = {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name:       templateName,
      language:   { code: languageCode },
      components,
    },
  };

  const resp = await fetch(`${GRAPH_URL}/${phoneNumberId}/messages`, {
    method:  'POST',
    headers: {
      Authorization:  `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  return resp.json() as Promise<MetaMessageResponse>;
}
