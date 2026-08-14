import { prisma } from '@/config/app.config.js';

export class TestService {
  static async getAllWebDataKeys() {
    const webDataKeys = await prisma.webappmetadata.findMany();
    return webDataKeys;
  }
}
