import { DepositStatus } from '../types';
import { FAILURE_PROBABILITIES } from '../config';

function simulateFailure(probability: number): boolean {
  return Math.random() < probability;
}

export async function checkBankDeposit(bankTxId: string): Promise<DepositStatus> {
  console.log(`[BANK] 🏦 Checking deposit ${bankTxId}...`);
  
  // Simulate API call delay (variable)
  await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 800));
  
  if (simulateFailure(FAILURE_PROBABILITIES.BANK_DEPOSIT_CHECK)) {
    console.log(`[BANK] ❌ Deposit ${bankTxId} NOT FOUND or PENDING`);
    return {
      status: 'FAILED',
      amount: 0,
      timestamp: new Date()
    };
  }
  
  console.log(`[BANK] ✓ Deposit ${bankTxId} CONFIRMED`);
  return {
    status: 'CONFIRMED',
    amount: 1000, // This will be overridden by actual amount in workflow
    timestamp: new Date()
  };
}

export async function reverseBankDeposit(bankTxId: string): Promise<void> {
  console.log(`[BANK] ↩️  Reversing deposit ${bankTxId}...`);
  await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 500));
  console.log(`[BANK] ✓ Funds returned to user's bank account`);
}

export async function confirmBankDepositProcessed(bankTxId: string): Promise<void> {
  console.log(`[BANK] ✅ Marking deposit ${bankTxId} as processed...`);
  await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 300));
  console.log(`[BANK] ✓ Bank reconciliation completed`);
}
