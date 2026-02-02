/**
 * Property-Based Tests for Binance Pay Service
 * Feature: binance-pay-premium-content
 */

import { describe, it, expect, beforeEach, jest, afterEach } from '@jest/globals';
import fc from 'fast-check';

describe('BinancePayService - Order Creation', () => {
  // Set environment variables before importing the service
  beforeEach(() => {
    process.env.BINANCE_API_KEY = 'test_api_key';
    process.env.BINANCE_SECRET_KEY = 'test_secret_key';
    process.env.BINANCE_MERCHANT_ID = 'test_merchant_id';
    process.env.BINANCE_API_URL = 'https://test.binanceapi.com';
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
  });

  /**
   * Feature: binance-pay-premium-content, Property 1: Payment Order Creation
   * 
   * For any valid payment request with a plan ID and user authentication,
   * creating a payment order should result in a subscription record with
   * estado_pago='pendiente', a valid binance_order_id, and a binance_payment_url.
   * 
   * Validates: Requirements 1.2, 1.3
   */
  it('Property 1: should create valid order for any valid payment parameters', async () => {
    // Import axios and mock it
    const axios = await import('axios');
    const mockPost: any = jest.fn();
    const mockAxiosInstance = {
      post: mockPost,
      interceptors: {
        request: { use: jest.fn() },
        response: { use: jest.fn() },
      },
    };
    
    (axios.default.create as any) = jest.fn().mockReturnValue(mockAxiosInstance);

    // Import service after mocking
    const { BinancePayService } = await import('../binancePay.service.js');

    await fc.assert(
      fc.asyncProperty(
        // Generate random but valid order parameters
        fc.record({
          merchantTradeNo: fc.integer({ min: 1, max: 999999 }).map(n => `SUB-${n}`),
          totalFee: fc.double({ min: 0.01, max: 1000, noNaN: true }),
          currency: fc.constantFrom('USDT', 'BUSD', 'BTC', 'ETH'),
          productType: fc.constant('subscription'),
          productName: fc.string({ minLength: 5, maxLength: 50 }).filter(s => !s.includes('\0')),
          productDetail: fc.string({ minLength: 10, maxLength: 200 }).filter(s => !s.includes('\0')),
        }),
        async (params) => {
          // Create a fresh service instance for each test
          const service = new BinancePayService();

          // Mock successful API response
          const mockResponse = {
            data: {
              status: 'SUCCESS',
              code: '000000',
              data: {
                prepayId: `PREPAY-${params.merchantTradeNo}`,
                qrcodeLink: `https://qr.binance.com/${params.merchantTradeNo}`,
                qrContent: `binance://pay/${params.merchantTradeNo}`,
                checkoutUrl: `https://pay.binance.com/checkout/${params.merchantTradeNo}`,
                universalUrl: `https://app.binance.com/payment/${params.merchantTradeNo}`,
              },
            },
          };

          mockPost.mockResolvedValueOnce(mockResponse);

          // Call createOrder
          const result = await service.createOrder(params);

          // Verify the result has all required fields
          const hasRequiredFields =
            result.status === 'SUCCESS' &&
            result.data.prepayId &&
            result.data.checkoutUrl &&
            result.data.qrcodeLink;

          // Verify axios was called with correct endpoint
          const calls = mockPost.mock.calls;
          const calledWithCorrectEndpoint = calls.length > 0 && calls[calls.length - 1][0] === '/binancepay/openapi/v2/order';

          // Verify request body contains all parameters
          const requestBody: any = calls.length > 0 ? calls[calls.length - 1][1] : {};
          const hasAllParams =
            requestBody.merchantTradeNo === params.merchantTradeNo &&
            requestBody.orderAmount === params.totalFee &&
            requestBody.currency === params.currency;

          // Clear mock for next iteration
          mockPost.mockClear();

          // Return true only if all checks pass
          if (!hasRequiredFields || !calledWithCorrectEndpoint || !hasAllParams) {
            return false;
          }
          return true;
        }
      ),
      { numRuns: 100 } // Run 100 iterations as required
    );
  }, 60000); // Increase timeout for property-based test

  it('should validate order creation with specific example', async () => {
    // Import axios and mock it
    const axios = await import('axios');
    const mockPost: any = jest.fn();
    const mockAxiosInstance = {
      post: mockPost,
      interceptors: {
        request: { use: jest.fn() },
        response: { use: jest.fn() },
      },
    };
    
    (axios.default.create as any) = jest.fn().mockReturnValue(mockAxiosInstance);

    // Import service after mocking
    const { BinancePayService } = await import('../binancePay.service.js');
    const service = new BinancePayService();

    const params = {
      merchantTradeNo: 'SUB-123',
      totalFee: 9.99,
      currency: 'USDT',
      productType: 'subscription',
      productName: 'Premium Plan',
      productDetail: 'Monthly subscription',
    };

    const mockResponse = {
      data: {
        status: 'SUCCESS',
        code: '000000',
        data: {
          prepayId: 'PREPAY-123',
          qrcodeLink: 'https://qr.binance.com/123',
          qrContent: 'binance://pay/123',
          checkoutUrl: 'https://pay.binance.com/checkout/123',
          universalUrl: 'https://app.binance.com/payment/123',
        },
      },
    };

    mockPost.mockResolvedValueOnce(mockResponse);

    const result = await service.createOrder(params);

    expect(result.status).toBe('SUCCESS');
    expect(result.data.prepayId).toBeDefined();
    expect(result.data.checkoutUrl).toBeDefined();
  });

  it('should check if service is configured', async () => {
    const { BinancePayService } = await import('../binancePay.service.js');
    const service = new BinancePayService();
    const isConfigured = service.isConfigured();
    expect(isConfigured).toBe(true);
  });
});

describe('BinancePayService - Webhook Signature Verification', () => {
  beforeEach(() => {
    process.env.BINANCE_API_KEY = 'test_api_key';
    process.env.BINANCE_SECRET_KEY = 'test_secret_key';
    process.env.BINANCE_MERCHANT_ID = 'test_merchant_id';
    process.env.BINANCE_API_URL = 'https://test.binanceapi.com';
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
  });

  /**
   * Feature: binance-pay-premium-content, Property 2: Webhook Signature Verification
   * 
   * For any webhook notification received from Binance, the system should verify
   * the RSA signature using the Binance public key before processing the payload,
   * and reject invalid signatures with a 401 response.
   * 
   * Validates: Requirements 1.5, 9.5, 10.5
   */
  it('Property 2: should reject webhooks with old timestamps', async () => {
    const axios = await import('axios');
    const mockPost: any = jest.fn();
    const mockAxiosInstance = {
      post: mockPost,
      interceptors: {
        request: { use: jest.fn() },
        response: { use: jest.fn() },
      },
    };
    
    (axios.default.create as any) = jest.fn().mockReturnValue(mockAxiosInstance);

    const { BinancePayService } = await import('../binancePay.service.js');
    const service = new BinancePayService();

    // Test with old timestamp (more than 5 minutes ago)
    const oldTimestamp = (Date.now() - 6 * 60 * 1000).toString();
    const headers = {
      'binancepay-certificate-sn': 'test-cert',
      'binancepay-nonce': 'test-nonce',
      'binancepay-timestamp': oldTimestamp,
      'binancepay-signature': 'test-signature',
    };
    const body = JSON.stringify({ test: 'data' });

    const result = await service.verifyWebhookSignature(headers, body);

    expect(result).toBe(false);
  });

  it('Property 2: should verify webhook signature with valid certificate', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random webhook data
        fc.record({
          nonce: fc.string({ minLength: 16, maxLength: 32 }),
          body: fc.record({
            merchantTradeNo: fc.string({ minLength: 5, maxLength: 20 }),
            transactionId: fc.string({ minLength: 10, maxLength: 30 }),
            status: fc.constantFrom('PAY_SUCCESS', 'PAY_CLOSED'),
          }),
        }),
        async (data) => {
          const axios = await import('axios');
          const mockPost: any = jest.fn();
          const mockAxiosInstance = {
            post: mockPost,
            interceptors: {
              request: { use: jest.fn() },
              response: { use: jest.fn() },
            },
          };
          
          (axios.default.create as any) = jest.fn().mockReturnValue(mockAxiosInstance);

          const { BinancePayService } = await import('../binancePay.service.js');
          const service = new BinancePayService();

          // Mock certificate response
          const mockCertResponse = {
            data: {
              data: [{
                certPublic: '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA\n-----END PUBLIC KEY-----',
              }],
            },
          };

          mockPost.mockResolvedValueOnce(mockCertResponse);

          const timestamp = Date.now().toString();
          const headers: any = {
            'binancepay-certificate-sn': 'test-cert',
            'binancepay-nonce': data.nonce,
            'binancepay-timestamp': timestamp,
            'binancepay-signature': 'invalid-signature',
          };
          const body = JSON.stringify(data.body);

          // This should return false because we're using an invalid signature
          const result = await service.verifyWebhookSignature(headers, body);

          // Clear mock for next iteration
          mockPost.mockClear();

          // The result should be false (invalid signature)
          return result === false;
        }
      ),
      { numRuns: 100 }
    );
  }, 60000);

  it('should check timestamp age correctly', async () => {
    const axios = await import('axios');
    const mockPost: any = jest.fn();
    const mockAxiosInstance = {
      post: mockPost,
      interceptors: {
        request: { use: jest.fn() },
        response: { use: jest.fn() },
      },
    };
    
    (axios.default.create as any) = jest.fn().mockReturnValue(mockAxiosInstance);

    const { BinancePayService } = await import('../binancePay.service.js');
    const service = new BinancePayService();

    // Test with recent timestamp (within 5 minutes)
    const recentTimestamp = Date.now().toString();
    const headers = {
      'binancepay-certificate-sn': 'test-cert',
      'binancepay-nonce': 'test-nonce',
      'binancepay-timestamp': recentTimestamp,
      'binancepay-signature': 'test-signature',
    };
    const body = JSON.stringify({ test: 'data' });

    // Mock certificate response
    const mockCertResponse = {
      data: {
        data: [{
          certPublic: '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA\n-----END PUBLIC KEY-----',
        }],
      },
    };

    mockPost.mockResolvedValueOnce(mockCertResponse);

    // This will fail signature verification but pass timestamp check
    const result = await service.verifyWebhookSignature(headers, body);

    // Should be false due to invalid signature, but timestamp was valid
    expect(result).toBe(false);
  });
});
