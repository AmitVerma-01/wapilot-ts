import request from 'supertest';

const BASE_URL = 'http://localhost:3000';

describe('Auth API Integration Tests', () => {
  let testEmail = `test${Date.now()}@example.com`;
  const testPassword = 'Test123456!';
  let sessionCookie: string;

  describe('GET /api/auth/login', () => {
    it('should return login form with company config', async () => {
      const response = await request(BASE_URL)
        .get('/api/auth/login')
        .expect(200);

      expect(response.body).toHaveProperty('page', 'login');
      expect(response.body).toHaveProperty('companyConfig');
    });
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
      const response = await request(BASE_URL)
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
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should logout successfully', async () => {
      const response = await request(BASE_URL)
        .post('/api/auth/logout')
        .expect(200);

      expect(response.body).toHaveProperty('message', 'Logout successful');
    });
  });
});
