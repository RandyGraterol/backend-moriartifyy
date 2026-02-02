# Admin User Guide: Binance Pay Payment Management

## Overview

This guide provides step-by-step instructions for administrators to manage payments, verify transactions with Binance Pay, and control premium content access at the chapter level.

---

## Table of Contents

1. [Accessing the Admin Panel](#accessing-the-admin-panel)
2. [Managing Payments](#managing-payments)
3. [Verifying Payments with Binance](#verifying-payments-with-binance)
4. [Managing Chapter Premium Status](#managing-chapter-premium-status)
5. [Monitoring Subscriptions](#monitoring-subscriptions)
6. [Troubleshooting Common Issues](#troubleshooting-common-issues)

---

## Accessing the Admin Panel

### Prerequisites
- Admin account with appropriate permissions
- Valid login credentials

### Steps

1. Navigate to the application URL: `https://yourdomain.com`
2. Click on **"Iniciar Sesión"** (Login)
3. Enter your admin credentials:
   - **Email:** your-admin-email@domain.com
   - **Password:** your-admin-password
4. Click **"Ingresar"**
5. Once logged in, click on your profile icon in the top right
6. Select **"Panel de Administración"** (Admin Panel)

You should now see the admin dashboard with several management sections.

---

## Managing Payments

### Viewing Payment List

The payment list shows all subscription payments in the system.

**Steps:**

1. In the admin panel, click on **"Pagos"** (Payments) in the sidebar
2. You will see a table with the following columns:
   - **ID:** Subscription ID
   - **Usuario:** User name/email
   - **Plan:** Subscription plan name
   - **Monto:** Payment amount
   - **Estado:** Payment status (Pendiente/Aprobado/Rechazado)
   - **Método:** Payment method (Binance)
   - **Binance Order ID:** Unique order identifier from Binance
   - **Binance Transaction ID:** Transaction identifier (after payment)
   - **Fecha:** Payment creation date
   - **Acciones:** Action buttons

### Understanding Payment Statuses

| Status | Description | Action Required |
|--------|-------------|-----------------|
| **Pendiente** | Payment created but not yet completed | Wait for webhook or verify manually |
| **Aprobado** | Payment confirmed and subscription active | No action needed |
| **Rechazado** | Payment rejected or failed | Contact user or investigate |

### Viewing Payment Details

**Steps:**

1. In the payment list, click the **"Ver Detalles"** (View Details) button for any payment
2. A modal will open showing:
   - User information
   - Plan details (name, price, duration)
   - Payment status
   - Binance Order ID
   - Binance Transaction ID (if payment completed)
   - Payment URL (for pending payments)
   - Creation date
   - Start and end dates (if active)
   - Admin notes (if any)

### Filtering Payments

**By Status:**
1. Use the status filter dropdown at the top of the payment list
2. Select: **Todos** (All), **Pendiente** (Pending), **Aprobado** (Approved), or **Rechazado** (Rejected)
3. The list will update automatically

**By Date Range:**
1. Use the date picker to select a start and end date
2. Click **"Filtrar"** (Filter)
3. The list will show only payments within that range

**By User:**
1. Use the search box to enter a user's name or email
2. The list will filter as you type

---

## Verifying Payments with Binance

Sometimes you may need to manually verify a payment status with Binance Pay, especially if a webhook was not received or there's a discrepancy.

### When to Verify

- Payment status is "Pendiente" for more than 30 minutes
- User reports payment completed but subscription not activated
- Webhook notification was not received
- Investigating payment issues

### Steps to Verify

1. Navigate to **"Pagos"** (Payments) in the admin panel
2. Find the payment you want to verify
3. Click **"Ver Detalles"** (View Details)
4. In the payment detail modal, click **"Verificar con Binance"** (Verify with Binance)
5. A loading indicator will appear while the system queries Binance Pay API
6. The verification result will be displayed:

**If Payment is Confirmed:**
```
✓ Pago verificado con Binance Pay
Estado en Binance: PAID
Transaction ID: TXN_456789
Monto: 9.99 USDT
Fecha de transacción: 15/01/2024 10:30:00
```

**If Payment is Still Pending:**
```
⏳ Pago aún pendiente en Binance
Estado en Binance: PENDING
El usuario debe completar el pago
```

**If Payment Failed:**
```
✗ Pago no encontrado o cancelado
Estado en Binance: CANCELED
Motivo: Payment expired
```

7. If the Binance status is "PAID" but the local status is still "Pendiente", you can manually approve the payment (see next section)

### Manual Payment Approval

If verification shows the payment is completed on Binance but not reflected in the system:

**Steps:**

1. In the payment detail modal, verify the Binance status shows "PAID"
2. Click **"Aprobar Pago"** (Approve Payment)
3. Optionally add admin notes explaining the manual approval
4. Click **"Confirmar"**
5. The subscription will be activated:
   - Status changes to "Aprobado"
   - Subscription becomes active
   - Start and end dates are set
   - User gains access to premium content

### Manual Payment Rejection

If a payment needs to be rejected (fraud, chargeback, etc.):

**Steps:**

1. In the payment detail modal, click **"Rechazar Pago"** (Reject Payment)
2. Add admin notes explaining the reason for rejection (required)
3. Click **"Confirmar"**
4. The payment status changes to "Rechazado"
5. The subscription remains inactive
6. Consider notifying the user via email

---

## Managing Chapter Premium Status

Administrators can control which chapters require a premium subscription to access.

### Understanding Premium Chapters

- **Free Chapters (es_premium = false):** Accessible to all users
- **Premium Chapters (es_premium = true):** Require active paid subscription

### Viewing Chapter List

**Steps:**

1. In the admin panel, click on **"Capítulos"** (Chapters) in the sidebar
2. You will see a list of all chapters with:
   - **ID:** Chapter ID
   - **Título:** Chapter title
   - **Serie:** Series name
   - **Temporada:** Season number
   - **Número:** Episode number
   - **Premium:** Crown icon (👑) if premium, empty if free
   - **Acciones:** Action buttons

### Toggling Chapter Premium Status

**For a Single Chapter:**

1. In the chapter list, find the chapter you want to modify
2. Click the **"Editar"** (Edit) button
3. In the edit form, locate the **"Contenido Premium"** checkbox
4. Check the box to make it premium (👑 icon will appear)
5. Uncheck the box to make it free (👑 icon will disappear)
6. Click **"Guardar Cambios"** (Save Changes)
7. A success message will appear: "Capítulo actualizado exitosamente"

**For Multiple Chapters (Batch Update):**

1. In the chapter list, select multiple chapters using the checkboxes
2. Click **"Acciones en Lote"** (Batch Actions) at the top
3. Select **"Marcar como Premium"** or **"Marcar como Gratis"**
4. Confirm the action
5. All selected chapters will be updated simultaneously
6. A success message will show: "5 capítulos actualizados"

### Premium Badge Display

When a chapter is marked as premium:
- A crown icon (👑) appears next to the chapter title in the admin panel
- The chapter card has a gold border in the admin view
- Free users see an upgrade prompt when trying to access
- Premium users can access without restrictions

### Best Practices

**When to Mark Content as Premium:**
- Exclusive or high-value content
- New releases or early access episodes
- Special features or bonus content
- Content that justifies subscription cost

**When to Keep Content Free:**
- First episodes of a series (to attract users)
- Trailers and previews
- Promotional content
- Content used for marketing

**Recommended Strategy:**
- Make first 1-2 episodes free to hook users
- Mark remaining episodes as premium
- Periodically rotate free content to maintain interest
- Monitor user feedback and adjust accordingly

---

## Monitoring Subscriptions

### Viewing Active Subscriptions

**Steps:**

1. In the admin panel, click on **"Suscripciones"** (Subscriptions)
2. You will see a list of all subscriptions with:
   - **Usuario:** User name/email
   - **Plan:** Plan name
   - **Estado:** Active/Inactive
   - **Fecha Inicio:** Start date
   - **Fecha Fin:** End date
   - **Días Restantes:** Days remaining
   - **Método de Pago:** Payment method (Binance)

### Subscription Statistics

The dashboard shows key metrics:

- **Total Subscriptions:** Total number of subscriptions
- **Active Subscriptions:** Currently active subscriptions
- **Pending Payments:** Payments awaiting completion
- **Revenue This Month:** Total revenue for current month
- **Conversion Rate:** Percentage of users who subscribe

### Filtering Subscriptions

**By Status:**
- **Activas:** Currently active subscriptions
- **Expiradas:** Expired subscriptions
- **Pendientes:** Pending payment

**By Plan:**
- Select a specific plan from the dropdown
- View all subscriptions for that plan

**By Date Range:**
- Filter by subscription start date or end date
- Useful for reporting and analysis

### Exporting Data

**Steps:**

1. Apply desired filters to the subscription list
2. Click **"Exportar"** (Export) button
3. Select format: **CSV** or **Excel**
4. The file will download with filtered data
5. Use for reporting, analysis, or accounting

---

## Troubleshooting Common Issues

### Issue 1: Payment Stuck in "Pendiente" Status

**Symptoms:**
- Payment created over 30 minutes ago
- User reports payment completed
- Status still shows "Pendiente"

**Solution:**
1. Verify payment with Binance (see [Verifying Payments](#verifying-payments-with-binance))
2. If Binance shows "PAID", manually approve the payment
3. If Binance shows "PENDING", ask user to complete payment
4. If Binance shows "EXPIRED", create a new payment

### Issue 2: Webhook Not Received

**Symptoms:**
- Payment completed on Binance
- No webhook notification received
- Subscription not activated automatically

**Possible Causes:**
- Webhook URL not configured correctly in Binance
- Server firewall blocking Binance IPs
- Webhook signature verification failing
- Server was down when webhook was sent

**Solution:**
1. Check webhook configuration in Binance Merchant Portal
2. Verify webhook URL: `https://yourdomain.com/api/webhooks/binance-pay`
3. Check server logs for webhook attempts
4. Manually verify and approve payment if needed
5. Contact Binance support if issue persists

### Issue 3: User Cannot Access Premium Content

**Symptoms:**
- User has active subscription
- User reports "upgrade required" message
- Payment status is "Aprobado"

**Solution:**
1. Verify subscription is active (check dates)
2. Verify subscription status is `true`
3. Check if chapter is marked as premium
4. Verify user is logged in with correct account
5. Check browser cache (ask user to clear cache)
6. Check server logs for access control errors

### Issue 4: Binance Verification Fails

**Symptoms:**
- "Verificar con Binance" button returns error
- Error message: "Binance API error"

**Possible Causes:**
- Invalid API credentials
- Binance API is down
- Network connectivity issues
- Rate limit exceeded

**Solution:**
1. Check environment variables (BINANCE_API_KEY, BINANCE_SECRET_KEY)
2. Verify API credentials in Binance Merchant Portal
3. Check Binance API status: https://www.binance.com/en/support/announcement
4. Wait a few minutes and try again
5. Check server logs for detailed error message
6. Contact Binance support if issue persists

### Issue 5: Duplicate Payments

**Symptoms:**
- User has multiple pending payments for same plan
- User clicked "pay" button multiple times

**Solution:**
1. Identify the most recent payment (highest ID)
2. Verify the most recent payment with Binance
3. If paid, approve the most recent payment
4. Reject older duplicate payments with note: "Duplicado"
5. Explain to user that only one payment is needed

### Issue 6: Chapter Premium Toggle Not Working

**Symptoms:**
- Admin toggles chapter to premium
- Crown icon doesn't appear
- Users can still access without subscription

**Solution:**
1. Refresh the page and check again
2. Verify the database was updated (check logs)
3. Clear browser cache
4. Check for JavaScript errors in browser console
5. Verify middleware is applied to chapter endpoints
6. Check server logs for errors

---

## Best Practices for Admins

### Payment Management

1. **Check pending payments daily** - Verify payments that are pending for >30 minutes
2. **Respond to user inquiries quickly** - Users may contact support about payment issues
3. **Document manual approvals** - Always add admin notes when manually approving
4. **Monitor webhook failures** - Set up alerts for webhook signature failures
5. **Regular reconciliation** - Compare Binance transaction reports with local database

### Content Management

1. **Plan premium content strategy** - Don't make all content premium at once
2. **Test before marking premium** - Verify chapter works before making it premium
3. **Communicate with users** - Announce new premium content in advance
4. **Monitor user feedback** - Adjust premium status based on user response
5. **Keep some content free** - Always have free content to attract new users

### Security

1. **Use strong passwords** - Admin accounts should have complex passwords
2. **Enable 2FA** - Use two-factor authentication for admin accounts
3. **Log out when done** - Don't leave admin panel open on shared computers
4. **Review logs regularly** - Check for suspicious activity
5. **Limit admin access** - Only give admin privileges to trusted users

### Reporting

1. **Generate monthly reports** - Track subscriptions, revenue, and growth
2. **Analyze payment success rate** - Should be >95%
3. **Monitor conversion rate** - Track how many users subscribe
4. **Identify popular content** - Use statistics to guide content strategy
5. **Track user retention** - Monitor subscription renewals

---

## Quick Reference

### Common Admin Tasks

| Task | Location | Action |
|------|----------|--------|
| View payments | Pagos | Click "Pagos" in sidebar |
| Verify payment | Pagos > Ver Detalles | Click "Verificar con Binance" |
| Approve payment | Pagos > Ver Detalles | Click "Aprobar Pago" |
| Reject payment | Pagos > Ver Detalles | Click "Rechazar Pago" |
| Toggle chapter premium | Capítulos > Editar | Check/uncheck "Contenido Premium" |
| Batch update chapters | Capítulos | Select multiple, "Acciones en Lote" |
| View subscriptions | Suscripciones | Click "Suscripciones" in sidebar |
| Export data | Suscripciones | Click "Exportar" button |

### Payment Status Meanings

| Status | Spanish | Meaning |
|--------|---------|---------|
| Pending | Pendiente | Payment created, awaiting completion |
| Approved | Aprobado | Payment confirmed, subscription active |
| Rejected | Rechazado | Payment rejected or failed |

### Binance Payment Statuses

| Status | Meaning | Action |
|--------|---------|--------|
| PENDING | Payment not yet completed | Wait or ask user to complete |
| PAID | Payment successful | Approve if not auto-approved |
| CANCELED | Payment canceled by user | Reject payment |
| EXPIRED | Payment link expired | Create new payment |
| ERROR | Payment error occurred | Investigate and contact Binance |

---

## Support and Resources

### Internal Resources

- **API Documentation:** `backendjesus/docs/API_BINANCE_PAY.md`
- **Deployment Guide:** `backendjesus/docs/DEPLOYMENT_CHECKLIST.md`
- **Technical Support:** [Your team contact]

### External Resources

- **Binance Pay Documentation:** https://developers.binance.com/docs/binance-pay/introduction
- **Binance Merchant Portal:** https://merchant.binance.com
- **Binance Support:** https://www.binance.com/en/support

### Getting Help

If you encounter issues not covered in this guide:

1. Check server logs for error messages
2. Review API documentation for endpoint details
3. Contact technical support team
4. For Binance-specific issues, contact Binance support

---

## Appendix: Screenshots

*Note: Screenshots should be added here showing:*
- Admin panel dashboard
- Payment list view
- Payment detail modal with Binance fields
- "Verify with Binance" button and result
- Chapter list with premium badges
- Chapter edit form with premium checkbox
- Subscription list view
- Statistics dashboard

---

## Changelog

| Date | Version | Changes |
|------|---------|---------|
| 2024-01-15 | 1.0 | Initial admin guide created |

---

**Last Updated:** January 2024  
**Document Version:** 1.0  
**Maintained By:** Development Team
