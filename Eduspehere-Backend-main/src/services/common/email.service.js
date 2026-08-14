import { nodemailerTransporter } from '@/config/nodemailer.config.js';
import config from '@/config/app.config.js';
import { customLogger } from '@/middlewares/logging.middleware.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';
import {
  createProfileVerificationEmailTemplate,
  createRecoveryEmailVerificationTemplate,
  createResetPasswordEmailTemplate,
  createStudentWelcomeEmailTemplate,
  createUserWelcomeEmailTemplate,
} from '@/utils/templates/email.template.js';
import { sendErrorTelegramMessage } from '@/services/core/notifier.service.js';
import { getFormattedDateTimeWithSeconds } from '@/utils/app.utils.js';

export class EmailService {
  /**
   * Send reset password email
   * @param {Object} payload - The payload object contains email, fullName and resetUrl
   * @param {string} payload.email - The email address
   * @param {string} payload.fullName - The full name
   * @param {string} payload.resetUrl - The reset password url
   */
  static async sendResetPasswordEmail(payload) {
    const { email, fullName, resetUrl } = payload;

    // With timestamp
    const subject = `Reset Password Request [Requested on ${getFormattedDateTimeWithSeconds(new Date())}]`;
    const templateHtml = createResetPasswordEmailTemplate(fullName, resetUrl);
    return this.sendEmail(email, subject, templateHtml);
  }

  /**
   * Send welcome email
   * @param {Object} payload - The payload object contains fullName, email and password
   * @param {string} userType - The user type
   */
  static async sendWelcomeEmail(payload, userType = USER_TYPES.USER) {
    const { email, accountEmail = email, fullName, password } = payload;

    const subject = 'Welcome to EduSphere';
    const templateHtml =
      userType === USER_TYPES.USER
        ? createUserWelcomeEmailTemplate(fullName, accountEmail, password)
        : createStudentWelcomeEmailTemplate(fullName, accountEmail);

    return this.sendEmail(email, subject, templateHtml);
  }

  /**
   * Send profile verification email
   * @param {Object} payload - The payload object contains fullName, email and id
   * @param {string} payload.fullName - The full name
   * @param {string} payload.email - The email address
   * @param {string} payload.id - The id
   */
  static async sendProfileVerificationEmail(payload) {
    const { fullName, email, id } = payload;

    const subject = 'Congratulations! Profile Verified';
    const templateHtml = createProfileVerificationEmailTemplate(fullName, email, id);
    return this.sendEmail(email, subject, templateHtml);
  }

  static async sendRecoveryEmailVerification(payload) {
    const { email, fullName, verificationUrl } = payload;
    return this.sendEmail(
      email,
      'Verify your EduSphere recovery email',
      createRecoveryEmailVerificationTemplate(fullName, verificationUrl),
    );
  }

  /**
   * Send email
   * @param {string} userEmail - The email address
   * @param {string} subject - The subject of the email
   * @param {string} templateHtml - The HTML content of the email
   * @param {string} from - The sender of the email
   */
  static async sendEmail(
    userEmail,
    subject,
    templateHtml,
    from = `EduSphere <${config.EMAIL.SMTP_FROM_EMAIL || 'support@bitedu.co.in'}>`,
  ) {
    try {
      const mailOptions = {
        from,
        to: userEmail,
        subject,
        html: templateHtml,
      };

      await nodemailerTransporter.sendMail(mailOptions);
    } catch (error) {
      customLogger.error(error);
      try {
        await sendErrorTelegramMessage(error);
      } catch (notificationError) {
        customLogger.error(notificationError);
      }
      throw error;
    }
  }
}
