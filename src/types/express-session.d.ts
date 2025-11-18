import 'express-session';

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    userRole?: string;
    authenticated?: boolean;
    current_organization?: string;
    tfa?: string;
    remember?: boolean;
    emailVerificationPending?: boolean;
    verificationEmail?: string;
  }
}
