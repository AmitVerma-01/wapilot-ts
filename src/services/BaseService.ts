import { PrismaClient } from '../generated/client';
import prisma from '../config/db';

export abstract class BaseService {
    protected db: PrismaClient;

    constructor() {
        this.db = prisma;
    }

    /**
     * Generate a UUID for database records
     */
    protected generateUuid(): string {
        return crypto.randomUUID();
    }

    /**
     * Handle database transactions
     */
    protected async transaction<T>(fn: (tx: PrismaClient) => Promise<T>): Promise<T> {
        return await this.db.$transaction(fn);
    }
}