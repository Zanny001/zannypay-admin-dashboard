/** @jest-environment node */

import { POST } from './route';
import { backendFetch } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  backendFetch: jest.fn(),
  BackendError: class BackendError extends Error {
    status: number;
    body: unknown;
    constructor(status: number, body: unknown) {
      super('Backend request failed');
      this.status = status;
      this.body = body;
    }
  },
}));

const mockedBackendFetch = jest.mocked(backendFetch);

describe('merchant decision route', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each(['approve', 'reject', 'suspend'])(
    'forwards step-up credentials for %s decisions',
    async (decision) => {
      mockedBackendFetch.mockResolvedValue({ success: true });

      const payload = { stepUpPassword: 'not-a-real-password' };
      const request = new Request('http://localhost/api/experiences/merchants/merchant-1/' + decision, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const response = await POST(request, {
        params: Promise.resolve({ id: 'merchant-1', decision }),
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ success: true });
      expect(mockedBackendFetch).toHaveBeenCalledWith(
        '/admin/campaigns/merchants/merchant-1/' + decision,
        { method: 'POST', body: JSON.stringify(payload) },
      );
    },
  );

  it('rejects unsupported decisions without calling the backend', async () => {
    const request = new Request('http://localhost/api/experiences/merchants/merchant-1/delete', {
      method: 'POST',
    });

    const response = await POST(request, {
      params: Promise.resolve({ id: 'merchant-1', decision: 'delete' }),
    });

    expect(response.status).toBe(400);
    expect(mockedBackendFetch).not.toHaveBeenCalled();
  });
});
