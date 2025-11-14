import { BaseService } from './BaseService';
import { notifications, Prisma } from '../generated/client';

export interface CreateNotificationRequest {
    user_id: bigint;
    title?: string;
    comment?: string;
    url?: string;
}

export interface UpdateNotificationRequest {
    title?: string;
    comment?: string;
    url?: string;
    seen?: boolean;
}

export interface NotificationListQuery {
    search?: string;
    page?: number;
    limit?: number;
    user_id?: bigint;
    seen?: boolean;
}

export class NotificationService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all notifications based on filters
     */
    async get(query: NotificationListQuery): Promise<notifications[]> {
        const where: Prisma.notificationsWhereInput = {};

        if (query.user_id) {
            where.user_id = query.user_id;
        }

        if (query.seen !== undefined) {
            where.seen = query.seen;
        }

        if (query.search) {
            where.OR = [
                { title: { contains: query.search } },
                { comment: { contains: query.search } }
            ];
        }

        const notifications = await this.db.notifications.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { created_at: 'desc' }
        });

        return notifications;
    }

    /**
     * Get notification by ID
     */
    async getById(id: bigint): Promise<notifications | null> {
        const notification = await this.db.notifications.findFirst({
            where: { id }
        });

        return notification;
    }

    /**
     * Get notification by UUID
     */
    async getByUuid(uuid: string): Promise<notifications | null> {
        const notification = await this.db.notifications.findFirst({
            where: { uuid }
        });

        return notification;
    }

    /**
     * Create a new notification
     */
    async store(request: CreateNotificationRequest): Promise<notifications> {
        const notification = await this.db.notifications.create({
            data: {
                uuid: this.generateUuid(),
                user_id: request.user_id,
                title: request.title,
                comment: request.comment,
                url: request.url,
                seen: false,
                created_at: new Date(),
                updated_at: new Date()
            }
        });

        return notification;
    }

    /**
     * Update an existing notification
     */
    async update(request: UpdateNotificationRequest, id: bigint): Promise<notifications> {
        const notification = await this.db.notifications.findFirst({
            where: { id }
        });

        if (!notification) {
            throw new Error('Notification not found');
        }

        const updatedNotification = await this.db.notifications.update({
            where: { id },
            data: {
                title: request.title ?? notification.title,
                comment: request.comment ?? notification.comment,
                url: request.url ?? notification.url,
                seen: request.seen ?? notification.seen,
                updated_at: new Date()
            }
        });

        return updatedNotification;
    }

    /**
     * Mark notification as seen
     */
    async markAsSeen(id: bigint): Promise<notifications> {
        const updatedNotification = await this.db.notifications.update({
            where: { id },
            data: {
                seen: true,
                updated_at: new Date()
            }
        });

        return updatedNotification;
    }

    /**
     * Mark all notifications as seen for a user
     */
    async markAllAsSeen(userId: bigint): Promise<void> {
        await this.db.notifications.updateMany({
            where: {
                user_id: userId,
                seen: false
            },
            data: {
                seen: true,
                updated_at: new Date()
            }
        });
    }

    /**
     * Delete a notification
     */
    async destroy(id: bigint): Promise<void> {
        await this.db.notifications.delete({
            where: { id }
        });
    }

    /**
     * Get notifications for a specific user
     */
    async getByUser(userId: bigint, limit: number = 10): Promise<notifications[]> {
        const notifications = await this.db.notifications.findMany({
            where: { user_id: userId },
            take: limit,
            orderBy: { created_at: 'desc' }
        });

        return notifications;
    }

    /**
     * Get unread notifications count for a user
     */
    async getUnreadCount(userId: bigint): Promise<number> {
        const count = await this.db.notifications.count({
            where: {
                user_id: userId,
                seen: false
            }
        });

        return count;
    }

    /**
     * Get recent notifications for a user
     */
    async getRecent(userId: bigint, limit: number = 5): Promise<notifications[]> {
        const notifications = await this.db.notifications.findMany({
            where: { user_id: userId },
            take: limit,
            orderBy: { created_at: 'desc' }
        });

        return notifications;
    }

    /**
     * Create system notification for user
     */
    async createSystemNotification(
        userId: bigint,
        title: string,
        message: string,
        url?: string
    ): Promise<notifications> {
        return await this.store({
            user_id: userId,
            title,
            comment: message,
            url
        });
    }

    /**
     * Create notification for multiple users
     */
    async createBulkNotification(
        userIds: bigint[],
        title: string,
        message: string,
        url?: string
    ): Promise<notifications[]> {
        const notifications: notifications[] = [];

        for (const userId of userIds) {
            const notification = await this.store({
                user_id: userId,
                title,
                comment: message,
                url
            });
            notifications.push(notification);
        }

        return notifications;
    }

    /**
     * Delete old notifications (cleanup)
     */
    async deleteOldNotifications(daysOld: number = 30): Promise<number> {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysOld);

        const result = await this.db.notifications.deleteMany({
            where: {
                created_at: {
                    lt: cutoffDate
                }
            }
        });

        return result.count;
    }

    /**
     * Get notification statistics for user
     */
    async getStats(userId: bigint): Promise<any> {
        const [
            totalNotifications,
            unreadNotifications,
            todayNotifications,
            weekNotifications
        ] = await Promise.all([
            this.db.notifications.count({
                where: { user_id: userId }
            }),
            this.db.notifications.count({
                where: {
                    user_id: userId,
                    seen: false
                }
            }),
            this.db.notifications.count({
                where: {
                    user_id: userId,
                    created_at: {
                        gte: new Date(new Date().setHours(0, 0, 0, 0))
                    }
                }
            }),
            this.db.notifications.count({
                where: {
                    user_id: userId,
                    created_at: {
                        gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
                    }
                }
            })
        ]);

        return {
            totalNotifications,
            unreadNotifications,
            todayNotifications,
            weekNotifications
        };
    }
}