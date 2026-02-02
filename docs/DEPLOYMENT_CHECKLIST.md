# Deployment Checklist: Binance Pay Payment System

## Pre-Deployment Preparation

### 1. Environment Variables Configuration

Add the following environment variables to your production `.env` file:

```bash
# Existing Variables (verify these are set)
NODE_ENV=production
JWT_SECRET=your_secure_jwt_secret_here
PORT=3004
DB_HOST=your_database_host
DB_PORT=3306
DB_NAME=your_database_name
DB_USER=your_database_user
DB_PASSWORD=your_database_password

# NEW: Binance Pay API Configuration
BINANCE_API_KEY=your_binance_api_key_here
BINANCE_SECRET_KEY=your_binance_secret_key_here
BINANCE_API_URL=https://bpay.binanceapi.com
BINANCE_MERCHANT_ID=your_merchant_id_here

# NEW: Webhook Configuration
BINANCE_WEBHOOK_URL=https://yourdomain.com/api/webhooks/binance-pay
BINANCE_PUBLIC_KEY_CACHE_TTL=86400

# NEW: Payment Configuration
PAYMENT_CURRENCY=USDT
PAYMENT_TIMEOUT_MINUTES=30
```

**Action Items:**
- [ ] Obtain Binance Pay API credentials from Binance Merchant Portal
- [ ] Update `BINANCE_API_KEY` with production key
- [ ] Update `BINANCE_SECRET_KEY` with production secret
- [ ] Update `BINANCE_MERCHANT_ID` with your merchant ID
- [ ] Update `BINANCE_WEBHOOK_URL` with your production domain
- [ ] Verify `JWT_SECRET` is strong and unique (minimum 32 characters)
- [ ] Verify database credentials are correct for production

---

### 2. Database Migration

Execute the following SQL migration to add Binance-specific fields:

```sql
-- Add Binance-specific columns to suscripciones table
ALTER TABLE suscripciones 
ADD COLUMN binance_order_id VARCHAR(100),
ADD COLUMN binance_transaction_id VARCHAR(100),
ADD COLUMN binance_payment_url VARCHAR(500);

-- Add indexes for performance
CREATE INDEX idx_suscripciones_binance_order_id 
ON suscripciones(binance_order_id);

CREATE INDEX idx_suscripciones_binance_transaction_id 
ON suscripciones(binance_transaction_id);

-- Verify migration
DESCRIBE suscripciones;
```

**Action Items:**
- [ ] Backup production database before migration
- [ ] Run migration script on production database
- [ ] Verify new columns exist: `binance_order_id`, `binance_transaction_id`, `binance_payment_url`
- [ ] Verify indexes created successfully
- [ ] Test a sample query to ensure indexes work

**Migration Command:**
```bash
# If using migration script
node backendjesus/src/scripts/migrations/add-binance-fields.ts

# Or execute SQL directly
mysql -u your_user -p your_database < migration.sql
```

---

### 3. Binance Pay Configuration

Configure your Binance Pay merchant account:

**Action Items:**
- [ ] Log in to Binance Merchant Portal (https://merchant.binance.com)
- [ ] Navigate to API Management
- [ ] Create new API key with permissions: `Order Management`, `Webhook`
- [ ] Copy API Key and Secret Key (save securely)
- [ ] Configure webhook URL: `https://yourdomain.com/api/webhooks/binance-pay`
- [ ] Enable webhook notifications for: `PAY_SUCCESS`, `PAY_CLOSED`
- [ ] Test webhook connectivity using Binance's test tool
- [ ] Whitelist your server IP address (if required)

---

### 4. Code Deployment

Deploy the updated codebase to production:

**Action Items:**
- [ ] Pull latest code from main branch
- [ ] Install dependencies: `npm install` (in backendjesus directory)
- [ ] Build TypeScript: `npm run build`
- [ ] Run tests: `npm test -- --testPathIgnorePatterns=integration`
- [ ] Verify all tests pass (159+ tests should pass)
- [ ] Deploy built code to production server
- [ ] Restart application server

**Deployment Commands:**
```bash
cd backendjesus
git pull origin main
npm install
npm run build
npm test -- --testPathIgnorePatterns=integration
# Deploy dist/ folder to production
pm2 restart app  # or your process manager command
```

---

### 5. Post-Deployment Verification

Verify the deployment was successful:

**Action Items:**
- [ ] Check application logs for startup errors
- [ ] Verify API is responding: `curl https://yourdomain.com/api/heartbeat`
- [ ] Test payment creation endpoint (use test account)
- [ ] Verify webhook endpoint is accessible from Binance
- [ ] Test admin panel access to chapter premium toggle
- [ ] Verify database connections are working
- [ ] Check error logs for any issues

**Health Check Commands:**
```bash
# Check API health
curl https://yourdomain.com/api/heartbeat

# Check webhook endpoint (should return 400 without proper headers)
curl -X POST https://yourdomain.com/api/webhooks/binance-pay

# Check logs
tail -f /var/log/app.log  # or your log location
pm2 logs  # if using PM2
```

---

### 6. Monitoring Setup

Configure monitoring and alerts:

**Action Items:**
- [ ] Set up application performance monitoring (APM)
- [ ] Configure error tracking (e.g., Sentry, Rollbar)
- [ ] Set up uptime monitoring for webhook endpoint
- [ ] Configure alerts for:
  - Payment success rate drops below 90%
  - Webhook signature verification failures >5 per hour
  - API error rate >5% for 5 minutes
  - Database connection failures
  - Binance API unavailable
- [ ] Set up log aggregation (e.g., ELK stack, CloudWatch)
- [ ] Configure dashboard for key metrics:
  - Active subscriptions count
  - Payment success rate
  - Webhook processing time
  - API response times
  - Error rates by endpoint

---

## Rollback Plan

If issues occur after deployment, follow this rollback procedure:

### Immediate Rollback (Code)

```bash
# Revert to previous version
git revert HEAD
npm run build
pm2 restart app

# Or restore from backup
cp -r /backup/dist /production/dist
pm2 restart app
```

**Action Items:**
- [ ] Revert code to previous stable version
- [ ] Restart application
- [ ] Verify application is working
- [ ] Notify users of temporary service interruption

### Database Rollback

```sql
-- Remove Binance columns (if needed)
ALTER TABLE suscripciones 
DROP COLUMN binance_order_id,
DROP COLUMN binance_transaction_id,
DROP COLUMN binance_payment_url;

-- Drop indexes
DROP INDEX idx_suscripciones_binance_order_id ON suscripciones;
DROP INDEX idx_suscripciones_binance_transaction_id ON suscripciones;

-- Restore from backup (if needed)
-- mysql -u user -p database < backup.sql
```

**Action Items:**
- [ ] Restore database from pre-migration backup
- [ ] Verify data integrity
- [ ] Test application with restored database

### Partial Rollback (Feature Flag)

If you want to disable Binance Pay without full rollback:

```bash
# Set environment variable to disable Binance Pay
BINANCE_ENABLED=false

# Restart application
pm2 restart app
```

**Action Items:**
- [ ] Add feature flag to disable Binance Pay
- [ ] Redirect users to alternative payment method
- [ ] Investigate and fix issues
- [ ] Re-enable when ready

---

## Testing in Production

After deployment, perform these tests:

### 1. Payment Flow Test

**Action Items:**
- [ ] Create test user account
- [ ] Select a plan and initiate payment
- [ ] Verify payment URL is generated
- [ ] Complete payment on Binance (use small amount)
- [ ] Verify webhook is received and processed
- [ ] Verify subscription is activated
- [ ] Verify user can access premium content
- [ ] Check database for correct data

### 2. Access Control Test

**Action Items:**
- [ ] Test free user cannot download content (403 error)
- [ ] Test premium user can download content
- [ ] Test free user cannot access premium chapters (403 error)
- [ ] Test premium user can access premium chapters
- [ ] Test download limit enforcement

### 3. Admin Panel Test

**Action Items:**
- [ ] Log in as admin
- [ ] Toggle chapter premium status
- [ ] Verify premium badge displays
- [ ] View payment list with Binance fields
- [ ] Verify payment with Binance API
- [ ] Approve/reject payment manually

### 4. Error Handling Test

**Action Items:**
- [ ] Test with invalid API credentials (should log error)
- [ ] Test webhook with invalid signature (should return 401)
- [ ] Test payment creation with invalid plan (should return 400)
- [ ] Verify error messages are in Spanish
- [ ] Verify errors are logged correctly

---

## Security Checklist

**Action Items:**
- [ ] Verify HTTPS is enabled for all endpoints
- [ ] Verify webhook endpoint uses signature verification
- [ ] Verify API keys are stored in environment variables (not in code)
- [ ] Verify JWT tokens are validated on all protected endpoints
- [ ] Verify admin endpoints check user roles
- [ ] Verify rate limiting is enabled
- [ ] Verify database credentials are secure
- [ ] Verify error messages don't expose sensitive information
- [ ] Verify logs don't contain API keys or secrets
- [ ] Review and update CORS settings if needed

---

## Performance Checklist

**Action Items:**
- [ ] Verify database indexes are created
- [ ] Test API response times (<500ms for most endpoints)
- [ ] Test webhook processing time (<200ms)
- [ ] Load test payment creation (50 concurrent users)
- [ ] Load test webhook endpoint (100 concurrent requests)
- [ ] Monitor database query performance
- [ ] Optimize slow queries if needed
- [ ] Configure database connection pooling
- [ ] Enable caching for public certificate (24 hours)

---

## Documentation Updates

**Action Items:**
- [ ] Update API documentation with production URLs
- [ ] Update admin user guide with screenshots
- [ ] Document any production-specific configurations
- [ ] Update README with deployment instructions
- [ ] Document troubleshooting steps for common issues
- [ ] Share documentation with team

---

## Communication Plan

**Before Deployment:**
- [ ] Notify team of deployment schedule
- [ ] Notify users of new payment method (if applicable)
- [ ] Prepare support team with FAQs

**During Deployment:**
- [ ] Post status update: "Deployment in progress"
- [ ] Monitor for issues
- [ ] Be ready to rollback if needed

**After Deployment:**
- [ ] Post status update: "Deployment complete"
- [ ] Monitor for 24 hours
- [ ] Collect user feedback
- [ ] Address any issues promptly

---

## Success Criteria

Deployment is considered successful when:

- [ ] All tests pass (159+ tests)
- [ ] Payment creation works end-to-end
- [ ] Webhooks are received and processed correctly
- [ ] Subscriptions are activated automatically
- [ ] Access control works (downloads and premium chapters)
- [ ] Admin panel functions correctly
- [ ] No critical errors in logs
- [ ] API response times are acceptable (<500ms)
- [ ] Payment success rate >95%
- [ ] No user complaints about payment issues

---

## Support Contacts

- **Binance Pay Support:** https://www.binance.com/en/support
- **Technical Issues:** [Your team contact]
- **Database Issues:** [Your DBA contact]
- **Infrastructure Issues:** [Your DevOps contact]

---

## Notes

- Keep a copy of this checklist for future deployments
- Document any issues encountered during deployment
- Update checklist based on lessons learned
- Schedule post-deployment review meeting
