import { BaseService } from './BaseService';
import {
    billing_transactions,
    billing_credits,
    billing_debits,
    billing_payments,
    organizations,
    Prisma
} from '../generated/client';
import { SubscriptionService } from './SubscriptionService';

export interface CreateBillingTransactionRequest {
    uuid: string; // Organization UUID
    type: 'credit' | 'debit' | 'payment';
    amount: number;
    description?: string;
    method?: string; // For payment type
}

export interface BillingListQuery {
    search?: string;
    page?: number;
    limit?: number;
    organization_uuid?: string;
    type?: 'credit' | 'debit' | 'payment' | 'invoice';
}

export class BillingService extends BaseService {
    private subscriptionService: SubscriptionService;

    constructor() {
        super();
        this.subscriptionService = new SubscriptionService();
    }

    /**
     * Get all billing transactions based on filters
     */
    async get(query: BillingListQuery): Promise<billing_transactions[]> {
        const where: Prisma.billing_transactionsWhereInput = {};

        // Get organization ID from UUID if provided
        if (query.organization_uuid) {
            const organization = await this.db.organizations.findFirst({
                where: { uuid: query.organization_uuid }
            });

            if (organization) {
                where.organization_id = Number(organization.id);
            }
        }

        if (query.type) {
            where.entity_type = query.type;
        }

        if (query.search) {
            where.OR = [
                { description: { contains: query.search } }
            ];
        }

        const transactions = await this.db.billing_transactions.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { created_at: 'desc' }
        });

        return transactions;
    }

    /**
     * Get billing transaction by ID
     */
    async getById(id: bigint): Promise<billing_transactions | null> {
        const transaction = await this.db.billing_transactions.findFirst({
            where: { id }
        });

        return transaction;
    }

    /**
     * Get billing transaction by UUID
     */
    async getByUuid(uuid: string): Promise<billing_transactions | null> {
        const transaction = await this.db.billing_transactions.findFirst({
            where: { uuid }
        });

        return transaction;
    }

    /**
     * Store a new billing transaction
     */
    async store(request: CreateBillingTransactionRequest, createdBy: number): Promise<billing_transactions> {
        return await this.transaction(async (tx) => {
            // Get organization by UUID
            const organization = await tx.organizations.findFirst({
                where: { uuid: request.uuid }
            });

            if (!organization) {
                throw new Error('Organization not found');
            }

            const organizationId = Number(organization.id);

            // Create the specific billing entry based on type
            let entry: any;
            let entityId: number;

            switch (request.type) {
                case 'credit':
                    entry = await tx.billing_credits.create({
                        data: {
                            uuid: this.generateUuid(),
                            organization_id: organizationId,
                            description: request.description || 'Credit',
                            amount: request.amount
                        }
                    });
                    entityId = Number(entry.id);
                    break;

                case 'debit':
                    entry = await tx.billing_debits.create({
                        data: {
                            uuid: this.generateUuid(),
                            organization_id: organizationId,
                            description: request.description || 'Debit',
                            amount: request.amount
                        }
                    });
                    entityId = Number(entry.id);
                    break;

                case 'payment':
                    entry = await tx.billing_payments.create({
                        data: {
                            uuid: this.generateUuid(),
                            organization_id: organizationId,
                            processor: request.method || 'manual',
                            details: request.description,
                            amount: request.amount
                        }
                    });
                    entityId = Number(entry.id);
                    break;

                default:
                    throw new Error('Invalid transaction type');
            }

            // Create billing transaction
            const transaction = await tx.billing_transactions.create({
                data: {
                    uuid: this.generateUuid(),
                    organization_id: organizationId,
                    entity_type: request.type,
                    entity_id: entityId,
                    description: request.type === 'payment'
                        ? `${request.method || 'Manual'} Transaction`
                        : request.description || request.type,
                    amount: (request.type === 'debit') ? -request.amount : request.amount,
                    created_by: createdBy,
                    created_at: new Date(),
                    updated_at: new Date()
                }
            });

            // Try to activate subscription if credits cover the cost
            try {
                await this.subscriptionService.activateSubscriptionIfInactiveAndExpiredWithCredits(
                    organization.id.toString(),
                    createdBy.toString()
                );
            } catch (error) {
                console.error('Error activating subscription:', error);
                // Don't fail the transaction if subscription activation fails
            }

            return transaction;
        });
    }

    /**
     * Get organization account balance
     */
    async getAccountBalance(organizationId: number): Promise<number> {
        const result = await this.db.billing_transactions.aggregate({
            where: { organization_id: organizationId },
            _sum: { amount: true }
        });

        return Number(result._sum.amount) || 0;
    }

    /**
     * Get organization account balance by UUID
     */
    async getAccountBalanceByUuid(organizationUuid: string): Promise<number> {
        const organization = await this.db.organizations.findFirst({
            where: { uuid: organizationUuid }
        });

        if (!organization) {
            throw new Error('Organization not found');
        }

        return await this.getAccountBalance(Number(organization.id));
    }

    /**
     * Get billing summary for organization
     */
    async getBillingSummary(organizationId: number): Promise<any> {
        const [
            totalCredits,
            totalDebits,
            totalPayments,
            accountBalance,
            recentTransactions
        ] = await Promise.all([
            this.db.billing_transactions.aggregate({
                where: {
                    organization_id: organizationId,
                    entity_type: 'credit'
                },
                _sum: { amount: true }
            }),
            this.db.billing_transactions.aggregate({
                where: {
                    organization_id: organizationId,
                    entity_type: 'debit'
                },
                _sum: { amount: true }
            }),
            this.db.billing_transactions.aggregate({
                where: {
                    organization_id: organizationId,
                    entity_type: 'payment'
                },
                _sum: { amount: true }
            }),
            this.getAccountBalance(organizationId),
            this.db.billing_transactions.findMany({
                where: { organization_id: organizationId },
                take: 5,
                orderBy: { created_at: 'desc' }
            })
        ]);

        return {
            totalCredits: Number(totalCredits._sum.amount) || 0,
            totalDebits: Math.abs(Number(totalDebits._sum.amount)) || 0,
            totalPayments: Number(totalPayments._sum.amount) || 0,
            accountBalance,
            recentTransactions
        };
    }

    /**
     * Get billing history for organization
     */
    async getBillingHistory(organizationId: number, limit: number = 50): Promise<billing_transactions[]> {
        const transactions = await this.db.billing_transactions.findMany({
            where: { organization_id: organizationId },
            take: limit,
            orderBy: { created_at: 'desc' }
        });

        return transactions;
    }

    /**
     * Get billing statistics
     */
    async getStats(organizationId?: number): Promise<any> {
        const where: Prisma.billing_transactionsWhereInput = {};
        if (organizationId) {
            where.organization_id = organizationId;
        }

        const [
            totalTransactions,
            totalCredits,
            totalDebits,
            totalPayments,
            todayTransactions
        ] = await Promise.all([
            this.db.billing_transactions.count({ where }),
            this.db.billing_transactions.count({
                where: { ...where, entity_type: 'credit' }
            }),
            this.db.billing_transactions.count({
                where: { ...where, entity_type: 'debit' }
            }),
            this.db.billing_transactions.count({
                where: { ...where, entity_type: 'payment' }
            }),
            this.db.billing_transactions.count({
                where: {
                    ...where,
                    created_at: {
                        gte: new Date(new Date().setHours(0, 0, 0, 0))
                    }
                }
            })
        ]);

        return {
            totalTransactions,
            totalCredits,
            totalDebits,
            totalPayments,
            todayTransactions
        };
    }

    /**
     * Create credit transaction
     */
    async createCredit(
        organizationUuid: string,
        amount: number,
        description: string,
        createdBy: number
    ): Promise<billing_transactions> {
        return await this.store({
            uuid: organizationUuid,
            type: 'credit',
            amount,
            description
        }, createdBy);
    }

    /**
     * Create debit transaction
     */
    async createDebit(
        organizationUuid: string,
        amount: number,
        description: string,
        createdBy: number
    ): Promise<billing_transactions> {
        return await this.store({
            uuid: organizationUuid,
            type: 'debit',
            amount,
            description
        }, createdBy);
    }

    /**
     * Create payment transaction
     */
    async createPayment(
        organizationUuid: string,
        amount: number,
        method: string,
        description: string,
        createdBy: number
    ): Promise<billing_transactions> {
        return await this.store({
            uuid: organizationUuid,
            type: 'payment',
            amount,
            method,
            description
        }, createdBy);
    }

    /**
     * Get transactions by date range
     */
    async getTransactionsByDateRange(
        organizationId: number,
        startDate: Date,
        endDate: Date
    ): Promise<billing_transactions[]> {
        const transactions = await this.db.billing_transactions.findMany({
            where: {
                organization_id: organizationId,
                created_at: {
                    gte: startDate,
                    lte: endDate
                }
            },
            orderBy: { created_at: 'desc' }
        });

        return transactions;
    }

    /**
     * Get monthly billing report
     */
    async getMonthlyReport(organizationId: number, year: number, month: number): Promise<any> {
        const startDate = new Date(year, month - 1, 1);
        const endDate = new Date(year, month, 0, 23, 59, 59);

        const transactions = await this.getTransactionsByDateRange(organizationId, startDate, endDate);

        const summary = {
            totalCredits: 0,
            totalDebits: 0,
            totalPayments: 0,
            netAmount: 0,
            transactionCount: transactions.length,
            transactions
        };

        transactions.forEach(transaction => {
            const amount = Number(transaction.amount);

            if (transaction.entity_type === 'credit') {
                summary.totalCredits += amount;
            } else if (transaction.entity_type === 'debit') {
                summary.totalDebits += Math.abs(amount);
            } else if (transaction.entity_type === 'payment') {
                summary.totalPayments += amount;
            }

            summary.netAmount += amount;
        });

        return summary;
    }
}