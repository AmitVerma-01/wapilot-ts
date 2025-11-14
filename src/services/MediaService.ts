import { BaseService } from './BaseService';
import { chat_media, Prisma } from '../generated/client';
import * as fs from 'fs';
import * as path from 'path';

export interface UploadMediaRequest {
    file: Buffer | string; // File buffer or file path
    fileName: string;
    fileType: string;
    organizationId?: number;
}

export interface MediaUploadResult {
    id?: bigint;
    name: string;
    path: string;
    url: string;
    location: 'local' | 'aws';
    type: string;
    size: string;
}

export interface MediaListQuery {
    search?: string;
    page?: number;
    limit?: number;
    type?: string;
    location?: 'local' | 'aws';
}

export class MediaService extends BaseService {
    constructor() {
        super();
    }

    /**
     * Get all media files based on filters
     */
    async get(query: MediaListQuery): Promise<chat_media[]> {
        const where: Prisma.chat_mediaWhereInput = {};

        if (query.type) {
            where.type = { contains: query.type };
        }

        if (query.location) {
            where.location = query.location;
        }

        if (query.search) {
            where.OR = [
                { name: { contains: query.search } },
                { type: { contains: query.search } }
            ];
        }

        const media = await this.db.chat_media.findMany({
            where,
            take: query.limit || 10,
            skip: ((query.page || 1) - 1) * (query.limit || 10),
            orderBy: { created_at: 'desc' }
        });

        return media;
    }

    /**
     * Get media by ID
     */
    async getById(id: bigint): Promise<chat_media | null> {
        const media = await this.db.chat_media.findFirst({
            where: { id }
        });

        return media;
    }

    /**
     * Upload media file
     */
    async upload(request: UploadMediaRequest): Promise<MediaUploadResult> {
        try {
            const useS3 = process.env.USE_S3_STORAGE === 'true';
            let filePath: string;
            let fileUrl: string;
            let location: 'local' | 'aws';

            if (useS3) {
                // Upload to AWS S3
                const result = await this.uploadToS3(request);
                filePath = result.path;
                fileUrl = result.url;
                location = 'aws';
            } else {
                // Upload to local storage
                const result = await this.uploadToLocal(request);
                filePath = result.path;
                fileUrl = result.url;
                location = 'local';
            }

            // Get file size
            const fileSize = await this.getFileSize(request.file);

            // Save to database
            const media = await this.db.chat_media.create({
                data: {
                    name: request.fileName,
                    path: filePath,
                    location,
                    type: request.fileType,
                    size: fileSize,
                    created_at: new Date()
                }
            });

            return {
                id: media.id,
                name: media.name,
                path: filePath,
                url: fileUrl,
                location,
                type: request.fileType,
                size: fileSize
            };
        } catch (error) {
            console.error('Error uploading media:', error);
            throw new Error('Failed to upload media file');
        }
    }

    /**
     * Upload file to local storage
     */
    private async uploadToLocal(request: UploadMediaRequest): Promise<{ path: string; url: string }> {
        const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'media');

        // Create directory if it doesn't exist
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }

        // Generate unique filename
        const timestamp = Date.now();
        const fileName = `${timestamp}_${request.fileName}`;
        const filePath = path.join(uploadDir, fileName);

        // Write file
        if (Buffer.isBuffer(request.file)) {
            fs.writeFileSync(filePath, request.file);
        } else {
            // If it's a file path, copy the file
            fs.copyFileSync(request.file, filePath);
        }

        const relativePath = path.join('uploads', 'media', fileName);
        const fileUrl = `${process.env.APP_URL || 'http://localhost:3000'}/public/${relativePath}`;

        return {
            path: relativePath,
            url: fileUrl
        };
    }

    /**
     * Upload file to AWS S3
     */
    private async uploadToS3(request: UploadMediaRequest): Promise<{ path: string; url: string }> {
        // TODO: Implement AWS S3 upload
        // This would require AWS SDK integration

        const organizationPath = request.organizationId ? `/${request.organizationId}` : '';
        const s3Path = `uploads/media/send${organizationPath}/${request.fileName}`;

        // Placeholder implementation
        throw new Error('S3 upload not implemented yet. Please implement AWS SDK integration.');

        // Example implementation would be:
        // const s3 = new AWS.S3();
        // const uploadParams = {
        //   Bucket: process.env.AWS_BUCKET,
        //   Key: s3Path,
        //   Body: request.file,
        //   ContentType: request.fileType,
        //   ACL: 'public-read'
        // };
        // const result = await s3.upload(uploadParams).promise();
        // return {
        //   path: s3Path,
        //   url: result.Location
        // };
    }

    /**
     * Get file size
     */
    private async getFileSize(file: Buffer | string): Promise<string> {
        try {
            let sizeInBytes: number;

            if (Buffer.isBuffer(file)) {
                sizeInBytes = file.length;
            } else {
                const stats = fs.statSync(file);
                sizeInBytes = stats.size;
            }

            return this.formatFileSize(sizeInBytes);
        } catch (error) {
            console.error('Error getting file size:', error);
            return '0 B';
        }
    }

    /**
     * Format file size in human readable format
     */
    private formatFileSize(bytes: number): string {
        if (bytes === 0) return '0 B';

        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));

        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /**
     * Delete media file
     */
    async destroy(id: bigint): Promise<void> {
        const media = await this.getById(id);

        if (!media) {
            throw new Error('Media not found');
        }

        try {
            // Delete physical file
            if (media.location === 'local' && media.path) {
                const filePath = path.join(process.cwd(), 'public', media.path);
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                }
            } else if (media.location === 'aws') {
                // TODO: Delete from S3
                // const s3 = new AWS.S3();
                // await s3.deleteObject({
                //   Bucket: process.env.AWS_BUCKET,
                //   Key: media.path
                // }).promise();
            }

            // Delete from database
            await this.db.chat_media.delete({
                where: { id }
            });
        } catch (error) {
            console.error('Error deleting media:', error);
            throw new Error('Failed to delete media file');
        }
    }

    /**
     * Get media URL
     */
    async getMediaUrl(id: bigint): Promise<string | null> {
        const media = await this.getById(id);

        if (!media) {
            return null;
        }

        if (media.location === 'local') {
            return `${process.env.APP_URL || 'http://localhost:3000'}/public/${media.path}`;
        } else if (media.location === 'aws') {
            // For S3, you might want to generate a signed URL or return the public URL
            return `https://${process.env.AWS_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${media.path}`;
        }

        return null;
    }

    /**
     * Get media by type
     */
    async getByType(type: string, limit: number = 10): Promise<chat_media[]> {
        const media = await this.db.chat_media.findMany({
            where: {
                type: { contains: type }
            },
            take: limit,
            orderBy: { created_at: 'desc' }
        });

        return media;
    }

    /**
     * Get recent media
     */
    async getRecent(limit: number = 10): Promise<chat_media[]> {
        const media = await this.db.chat_media.findMany({
            take: limit,
            orderBy: { created_at: 'desc' }
        });

        return media;
    }

    /**
     * Get media statistics
     */
    async getStats(): Promise<any> {
        const [
            totalMedia,
            localMedia,
            awsMedia,
            imageMedia,
            audioMedia,
            videoMedia,
            documentMedia
        ] = await Promise.all([
            this.db.chat_media.count(),
            this.db.chat_media.count({
                where: { location: 'local' }
            }),
            this.db.chat_media.count({
                where: { location: 'aws' }
            }),
            this.db.chat_media.count({
                where: { type: { contains: 'image' } }
            }),
            this.db.chat_media.count({
                where: { type: { contains: 'audio' } }
            }),
            this.db.chat_media.count({
                where: { type: { contains: 'video' } }
            }),
            this.db.chat_media.count({
                where: { type: { contains: 'document' } }
            })
        ]);

        return {
            totalMedia,
            localMedia,
            awsMedia,
            imageMedia,
            audioMedia,
            videoMedia,
            documentMedia
        };
    }

    /**
     * Clean up orphaned media files
     */
    async cleanupOrphanedMedia(): Promise<number> {
        // Get media files that are not referenced in chats
        const orphanedMedia = await this.db.chat_media.findMany({
            where: {
                NOT: {
                    id: {
                        in: await this.db.chats.findMany({
                            where: { media_id: { not: null } },
                            select: { media_id: true }
                        }).then(chats => chats.map(chat => BigInt(chat.media_id!)))
                    }
                }
            }
        });

        let deletedCount = 0;
        for (const media of orphanedMedia) {
            try {
                await this.destroy(media.id);
                deletedCount++;
            } catch (error) {
                console.error(`Failed to delete orphaned media ${media.id}:`, error);
            }
        }

        return deletedCount;
    }

    /**
     * Static upload method for backward compatibility
     */
    static async upload(file: any): Promise<{ name: string; path: string }> {
        const mediaService = new MediaService();

        // Convert file to buffer if needed
        let fileBuffer: Buffer;
        let fileName: string;
        let fileType: string;

        if (file.buffer) {
            fileBuffer = file.buffer;
            fileName = file.originalname || 'upload';
            fileType = file.mimetype || 'application/octet-stream';
        } else {
            throw new Error('Invalid file format');
        }

        const result = await mediaService.upload({
            file: fileBuffer,
            fileName,
            fileType
        });

        return {
            name: result.name,
            path: result.url
        };
    }
}