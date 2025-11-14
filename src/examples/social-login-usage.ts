import { SocialLoginService } from '../services';

/**
 * Example usage of SocialLoginService
 * 
 * This demonstrates how to implement social login (Google and Facebook)
 * in your application using the converted TypeScript service.
 */

async function socialLoginExamples() {
    const socialLoginService = new SocialLoginService();

    try {
        // ============================================
        // 1. Check if social login providers are enabled
        // ============================================
        console.log('Checking enabled social login providers...');
        const enabledProviders = await socialLoginService.getEnabledProviders();
        console.log('Enabled providers:', enabledProviders);

        const isGoogleEnabled = await socialLoginService.isSocialLoginEnabled('google');
        const isFacebookEnabled = await socialLoginService.isSocialLoginEnabled('facebook');
        console.log('Google enabled:', isGoogleEnabled);
        console.log('Facebook enabled:', isFacebookEnabled);

        // ============================================
        // 2. Configure social login providers
        // ============================================
        console.log('\nConfiguring social login providers...');

        // Configure Google OAuth
        await socialLoginService.updateSocialLoginConfig('google', {
            client_id: 'your-google-client-id.apps.googleusercontent.com',
            client_secret: 'your-google-client-secret',
            scope: ['profile', 'email']
        });

        // Configure Facebook OAuth
        await socialLoginService.updateSocialLoginConfig('facebook', {
            client_id: 'your-facebook-app-id',
            client_secret: 'your-facebook-app-secret',
            scope: ['email', 'public_profile']
        });

        // ============================================
        // 3. Generate OAuth URLs for login buttons
        // ============================================
        console.log('\nGenerating OAuth URLs...');

        const googleAuthUrl = await socialLoginService.getGoogleAuthUrl();
        console.log('Google Auth URL:', googleAuthUrl);
        // Redirect user to this URL for Google login

        const facebookAuthUrl = await socialLoginService.getFacebookAuthUrl();
        console.log('Facebook Auth URL:', facebookAuthUrl);
        // Redirect user to this URL for Facebook login

        // ============================================
        // 4. Handle OAuth callback (after user authorizes)
        // ============================================
        console.log('\nHandling OAuth callbacks...');

        // Example: Handle Google callback
        // This would be called in your /auth/google/callback route
        const googleCode = 'authorization-code-from-google';
        try {
            const googleResult = await socialLoginService.handleGoogleCallback(googleCode);
            console.log('Google login successful!');
            console.log('User:', googleResult.user.email);
            console.log('Is new user:', googleResult.isNewUser);
            console.log('JWT Token:', googleResult.token);

            // Use the token for authentication
            // Store it in cookies or local storage
        } catch (error) {
            console.error('Google login failed:', error);
        }

        // Example: Handle Facebook callback
        // This would be called in your /auth/facebook/callback route
        const facebookCode = 'authorization-code-from-facebook';
        try {
            const facebookResult = await socialLoginService.handleFacebookCallback(facebookCode);
            console.log('Facebook login successful!');
            console.log('User:', facebookResult.user.email);
            console.log('Is new user:', facebookResult.isNewUser);
            console.log('JWT Token:', facebookResult.token);
        } catch (error) {
            console.error('Facebook login failed:', error);
        }

        // ============================================
        // 5. Link social account to existing user
        // ============================================
        console.log('\nLinking social account to existing user...');

        const userId = BigInt(1);
        const facebookId = 'facebook-user-id';

        const updatedUser = await socialLoginService.linkSocialAccount(
            userId,
            'facebook',
            facebookId
        );
        console.log('Social account linked:', updatedUser.facebook_id);

        // ============================================
        // 6. Unlink social account from user
        // ============================================
        console.log('\nUnlinking social account...');

        const unlinkedUser = await socialLoginService.unlinkSocialAccount(
            userId,
            'facebook'
        );
        console.log('Social account unlinked');

        // ============================================
        // 7. Get social login statistics
        // ============================================
        console.log('\nGetting social login statistics...');

        const stats = await socialLoginService.getStats();
        console.log('Social login stats:', {
            totalSocialUsers: stats.totalSocialUsers,
            facebookUsers: stats.facebookUsers,
            googleUsers: stats.googleUsers,
            todaySocialLogins: stats.todaySocialLogins
        });

    } catch (error) {
        console.error('Error in social login examples:', error);
    }
}

/**
 * Express.js route examples for social login
 */
export const socialLoginRoutes = {
    /**
     * GET /auth/google
     * Redirect user to Google OAuth page
     */
    async googleLogin(req: any, res: any) {
        const socialLoginService = new SocialLoginService();
        const authUrl = await socialLoginService.getGoogleAuthUrl();
        res.redirect(authUrl);
    },

    /**
     * GET /auth/google/callback
     * Handle Google OAuth callback
     */
    async googleCallback(req: any, res: any) {
        try {
            const { code } = req.query;

            if (!code) {
                return res.status(400).json({ error: 'Authorization code missing' });
            }

            const socialLoginService = new SocialLoginService();
            const result = await socialLoginService.handleGoogleCallback(code as string);

            // Set JWT token in cookie or return it
            res.cookie('auth_token', result.token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                maxAge: 24 * 60 * 60 * 1000 // 24 hours
            });

            // Redirect to dashboard or home page
            res.redirect('/dashboard');
        } catch (error) {
            console.error('Google callback error:', error);
            res.redirect('/login?error=google_auth_failed');
        }
    },

    /**
     * GET /auth/facebook
     * Redirect user to Facebook OAuth page
     */
    async facebookLogin(req: any, res: any) {
        const socialLoginService = new SocialLoginService();
        const authUrl = await socialLoginService.getFacebookAuthUrl();
        res.redirect(authUrl);
    },

    /**
     * GET /auth/facebook/callback
     * Handle Facebook OAuth callback
     */
    async facebookCallback(req: any, res: any) {
        try {
            const { code } = req.query;

            if (!code) {
                return res.status(400).json({ error: 'Authorization code missing' });
            }

            const socialLoginService = new SocialLoginService();
            const result = await socialLoginService.handleFacebookCallback(code as string);

            // Set JWT token in cookie or return it
            res.cookie('auth_token', result.token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                maxAge: 24 * 60 * 60 * 1000 // 24 hours
            });

            // Redirect to dashboard or home page
            res.redirect('/dashboard');
        } catch (error) {
            console.error('Facebook callback error:', error);
            res.redirect('/login?error=facebook_auth_failed');
        }
    },

    /**
     * POST /auth/social/link
     * Link social account to current user
     */
    async linkSocialAccount(req: any, res: any) {
        try {
            const { provider, socialId } = req.body;
            const userId = req.user.id; // From authentication middleware

            const socialLoginService = new SocialLoginService();
            const updatedUser = await socialLoginService.linkSocialAccount(
                BigInt(userId),
                provider,
                socialId
            );

            res.json({
                success: true,
                message: `${provider} account linked successfully`,
                user: updatedUser
            });
        } catch (error) {
            console.error('Link social account error:', error);
            res.status(500).json({ error: 'Failed to link social account' });
        }
    },

    /**
     * DELETE /auth/social/unlink/:provider
     * Unlink social account from current user
     */
    async unlinkSocialAccount(req: any, res: any) {
        try {
            const { provider } = req.params;
            const userId = req.user.id; // From authentication middleware

            const socialLoginService = new SocialLoginService();
            const updatedUser = await socialLoginService.unlinkSocialAccount(
                BigInt(userId),
                provider
            );

            res.json({
                success: true,
                message: `${provider} account unlinked successfully`,
                user: updatedUser
            });
        } catch (error) {
            console.error('Unlink social account error:', error);
            res.status(500).json({ error: 'Failed to unlink social account' });
        }
    },

    /**
     * GET /auth/social/providers
     * Get list of enabled social login providers
     */
    async getEnabledProviders(req: any, res: any) {
        try {
            const socialLoginService = new SocialLoginService();
            const providers = await socialLoginService.getEnabledProviders();

            res.json({
                success: true,
                providers
            });
        } catch (error) {
            console.error('Get providers error:', error);
            res.status(500).json({ error: 'Failed to get providers' });
        }
    }
};

/**
 * React component example for social login buttons
 */
export const SocialLoginButtonsExample = `
import React from 'react';

const SocialLoginButtons = () => {
  const handleGoogleLogin = () => {
    window.location.href = '/auth/google';
  };

  const handleFacebookLogin = () => {
    window.location.href = '/auth/facebook';
  };

  return (
    <div className="social-login-buttons">
      <button 
        onClick={handleGoogleLogin}
        className="btn btn-google"
      >
        <img src="/icons/google.svg" alt="Google" />
        Continue with Google
      </button>

      <button 
        onClick={handleFacebookLogin}
        className="btn btn-facebook"
      >
        <img src="/icons/facebook.svg" alt="Facebook" />
        Continue with Facebook
      </button>
    </div>
  );
};

export default SocialLoginButtons;
`;

// Export the example function
export { socialLoginExamples };

// Example of how to use in your application
if (require.main === module) {
    socialLoginExamples()
        .then(() => console.log('Social login examples completed'))
        .catch(error => console.error('Error:', error));
}