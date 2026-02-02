/**
 * Binance Pay Service
 * 
 * Handles all interactions with the Binance Pay API including:
 * - Creating payment orders
 * - Querying order status
 * - Verifying webhook signatures
 * - Certificate management
 */

import axios, { AxiosInstance, AxiosError } from 'axios';
import crypto from 'crypto';

/**
 * Binance Pay API Configuration
 */
interface BinancePayConfig {
  apiKey: string;
  secretKey: string;
  apiUrl: string;
  merchantId: string;
}

/**
 * Parameters for creating a payment order
 */
export interface CreateOrderParams {
  merchantTradeNo: string;  // Our internal subscription ID
  totalFee: number;          // Amount in USD
  currency: string;          // 'USDT' or other supported crypto
  productType: string;       // 'subscription'
  productName: string;       // Plan name
  productDetail: string;     // Plan description
}

/**
 * Response from Binance Pay order creation
 */
export interface BinanceOrderResponse {
  status: string;
  code: string;
  data: {
    prepayId: string;
    qrcodeLink: string;
    qrContent: string;
    checkoutUrl: string;
    universalUrl: string;
  };
}

/**
 * Response from Binance Pay order query
 */
export interface OrderStatusResponse {
  status: string;
  code: string;
  data: {
    merchantTradeNo: string;
    transactionId: string;
    transactionTime: number;
    status: 'PENDING' | 'PAID' | 'CANCELED' | 'ERROR' | 'REFUNDING' | 'REFUNDED' | 'EXPIRED';
    totalFee: string;
    currency: string;
  };
}

/**
 * Webhook headers from Binance Pay
 */
export interface WebhookHeaders {
  'binancepay-certificate-sn': string;
  'binancepay-nonce': string;
  'binancepay-timestamp': string;
  'binancepay-signature': string;
}

/**
 * Binance Pay Service Class
 */
export class BinancePayService {
  private config: BinancePayConfig;
  private axiosInstance: AxiosInstance;
  private certificateCache: { publicKey: string; timestamp: number } | null = null;
  private readonly CERTIFICATE_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

  constructor() {
    // Load configuration from environment variables
    this.config = {
      apiKey: process.env.BINANCE_API_KEY || '',
      secretKey: process.env.BINANCE_SECRET_KEY || '',
      apiUrl: process.env.BINANCE_API_URL || 'https://bpay.binanceapi.com',
      merchantId: process.env.BINANCE_MERCHANT_ID || '',
    };

    // Validate configuration
    if (!this.config.apiKey || !this.config.secretKey) {
      console.warn('[BinancePayService] API credentials not configured. Set BINANCE_API_KEY and BINANCE_SECRET_KEY environment variables.');
    }

    // Create axios instance with base configuration
    this.axiosInstance = axios.create({
      baseURL: this.config.apiUrl,
      timeout: 30000, // 30 seconds
      headers: {
        'Content-Type': 'application/json',
        'BinancePay-Certificate-SN': this.config.apiKey,
      },
    });

    // Add request interceptor for signing
    this.axiosInstance.interceptors.request.use(
      (config) => {
        const timestamp = Date.now().toString();
        const nonce = this.generateNonce();
        const payload = timestamp + '\n' + nonce + '\n' + (config.data ? JSON.stringify(config.data) : '') + '\n';
        const signature = this.signPayload(payload);

        config.headers['BinancePay-Timestamp'] = timestamp;
        config.headers['BinancePay-Nonce'] = nonce;
        config.headers['BinancePay-Signature'] = signature;

        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Add response interceptor for error handling
    this.axiosInstance.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        console.error('[BinancePayService] API Error:', {
          status: error.response?.status,
          data: error.response?.data,
          message: error.message,
        });
        return Promise.reject(error);
      }
    );
  }

  /**
   * Generate a random nonce for request signing
   */
  private generateNonce(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Sign a payload using HMAC-SHA512
   */
  private signPayload(payload: string): string {
    return crypto
      .createHmac('sha512', this.config.secretKey)
      .update(payload)
      .digest('hex')
      .toUpperCase();
  }

  /**
   * Retry logic with exponential backoff
   */
  private async retryWithBackoff<T>(
    operation: () => Promise<T>,
    maxAttempts: number = 3,
    baseDelay: number = 1000
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error: any) {
        lastError = error;
        
        // Don't retry on client errors (4xx)
        if (error.response?.status >= 400 && error.response?.status < 500) {
          throw error;
        }

        if (attempt < maxAttempts) {
          const delay = baseDelay * Math.pow(2, attempt - 1);
          console.log(`[BinancePayService] Retry attempt ${attempt}/${maxAttempts} after ${delay}ms`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError;
  }

  /**
   * Create a new payment order
   * 
   * @param params Order creation parameters
   * @returns Order response with payment URL and QR code
   */
  async createOrder(params: CreateOrderParams): Promise<BinanceOrderResponse> {
    console.log('[BinancePayService] Creating order:', params.merchantTradeNo);

    const requestBody = {
      env: {
        terminalType: 'WEB',
      },
      merchantTradeNo: params.merchantTradeNo,
      orderAmount: params.totalFee,
      currency: params.currency,
      goods: {
        goodsType: '02', // Virtual goods
        goodsCategory: 'Z000', // Other
        referenceGoodsId: params.merchantTradeNo,
        goodsName: params.productName,
        goodsDetail: params.productDetail,
      },
    };

    try {
      const response = await this.retryWithBackoff(async () => {
        return await this.axiosInstance.post<BinanceOrderResponse>(
          '/binancepay/openapi/v2/order',
          requestBody
        );
      });

      console.log('[BinancePayService] Order created successfully:', response.data.data?.prepayId);
      return response.data;
    } catch (error: any) {
      console.error('[BinancePayService] Failed to create order:', error.message);
      throw new Error(`Failed to create Binance Pay order: ${error.message}`);
    }
  }

  /**
   * Query order status
   * 
   * @param orderId Binance order ID (prepayId) or merchant trade number
   * @returns Order status response
   */
  async queryOrder(orderId: string): Promise<OrderStatusResponse> {
    console.log('[BinancePayService] Querying order:', orderId);

    const requestBody = {
      prepayId: orderId,
    };

    try {
      const response = await this.retryWithBackoff(async () => {
        return await this.axiosInstance.post<OrderStatusResponse>(
          '/binancepay/openapi/v2/order/query',
          requestBody
        );
      });

      console.log('[BinancePayService] Order status:', response.data.data?.status);
      return response.data;
    } catch (error: any) {
      console.error('[BinancePayService] Failed to query order:', error.message);
      throw new Error(`Failed to query Binance Pay order: ${error.message}`);
    }
  }

  /**
   * Get Binance Pay public certificate for signature verification
   * Caches the certificate for 24 hours
   * 
   * @returns Public key for signature verification
   */
  async getCertificate(): Promise<string> {
    // Check cache
    if (this.certificateCache) {
      const age = Date.now() - this.certificateCache.timestamp;
      if (age < this.CERTIFICATE_CACHE_TTL) {
        console.log('[BinancePayService] Using cached certificate');
        return this.certificateCache.publicKey;
      }
    }

    console.log('[BinancePayService] Fetching new certificate');

    try {
      const response = await this.retryWithBackoff(async () => {
        return await this.axiosInstance.post('/binancepay/openapi/certificates', {
          certificateSn: this.config.apiKey,
        });
      });

      const publicKey = response.data.data[0]?.certPublic;
      
      if (!publicKey) {
        throw new Error('No public key in certificate response');
      }

      // Cache the certificate
      this.certificateCache = {
        publicKey,
        timestamp: Date.now(),
      };

      console.log('[BinancePayService] Certificate cached successfully');
      return publicKey;
    } catch (error: any) {
      console.error('[BinancePayService] Failed to get certificate:', error.message);
      throw new Error(`Failed to get Binance Pay certificate: ${error.message}`);
    }
  }

  /**
   * Verify webhook signature using RSA public key
   * 
   * @param headers Webhook headers
   * @param body Webhook body as string
   * @returns true if signature is valid, false otherwise
   */
  async verifyWebhookSignature(headers: WebhookHeaders, body: string): Promise<boolean> {
    try {
      console.log('[BinancePayService] Verifying webhook signature');

      const timestamp = headers['binancepay-timestamp'];
      const nonce = headers['binancepay-nonce'];
      const signature = headers['binancepay-signature'];

      // Check timestamp (reject if older than 5 minutes to prevent replay attacks)
      const timestampAge = Date.now() - parseInt(timestamp);
      if (timestampAge > 5 * 60 * 1000) {
        console.warn('[BinancePayService] Webhook timestamp too old:', timestampAge, 'ms');
        return false;
      }

      // Build payload string
      const payload = timestamp + '\n' + nonce + '\n' + body + '\n';

      // Get public certificate
      const publicKey = await this.getCertificate();

      // Verify signature using RSA
      const verifier = crypto.createVerify('RSA-SHA256');
      verifier.update(payload);
      verifier.end();

      const isValid = verifier.verify(
        {
          key: publicKey,
          padding: crypto.constants.RSA_PKCS1_PADDING,
        },
        signature,
        'base64'
      );

      console.log('[BinancePayService] Signature verification result:', isValid);
      return isValid;
    } catch (error: any) {
      console.error('[BinancePayService] Signature verification error:', error.message);
      return false;
    }
  }

  /**
   * Check if service is properly configured
   */
  isConfigured(): boolean {
    return !!(this.config.apiKey && this.config.secretKey && this.config.merchantId);
  }
}

// Export singleton instance
export const binancePayService = new BinancePayService();
