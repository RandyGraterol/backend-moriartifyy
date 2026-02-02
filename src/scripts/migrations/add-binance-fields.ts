/**
 * Migration: Add Binance Pay specific fields to suscripciones table
 * 
 * This migration adds three new fields to track Binance Pay transactions:
 * - binance_order_id: Binance Pay order ID (prepayId)
 * - binance_transaction_id: Binance transaction hash
 * - binance_payment_url: Payment URL for user checkout
 */

import { database } from '../../config/database.js';
import { QueryInterface, DataTypes } from 'sequelize';

async function addBinanceFields() {
  const sequelize = database.getSequelize();
  const queryInterface: QueryInterface = sequelize.getQueryInterface();
  
  try {
    console.log('[Migration] Starting: Add Binance Pay fields to suscripciones table');
    
    // Check if columns already exist
    const tableDescription = await queryInterface.describeTable('suscripciones');
    
    // Add binance_order_id if it doesn't exist
    if (!tableDescription.binance_order_id) {
      console.log('[Migration] Adding column: binance_order_id');
      await queryInterface.addColumn('suscripciones', 'binance_order_id', {
        type: DataTypes.STRING(100),
        allowNull: true,
      });
      console.log('[Migration] ✓ Column binance_order_id added');
    } else {
      console.log('[Migration] Column binance_order_id already exists, skipping');
    }
    
    // Add binance_transaction_id if it doesn't exist
    if (!tableDescription.binance_transaction_id) {
      console.log('[Migration] Adding column: binance_transaction_id');
      await queryInterface.addColumn('suscripciones', 'binance_transaction_id', {
        type: DataTypes.STRING(100),
        allowNull: true,
      });
      console.log('[Migration] ✓ Column binance_transaction_id added');
    } else {
      console.log('[Migration] Column binance_transaction_id already exists, skipping');
    }
    
    // Add binance_payment_url if it doesn't exist
    if (!tableDescription.binance_payment_url) {
      console.log('[Migration] Adding column: binance_payment_url');
      await queryInterface.addColumn('suscripciones', 'binance_payment_url', {
        type: DataTypes.STRING(500),
        allowNull: true,
      });
      console.log('[Migration] ✓ Column binance_payment_url added');
    } else {
      console.log('[Migration] Column binance_payment_url already exists, skipping');
    }
    
    // Add indexes for performance
    console.log('[Migration] Adding indexes for Binance fields');
    
    try {
      await queryInterface.addIndex('suscripciones', ['binance_order_id'], {
        name: 'idx_suscripciones_binance_order_id',
      });
      console.log('[Migration] ✓ Index idx_suscripciones_binance_order_id added');
    } catch (error: any) {
      if (error.message.includes('already exists')) {
        console.log('[Migration] Index idx_suscripciones_binance_order_id already exists, skipping');
      } else {
        throw error;
      }
    }
    
    try {
      await queryInterface.addIndex('suscripciones', ['binance_transaction_id'], {
        name: 'idx_suscripciones_binance_transaction_id',
      });
      console.log('[Migration] ✓ Index idx_suscripciones_binance_transaction_id added');
    } catch (error: any) {
      if (error.message.includes('already exists')) {
        console.log('[Migration] Index idx_suscripciones_binance_transaction_id already exists, skipping');
      } else {
        throw error;
      }
    }
    
    console.log('[Migration] ✓ Migration completed successfully');
    console.log('[Migration] Summary:');
    console.log('  - Added binance_order_id column (VARCHAR 100)');
    console.log('  - Added binance_transaction_id column (VARCHAR 100)');
    console.log('  - Added binance_payment_url column (VARCHAR 500)');
    console.log('  - Added indexes for performance');
    
  } catch (error) {
    console.error('[Migration] ✗ Migration failed:', error);
    throw error;
  }
}

// Run migration if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  addBinanceFields()
    .then(() => {
      console.log('[Migration] Exiting with success');
      process.exit(0);
    })
    .catch((error) => {
      console.error('[Migration] Exiting with error:', error);
      process.exit(1);
    });
}

export { addBinanceFields };
