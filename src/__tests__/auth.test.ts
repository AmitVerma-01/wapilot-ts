import request from 'supertest';
import app from '../index';

describe('Auth API Tests', () => {
  let testEmail = `test${Date.now()}@example.com`;
  let testPassword = 'Test123456!';
  let sessionCookie: string;
  let verificationCode: string;
  let tfaCode: string;

  describe('GET /api/auth/login', () => {
    it('should return login form with company config', async () => {
      const response = await request(app)
        .get('/api/auth/login')
        .expect(200);

      expect(response.body).toHaveProperty('page', 'login');
      expect(response.body).toHaveProperty('companyConfig');
    });
  });

  describe('GET /api/auth/register', () => {
    it('should return registration form with company config', async () => {
      const response = await request(app)
        .get('/api/auth/register')
        .expect(200);

      expect(response.body).toHaveProperty('page', 'register');
      expect(response.body).toHaveProperty('companyConfig');
    });
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          first_name: 'Test',
          last_name: 'User',
          email: testEmail,
          password: testPassword,
          organization_name: 'Test Organization'
        })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user).toHaveProperty('email', testEmail);
      
      // Save session cookie if provided
      if (response.headers['set-cookie']) {
        sessionCookie = response.headers['set-cookie'][0];
      }
    });

    it('should fail with missing required fields', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          first_name: 'Test',
          email: testEmail
        })
        .expect(400);

      expect(response.body).toHaveProperty('message', 'All fields are required');
    });

    it('should fail with invalid email format', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          first_name: 'Test',
          last_name: 'User',
          email: 'invalid-email',
          password: testPassword,
          organization_name: 'Test Org'
        })
        .expect(400);

      expect(response.body).toHaveProperty('message', 'Invalid email format');
    });

    it('should fail with duplicate email', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          first_name: 'Test',
          last_name: 'User',
          email: testEmail,
          password: testPassword,
          organization_name: 'Test Organization'
        })
        .expect(409);

      expect(response.body).toHaveProperty('message', 'An account with this email already exists');
    });
  });

  describe('POST /api/auth/verify-email', () => {
    it('should fail with missing code', async () => {
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({
          email: testEmail
        })
        .expect(400);

      expect(response.body).toHaveProperty('message', 'Email and verification code are required');
    });

    it('should fail with invalid code', async () => {
      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({
          email: testEmail,
          code: '000000'
        })
        .expect(401);

      expect(response.body).toHaveProperty('message');
    });
  });

  describe('POST /api/auth/verify-email/resend', () => {
    it('should resend verification code', async () => {
      const response = await request(app)
        .post('/api/auth/verify-email/resend')
        .send({
          email: testEmail
        })
        .expect(200);

      expect(response.body).toHaveProperty('message', 'Verification code resent successfully');
    });

    it('should fail with missing email', async () => {
      const response = await request(app)
        .post('/api/auth/verify-email/resend')
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('message', 'Email is required');
    });
  });

  describe('POST /api/auth/login', () => {
    it('should fail with missing credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('message', 'Email and password are required');
    });

    it('should fail with invalid credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'wrongpassword'
        })
        .expect(401);

      expect(response.body).toHaveProperty('message', 'Invalid credentials');
    });

    it('should login successfully and redirect to TFA', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: testEmail,
          password: testPassword,
          remember: false
        })
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('redirect', '/tfa');
      
      // Save session cookie for TFA
      if (response.headers['set-cookie']) {
        sessionCookie = response.headers['set-cookie'][0];
      }
    });
  });

  describe('GET /api/auth/tfa', () => {
    it('should fail without TFA session', async () => {
      const response = await request(app)
        .get('/api/auth/tfa')
        .expect(401);

      expect(response.body).toHaveProperty('message', 'TFA session not found');
    });

    it('should return TFA form with valid session', async () => {
      if (sessionCookie) {
        const response = await request(app)
          .get('/api/auth/tfa')
          .set('Cookie', sessionCookie)
          .expect(200);

        expect(response.body).toHaveProperty('page', 'tfa');
        expect(response.body).toHaveProperty('companyConfig');
      }
    });
  });

  describe('POST /api/auth/tfa/resend', () => {
    it('should fail without TFA session', async () => {
      const response = await request(app)
        .post('/api/auth/tfa/resend')
        .expect(401);

      expect(response.body).toHaveProperty('message', 'TFA session not found');
    });

    it('should resend TFA code with valid session', async () => {
      if (sessionCookie) {
        const response = await request(app)
          .post('/api/auth/tfa/resend')
          .set('Cookie', sessionCookie)
          .expect(200);

        expect(response.body).toHaveProperty('message', 'New 2FA code sent to your email');
      }
    });
  });

  describe('POST /api/auth/tfa', () => {
    it('should fail without TFA session', async () => {
      const response = await request(app)
        .post('/api/auth/tfa')
        .send({ code: '123456' })
        .expect(401);

      expect(response.body).toHaveProperty('message', 'TFA session not found. Please login again.');
    });

    it('should fail with missing code', async () => {
      if (sessionCookie) {
        const response = await request(app)
          .post('/api/auth/tfa')
          .set('Cookie', sessionCookie)
          .send({})
          .expect(400);

        expect(response.body).toHaveProperty('message', '2FA code is required');
      }
    });

    it('should fail with invalid code', async () => {
      if (sessionCookie) {
        const response = await request(app)
          .post('/api/auth/tfa')
          .set('Cookie', sessionCookie)
          .send({ code: '000000' })
          .expect(401);

        expect(response.body).toHaveProperty('message');
      }
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should logout successfully', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .expect(200);

      expect(response.body).toHaveProperty('message', 'Logout successful');
      expect(response.body).toHaveProperty('redirect', '/login');
    });
  });
});
