import { BaseService } from './BaseService';
import {
    subscriptions,
    subscription_plans,
    billing_invoices,
    billing_transactions,
    billing_credits,
    billing_tax_rates,
    tax_rates,
    teams,
    settings,
    auto_replies,
    contacts,
    campaigns,
    chats,
    Prisma
} from '../generated/client';

export interface BillingDetails {
    isTaxInclusive: boolean;
    basePrice: string;
    grossAmount: string;
    taxRates: TaxRateDetail[];
    totalTaxAmount: number;
    netAmount: string;
    accountBalance: string;
    credit: {
        available: string;
        new: string;
        total: string;
    };
    debit: {
        available: string;
        total: string;
    };
    coupon: any;
    amountDue: string;
}

export interface TaxRateDetail {
    name: string;
    percentage: number;
    amount: string;
}

export interface SubscriptionFeatureLimits {
    contacts?: number;
    messages?: number;
    campaigns?: number;
    automated_replies?: number;
    users?: number;
    [key: string]: number | undefined;
}

export class SubscriptionService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Check if subscription is active for organization
     */
    async isSubscriptionActive(organizationId: string): Promise<boolean> {
        const subscription = await this.db.subscriptions.findFirst({
            where: { organization_id: BigInt(organizationId) }
        });

        if (subscription && subscription.valid_until && subscription.valid_until >= new Date()) {
            return true;
        }

        return false;
    }

    /**
     * Store/create subscription
     */
    async store(
        paymentMethod: string,
        organizationId: string,
        planId: string,
        userId: string
    ): Promise<any> {
        const billingDetails = await this.calculateSubscriptionBillingDetails(organizationId, planId);

        if (parseFloat(billingDetails.amountDue.replace(',', '')) === 0) {
            return await this.createBillingInvoice(billingDetails, organizationId, planId, userId);
        } else {
            // TODO: Implement payment platform resolver
            // const paymentPlatform = new PaymentPlatformResolver().resolveService(paymentMethod);
            // const amountDue = parseFloat(billingDetails.amountDue.replace(',', ''));
            // return await paymentPlatform.handlePayment(amountDue, planId);
            throw new Error('Payment processing not implemented yet');
        }
    }

    /**
     * Activate subscription if inactive and expired with credits
     */
    async activateSubscriptionIfInactiveAndExpiredWithCredits(
        organizationId: string,
        userId: string = '0'
    ): Promise<boolean> {
        const subscription = await this.db.subscriptions.findFirst({
            where: { organization_id: BigInt(organizationId) }
        });

        if (!subscription || !subscription.valid_until || subscription.valid_until >= new Date()) {
            return false;
        }

        if (subscription.plan_id) {
            const billingDetails = await this.calculateSubscriptionBillingDetails(
                organizationId,
                subscription.plan_id.toString()
            );

            if (parseFloat(billingDetails.amountDue.replace(',', '')) === 0) {
                await this.createBillingInvoice(billingDetails, organizationId, subscription.plan_id.toString(), userId);

                // TODO: Send subscription renewal email
                // const team = await this.getOrganizationOwner(organizationId);
                // const plan = await this.getSubscriptionPlan(subscription.plan_id);
                // await this.sendSubscriptionEmail('Subscription Renewal', team.user, plan);

                return true;
            }
        }

        return false;
    }

    /**
     * Update subscription plan
     */
    async updateSubscriptionPlan(organizationId: string, planId: string, userId: string): Promise<void> {
        const plan = await this.db.subscription_plans.findFirst({
            where: { id: BigInt(planId) }
        });

        if (plan) {
            const billingDetails = await this.calculateSubscriptionBillingDetails(organizationId, planId);

            if (parseFloat(billingDetails.amountDue.replace(',', '')) === 0) {
                await this.createBillingInvoice(billingDetails, organizationId, planId, userId);

                // TODO: Send subscription email
                // const team = await this.getOrganizationOwner(organizationId);
                // await this.sendSubscriptionEmail('Subscription Plan Purchase', team.user, plan);
            }
        }
    }

    /**
     * Create billing invoice
     */
    async createBillingInvoice(
        billingDetails: BillingDetails,
        organizationId: string,
        planId: string,
        userId: string
    ): Promise<billing_invoices> {
        return await this.transaction(async (tx) => {
            const netAmount = parseFloat(billingDetails.netAmount.replace(',', ''));
            const totalTaxAmount = billingDetails.totalTaxAmount;

            // Create invoice
            const invoice = await tx.billing_invoices.create({
                data: {
                    uuid: this.generateUuid(),
                    organization_id: parseInt(organizationId),
                    plan_id: parseInt(planId),
                    subtotal: netAmount,
                    tax: totalTaxAmount,
                    tax_type: billingDetails.isTaxInclusive ? 'inclusive' : 'exclusive',
                    total: netAmount
                }
            });

            // Create tax rates for invoice
            for (const taxRate of billingDetails.taxRates) {
                await tx.billing_tax_rates.create({
                    data: {
                        uuid: this.generateUuid(),
                        invoice_id: parseInt(invoice.id.toString()),
                        rate: parseFloat(taxRate.amount.replace(',', '')),
                        amount: taxRate.percentage
                    }
                });
            }

            // Create invoice billing transaction
            await tx.billing_transactions.create({
                data: {
                    uuid: this.generateUuid(),
                    organization_id: parseInt(organizationId),
                    entity_type: 'invoice',
                    entity_id: parseInt(invoice.id.toString()),
                    description: 'Invoice',
                    amount: -netAmount,
                    created_by: parseInt(userId),
                    created_at: new Date(),
                    updated_at: new Date()
                }
            });

            // Handle credits if any
            const newCredit = parseFloat(billingDetails.credit.new.replace(',', ''));
            if (Math.abs(newCredit) > 0) {
                await tx.billing_credits.create({
                    data: {
                        uuid: this.generateUuid(),
                        organization_id: parseInt(organizationId),
                        description: 'Credit memo',
                        amount: Math.abs(newCredit)
                    }
                });

                await tx.billing_transactions.create({
                    data: {
                        uuid: this.generateUuid(),
                        organization_id: parseInt(organizationId),
                        entity_type: 'credit',
                        entity_id: parseInt(invoice.id.toString()),
                        description: 'Credit memo',
                        amount: newCredit,
                        created_by: parseInt(userId),
                        created_at: new Date(),
                        updated_at: new Date()
                    }
                });
            }

            // Update subscription
            const plan = await tx.subscription_plans.findFirst({
                where: { id: BigInt(planId) }
            });

            if (plan) {
                const validUntil = new Date();
                if (plan.period === 'monthly') {
                    validUntil.setMonth(validUntil.getMonth() + 1);
                } else {
                    validUntil.setFullYear(validUntil.getFullYear() + 1);
                }

                await tx.subscriptions.update({
                    where: { organization_id: BigInt(organizationId) },
                    data: {
                        plan_id: BigInt(planId),
                        start_date: new Date(),
                        valid_until: validUntil,
                        status: 'active',
                        updated_at: new Date()
                    }
                });
            }

            return invoice;
        });
    }

    /**
     * Calculate subscription billing details
     */
    async calculateSubscriptionBillingDetails(organizationId: string, selectedPlanId: string): Promise<BillingDetails> {
        const currentSubscription = await this.db.subscriptions.findFirst({
            where: { organization_id: BigInt(organizationId) }
        });

        if (!currentSubscription) {
            throw new Error('Subscription not found');
        }

        const selectedSubscriptionPlan = await this.db.subscription_plans.findFirst({
            where: { id: BigInt(selectedPlanId) }
        });

        const isTaxInclusiveSetting = await this.db.settings.findFirst({
            where: { key: 'is_tax_inclusive' }
        });
        const isTaxInclusive = isTaxInclusiveSetting?.value === '1';

        const totalTaxPercentage = await this.calculateTotalTaxPercentage();

        const basePrice = selectedSubscriptionPlan ? Number(selectedSubscriptionPlan.price) : 0;
        const grossAmount = isTaxInclusive
            ? basePrice - (basePrice * totalTaxPercentage / (100 + totalTaxPercentage))
            : basePrice;

        let proratedCreditAmount = 0;
        if (currentSubscription.status !== 'trial') {
            const lastInvoice = await this.db.billing_invoices.findFirst({
                where: { organization_id: parseInt(organizationId) },
                orderBy: { id: 'desc' }
            });
            const lastInvoiceTotal = lastInvoice ? Number(lastInvoice.total) : 0;
            proratedCreditAmount = await this.calculateProratedAmount(organizationId, lastInvoiceTotal);
        }

        // Get account balance
        const accountBalanceResult = await this.db.billing_transactions.aggregate({
            where: { organization_id: parseInt(organizationId) },
            _sum: { amount: true }
        });
        const accountBalance = Number(accountBalanceResult._sum.amount) || 0;

        const availableCredits = Math.max(0, accountBalance);
        const availableDebits = Math.min(0, accountBalance);

        // Calculate tax rates
        const taxCalculationResult = await this.calculateTaxRates(grossAmount);
        const netAmount = grossAmount + taxCalculationResult.totalTaxAmount;

        let amountDue = grossAmount + taxCalculationResult.totalTaxAmount - proratedCreditAmount - accountBalance;
        amountDue = Math.max(0, amountDue);

        // TODO: Apply coupon logic
        const coupon = {};

        return {
            isTaxInclusive,
            basePrice: basePrice.toFixed(2),
            grossAmount: grossAmount.toFixed(2),
            taxRates: taxCalculationResult.taxRatesDetails,
            totalTaxAmount: taxCalculationResult.totalTaxAmount,
            netAmount: netAmount.toFixed(2),
            accountBalance: accountBalance.toFixed(2),
            credit: {
                available: availableCredits.toFixed(2),
                new: proratedCreditAmount.toFixed(2),
                total: (availableCredits + proratedCreditAmount).toFixed(2)
            },
            debit: {
                available: availableDebits.toFixed(2),
                total: availableDebits.toFixed(2)
            },
            coupon,
            amountDue: amountDue.toFixed(2)
        };
    }

    /**
     * Calculate total tax percentage
     */
    private async calculateTotalTaxPercentage(): Promise<number> {
        const activeTaxRates = await this.db.tax_rates.findMany({
            where: {
                status: 'active',
                deleted_at: null
            }
        });

        return activeTaxRates.reduce((total, taxRate) => total + Number(taxRate.percentage), 0);
    }

    /**
     * Calculate tax rates
     */
    private async calculateTaxRates(grossAmount: number): Promise<{
        taxRatesDetails: TaxRateDetail[];
        totalTaxAmount: number;
    }> {
        const activeTaxRates = await this.db.tax_rates.findMany({
            where: {
                status: 'active',
                deleted_at: null
            }
        });

        const taxRatesDetails: TaxRateDetail[] = [];
        let totalTaxAmount = 0;

        for (const taxRate of activeTaxRates) {
            const taxAmount = Number(taxRate.percentage) * grossAmount / 100;
            taxRatesDetails.push({
                name: taxRate.name,
                percentage: Number(taxRate.percentage),
                amount: taxAmount.toFixed(2)
            });
            totalTaxAmount += taxAmount;
        }

        return { taxRatesDetails, totalTaxAmount };
    }

    /**
     * Calculate prorated amount
     */
    private async calculateProratedAmount(organizationId: string, amount: number): Promise<number> {
        const periodInDays = await this.subscriptionPeriodInDays(organizationId);

        if (periodInDays > 0) {
            const amountPerDay = amount / periodInDays;
            const remainingDays = await this.subscriptionPeriodRemainingDays(organizationId);
            return amountPerDay * remainingDays;
        }

        return 0;
    }

    /**
     * Get subscription period in days
     */
    private async subscriptionPeriodInDays(organizationId: string): Promise<number> {
        const subscription = await this.db.subscriptions.findFirst({
            where: { organization_id: BigInt(organizationId) }
        });

        if (!subscription || !subscription.start_date || !subscription.valid_until) {
            return 0;
        }

        const startDate = new Date(subscription.start_date);
        const endDate = new Date(subscription.valid_until);
        const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    /**
     * Get subscription period remaining days
     */
    private async subscriptionPeriodRemainingDays(organizationId: string): Promise<number> {
        const subscription = await this.db.subscriptions.findFirst({
            where: { organization_id: BigInt(organizationId) }
        });

        if (!subscription || !subscription.valid_until) {
            return 0;
        }

        const endDate = new Date(subscription.valid_until);
        const now = new Date();

        if (endDate <= now) {
            return 0;
        }

        const diffTime = endDate.getTime() - now.getTime();
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    /**
     * Check if subscription feature limit is reached
     */
    async isSubscriptionFeatureLimitReached(organizationId: string, feature: string): Promise<boolean> {
        const subscription = await this.db.subscriptions.findFirst({
            where: { organization_id: BigInt(organizationId) },
            include: {
                organizations: true
            }
        });

        if (!subscription) {
            return true;
        }

        if (subscription.valid_until && subscription.valid_until < new Date()) {
            return true;
        }

        const subscriptionPlan = subscription.plan_id
            ? await this.db.subscription_plans.findFirst({ where: { id: subscription.plan_id } })
            : null;

        let featureLimit = -1;
        if (subscriptionPlan && subscriptionPlan.metadata) {
            const subscriptionPlanLimits = JSON.parse(subscriptionPlan.metadata);
            featureLimit = subscriptionPlanLimits[feature] ?? -1;
        }

        // Get trial limits if in trial
        let trialLimit = -1;
        if (subscription.status === 'trial' && subscription.valid_until && subscription.valid_until > new Date()) {
            const trialLimitsSetting = await this.db.settings.findFirst({
                where: { key: 'trial_limits' }
            });

            if (trialLimitsSetting?.value) {
                const trialLimits = JSON.parse(trialLimitsSetting.value);
                trialLimit = trialLimits[feature] ?? -1;
            }
        }

        const limit = subscription.status === 'trial' ? trialLimit : featureLimit;

        if (limit === -1) {
            return false; // Unlimited
        }

        let count = 0;
        switch (feature) {
            case 'canned_replies_limit':
            case 'automated_replies':
                count = await this.db.auto_replies.count({
                    where: {
                        organization_id: parseInt(organizationId),
                        deleted_at: null
                    }
                });
                break;

            case 'contacts_limit':
            case 'contacts':
                count = await this.db.contacts.count({
                    where: {
                        organization_id: parseInt(organizationId),
                        deleted_at: null
                    }
                });
                break;

            case 'campaign_limit':
            case 'campaigns':
                count = await this.db.campaigns.count({
                    where: {
                        organization_id: parseInt(organizationId)
                    }
                });
                break;

            case 'message_limit':
            case 'messages':
                count = await this.db.chats.count({
                    where: {
                        organization_id: parseInt(organizationId),
                        deleted_at: null
                    }
                });
                break;

            case 'team_limit':
            case 'users':
                count = await this.db.teams.count({
                    where: {
                        organization_id: BigInt(organizationId)
                    }
                });
                break;

            default:
                return false;
        }

        return count >= limit;
    }

    /**
     * Check if subscription limit is reached for inbound messages
     */
    async isSubscriptionLimitReachedForInboundMessages(organizationId: string): Promise<boolean> {
        const subscription = await this.db.subscriptions.findFirst({
            where: { organization_id: BigInt(organizationId) }
        });

        if (!subscription) {
            return true;
        }

        // Check if receiving messages after expiration is allowed
        if (subscription.plan_id) {
            const plan = await this.db.subscription_plans.findFirst({
                where: { id: subscription.plan_id }
            });

            if (plan?.metadata) {
                const subscriptionMetadata = JSON.parse(plan.metadata);
                if (subscriptionMetadata.receive_messages_after_expiration) {
                    return false;
                }
            }
        }

        // Check if subscription has expired
        if (subscription.valid_until && subscription.valid_until < new Date()) {
            return true;
        }

        return false;
    }

    /**
     * Get subscription by organization ID
     */
    async getByOrganizationId(organizationId: string): Promise<subscriptions | null> {
        return await this.db.subscriptions.findFirst({
            where: { organization_id: BigInt(organizationId) },
            include: {
                organizations: true
            }
        });
    }

    /**
     * Get subscription statistics
     */
    async getStats(): Promise<any> {
        const [
            totalSubscriptions,
            activeSubscriptions,
            trialSubscriptions,
            expiredSubscriptions
        ] = await Promise.all([
            this.db.subscriptions.count(),
            this.db.subscriptions.count({
                where: { status: 'active' }
            }),
            this.db.subscriptions.count({
                where: { status: 'trial' }
            }),
            this.db.subscriptions.count({
                where: {
                    valid_until: {
                        lt: new Date()
                    }
                }
            })
        ]);

        return {
            totalSubscriptions,
            activeSubscriptions,
            trialSubscriptions,
            expiredSubscriptions
        };
    }
}