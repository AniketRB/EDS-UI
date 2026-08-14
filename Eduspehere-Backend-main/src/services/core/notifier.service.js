import config from '@/config/app.config.js';
import { customLogger } from '@/middlewares/logging.middleware.js';
import { TELEGRAM_MESSAGE_URL } from '@/utils/constants/app.constant.js';
import axios from 'axios';

/**
 * @description Send error message to Telegram
 * @param {Object} options
 * @param {string} options.message - Error message
 * @param {string} options.stack - Error stack trace
 * @param {string} options.method - HTTP method
 * @param {string} options.path - Request path
 * @param {Object} options.body - Request body
 * @param {Object} options.query - Request query
 * @param {string} options.user - User name
 */
export const sendErrorTelegramMessage = async ({
  message = 'No message',
  stack = '',
  method = '',
  path = '',
  body = {},
  query = {},
  user = 'Unknown',
}) => {
  try {
    const now = new Date().toISOString();

    const formattedMessage = `
🚨 *Backend Error Alert*
*${config.APP_NAME}*
*Time:* ${now}
*Environment:* ${config.ENV}
*User:* ${user}
*Path:* \`${method} ${path}\`
*Query:* \`${JSON.stringify(query)}\`
*Body:* \`${JSON.stringify(body)}\`

*Error:* \`${message}\`
*Stack Trace:*
\`\`\`
${stack?.split('\n').slice(0, 5).join('\n') || 'N/A'}
\`\`\`
`.trim();

    const response = await axios.post(TELEGRAM_MESSAGE_URL(config.TELEGRAM.BOT_TOKEN), {
      chat_id: config.TELEGRAM.CHAT_ID,
      text: formattedMessage,
      parse_mode: 'Markdown',
    });

    return response.data;
  } catch (error) {
    customLogger.error('Telegram Notification Failed', {
      message: error.message,
      stack: error.stack,
    });
    // Don't throw to avoid interfering with main error handling
    return null;
  }
};

/**
 * @description Send contact support message to Telegram
 * @param {Object} contactDetails
 * @param {string} contactDetails.fullName - Full name of the user
 * @param {string} contactDetails.email - Email address
 * @param {string} contactDetails.phoneNumber - Phone number
 * @param {string} contactDetails.category - Support category (e.g., bug, feature request)
 * @param {string} contactDetails.severity - Severity level (e.g., low, medium, high)
 * @param {string} contactDetails.description - Issue description
 */
export const sendContactSupport = async ({
  fullName = 'Anonymous',
  email = 'N/A',
  phoneNumber = 'N/A',
  category = 'General',
  severity = 'Medium',
  subject = 'No subject provided',
  description = 'No description provided',
  isStudent = false,
}) => {
  try {
    const now = new Date().toLocaleString();

    const formattedMessage = `
📩 *New Support Request*
*Time:* ${now}
*Environment:* ${config.ENV}
*User Type:* ${isStudent ? 'Student' : 'Users'}

*Name:* ${fullName}
*Email:* ${email}
*Phone:* ${phoneNumber}
*Category:* ${category}
*Severity:* ${severity}
*Subject:* ${subject}
*Description:*
\`\`\`
${description}
\`\`\`
`.trim();

    const response = await axios.post(TELEGRAM_MESSAGE_URL(config.TELEGRAM.BOT_TOKEN), {
      chat_id: config.TELEGRAM.CHAT_ID,
      text: formattedMessage,
      parse_mode: 'Markdown',
    });

    return response.data;
  } catch (error) {
    customLogger.error('Telegram Support Message Failed', {
      message: error.message,
      stack: error.stack,
    });
    return null;
  }
};

/**
 * @description Send custom notification to Telegram
 * @param {Object} options
 * @param {string} options.message - Notification message
 */
export const sendCustomTelegramMessage = async ({ message = 'No message', body = {} }) => {
  try {
    const formattedMessage = `
${message}

\`\`\`json
${JSON.stringify(body, null, 2)}
\`\`\`
`.trim();

    const response = await axios.post(TELEGRAM_MESSAGE_URL(config.TELEGRAM.BOT_TOKEN), {
      chat_id: config.TELEGRAM.CHAT_ID,
      text: formattedMessage,
      parse_mode: 'Markdown',
    });

    return response.data;
  } catch (error) {
    customLogger.error('Telegram Custom Message Failed', {
      message: error.message,
      stack: error.stack,
    });
    return null;
  }
};
