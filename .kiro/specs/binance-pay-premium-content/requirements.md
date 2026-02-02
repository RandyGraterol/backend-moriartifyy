# Requirements Document

## Introduction

This document specifies the requirements for implementing a Binance Pay exclusive payment system with enhanced premium content management for a video streaming platform. The system will replace all existing payment methods with Binance Pay as the sole payment option, implement automatic payment verification via webhooks, enforce download restrictions for free users, enable admin management of premium chapters, and verify the functionality of favorites and consumption tracking systems.

## Glossary

- **System**: The video streaming platform backend and frontend application
- **Binance_Pay_API**: The Binance Pay payment gateway API for creating and verifying transactions
- **Admin**: A user with administrative privileges (tipo_user = 'admin')
- **Free_User**: A user without an active paid subscription
- **Premium_User**: A user with an active paid subscription (plan with precio > 0)
- **Premium_Content**: Content (chapters) marked with es_premium = true
- **Subscription**: A record in the suscripciones table representing a user's plan enrollment
- **Payment_Proof**: The comprobante field containing payment verification image
- **Download_Endpoint**: Backend API endpoints that serve video files for download
- **Chapter**: An episode (capítulo) of a series
- **Favorite**: A user's saved content item (movie or series)
- **Visualization**: A record of user content viewing activity
- **Webhook**: An HTTP endpoint that receives automatic notifications from Binance Pay

## Requirements

### Requirement 1: Binance Pay Exclusive Integration

**User Story:** As a user, I want to pay for subscriptions using Binance Pay, so that I can use cryptocurrency for my payments.

#### Acceptance Criteria

1. WHEN a user views payment options, THE System SHALL display only Binance Pay as the payment method
2. WHEN a user initiates a payment, THE System SHALL create a Binance Pay order via the Binance_Pay_API
3. WHEN a Binance Pay order is created, THE System SHALL store the binance_order_id, binance_payment_url, and set estado_pago to 'pendiente'
4. WHEN a user completes payment on Binance, THE Binance_Pay_API SHALL send a webhook notification to the System
5. WHEN the webhook is received, THE System SHALL verify the payment signature and update the subscription status
6. WHEN payment is verified, THE System SHALL update binance_transaction_id, set estado_pago to 'aprobado', and activate the subscription

### Requirement 2: Database Schema Updates

**User Story:** As a developer, I want to store Binance-specific transaction data, so that I can track and verify payments.

#### Acceptance Criteria

1. THE Suscripcion model SHALL include a binance_order_id field of type STRING(100)
2. THE Suscripcion model SHALL include a binance_transaction_id field of type STRING(100)
3. THE Suscripcion model SHALL include a binance_payment_url field of type STRING(500)
4. THE Suscripcion model SHALL restrict metodo_pago validation to only accept 'binance'
5. WHEN a migration is executed, THE System SHALL add these fields without data loss

### Requirement 3: Admin Payment Verification

**User Story:** As an admin, I want to view and verify Binance Pay transactions, so that I can manage payments effectively.

#### Acceptance Criteria

1. WHEN an admin views the payments list, THE System SHALL display binance_order_id and binance_transaction_id for each payment
2. WHEN an admin clicks "Verify with Binance", THE System SHALL query the Binance_Pay_API for the current payment status
3. WHEN the Binance API returns a status, THE System SHALL display it to the admin (pending, completed, expired, failed)
4. WHEN an admin manually enters a transaction ID, THE System SHALL verify it against the Binance_Pay_API
5. WHEN an admin approves a payment, THE System SHALL maintain the existing approval workflow with Binance data

### Requirement 4: Download Restrictions Enforcement

**User Story:** As a system administrator, I want to restrict downloads to premium users only, so that free users cannot download content.

#### Acceptance Criteria

1. WHEN a Free_User attempts to access a Download_Endpoint, THE System SHALL return a 403 Forbidden error
2. WHEN a Premium_User attempts to access a Download_Endpoint, THE System SHALL verify their download limit before allowing access
3. WHEN a Free_User views content, THE System SHALL hide or disable download buttons in the UI
4. WHEN a Free_User clicks a download button, THE System SHALL display an upgrade prompt
5. WHEN a Premium_User exceeds their download limit, THE System SHALL prevent further downloads and display the limit message

### Requirement 5: Chapter Premium Management

**User Story:** As an admin, I want to mark individual chapters as premium or free, so that I can control access to specific content.

#### Acceptance Criteria

1. WHEN an admin views the chapters list, THE System SHALL display a toggle or checkbox for the es_premium field
2. WHEN an admin toggles a chapter's premium status, THE System SHALL update the es_premium field in the database
3. WHEN a chapter is marked as premium, THE System SHALL display a crown icon or premium badge in the admin view
4. WHEN a Free_User attempts to access Premium_Content, THE System SHALL deny access and display an upgrade prompt
5. WHEN a Premium_User accesses any chapter, THE System SHALL allow access regardless of es_premium status

### Requirement 6: Favorites System Verification

**User Story:** As a user, I want to add and remove favorites, so that I can quickly access my preferred content.

#### Acceptance Criteria

1. WHEN a user adds content to favorites, THE System SHALL create a Favorito record with the correct usuario_id, contenido_id, and tipo_contenido
2. WHEN a user removes content from favorites, THE System SHALL delete the corresponding Favorito record
3. WHEN a user views their favorites list, THE System SHALL return all Favorito records for that user
4. WHEN a user checks if content is favorited, THE System SHALL return true if a Favorito record exists
5. WHEN a user toggles favorite status, THE System SHALL add or remove the Favorito record accordingly
6. WHEN a user attempts to add a duplicate favorite, THE System SHALL prevent the duplicate due to the unique constraint

### Requirement 7: Consumption Tracking Verification

**User Story:** As a user, I want my viewing activity to be tracked accurately, so that my statistics and limits are correct.

#### Acceptance Criteria

1. WHEN a user starts watching content, THE System SHALL create a Visualizacion record with the current timestamp
2. WHEN a user's monthly visualization count is checked, THE System SHALL count only Visualizacion records from the current month
3. WHEN a user reaches their visualization limit, THE System SHALL prevent further viewing and display the limit message
4. WHEN an admin views user statistics, THE System SHALL display accurate visualization counts per user
5. WHEN a user completes watching content, THE System SHALL update the completada field to true if duration_vista exceeds 90% of total duration

### Requirement 8: Frontend Payment UI Updates

**User Story:** As a user, I want a clear payment interface, so that I can easily complete my subscription payment.

#### Acceptance Criteria

1. WHEN a user views the payment form, THE System SHALL display only Binance Pay as an option
2. WHEN a user submits a payment, THE System SHALL display the Binance payment URL or QR code
3. WHEN a payment is pending, THE System SHALL show a waiting status with instructions
4. WHEN a payment is completed, THE System SHALL redirect the user to a success page
5. WHEN a payment fails, THE System SHALL display an error message with retry options

### Requirement 9: API Endpoint Security

**User Story:** As a developer, I want secure API endpoints, so that unauthorized users cannot access restricted content.

#### Acceptance Criteria

1. WHEN a request is made to a Download_Endpoint, THE System SHALL verify the user's authentication token
2. WHEN a request is made to a Download_Endpoint, THE System SHALL verify the user has a Premium subscription
3. WHEN a request is made to a premium chapter endpoint, THE System SHALL verify the user's subscription status
4. WHEN a request is made to toggle chapter premium status, THE System SHALL verify the user is an Admin
5. WHEN a webhook is received from Binance, THE System SHALL verify the signature before processing

### Requirement 10: Error Handling and User Feedback

**User Story:** As a user, I want clear error messages, so that I understand what went wrong and how to fix it.

#### Acceptance Criteria

1. WHEN a payment fails, THE System SHALL display a specific error message indicating the failure reason
2. WHEN a download is blocked, THE System SHALL display a message explaining the restriction and upgrade options
3. WHEN a visualization limit is reached, THE System SHALL display the current count and maximum limit
4. WHEN a Binance API call fails, THE System SHALL log the error and display a generic error message to the user
5. WHEN a webhook signature verification fails, THE System SHALL log the attempt and return a 401 Unauthorized response
