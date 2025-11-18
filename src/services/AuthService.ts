import { BaseService } from './BaseService';
import { users, teams } from '../generated/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

export interface AuthRequest {
    email: string;
    password: string;
}
 
export interface AuthResponse {
    user: users;
    token: string;
    organization_id?: bigint;
}


export class AuthService extends BaseService {
    private user: users | null = null;

    constructor(user?: users) {
        super();
        this.user = user || null;
    }

    /**
     * Authenticate user and create session
     */
    async authenticateSession(request: AuthRequest): Promise<AuthResponse | null> {
        try {
            // Find user by email
            const user = await this.db.users.findFirst({
                where: {
                    email: request.email,
                    deleted_at: null
                }
            });

            if (!user || !user.password) {
                return null;
            }

            // Verify password
            const isValidPassword = await bcrypt.compare(request.password, user.password);
            if (!isValidPassword) {
                return null;
            }

            // Generate JWT token
            const token = jwt.sign(
                { userId: user.id.toString(), email: user.email, role: user.role },
                process.env.JWT_SECRET || 'default-secret',
                { expiresIn: '24h' }
            );

            let organization_id: bigint | undefined;

            // If user role is 'user', get their organization
            if (user.role === 'user') {
                const team = await this.db.teams.findFirst({
                    where: {
                        user_id: user.id,
                        deleted_at: null
                    }
                });
                organization_id = team?.organization_id;
            }

            return {
                user,
                token,
                organization_id
            };
        } catch (error) {
            console.error('Authentication error:', error);
            return null;
        }
    }

    /**
     * Verify JWT token
     */
    async verifyToken(token: string): Promise<users | null> {
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'default-secret') as any;

            const user = await this.db.users.findFirst({
                where: {
                    id: decoded.userId,
                    deleted_at: null
                }
            });

            return user;
        } catch (error) {
            console.error('Token verification error:', error);
            return null;
        }
    }

    /**
     * Logout user (invalidate token on client side)
     */
    async logout(): Promise<boolean> {
        // In a stateless JWT system, logout is handled client-side
        // You might want to implement a token blacklist here
        return true;
    }
}