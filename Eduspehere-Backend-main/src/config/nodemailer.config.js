import nodemailer from 'nodemailer';
import config from '@/config/app.config.js';

export const nodemailerTransporter = nodemailer.createTransport({
  host: config.EMAIL.SMTP_HOST,
  port: config.EMAIL.SMTP_PORT,
  auth: {
    user: config.EMAIL.SMTP_USER,
    pass: config.EMAIL.SMTP_PASSWORD,
  },
});
