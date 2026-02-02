# API Documentation: Binance Pay Payment System

## Overview

This document describes the API endpoints for the Binance Pay payment system integration, including payment creation, status queries, webhook handling, and premium content management.

## Base URL

```
Production: https://api.yourdomain.com
Development: http://localhost:3000
```

## Authentication

All protected endpoints require a JWT token in the Authorization header:

```
Authorization: Bearer <jwt_token>
```

## Payment Endpoints

### 1. Create Payment Order

Creates a new payment order with Binance Pay.

**Endpoint:** `POST /api/payments/create`

**Authentication:** Required

**Request Body:**
```json
{
  "plan_id": 1,
  "currency": "USDT"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Orden de pago creada exitosamente",
  "data": {
    "subscription_id": 123,
    "binance_order_id": "29383937493038367292",
    "payment_url": "https://pay.binance.com/checkout/...",
    "qr_code_url": "https://pay.binance.com/qr/...",
    "expires_at": "2024-01-15T11:00:00Z"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Missing plan_id or invalid plan
- `401 Unauthorized`: Missing or invalid JWT token
- `404 Not Found`: Plan does not exist
- `500 Internal Server Error`: Payment creation failed

---

### 2. Get Payment Status

Retrieves the status of a payment/subscription.

**Endpoint:** `GET /api/payments/status/:id`

**Authentication:** Required

**Parameters:**
- `id` (path): Subscription ID

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "subscription_id": 123,
    "payment_status": "aprobado",
    "binance_order_id": "29383937493038367292",
    "binance_transaction_id": "TXN_456789",
    "subscription_active": true,
    "plan": {
      "nombre": "Plan Premium",
      "precio": 9.99,
      "duracion_dias": 30
    },
    "fecha_inicio": "2024-01-15T10:00:00Z",
    "fecha_fin": "2024-02-14T10:00:00Z",
    "dias_restantes": 25
  }
}
```

**Error Responses:**
- `401 Unauthorized`: Missing or invalid JWT token
- `403 Forbidden`: User does not own this subscription
- `404 Not Found`: Subscription not found

---

### 3. Verify Payment with Binance (Admin Only)

Manually verifies a payment status with Binance Pay API.

**Endpoint:** `POST /api/payments/verify/:id`

**Authentication:** Required (Admin role)

**Parameters:**
- `id` (path): Subscription ID

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Estado verificado con Binance Pay",
  "data": {
    "subscription_id": 123,
    "local_status": "pendiente",
    "binance_status": "PAID",
    "binance_transaction_id": "TXN_456789",
    "transaction_time": 1705315200000,
    "total_fee": "9.99",
    "currency": "USDT"
  }
}
```

**Error Responses:**
- `401 Unauthorized`: Missing or invalid JWT token
- `403 Forbidden`: User is not admin
- `404 Not Found`: Subscription not found
- `400 Bad Request`: No Binance order associated
- `500 Internal Server Error`: Binance API error

---

## Webhook Endpoint

### 4. Binance Pay Webhook

Receives payment notifications from Binance Pay.

**Endpoint:** `POST /api/webhooks/binance-pay`

**Authentication:** Signature verification (no JWT required)

**Headers:**
```
binancepay-certificate-sn: <certificate_serial_number>
binancepay-nonce: <random_nonce>
binancepay-timestamp: <unix_timestamp>
binancepay-signature: <rsa_signature>
```

**Request Body:**
```json
{
  "bizType": "PAY",
  "bizId": "unique_biz_id",
  "bizStatus": "PAY_SUCCESS",
  "data": {
    "merchantTradeNo": "123",
    "transactionId": "TXN_456789",
    "transactionTime": 1705315200000,
    "totalFee": "9.99",
    "currency": "USDT",
    "openUserId": "user_binance_id",
    "productType": "subscription",
    "productName": "Plan Premium"
  }
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Webhook procesado exitosamente",
  "returnCode": "SUCCESS"
}
```

**Error Responses:**
- `401 Unauthorized`: Invalid signature
- `400 Bad Request`: Missing required headers or fields
- `404 Not Found`: Subscription not found

---

## Chapter Premium Management Endpoints

### 5. Toggle Chapter Premium Status (Admin Only)

Updates the premium status of a chapter.

**Endpoint:** `PATCH /api/admin/chapters/:id/premium`

**Authentication:** Required (Admin role)

**Parameters:**
- `id` (path): Chapter ID

**Request Body:**
```json
{
  "es_premium": true
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Estado premium actualizado",
  "data": {
    "id": 1,
    "titulo": "Capítulo 1",
    "es_premium": true,
    "updatedAt": "2024-01-15T10:00:00Z"
  }
}
```

**Error Responses:**
- `401 Unauthorized`: Missing or invalid JWT token
- `403 Forbidden`: User is not admin
- `404 Not Found`: Chapter not found
- `400 Bad Request`: Invalid request body

---

### 6. Batch Update Premium Status (Admin Only)

Updates the premium status of multiple chapters at once.

**Endpoint:** `PATCH /api/admin/chapters/batch/premium`

**Authentication:** Required (Admin role)

**Request Body:**
```json
{
  "chapter_ids": [1, 2, 3, 4, 5],
  "es_premium": true
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "5 capítulos actualizados",
  "data": {
    "updated_count": 5,
    "chapter_ids": [1, 2, 3, 4, 5]
  }
}
```

**Error Responses:**
- `401 Unauthorized`: Missing or invalid JWT token
- `403 Forbidden`: User is not admin
- `400 Bad Request`: Invalid request body

---

## Access Control

### Download Restrictions

Downloads are restricted to premium users only. The `checkDownloadPermission` middleware is applied to:

- `GET /api/downloads/pelicula/:id`
- `GET /api/downloads/capitulo/:id`

**Free User Response (403 Forbidden):**
```json
{
  "success": false,
  "message": "Las descargas están disponibles solo para usuarios premium. Actualiza tu plan para descargar contenido.",
  "code": "FREE_USER_DOWNLOAD_BLOCKED",
  "details": {
    "current_plan": "Gratis",
    "upgrade_required": true,
    "upgrade_url": "/planes"
  }
}
```

**Download Limit Exceeded (429 Too Many Requests):**
```json
{
  "success": false,
  "message": "Has alcanzado tu límite de 10 descargas mensuales. El límite se reinicia el próximo mes.",
  "code": "DOWNLOAD_LIMIT_EXCEEDED",
  "details": {
    "current": 10,
    "max": 10,
    "plan": "Plan Premium"
  }
}
```

### Premium Content Access

Premium chapters are restricted to users with active paid subscriptions. The `checkChapterAccess` middleware is applied to:

- `GET /api/chapters/:id/video`
- `GET /api/chapters/:id/stream`

**Free User Response (403 Forbidden):**
```json
{
  "success": false,
  "message": "Este capítulo es contenido premium. Actualiza tu plan para acceder.",
  "code": "PREMIUM_CONTENT_ACCESS_DENIED",
  "details": {
    "chapter_id": 1,
    "chapter_title": "Capítulo 1",
    "is_premium": true,
    "current_plan": "Gratis",
    "upgrade_required": true,
    "upgrade_url": "/planes"
  }
}
```

---

## Error Codes

| Code | Description |
|------|-------------|
| `VALIDATION_ERROR` | Request validation failed |
| `NOT_AUTHENTICATED` | User is not authenticated |
| `ACCESS_DENIED` | User does not have permission |
| `ADMIN_REQUIRED` | Admin role required |
| `PLAN_NOT_FOUND` | Plan does not exist |
| `PLAN_INACTIVE` | Plan is not active |
| `SUBSCRIPTION_NOT_FOUND` | Subscription does not exist |
| `PAYMENT_CREATION_FAILED` | Failed to create payment order |
| `INVALID_SIGNATURE` | Webhook signature verification failed |
| `MISSING_HEADERS` | Required webhook headers missing |
| `NO_BINANCE_ORDER` | No Binance order associated |
| `BINANCE_VERIFICATION_FAILED` | Binance API verification failed |
| `FREE_USER_DOWNLOAD_BLOCKED` | Free users cannot download |
| `DOWNLOAD_LIMIT_EXCEEDED` | Monthly download limit reached |
| `PREMIUM_CONTENT_ACCESS_DENIED` | Premium subscription required |
| `CHAPTER_NOT_FOUND` | Chapter does not exist |
| `INVALID_CHAPTER_ID` | Invalid chapter ID format |
| `PROCESSING_ERROR` | Webhook processing error |
| `INTERNAL_ERROR` | Internal server error |

---

## Rate Limiting

| Endpoint | Limit |
|----------|-------|
| Payment creation | 10 requests/minute per user |
| Webhook | 100 requests/minute (global) |
| Download endpoints | 20 requests/minute per user |
| Admin endpoints | 60 requests/minute per admin |

---

## Testing

### Test Webhook Locally

Use the following curl command to test webhook processing:

```bash
curl -X POST http://localhost:3000/api/webhooks/binance-pay \
  -H "Content-Type: application/json" \
  -H "binancepay-certificate-sn: test-cert" \
  -H "binancepay-nonce: test-nonce" \
  -H "binancepay-timestamp: $(date +%s)000" \
  -H "binancepay-signature: test-signature" \
  -d '{
    "bizType": "PAY",
    "bizStatus": "PAY_SUCCESS",
    "data": {
      "merchantTradeNo": "123",
      "transactionId": "TXN_TEST",
      "transactionTime": 1705315200000,
      "totalFee": "9.99",
      "currency": "USDT"
    }
  }'
```

Note: Signature verification must be disabled or mocked for local testing.

---

## Security Considerations

1. **Webhook Signature Verification**: Always verify RSA signatures before processing webhooks
2. **JWT Token Validation**: All protected endpoints validate JWT tokens
3. **Role-Based Access Control**: Admin endpoints check user roles
4. **Idempotency**: Webhooks are processed only once per transaction ID
5. **Rate Limiting**: Implemented to prevent abuse
6. **HTTPS Only**: Production webhooks must use HTTPS
7. **API Key Protection**: Store Binance API keys in environment variables

---

## Support

For issues or questions, contact the development team or refer to the Binance Pay documentation:
- https://developers.binance.com/docs/binance-pay/introduction
