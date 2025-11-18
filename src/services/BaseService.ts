import { PrismaClient, Prisma } from '../generated/client';
import prisma from '../config/db';
import crypto from 'crypto';

export abstract class BaseService {
  protected readonly db: PrismaClient;

  constructor() {
    this.db = prisma;
  }

  protected generateUuid(): string {
    return crypto.randomUUID();
  }

  /**
   * Run operations inside a Prisma transaction
   */
  protected async transaction<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
    options?: {
      maxWait?: number;
      timeout?: number;
      isolationLevel?: Prisma.TransactionIsolationLevel;
    }
  ): Promise<T> {
    return this.db.$transaction(async tx => fn(tx), options);
  }
}
