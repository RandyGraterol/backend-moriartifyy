# Design Document: Binance Pay Payment System with Premium Content Management

## Overview

This design document outlines the implementation of a Binance Pay exclusive payment system integrated with premium content management for a video streaming platform. The system replaces all existing payment methods with Binance Pay, implements automatic payment verification through webhooks, enforces download restrictions based on subscription status, and provides admin tools for managing premium content at the chapter level.

The implementation follows a layered architecture with clear separation between payment processing, content access control, and user interface components. Security is paramount, with signature verification for webhooks, authentication checks for all protected endpoints, and proper authorization for admin operations.

## Architecture

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend (React)                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Payment UI   │  │ Admin Panel  │  │ Content View │      │
│  │ (Binance)    │  │ (Chapters)   │  │ (Downloads)  │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ HTTPS/REST API
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Backend (Node.js/Express)                 │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              API Routes & Controllers                 │   │
│  │  • Payment Controller  • Chapter Controller          │   │
│  │  • Download Controller • Webhook Controller          │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                   Middleware Layer                    │   │
│  │  • Auth Middleware  • Plan Access Middleware         │   │
│  │  • Admin Middleware • Signature Verification         │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                   Service Layer                       │   │
│  │  • Binance Pay Service  • Plan Access Service        │   │
│  │  • Download Service     • Webhook Service            │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                   Data Models (Sequelize)             │   │
│  │  • Suscripcion  • Capitulo  • Descarga               │   │
│  │  • Favorito     • Visualizacion                      │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ SQL
                            ▼
                    ┌───────────────┐
                    │    SQLite     │
                    │   Database    │
                    └───────────────┘
                            ▲
                            │ Webhook Notifications
                            │
                    ┌───────────────┐
                    │  Binance Pay  │
                    │      API      │
                    └───────────────┘
```

### Data Flow

**Payment Creation Flow:**
1. User selects plan → Frontend sends payment request
2. Backend creates Binance Pay order via API
3. Backend stores order details (binance_order_id, binance_payment_url)
4. Frontend displays payment URL/QR code
5. User completes payment on Binance platform

**Webhook Verification Flow:**
1. Binance sends webhook notification to backend
2. Backend verifies signature using RSA public key
3. Backend validates payment status and order ID
4. Backend updates subscription (estado_pago, binance_transaction_id)
5. Backend activates subscription if payment successful

**Content Access Flow:**
1. User requests content → Middleware checks authentication
2. Middleware queries PlanAccessService for user's plan
3. For downloads: Check if user is premium and within limits
4. For premium chapters: Check if user has paid subscription
5. Grant or deny access based on checks

## Components and Interfaces

### 1. Binance Pay Service

**Purpose:** Handles all interactions with the Binance Pay API

**Interface:**
```typescript
interface BinancePayService {
  // Create a new payment order
  createOrder(params: CreateOrderParams): Promise<BinanceOrderResponse>;
  
  // Query order status
  queryOrder(orderId: string): Promise<OrderStatusResponse>;
  
  // Verify webhook signature
  verifyWebhookSignature(headers: WebhookHeaders, body: string): boolean;
  
  // Get public certificate for signature verification
  getCertificate(): Promise<string>;
}

interface CreateOrderParams {
  merchantTradeNo: string;  // Our internal subscription ID
  totalFee: number;          // Amount in USD
  currency: string;          // 'USDT' or other supported crypto
  productType: string;       // 'subscription'
  productName: string;       // Plan name
  productDetail: string;     // Plan description
}

interface BinanceOrderResponse {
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

interface OrderStatusResponse {
  status: string;
  code: string;
  data: {
    merchantTradeNo: string;
    transactionId: string;
    transactionTime: number;
    status: 'PENDING' | 'PAID' | 'CANCELED' | 'ERROR' | 'REFUNDING' | 'REFUNDED' | 'EXPIRED';
  };
}

interface WebhookHeaders {
  'binancepay-certificate-sn': string;
  'binancepay-nonce': string;
  'binancepay-timestamp': string;
  'binancepay-signature': string;
}
```

**Implementation Details:**
- Use axios for HTTP requests to Binance API
- Store API keys in environment variables (BINANCE_API_KEY, BINANCE_SECRET_KEY)
- Implement retry logic for API calls (3 attempts with exponential backoff)
- Cache public certificate for 24 hours to reduce API calls
- Log all API interactions for debugging and audit

### 2. Webhook Controller

**Purpose:** Receives and processes payment notifications from Binance

**Interface:**
```typescript
interface WebhookController {
  // Handle incoming webhook from Binance
  handleBinanceWebhook(req: Request, res: Response): Promise<void>;
}

interface WebhookPayload {
  bizType: string;
  bizId: string;
  bizStatus: 'PAY_SUCCESS' | 'PAY_CLOSED';
  data: {
    merchantTradeNo: string;
    transactionId: string;
    transactionTime: number;
    totalFee: string;
    currency: string;
    openUserId: string;
    productType: string;
    productName: string;
  };
}
```

**Implementation Details:**
- Endpoint: POST /api/webhooks/binance-pay
- Verify signature before processing (return 401 if invalid)
- Use idempotency: check if transaction already processed
- Update subscription in database transaction (atomic operation)
- Return 200 OK immediately to Binance (process async if needed)
- Log all webhook events for audit trail

### 3. Payment Controller

**Purpose:** Manages payment creation and status queries

**Interface:**
```typescript
interface PaymentController {
  // Create new payment for subscription
  createPayment(req: AuthRequest, res: Response): Promise<void>;
  
  // Query payment status
  getPaymentStatus(req: AuthRequest, res: Response): Promise<void>;
  
  // Admin: Manually verify payment with Binance
  verifyPaymentWithBinance(req: AuthRequest, res: Response): Promise<void>;
}

interface CreatePaymentRequest {
  plan_id: number;
  currency?: string;  // Default: 'USDT'
}

interface CreatePaymentResponse {
  subscription_id: number;
  binance_order_id: string;
  payment_url: string;
  qr_code_url: string;
  expires_at: string;
}
```

**Implementation Details:**
- Endpoint: POST /api/payments/create
- Require authentication (JWT token)
- Validate plan exists and is active
- Create subscription record with estado_pago='pendiente'
- Call BinancePayService.createOrder()
- Store binance_order_id and binance_payment_url
- Return payment details to frontend

### 4. Download Middleware

**Purpose:** Enforces download restrictions based on subscription status

**Interface:**
```typescript
interface DownloadMiddleware {
  // Check if user can download content
  checkDownloadPermission(req: AuthRequest, res: Response, next: NextFunction): Promise<void>;
}
```

**Implementation Details:**
- Apply to all download endpoints: /api/downloads/:type/:id
- Extract user ID from JWT token
- Call PlanAccessService.getUserPlanAccess()
- Check if plan.es_plan_pago === true (premium user)
- If not premium: return 403 with upgrade message
- If premium: check download limits via PlanAccessService.canDownload()
- If within limits: proceed to next middleware
- If exceeded: return 429 with limit information

### 5. Chapter Premium Management

**Purpose:** Admin interface for toggling chapter premium status

**Interface:**
```typescript
interface ChapterController {
  // Toggle chapter premium status
  toggleChapterPremium(req: AuthRequest, res: Response): Promise<void>;
  
  // Batch update multiple chapters
  batchUpdatePremiumStatus(req: AuthRequest, res: Response): Promise<void>;
}

interface TogglePremiumRequest {
  chapter_id: number;
  es_premium: boolean;
}

interface BatchUpdateRequest {
  chapter_ids: number[];
  es_premium: boolean;
}
```

**Implementation Details:**
- Endpoint: PATCH /api/admin/chapters/:id/premium
- Require admin authentication
- Update Capitulo.es_premium field
- Return updated chapter data
- Log admin action for audit

### 6. Content Access Middleware

**Purpose:** Enforces premium content restrictions

**Interface:**
```typescript
interface ContentAccessMiddleware {
  // Check if user can access chapter
  checkChapterAccess(req: AuthRequest, res: Response, next: NextFunction): Promise<void>;
}
```

**Implementation Details:**
- Apply to chapter video endpoints: /api/chapters/:id/video
- Extract chapter ID and user ID
- Query chapter.es_premium status
- If es_premium === false: allow access
- If es_premium === true: check user subscription
- Call PlanAccessService.canAccessPremium()
- If premium user: allow access
- If free user: return 403 with upgrade prompt

## Data Models

### Updated Suscripcion Model

```typescript
interface SuscripcionAttributes {
  id?: number;
  titulo: string;
  status?: boolean;
  usuario_id: number;
  plan_id?: number;
  fecha_inicio?: Date;
  fecha_fin?: Date;
  
  // Payment fields
  metodo_pago?: 'binance';  // Restricted to only 'binance'
  comprobante?: string;
  monto?: number;
  referencia_pago?: string;
  estado_pago?: 'pendiente' | 'aprobado' | 'rechazado';
  notas_admin?: string;
  fecha_pago?: Date;
  
  // NEW: Binance-specific fields
  binance_order_id?: string;        // Binance prepayId
  binance_transaction_id?: string;  // Binance transactionId
  binance_payment_url?: string;     // Checkout URL for user
  
  createdAt?: Date;
  updatedAt?: Date;
}
```

**Migration Required:**
- Add column: binance_order_id VARCHAR(100)
- Add column: binance_transaction_id VARCHAR(100)
- Add column: binance_payment_url VARCHAR(500)
- Update validation: metodo_pago ENUM('binance')

### Capitulo Model (No Changes)

The existing `es_premium` field is already present and will be used as-is.

### Descarga Model (No Changes)

The existing model already tracks downloads with monthly limits.

### Favorito Model (No Changes)

The existing model with unique constraint is sufficient.

### Visualizacion Model (No Changes)

The existing model tracks viewing activity correctly.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property Reflection

After analyzing all acceptance criteria, I identified the following redundancies:
- Properties 4.1 and 5.4 both test free user access denial (downloads vs chapters) - can be combined into comprehensive access control property
- Properties 6.2 and 6.5 both test favorite removal - 6.5 (toggle) subsumes 6.2 (direct removal)
- Properties 9.1, 9.2, 9.3, 9.4 all test authentication/authorization - can be combined into comprehensive security property
- Properties 3.1, 3.3, 3.5 all test admin payment management - can be combined into comprehensive admin workflow property

### Payment Processing Properties

**Property 1: Payment Order Creation**
*For any* valid payment request with a plan ID and user authentication, creating a payment order should result in a subscription record with estado_pago='pendiente', a valid binance_order_id, and a binance_payment_url.
**Validates: Requirements 1.2, 1.3**

**Property 2: Webhook Signature Verification**
*For any* webhook notification received from Binance, the system should verify the RSA signature using the Binance public key before processing the payload, and reject invalid signatures with a 401 response.
**Validates: Requirements 1.5, 9.5, 10.5**

**Property 3: Payment Verification Round Trip**
*For any* successful payment webhook with status='PAY_SUCCESS', processing the webhook should update the subscription's binance_transaction_id, set estado_pago='aprobado', set status=true, and set appropriate fecha_inicio and fecha_fin dates.
**Validates: Requirements 1.6**

**Property 4: Payment Method Restriction**
*For any* attempt to create or update a subscription, if metodo_pago is not 'binance', the system should reject the operation with a validation error.
**Validates: Requirements 2.4**

### Access Control Properties

**Property 5: Free User Content Restrictions**
*For any* user without an active paid subscription (es_plan_pago=false), attempting to access download endpoints or premium chapters (es_premium=true) should result in a 403 Forbidden response with an upgrade prompt.
**Validates: Requirements 4.1, 5.4**

**Property 6: Premium User Universal Access**
*For any* user with an active paid subscription (es_plan_pago=true), accessing any chapter regardless of es_premium status should be allowed, subject only to visualization limits.
**Validates: Requirements 5.5**

**Property 7: Download Limit Enforcement**
*For any* premium user, if their monthly download count equals or exceeds their plan's max_descargas limit (when max_descargas > 0), attempting to download content should be blocked with a 429 response showing current and maximum counts.
**Validates: Requirements 4.2, 4.5**

**Property 8: Authentication and Authorization**
*For any* protected endpoint (downloads, premium chapters, admin operations), the system should verify the JWT authentication token and appropriate authorization level (premium subscription for content, admin role for management) before granting access.
**Validates: Requirements 9.1, 9.2, 9.3, 9.4**

### Content Management Properties

**Property 9: Chapter Premium Toggle Persistence**
*For any* chapter and any boolean value, when an admin toggles the es_premium field, the database should be updated and subsequent queries should reflect the new value.
**Validates: Requirements 5.2**

**Property 10: Premium Badge Display**
*For any* chapter where es_premium=true, the admin UI should display a crown icon or premium badge, and for es_premium=false, no badge should be displayed.
**Validates: Requirements 5.3**

### Favorites System Properties

**Property 11: Favorite Operations Idempotence**
*For any* user and content item, toggling favorite status twice should return to the original state - if initially favorited, toggle-toggle should remain favorited; if initially not favorited, toggle-toggle should remain not favorited.
**Validates: Requirements 6.5**

**Property 12: Favorite Uniqueness Constraint**
*For any* user and content item, attempting to create a duplicate Favorito record with the same usuario_id, contenido_id, and tipo_contenido should be rejected by the database unique constraint.
**Validates: Requirements 6.6**

**Property 13: Favorite Retrieval Completeness**
*For any* user, querying their favorites list should return exactly the set of content items for which a Favorito record exists with their usuario_id.
**Validates: Requirements 6.3, 6.4**

### Consumption Tracking Properties

**Property 14: Visualization Tracking**
*For any* user watching content, a Visualizacion record should be created with the current timestamp, and the record should include usuario_id, contenido_id, tipo_contenido, and fecha_visualizacion.
**Validates: Requirements 7.1**

**Property 15: Monthly Visualization Counting**
*For any* user and any point in time, counting their monthly visualizations should include only Visualizacion records where fecha_visualizacion falls within the current calendar month.
**Validates: Requirements 7.2**

**Property 16: Visualization Limit Enforcement**
*For any* user whose monthly visualization count equals or exceeds their plan's max_visualizaciones limit (when max_visualizaciones > 0), attempting to watch content should be blocked with an error message showing current and maximum counts.
**Validates: Requirements 7.3**

**Property 17: Completion Tracking Accuracy**
*For any* viewing session, if duracion_vista is greater than or equal to 90% of the content's total duration, the completada field should be set to true; otherwise it should remain false.
**Validates: Requirements 7.5**

**Property 18: Statistics Accuracy**
*For any* user, the visualization count displayed in admin statistics should equal the actual count of Visualizacion records for that user in the database.
**Validates: Requirements 7.4**

### Admin Management Properties

**Property 19: Admin Payment Workflow**
*For any* payment record, when an admin views the payment list, the response should include binance_order_id and binance_transaction_id fields, and when an admin verifies with Binance or approves a payment, the existing approval workflow should function with Binance data preserved.
**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

### Error Handling Properties

**Property 20: Error Message Specificity**
*For any* error condition (payment failure, download blocked, limit reached, API failure), the system should display an appropriate error message that includes relevant context (failure reason, current/max limits, upgrade options) and log the error for debugging.
**Validates: Requirements 10.1, 10.2, 10.3, 10.4**



## Error Handling

### Error Categories

**1. Payment Processing Errors**
- Binance API unavailable (503 Service Unavailable)
- Invalid payment parameters (400 Bad Request)
- Order creation failure (500 Internal Server Error)
- Webhook signature verification failure (401 Unauthorized)
- Payment timeout/expiration (410 Gone)

**Error Response Format:**
```json
{
  "error": "PAYMENT_CREATION_FAILED",
  "message": "No se pudo crear la orden de pago. Por favor, intenta nuevamente.",
  "details": {
    "code": "BINANCE_API_ERROR",
    "retryable": true
  }
}
```

**2. Access Control Errors**
- Unauthorized access (401 Unauthorized)
- Insufficient permissions (403 Forbidden)
- Download limit exceeded (429 Too Many Requests)
- Visualization limit exceeded (429 Too Many Requests)
- Premium content access denied (403 Forbidden)

**Error Response Format:**
```json
{
  "error": "ACCESS_DENIED",
  "message": "Necesitas una suscripción premium para descargar contenido.",
  "details": {
    "reason": "FREE_USER_DOWNLOAD_BLOCKED",
    "upgrade_url": "/planes",
    "current_plan": "Gratis"
  }
}
```

**3. Data Validation Errors**
- Invalid payment method (400 Bad Request)
- Missing required fields (400 Bad Request)
- Invalid chapter ID (404 Not Found)
- Duplicate favorite (409 Conflict)

**Error Response Format:**
```json
{
  "error": "VALIDATION_ERROR",
  "message": "Método de pago inválido",
  "details": {
    "field": "metodo_pago",
    "value": "paypal",
    "allowed_values": ["binance"]
  }
}
```

### Error Handling Strategy

**Backend:**
- Use try-catch blocks around all async operations
- Log all errors with context (user ID, action, timestamp)
- Return appropriate HTTP status codes
- Include actionable error messages in Spanish
- Implement retry logic for transient failures (3 attempts with exponential backoff)
- Use database transactions for multi-step operations

**Frontend:**
- Display user-friendly error messages using toast notifications
- Show upgrade prompts for access-denied errors
- Provide retry buttons for transient failures
- Log errors to console for debugging
- Implement error boundaries for React components
- Show loading states during async operations

**Webhook Error Handling:**
- Return 200 OK immediately to Binance (even if processing fails)
- Process webhook asynchronously if needed
- Implement idempotency checks (don't process same transaction twice)
- Log all webhook events for audit trail
- Alert admins for repeated webhook failures

## Testing Strategy

### Dual Testing Approach

This feature requires both unit tests and property-based tests to ensure comprehensive coverage:

**Unit Tests:** Verify specific examples, edge cases, and error conditions
- Test specific payment scenarios (successful payment, failed payment, expired payment)
- Test specific access control cases (free user, premium user, admin)
- Test UI component rendering with different states
- Test error handling for specific error codes
- Test database migrations with sample data

**Property-Based Tests:** Verify universal properties across all inputs
- Test payment processing with randomly generated orders
- Test access control with randomly generated users and content
- Test favorites operations with random add/remove sequences
- Test visualization counting with random date ranges
- Test download limits with random usage patterns

### Testing Tools

**Backend (Node.js/TypeScript):**
- **Unit Testing:** Jest
- **Property-Based Testing:** fast-check
- **API Testing:** Supertest
- **Database Testing:** SQLite in-memory database
- **Mocking:** Jest mocks for Binance API calls

**Frontend (React/TypeScript):**
- **Unit Testing:** Vitest
- **Component Testing:** React Testing Library
- **Property-Based Testing:** fast-check
- **E2E Testing:** Playwright (optional)

### Property Test Configuration

Each property-based test must:
- Run minimum 100 iterations (due to randomization)
- Include a comment tag referencing the design property
- Tag format: `// Feature: binance-pay-premium-content, Property N: [property title]`
- Use appropriate generators for test data (users, plans, content, dates)

### Test Coverage Requirements

**Backend:**
- Controllers: 80% coverage minimum
- Services: 90% coverage minimum
- Middleware: 95% coverage minimum
- Models: 100% coverage (schema validation)

**Frontend:**
- Components: 70% coverage minimum
- Hooks: 80% coverage minimum
- Services: 85% coverage minimum

### Integration Testing

**Payment Flow Integration:**
1. Create payment order → Verify database record
2. Simulate webhook → Verify subscription activation
3. Query payment status → Verify Binance API call
4. Admin approval → Verify workflow completion

**Access Control Integration:**
1. Free user attempts download → Verify 403 response
2. Premium user downloads → Verify limit tracking
3. User watches premium chapter → Verify access granted
4. User exceeds visualization limit → Verify blocking

**Favorites Integration:**
1. Add favorite → Verify database record
2. Remove favorite → Verify deletion
3. Toggle favorite → Verify state change
4. List favorites → Verify completeness

### Manual Testing Checklist

**Payment System:**
- [ ] Create payment with valid plan
- [ ] View payment URL and QR code
- [ ] Simulate successful webhook
- [ ] Simulate failed webhook
- [ ] Verify payment status with Binance
- [ ] Admin approve payment manually
- [ ] Admin reject payment with notes

**Download Restrictions:**
- [ ] Free user sees no download buttons
- [ ] Free user gets 403 on direct download URL
- [ ] Premium user can download within limits
- [ ] Premium user blocked after exceeding limit
- [ ] Download count resets monthly

**Chapter Premium Management:**
- [ ] Admin toggles chapter to premium
- [ ] Premium badge displays correctly
- [ ] Free user blocked from premium chapter
- [ ] Premium user accesses premium chapter
- [ ] Admin toggles chapter back to free

**Favorites System:**
- [ ] Add movie to favorites
- [ ] Add series to favorites
- [ ] Remove from favorites
- [ ] Toggle favorite status
- [ ] View favorites list
- [ ] Verify no duplicates

**Consumption Tracking:**
- [ ] Watch content creates visualization record
- [ ] Monthly count is accurate
- [ ] Visualization limit blocks access
- [ ] Completion tracking works (>90%)
- [ ] Admin statistics are accurate

### Security Testing

**Authentication:**
- [ ] Verify JWT token validation on all protected endpoints
- [ ] Test expired token rejection
- [ ] Test invalid token rejection
- [ ] Test missing token rejection

**Authorization:**
- [ ] Verify free users cannot access premium content
- [ ] Verify non-admins cannot toggle chapter premium status
- [ ] Verify users can only access their own data

**Webhook Security:**
- [ ] Verify signature validation with valid signature
- [ ] Verify rejection of invalid signature
- [ ] Verify rejection of expired timestamp
- [ ] Verify idempotency (duplicate webhook handling)

### Performance Testing

**Load Testing:**
- Test webhook endpoint with 100 concurrent requests
- Test payment creation with 50 concurrent users
- Test download endpoint with 20 concurrent requests
- Verify response times under load (<500ms for API calls)

**Database Performance:**
- Test visualization counting query performance (should be <100ms)
- Test favorites retrieval with large datasets (1000+ favorites)
- Test subscription queries with indexes

## Implementation Notes

### Environment Variables

Required environment variables for Binance Pay integration:

```bash
# Binance Pay API Configuration
BINANCE_API_KEY=your_api_key_here
BINANCE_SECRET_KEY=your_secret_key_here
BINANCE_API_URL=https://bpay.binanceapi.com
BINANCE_MERCHANT_ID=your_merchant_id_here

# Webhook Configuration
BINANCE_WEBHOOK_URL=https://yourdomain.com/api/webhooks/binance-pay
BINANCE_PUBLIC_KEY_CACHE_TTL=86400  # 24 hours in seconds

# Payment Configuration
PAYMENT_CURRENCY=USDT
PAYMENT_TIMEOUT_MINUTES=30
```

### Database Migration Script

```sql
-- Add Binance-specific fields to suscripciones table
ALTER TABLE suscripciones 
ADD COLUMN binance_order_id VARCHAR(100),
ADD COLUMN binance_transaction_id VARCHAR(100),
ADD COLUMN binance_payment_url VARCHAR(500);

-- Update metodo_pago validation (if using CHECK constraint)
-- Note: Sequelize handles this via model validation

-- Add indexes for performance
CREATE INDEX idx_suscripciones_binance_order_id ON suscripciones(binance_order_id);
CREATE INDEX idx_suscripciones_binance_transaction_id ON suscripciones(binance_transaction_id);
```

### API Rate Limiting

Implement rate limiting for public endpoints:
- Payment creation: 10 requests per minute per user
- Webhook endpoint: 100 requests per minute (global)
- Download endpoints: 20 requests per minute per user
- Admin endpoints: 60 requests per minute per admin

### Logging Strategy

**Log Levels:**
- **ERROR:** Payment failures, API errors, webhook signature failures
- **WARN:** Rate limit exceeded, download limit reached, access denied
- **INFO:** Payment created, webhook received, subscription activated
- **DEBUG:** API calls, database queries, middleware checks

**Log Format:**
```json
{
  "timestamp": "2024-01-15T10:30:00Z",
  "level": "INFO",
  "message": "Payment order created",
  "context": {
    "user_id": 123,
    "subscription_id": 456,
    "binance_order_id": "29383937493038367292",
    "plan_id": 2,
    "amount": 9.99
  }
}
```

### Monitoring and Alerts

**Metrics to Monitor:**
- Payment success rate (should be >95%)
- Webhook processing time (should be <200ms)
- API response times (should be <500ms)
- Error rates by endpoint
- Download success rate
- Active subscriptions count

**Alerts to Configure:**
- Payment success rate drops below 90%
- Webhook signature verification failures >5 per hour
- API error rate >5% for 5 minutes
- Database connection failures
- Binance API unavailable

## Security Considerations

### Payment Security

1. **API Key Protection:**
   - Store API keys in environment variables (never in code)
   - Use different keys for development and production
   - Rotate keys periodically (every 90 days)
   - Restrict API key permissions to minimum required

2. **Webhook Security:**
   - Always verify RSA signature before processing
   - Validate timestamp to prevent replay attacks (reject if >5 minutes old)
   - Implement idempotency to prevent duplicate processing
   - Use HTTPS only for webhook endpoint
   - Log all webhook attempts (valid and invalid)

3. **Payment Data:**
   - Never store credit card or crypto wallet information
   - Store only Binance order IDs and transaction IDs
   - Encrypt sensitive data at rest (if required by regulations)
   - Implement audit logging for all payment operations

### Access Control Security

1. **Authentication:**
   - Use JWT tokens with short expiration (1 hour)
   - Implement refresh token mechanism
   - Validate token signature on every request
   - Revoke tokens on logout

2. **Authorization:**
   - Check subscription status on every content access
   - Verify admin role for management operations
   - Implement rate limiting to prevent abuse
   - Log all access denied events

3. **Content Protection:**
   - Use signed URLs for video downloads (time-limited)
   - Implement watermarking for premium content (optional)
   - Track download attempts for abuse detection
   - Block users with suspicious activity patterns

### Data Privacy

1. **User Data:**
   - Comply with GDPR/CCPA requirements
   - Allow users to export their data
   - Allow users to delete their account
   - Anonymize data in logs

2. **Payment Data:**
   - Store minimum required payment information
   - Implement data retention policies (delete old payment records)
   - Provide payment history to users
   - Secure admin access to payment data

## Deployment Considerations

### Pre-Deployment Checklist

- [ ] Environment variables configured
- [ ] Database migration tested
- [ ] Binance API credentials verified
- [ ] Webhook endpoint accessible from internet
- [ ] SSL certificate valid
- [ ] Rate limiting configured
- [ ] Logging configured
- [ ] Monitoring alerts configured
- [ ] Backup strategy in place

### Rollback Plan

If issues occur after deployment:

1. **Immediate Actions:**
   - Disable webhook endpoint (return 503)
   - Disable payment creation (maintenance mode)
   - Switch to manual payment approval

2. **Database Rollback:**
   - Revert migration (remove Binance fields)
   - Restore from backup if data corruption

3. **Code Rollback:**
   - Deploy previous version
   - Re-enable old payment methods temporarily

### Post-Deployment Verification

- [ ] Create test payment and verify webhook
- [ ] Test free user download blocking
- [ ] Test premium user access
- [ ] Test admin chapter premium toggle
- [ ] Verify favorites functionality
- [ ] Verify consumption tracking
- [ ] Check error logging
- [ ] Monitor payment success rate for 24 hours

## Future Enhancements

### Phase 2 Features (Optional)

1. **Multiple Cryptocurrencies:**
   - Support BTC, ETH, BNB in addition to USDT
   - Allow users to choose payment currency
   - Display prices in multiple currencies

2. **Subscription Management:**
   - Auto-renewal for subscriptions
   - Subscription pause/resume
   - Upgrade/downgrade plans
   - Prorated billing

3. **Advanced Analytics:**
   - Payment conversion funnel
   - User engagement metrics
   - Content popularity by subscription tier
   - Revenue forecasting

4. **Enhanced Content Protection:**
   - DRM integration
   - Dynamic watermarking
   - Geo-blocking
   - Device fingerprinting

5. **Referral Program:**
   - Referral codes for discounts
   - Affiliate tracking
   - Commission payouts via Binance Pay

## Conclusion

This design provides a comprehensive solution for integrating Binance Pay as the exclusive payment method while enhancing premium content management. The architecture emphasizes security, reliability, and user experience, with clear separation of concerns and robust error handling.

Key design decisions:
- **Single payment method:** Simplifies user experience and reduces maintenance
- **Webhook-based verification:** Enables automatic payment confirmation
- **Granular access control:** Chapter-level premium management provides flexibility
- **Comprehensive testing:** Property-based tests ensure correctness across all scenarios
- **Security-first approach:** Signature verification, authentication, and authorization at every layer

The implementation follows best practices for Node.js/Express backends and React frontends, with TypeScript providing type safety throughout the stack.
