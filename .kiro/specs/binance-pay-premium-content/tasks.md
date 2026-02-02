# Implementation Plan: Binance Pay Payment System with Premium Content Management

## Overview

This implementation plan breaks down the Binance Pay integration and premium content management feature into discrete, incremental tasks. Each task builds on previous work, with testing integrated throughout to catch errors early. The plan follows a logical progression: database updates → backend services → API endpoints → frontend UI → verification and testing.

## Tasks

- [x] 1. Database Schema Updates and Migrations
  - Update Suscripcion model to add Binance-specific fields
  - Create migration script to add binance_order_id, binance_transaction_id, binance_payment_url columns
  - Update metodo_pago validation to restrict to 'binance' only
  - Add database indexes for performance (binance_order_id, binance_transaction_id)
  - Test migration on development database
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

- [x] 1.1 Write property test for payment method validation
  - **Property 4: Payment Method Restriction**
  - **Validates: Requirements 2.4**

- [x] 2. Binance Pay Service Implementation
  - [x] 2.1 Create BinancePayService class with API client setup
    - Implement axios client with base URL and authentication headers
    - Add environment variable configuration (BINANCE_API_KEY, BINANCE_SECRET_KEY)
    - Implement request signing logic for Binance API
    - Add retry logic with exponential backoff (3 attempts)
    - _Requirements: 1.2_

  - [x] 2.2 Implement createOrder method
    - Build order creation request payload
    - Call Binance Pay API /binancepay/openapi/v2/order endpoint
    - Parse and return order response (prepayId, qrcodeLink, checkoutUrl)
    - Handle API errors and map to application errors
    - _Requirements: 1.2_

  - [x] 2.3 Write property test for order creation
    - **Property 1: Payment Order Creation**
    - **Validates: Requirements 1.2, 1.3**

  - [x] 2.4 Implement queryOrder method
    - Build order query request payload
    - Call Binance Pay API /binancepay/openapi/v2/order/query endpoint
    - Parse and return order status response
    - Handle API errors
    - _Requirements: 3.2_

  - [x] 2.5 Implement getCertificate method
    - Call Binance Pay API /binancepay/openapi/certificates endpoint
    - Cache certificate for 24 hours
    - Return public key for signature verification
    - _Requirements: 1.5_

  - [x] 2.6 Implement verifyWebhookSignature method
    - Build payload string from webhook headers and body
    - Decode Base64 signature
    - Verify signature using RSA public key
    - Return boolean indicating validity
    - _Requirements: 1.5, 9.5_

  - [x] 2.7 Write property test for webhook signature verification
    - **Property 2: Webhook Signature Verification**
    - **Validates: Requirements 1.5, 9.5, 10.5**

- [x] 3. Checkpoint - Ensure Binance Pay service tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Payment Controller Implementation
  - [x] 4.1 Create PaymentController with createPayment endpoint
    - Validate request body (plan_id, currency)
    - Verify plan exists and is active
    - Create subscription record with estado_pago='pendiente'
    - Call BinancePayService.createOrder()
    - Update subscription with binance_order_id and binance_payment_url
    - Return payment details to client
    - _Requirements: 1.2, 1.3_

  - [x] 4.2 Create getPaymentStatus endpoint
    - Extract subscription ID from request
    - Verify user owns subscription
    - Query subscription from database
    - Return payment status and details
    - _Requirements: 3.2_

  - [x] 4.3 Create verifyPaymentWithBinance endpoint (admin only)
    - Verify user is admin
    - Extract subscription ID from request
    - Query subscription from database
    - Call BinancePayService.queryOrder()
    - Return Binance API status to admin
    - _Requirements: 3.2, 3.3, 3.4_

  - [x] 4.4 Write unit tests for payment controller endpoints
    - Test createPayment with valid plan
    - Test createPayment with invalid plan
    - Test getPaymentStatus for own subscription
    - Test getPaymentStatus for other user's subscription (should fail)
    - Test verifyPaymentWithBinance as admin
    - Test verifyPaymentWithBinance as non-admin (should fail)
    - _Requirements: 1.2, 1.3, 3.2, 3.3, 3.4_

- [x] 5. Webhook Controller Implementation
  - [x] 5.1 Create WebhookController with handleBinanceWebhook endpoint
    - Extract webhook headers and body
    - Call BinancePayService.verifyWebhookSignature()
    - Return 401 if signature invalid
    - Parse webhook payload
    - Check idempotency (transaction already processed)
    - Extract merchantTradeNo (subscription ID) and transactionId
    - Query subscription from database
    - Update subscription: binance_transaction_id, estado_pago='aprobado', status=true
    - Calculate and set fecha_inicio and fecha_fin based on plan duration
    - Return 200 OK to Binance
    - Log webhook event
    - _Requirements: 1.5, 1.6_

  - [x] 5.2 Write property test for webhook processing
    - **Property 3: Payment Verification Round Trip**
    - **Validates: Requirements 1.6**

  - [x] 5.3 Write unit tests for webhook error handling
    - Test webhook with invalid signature
    - Test webhook with missing fields
    - Test webhook for non-existent subscription
    - Test webhook idempotency (duplicate processing)
    - _Requirements: 1.5, 10.5_

- [x] 6. Checkpoint - Ensure payment and webhook tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Download Restrictions Implementation
  - [x] 7.1 Create DownloadMiddleware
    - Extract user ID from JWT token
    - Call PlanAccessService.getUserPlanAccess()
    - Check if plan.es_plan_pago === true
    - If false, return 403 with upgrade message
    - If true, call PlanAccessService.canDownload()
    - If download limit exceeded, return 429 with limit info
    - If allowed, call next()
    - _Requirements: 4.1, 4.2, 4.5_

  - [x] 7.2 Apply DownloadMiddleware to download endpoints
    - Add middleware to GET /api/downloads/pelicula/:id
    - Add middleware to GET /api/downloads/capitulo/:id
    - Ensure middleware runs after authentication
    - _Requirements: 4.1, 4.2_

  - [x] 7.3 Write property test for download restrictions
    - **Property 5: Free User Content Restrictions** (download part)
    - **Property 7: Download Limit Enforcement**
    - **Validates: Requirements 4.1, 4.2, 4.5**

  - [x] 7.4 Write unit tests for download middleware
    - Test free user blocked from download
    - Test premium user allowed to download
    - Test premium user blocked after exceeding limit
    - Test unauthenticated user blocked
    - _Requirements: 4.1, 4.2, 4.5_

- [x] 8. Chapter Premium Management Implementation
  - [x] 8.1 Create ChapterController.toggleChapterPremium endpoint
    - Verify user is admin
    - Extract chapter_id and es_premium from request body
    - Query chapter from database
    - Update chapter.es_premium field
    - Return updated chapter
    - Log admin action
    - _Requirements: 5.2_

  - [x] 8.2 Create ChapterController.batchUpdatePremiumStatus endpoint
    - Verify user is admin
    - Extract chapter_ids array and es_premium from request body
    - Update multiple chapters in database transaction
    - Return count of updated chapters
    - Log admin action
    - _Requirements: 5.2_

  - [x] 8.3 Write property test for chapter premium toggle
    - **Property 9: Chapter Premium Toggle Persistence**
    - **Validates: Requirements 5.2**

  - [x] 8.4 Create ContentAccessMiddleware
    - Extract chapter ID from request params
    - Query chapter from database
    - If chapter.es_premium === false, call next()
    - If chapter.es_premium === true, check user subscription
    - Call PlanAccessService.canAccessPremium()
    - If true, call next()
    - If false, return 403 with upgrade prompt
    - _Requirements: 5.4, 5.5_

  - [x] 8.5 Apply ContentAccessMiddleware to chapter endpoints
    - Add middleware to GET /api/chapters/:id/video
    - Add middleware to GET /api/chapters/:id/stream
    - Ensure middleware runs after authentication
    - _Requirements: 5.4, 5.5_

  - [x] 8.6 Write property test for content access control
    - **Property 5: Free User Content Restrictions** (chapter part)
    - **Property 6: Premium User Universal Access**
    - **Validates: Requirements 5.4, 5.5**

- [x] 9. Checkpoint - Ensure access control tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Favorites System Verification
  - [x] 10.1 Review existing FavoritosController endpoints
    - Verify addFavorito endpoint exists and works
    - Verify removeFavorito endpoint exists and works
    - Verify getFavoritos endpoint exists and works
    - Verify checkFavorito endpoint exists and works
    - Verify toggleFavorito endpoint exists and works
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [x] 10.2 Write property test for favorite operations
    - **Property 11: Favorite Operations Idempotence**
    - **Property 12: Favorite Uniqueness Constraint**
    - **Property 13: Favorite Retrieval Completeness**
    - **Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6**

  - [x] 10.3 Write unit tests for favorites edge cases
    - Test adding duplicate favorite (should fail)
    - Test removing non-existent favorite
    - Test listing favorites for user with no favorites
    - Test checking favorite status for non-favorited content
    - _Requirements: 6.6_

- [x] 11. Consumption Tracking Verification
  - [x] 11.1 Review existing visualization tracking
    - Verify Visualizacion records are created when users watch content
    - Verify PlanAccessService.getMonthlyVisualizationCount() works correctly
    - Verify PlanAccessService.canWatch() enforces limits
    - Verify PlanAccessService.registerVisualization() creates records
    - _Requirements: 7.1, 7.2, 7.3_

  - [x] 11.2 Write property test for visualization tracking
    - **Property 14: Visualization Tracking**
    - **Property 15: Monthly Visualization Counting**
    - **Property 16: Visualization Limit Enforcement**
    - **Property 17: Completion Tracking Accuracy**
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.5**

  - [x] 11.3 Review admin statistics endpoints
    - Verify admin can view user visualization statistics
    - Verify statistics show accurate counts
    - Test statistics endpoint with various date ranges
    - _Requirements: 7.4_

  - [x] 11.4 Write property test for statistics accuracy
    - **Property 18: Statistics Accuracy**
    - **Validates: Requirements 7.4**

- [x] 12. Checkpoint - Ensure favorites and tracking tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 13. Frontend Payment UI Implementation
  - [x] 13.1 Update PagosManager component to show only Binance Pay
    - Remove payment method selector (hardcode to 'binance')
    - Update getMetodoPagoLabel to only show 'Binance Pay'
    - Update payment form to remove method selection
    - _Requirements: 1.1, 8.1_

  - [x] 13.2 Add Binance-specific fields to payment display
    - Add binance_order_id column to payments table
    - Add binance_transaction_id column to payments table
    - Display Binance fields in payment detail modal
    - _Requirements: 3.1_

  - [x] 13.3 Add "Verify with Binance" button to admin panel
    - Add button to payment detail modal
    - Call verifyPaymentWithBinance API endpoint
    - Display Binance API status response
    - Show loading state during verification
    - _Requirements: 3.2, 3.3_

  - [x] 13.4 Create payment creation flow UI
    - Create PaymentForm component
    - Display plan details and price
    - Call createPayment API endpoint
    - Display payment URL and QR code
    - Show pending status with instructions
    - Handle payment errors with retry option
    - _Requirements: 8.2, 8.3, 8.5_

  - [x] 13.5 Create payment success/failure pages
    - Create PaymentSuccess component
    - Create PaymentFailure component
    - Implement redirect logic based on payment status
    - Display appropriate messages and next steps
    - _Requirements: 8.4, 8.5_

- [x] 14. Frontend Download Restrictions UI
  - [x] 14.1 Update content components to hide download buttons for free users
    - Check user plan status in ContentCard component
    - Conditionally render download button based on es_plan_pago
    - Show upgrade prompt when free user clicks disabled button
    - _Requirements: 4.3, 4.4_

  - [x] 14.2 Add download limit display
    - Show current download count and limit in user profile
    - Display warning when approaching limit
    - Show error message when limit exceeded
    - _Requirements: 4.5_

- [x] 15. Frontend Chapter Premium Management UI
  - [x] 15.1 Update CapitulosManager to add premium toggle
    - Add checkbox or toggle switch for es_premium field
    - Call toggleChapterPremium API endpoint on change
    - Show loading state during update
    - Handle errors with toast notifications
    - _Requirements: 5.1, 5.2_

  - [x] 15.2 Add premium badge display
    - Add Crown icon component
    - Display crown icon next to premium chapters in admin view
    - Style premium chapters differently (e.g., gold border)
    - Update chapter list to show premium status
    - _Requirements: 5.3_

  - [x] 15.3 Update user-facing chapter views
    - Show premium badge on chapter cards for users
    - Display upgrade prompt when free user clicks premium chapter
    - Allow premium users to access all chapters
    - _Requirements: 5.4, 5.5_

- [x] 16. Checkpoint - Ensure frontend components render correctly
  - Ensure all tests pass, ask the user if questions arise.

- [x] 17. Error Handling and User Feedback
  - [x] 17.1 Implement comprehensive error handling in backend
    - Add try-catch blocks to all async operations
    - Return appropriate HTTP status codes
    - Include actionable error messages in Spanish
    - Log all errors with context
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_

  - [x] 17.2 Write property test for error handling
    - **Property 20: Error Message Specificity**
    - **Validates: Requirements 10.1, 10.2, 10.3, 10.4**

  - [x] 17.3 Implement error display in frontend
    - Use toast notifications for errors
    - Display specific error messages from API
    - Show upgrade prompts for access-denied errors
    - Provide retry buttons for transient failures
    - _Requirements: 10.1, 10.2, 10.3_

- [x] 18. Security Implementation
  - [x] 18.1 Add authentication checks to all protected endpoints
    - Verify JWT token on download endpoints
    - Verify JWT token on premium chapter endpoints
    - Verify JWT token on payment endpoints
    - _Requirements: 9.1_

  - [x] 18.2 Add authorization checks
    - Verify premium subscription for downloads
    - Verify premium subscription for premium chapters
    - Verify admin role for chapter premium toggle
    - Verify admin role for payment verification
    - _Requirements: 9.2, 9.3, 9.4_

  - [x] 18.3 Write property test for authentication and authorization
    - **Property 8: Authentication and Authorization**
    - **Validates: Requirements 9.1, 9.2, 9.3, 9.4**

- [x] 19. Integration Testing
  - [x] 19.1 Write integration test for complete payment flow
    - Create payment order
    - Verify database record created
    - Simulate webhook notification
    - Verify subscription activated
    - Query payment status
    - Verify Binance API called
    - _Requirements: 1.2, 1.3, 1.5, 1.6_

  - [x] 19.2 Write integration test for access control flow
    - Free user attempts download → verify 403
    - Premium user downloads → verify success and limit tracking
    - User watches premium chapter → verify access granted
    - User exceeds visualization limit → verify blocking
    - _Requirements: 4.1, 4.2, 5.4, 5.5, 7.3_

  - [x] 19.3 Write integration test for favorites flow
    - Add favorite → verify database record
    - Remove favorite → verify deletion
    - Toggle favorite → verify state change
    - List favorites → verify completeness
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [x] 20. Final Checkpoint - Run all tests and verify functionality
  - Run complete test suite (unit + property + integration)
  - Verify all tests pass
  - Check test coverage meets requirements (80%+ backend, 70%+ frontend)
  - Ensure all tests pass, ask the user if questions arise.

- [x] 21. Documentation and Deployment Preparation
  - [x] 21.1 Update API documentation
    - Document new payment endpoints
    - Document webhook endpoint
    - Document chapter premium endpoints
    - Include request/response examples
    - _Requirements: All_

  - [x] 21.2 Create deployment checklist
    - List required environment variables
    - Document database migration steps
    - Create rollback plan
    - Document monitoring setup
    - _Requirements: All_

  - [x] 21.3 Create admin user guide
    - Document how to manage payments
    - Document how to toggle chapter premium status
    - Document how to verify payments with Binance
    - Include screenshots
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 5.1, 5.2_

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties
- Unit tests validate specific examples and edge cases
- Integration tests validate end-to-end flows
- Frontend tasks depend on backend API completion
- Security tasks should not be skipped even if marked optional

