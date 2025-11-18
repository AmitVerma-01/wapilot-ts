import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { AuthService, UserService, TeamService, SocialLoginService } from '../services';
import { PasswordResetService } from '../services/PasswordResetService';
import { TwoFactorEmailService } from '../services/TwoFactorEmailService';
import { PrismaClient } from '../generated/client';

const prisma = new PrismaClient();
const tfaEmailService = new TwoFactorEmailService();

// Extend Express Request to include session
declare module 'express-serve-static-core' {
  interface Request {
    session: any;
  }
}

interface LoginRequestBody {
  email: string;
  password: string;
  remember?: boolean;
}

interface PasswordResetRequestBody {
  email: string;
}

export class AuthController {
  private userService: UserService;

  constructor(role: string = 'user') {
    this.userService = new UserService(role);
  }

  async showLoginForm(_req: Request, res: Response): Promise<void> {
    const keys = ['logo', 'company_name', 'address', 'email', 'phone', 'socials', 'trial_period', 'allow_facebook_login', 'allow_google_login'];
    
    const settings = await prisma.settings.findMany({
      where: { key: { in: keys } }
    });

    const companyConfig: Record<string, string> = {};
    settings.forEach(setting => {
      if (setting.value) {
        companyConfig[setting.key] = setting.value;
      }
    });

    res.json({ page: 'login', companyConfig });
  }

  async login(req: Request, res: Response): Promise<void> {
    console.log('🔑 Login attempt:', { email: req.body.email, sessionID: req.sessionID });
    
    const { email, password, remember } = req.body as LoginRequestBody;

    // Validate input
    if (!email || !password) {
      res.status(400).json({ message: 'Email and password are required' });
      return;
    }

    const user = await prisma.users.findFirst({
      where: {
        email,
        deleted_at: null
      }
    });

    if (!user) {
      console.log('❌ User not found:', email);
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }

    console.log('✅ User found:', { id: user.id, email: user.email });

    // Verify password
    if (!user.password) {
      console.log('❌ User has no password set');
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      console.log('❌ Password mismatch for user:', email);
      res.status(401).json({ message: 'Invalid credentials' });
      return;
    }

    console.log('✅ Password verified for user:', email);

    // Check if 2FA addon is active (commented out for testing)
    const addon = await prisma.addons.findFirst({
      where: { name: 'Google Authenticator' }
    });

    if (user.tfa && addon?.is_active) { // Enable for testing
    console.log('🔒 Checking 2FA requirement...');
    // if (true) {
      console.log('🔐 2FA required - setting session data');
      req.session.tfa = user.id.toString();
      req.session.remember = remember;

      console.log('🔐 Setting TFA session:', { userId: user.id.toString(), sessionID: req.sessionID });

      // Send 2FA code via email
      const emailSent = await tfaEmailService.sendCode(user.id, user.email);
      
      if (!emailSent) {
        res.status(500).json({ message: 'Failed to send 2FA code. Please try again.' });
        return;
      }

      // Ensure session is saved before responding
      req.session.save((err: Error | null) => {
        if (err) {
          console.error('Session save error:', err);
          res.status(500).json({ message: 'Session error. Please try again.' });
          return;
        }

        console.log('✅ TFA session saved successfully:', {
          sessionID: req.sessionID,
          tfa: req.session.tfa,
          remember: req.session.remember,
          cookie: req.session.cookie
        });
        res.json({ 
          message: 'Two-factor authentication code sent to your email', 
          redirect: '/tfa',
          email: user.email.replace(/(.{2})(.*)(@.*)/, '$1***$3'), // Mask email
          sessionId: req.sessionID // Send session ID for debugging
        });
      });
      return;
    }

    await this.doLogin(req, res, user, remember);
  }

  async showTfaForm(req: Request, res: Response): Promise<void> {
    if (!req.session.tfa) {
      res.status(401).json({ message: 'TFA session not found', redirect: '/login' });
      return;
    }

    const keys = ['logo', 'company_name', 'address', 'email', 'phone', 'socials', 'trial_period', 'allow_facebook_login', 'allow_google_login'];
    
    const settings = await prisma.settings.findMany({
      where: { key: { in: keys } }
    });

    const companyConfig: Record<string, string> = {};
    settings.forEach(setting => {
      if (setting.value) {
        companyConfig[setting.key] = setting.value;
      }
    });

    res.json({ page: 'tfa', companyConfig });
  }

  async tfaResend(req: Request, res: Response): Promise<void> {
    const userId = req.session.tfa;

    if (!userId) {
      res.status(401).json({ message: 'TFA session not found' });
      return;
    }

    const user = await prisma.users.findUnique({
      where: { id: BigInt(userId) }
    });

    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    // Resend code
    const emailSent = await tfaEmailService.resendCode(user.id, user.email);
    
    if (!emailSent) {
      res.status(500).json({ message: 'Failed to resend 2FA code. Please try again.' });
      return;
    }

    res.json({ 
      message: 'New 2FA code sent to your email',
      email: user.email.replace(/(.{2})(.*)(@.*)/, '$1***$3')
    });
  }

  async tfaVerify(req: Request, res: Response): Promise<void> {
    const userId = req.session.tfa;
    const remember = req.session.remember;
    const { code } = req.body;

    console.log('🔍 TFA Verify - Session check:', {
      sessionID: req.sessionID,
      hasTfaSession: !!userId,
      userId: userId,
      hasSession: !!req.session,
      sessionKeys: Object.keys(req.session),
      fullSession: req.session,
      cookies: req.headers.cookie
    });

    if (!userId) {
      console.error('❌ TFA session not found. Session data:', req.session);
      res.status(401).json({ message: 'TFA session not found. Please login again.' });
      return;
    }

    if (!code) {
      res.status(400).json({ message: '2FA code is required' });
      return;
    }

    const user = await prisma.users.findUnique({
      where: { id: BigInt(userId) }
    });

    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    let verified = false;

    // Try email-based 2FA first
    const emailVerification = tfaEmailService.verifyCode(user.id, code);
    if (emailVerification.valid) {
      verified = true;
    } else if (user.tfa_secret) {
      // If email verification failed, try app-based 2FA (Google Authenticator)
      const speakeasy = require('speakeasy');
      verified = speakeasy.totp.verify({
        secret: user.tfa_secret,
        encoding: 'base32',
        token: code,
        window: 2 // Allow 2 time steps before/after for clock skew
      });
    }

    if (!verified) {
      res.status(401).json({ 
        message: emailVerification.message || 'Invalid 2FA code'
      });
      return;
    }

    // Clear TFA session data
    delete req.session.tfa;
    delete req.session.remember;

    await this.doLogin(req, res, user, remember);
  }

  private async doLogin(req: Request, res: Response, user: any, _remember?: boolean): Promise<void> {
    const guard = user.role === 'user' ? 'user' : 'admin';

    // Authenticate with credentials if email and password are provided
    if (req.body.email || req.body.password) {
      if (!user.password) {
        res.status(401).json({ message: 'Invalid credentials' });
        return;
      }
      
      const isValid = await bcrypt.compare(req.body.password, user.password);
      if (!isValid) {
        res.status(401).json({ message: 'Invalid credentials' });
        return;
      }
    }

    // Set session/auth (login the user)
    req.session.userId = user.id.toString();
    req.session.userRole = user.role;
    req.session.authenticated = true;

    // Check number of organizations
    if (guard === 'user') {
      const teams = await prisma.teams.findMany({
        where: { 
          user_id: user.id,
          deleted_at: null
        }
      });
      
      if (teams.length === 1 && teams[0]) {
        req.session.current_organization = teams[0].organization_id.toString();
      }
    }

    const redirectUrl = user.role === 'user' ? '/dashboard' : '/admin/dashboard';
    
    // Save session and return cookie info
    req.session.save((err: Error | null) => {
      if (err) {
        console.error('Session save error:', err);
        res.status(500).json({ message: 'Session error. Please try again.' });
        return;
      }

      // Get cookie information
      const sessionCookie = req.session.cookie;
      
      res.json({ 
        message: 'Login successful', 
        redirect: redirectUrl, 
        user: { 
          id: user.id.toString(), 
          email: user.email, 
          role: user.role 
        },
        session: {
          sessionId: req.sessionID,
          cookie: {
            maxAge: sessionCookie.maxAge,
            expires: sessionCookie.expires,
            httpOnly: sessionCookie.httpOnly,
            secure: sessionCookie.secure,
            sameSite: sessionCookie.sameSite
          }
        }
      });
    });
  }

  async handleLogin(req: Request, res: Response): Promise<void> {
    const { first_name, last_name, email, password, organization_name } = req.body;
    
    const user = await this.userService.store({
      first_name,
      last_name,
      email,
      password,
      organization_name
    });
    
    const authService = new AuthService(user);
    await authService.authenticateSession({ email, password });

    res.json({ message: 'Registration successful', redirect: '/dashboard', user });
  }

  async socialLogin(req: Request, res: Response): Promise<void> {
    const { type } = req.params;
    
    try {
      const service = new SocialLoginService();

      if (type === 'google') {
        const redirectUrl = await service.getGoogleAuthUrl();
        res.json({ message: 'Redirecting to Google', redirect: redirectUrl });
      } else if (type === 'facebook') {
        const redirectUrl = await service.getFacebookAuthUrl();
        res.json({ message: 'Redirecting to Facebook', redirect: redirectUrl });
      } else {
        res.status(400).json({ message: 'Invalid social login type' });
      }
    } catch (error) {
      res.status(500).json({ 
        message: `${type} login not configured`, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  }

  async handleFacebookCallback(req: Request, res: Response): Promise<void> {
    if (req.query.error) {
      res.status(400).json({ message: 'Facebook login error', redirect: '/login' });
      return;
    }

    try {
      const service = new SocialLoginService();
      const code = req.query.code as string;
      const result = await service.handleFacebookCallback(code);
      const user = result.user;

      req.session.userId = user.id.toString();
      req.session.userRole = user.role;
      
      if (user.role === 'user') {
        const team = await prisma.teams.findFirst({
          where: { 
            user_id: user.id,
            deleted_at: null
          }
        });
        
        if (team) {
          req.session.current_organization = team.organization_id.toString();
        }
      }

      const redirectUrl = user.role === 'admin' ? '/admin/dashboard' : '/dashboard';
      const userResponse = {
        id: user.id.toString(),
        email: user.email,
        role: user.role
      };

      // Save session and return cookie info
      req.session.save((err: Error | null) => {
        if (err) {
          console.error('Session save error:', err);
          res.status(500).json({ message: 'Session error. Please try again.' });
          return;
        }

        const sessionCookie = req.session.cookie;
        
        res.json({ 
          message: 'Facebook login successful', 
          redirect: redirectUrl, 
          user: userResponse,
          session: {
            sessionId: req.sessionID,
            cookie: {
              maxAge: sessionCookie.maxAge,
              expires: sessionCookie.expires,
              httpOnly: sessionCookie.httpOnly,
              secure: sessionCookie.secure,
              sameSite: sessionCookie.sameSite
            }
          }
        });
      });
    } catch (error) {
      console.error('User registration failed:', error);
      res.status(500).json({ message: 'Registration failed', error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }

  async googleCallback(req: Request, res: Response): Promise<void> {
    if (req.query.error) {
      res.status(400).json({ message: 'Google login error', redirect: '/login' });
      return;
    }

    try {
      const service = new SocialLoginService();
      const code = req.query.code as string;
      const result = await service.handleGoogleCallback(code);
      const user = result.user;

      req.session.userId = user.id.toString();
      req.session.userRole = user.role;
      
      if (user.role === 'user') {
        const team = await prisma.teams.findFirst({
          where: { 
            user_id: user.id,
            deleted_at: null
          }
        });
        
        if (team) {
          req.session.current_organization = team.organization_id.toString();
        }
      }

      const redirectUrl = user.role === 'admin' ? '/admin/dashboard' : '/dashboard';
      const userResponse = {
        id: user.id.toString(),
        email: user.email,
        role: user.role
      };

      // Save session and return cookie info
      req.session.save((err: Error | null) => {
        if (err) {
          console.error('Session save error:', err);
          res.status(500).json({ message: 'Session error. Please try again.' });
          return;
        }

        const sessionCookie = req.session.cookie;
        
        res.json({ 
          message: 'Google login successful', 
          redirect: redirectUrl, 
          user: userResponse,
          session: {
            sessionId: req.sessionID,
            cookie: {
              maxAge: sessionCookie.maxAge,
              expires: sessionCookie.expires,
              httpOnly: sessionCookie.httpOnly,
              secure: sessionCookie.secure,
              sameSite: sessionCookie.sameSite
            }
          }
        });
      });
    } catch (error) {
      console.error('User registration failed:', error);
      res.status(500).json({ message: 'Registration failed', error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }

  async showRegistrationForm(_req: Request, res: Response): Promise<void> {
    const keys = ['logo', 'company_name', 'address', 'email', 'phone', 'socials', 'trial_period', 'allow_facebook_login', 'allow_google_login'];
    
    const settings = await prisma.settings.findMany({
      where: { key: { in: keys } }
    });

    const companyConfig: Record<string, string> = {};
    settings.forEach(setting => {
      if (setting.value) {
        companyConfig[setting.key] = setting.value;
      }
    });

    res.json({ page: 'register', companyConfig });
  }

  async handleRegistration(req: Request, res: Response): Promise<void> {
    const { first_name, last_name, email, password, organization_name } = req.body;
    
    // Validate input
    if (!first_name || !last_name || !email || !password || !organization_name) {
      res.status(400).json({ message: 'All fields are required' });
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      res.status(400).json({ message: 'Invalid email format' });
      return;
    }

    try {
      const user = await this.userService.store({
        first_name,
        last_name,
        email,
        password,
        organization_name
      });
    
    const authService = new AuthService(user);
    await authService.authenticateSession({ email, password });

    // Check if email verification is enabled
    const config = await prisma.settings.findUnique({
      where: { key: 'verify_email' }
    });

    if (config?.value === '1') {
      // Send email verification code
      const { EmailVerificationService } = await import('../services/EmailVerificationService.js');
      const verificationService = new EmailVerificationService();
      
      const codeSent = await verificationService.sendVerificationCode(user.id, user.email);
      
      if (codeSent) {
        console.log(`📧 Email verification code sent to ${user.email}`);
        
        // Store verification status in session
        req.session.emailVerificationPending = true;
        req.session.verificationEmail = user.email;
        
        // Convert BigInt fields to strings for JSON serialization
        const userResponse = {
          id: user.id.toString(),
          email: user.email,
          first_name: user.first_name,
          last_name: user.last_name,
          role: user.role
        };

        res.json({ 
          message: 'Registration successful. Please verify your email.', 
          redirect: '/verify-email',
          requiresVerification: true,
          user: userResponse 
        });
        return;
      } else {
        console.error('Failed to send verification email');
      }
    }

      // Convert BigInt fields to strings for JSON serialization
      const userResponse = {
        id: user.id.toString(),
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role
      };

      res.json({ message: 'Registration successful', redirect: '/dashboard', user: userResponse });
    } catch (error: any) {
      console.error('Registration error:', error);
      
      if (error.message === 'Email already exists') {
        res.status(409).json({ message: 'An account with this email already exists' });
        return;
      }
      
      res.status(500).json({ message: 'Registration failed. Please try again.' });
    }
  }

  /**
   * Verify email with code
   */
  async verifyEmail(req: Request, res: Response): Promise<void> {
    const { code, email } = req.body;

    if (!code || !email) {
      res.status(400).json({ message: 'Email and verification code are required' });
      return;
    }

    const { EmailVerificationService } = await import('../services/EmailVerificationService.js');
    const verificationService = new EmailVerificationService();

    const result = verificationService.verifyCode(email, code);

    if (!result.valid) {
      res.status(401).json({ message: result.message });
      return;
    }

    // Update user's email_verified_at
    if (result.userId) {
      await prisma.users.update({
        where: { id: result.userId },
        data: { email_verified_at: new Date() }
      });

      console.log(`✅ Email verified for user ${result.userId}`);
    }

    // Clear verification session data
    delete req.session.emailVerificationPending;
    delete req.session.verificationEmail;

    res.json({ 
      message: 'Email verified successfully', 
      redirect: '/dashboard' 
    });
  }

  /**
   * Resend email verification code
   */
  async resendVerificationCode(req: Request, res: Response): Promise<void> {
    const { email } = req.body;

    if (!email) {
      res.status(400).json({ message: 'Email is required' });
      return;
    }

    const user = await prisma.users.findFirst({
      where: { email: email.toLowerCase() }
    });

    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    if (user.email_verified_at) {
      res.status(400).json({ message: 'Email already verified' });
      return;
    }

    const { EmailVerificationService } = await import('../services/EmailVerificationService.js');
    const verificationService = new EmailVerificationService();

    const sent = await verificationService.resendCode(email);

    if (sent) {
      res.json({ message: 'Verification code resent successfully' });
    } else {
      res.status(500).json({ message: 'Failed to resend verification code' });
    }
  }

  async viewInvite(req: Request, res: Response): Promise<void> {
    const { uuid } = req.params;

    const invite = await prisma.team_invites.findFirst({
      where: { code: uuid }
    });

    if (!invite) {
      res.status(404).json({ message: 'Invite not found', redirect: '/login' });
      return;
    }

    const organization = await prisma.organizations.findUnique({
      where: { id: invite.organization_id }
    });

    const user = await prisma.users.findFirst({
      where: {
        email: invite.email,
        role: 'user'
      }
    });

    const keys = ['logo', 'company_name', 'address', 'email', 'phone', 'socials', 'trial_period', 'allow_facebook_login', 'allow_google_login'];
    
    const settings = await prisma.settings.findMany({
      where: { key: { in: keys } }
    });

    const companyConfig: Record<string, string> = {};
    settings.forEach(setting => {
      if (setting.value) {
        companyConfig[setting.key] = setting.value;
      }
    });

    res.json({
      page: 'invite',
      organization,
      user,
      invite,
      code: uuid,
      companyConfig
    });
  }

  async invite(req: Request, res: Response): Promise<void> {
    const { inviteCode } = req.params;
    const userId = req.session.userId;

    if (!userId) {
      res.status(401).json({ message: 'Authentication required', redirect: '/login' });
      return;
    }

    const invite = await prisma.team_invites.findFirst({
      where: { code: inviteCode }
    });

    if (!invite) {
      res.status(404).json({ message: 'Invalid invite code', redirect: '/login' });
      return;
    }

    await new TeamService().store({
      organization_id: invite.organization_id,
      user_id: userId,
      role: 'agent',
      status: 'active'
    }, userId);

    res.json({ message: 'Invite accepted successfully', redirect: '/dashboard' });
  }

  async showForgotForm(_req: Request, res: Response): Promise<void> {
    const keys = ['logo', 'company_name', 'address', 'email', 'phone', 'socials', 'trial_period'];
    
    const settings = await prisma.settings.findMany({
      where: { key: { in: keys } }
    });

    const companyConfig: Record<string, string> = {};
    settings.forEach(setting => {
      if (setting.value) {
        companyConfig[setting.key] = setting.value;
      }
    });

    res.json({ page: 'forgot-password', companyConfig });
  }

  async createPasswordResetToken(req: Request, res: Response): Promise<void> {
    const { email } = req.body as PasswordResetRequestBody;

    if (!email) {
      res.status(400).json({ message: 'Email is required' });
      return;
    }

    await new PasswordResetService().generateResetLink(email);

    res.json({ message: 'Password reset link sent to your email', status: 'success' });
  }

  async showResetForm(req: Request, res: Response): Promise<void> {
    const { email, token } = req.query as { email: string; token: string };

    const isValid = await new PasswordResetService().verifyResetCode(email, token);

    if (!isValid) {
      res.status(401).json({ message: 'Invalid or expired reset token', redirect: '/login' });
      return;
    }

    const keys = ['logo', 'company_name', 'address', 'email', 'phone', 'socials', 'trial_period'];
    
    const settings = await prisma.settings.findMany({
      where: { key: { in: keys } }
    });

    const companyConfig: Record<string, string> = {};
    settings.forEach(setting => {
      if (setting.value) {
        companyConfig[setting.key] = setting.value;
      }
    });

    res.json({ page: 'reset-password', companyConfig, email, token });
  }

  async resetPassword(req: Request, res: Response): Promise<void> {
    const { email, token, password } = req.body;
    
    if (!email || !token || !password) {
      res.status(400).json({ message: 'Email, token, and password are required' });
      return;
    }

    await new PasswordResetService().resetPassword({
      email,
      token,
      password
    });

    res.json({ message: 'Password reset successful', status: 'success', redirect: '/login' });
  }



  async logout(req: Request, res: Response): Promise<void> {
    // Get user info from session before destroying it
    const userId = req.session.userId;
    const userRole = req.session.userRole;
    const sessionId = req.sessionID;

    // Check if user is authenticated
    if (!userId) {
      console.log('⚠️ Logout attempt without active session');
      res.status(401).json({ message: 'No active session found', redirect: '/login' });
      return;
    }

    // Log the logout action
    console.log('🚪 User logging out:', {
      userId,
      userRole,
      sessionId,
      timestamp: new Date().toISOString()
    });

    // Optionally, fetch user details for more detailed logging
    try {
      const user = await prisma.users.findUnique({
        where: { id: BigInt(userId) },
        select: { id: true, email: true, role: true }
      });

      if (user) {
        console.log('✅ Logout confirmed for user:', {
          id: user.id.toString(),
          email: user.email,
          role: user.role
        });
      }
    } catch (error) {
      console.error('Error fetching user details during logout:', error);
    }

    // Destroy the session
    req.session.destroy((err: any) => {
      if (err) {
        console.error('❌ Session destruction error:', err);
        res.status(500).json({ message: 'Logout failed', error: err.message });
        return;
      }
      console.log('✅ Session destroyed successfully for user:', userId);
      res.json({ message: 'Logout successful', redirect: '/login' });
    });
  }
}
