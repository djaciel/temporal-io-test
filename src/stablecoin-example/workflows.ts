import { proxyActivities, defineQuery, defineSignal, setHandler, sleep, ApplicationFailure } from '@temporalio/workflow';
import type * as bankActivities from './activities/bank';
import type * as blockchainActivities from './activities/blockchain';
import type * as complianceActivities from './activities/compliance';
import type * as databaseActivities from './activities/database';
import type * as notificationActivities from './activities/notifications';
import { TIMEOUTS, RETRY_POLICY } from './config';
import { DepositRequest, WorkflowStatus } from './types';

// Proxy activities with different configurations and task queues
const bank = proxyActivities<typeof bankActivities>({
  startToCloseTimeout: '30 seconds',
  retry: {
    maximumAttempts: 3,
    initialInterval: '2 seconds',
    maximumInterval: '30 seconds',
    backoffCoefficient: 2
  },
  taskQueue: 'bank-operations'
});

const blockchain = proxyActivities<typeof blockchainActivities>({
  startToCloseTimeout: '5 minutes',
  retry: {
    maximumAttempts: 5, // More retries for blockchain
    initialInterval: '2 seconds',
    maximumInterval: '30 seconds',
    backoffCoefficient: 2
  },
  taskQueue: 'blockchain-operations'
});

const compliance = proxyActivities<typeof complianceActivities>({
  startToCloseTimeout: '1 minute',
  retry: {
    maximumAttempts: 3,
    initialInterval: '2 seconds',
    maximumInterval: '30 seconds',
    backoffCoefficient: 2
  },
  taskQueue: 'compliance-operations'
});

const database = proxyActivities<typeof databaseActivities>({
  startToCloseTimeout: '1 minute',
  retry: {
    maximumAttempts: 3,
    initialInterval: '2 seconds',
    maximumInterval: '30 seconds',
    backoffCoefficient: 2
  },
  taskQueue: 'orchestration'
});

const notifications = proxyActivities<typeof notificationActivities>({
  startToCloseTimeout: '30 seconds',
  retry: {
    maximumAttempts: 2, // Don't retry notifications too much
    initialInterval: '2 seconds',
    maximumInterval: '30 seconds',
    backoffCoefficient: 2
  },
  taskQueue: 'orchestration'
});

// Query and Signal definitions
export const statusQuery = defineQuery<WorkflowStatus>('status');
export const cancelSignal = defineSignal('cancel');

export async function depositToStablecoinWorkflow(
  request: DepositRequest
): Promise<{ success: boolean; txId: string; ethTxHash?: string }> {
  const { userId, amount, bankTransactionId, userEthAddress } = request;
  
  // Workflow state
  let currentStatus: WorkflowStatus = {
    step: 'bank_check',
    amount,
    userId
  };
  
  let shouldCancel = false;
  let txId = '';
  
  // Set up query handler
  setHandler(statusQuery, () => currentStatus);
  
  // Set up signal handler for cancellation
  setHandler(cancelSignal, () => {
    console.log(`[WORKFLOW] Cancellation requested for deposit ${bankTransactionId}`);
    shouldCancel = true;
  });
  
  try {
    // Send initial notification
    await notifications.sendEmail(userId, 'deposit-processing');
    
    // Step 1: Check bank deposit
    console.log(`[WORKFLOW] Step 1: Checking bank deposit ${bankTransactionId}...`);
    currentStatus.step = 'bank_check';
    
    const depositStatus = await bank.checkBankDeposit(bankTransactionId);
    
    if (depositStatus.status !== 'CONFIRMED') {
      currentStatus.step = 'failed';
      currentStatus.error = 'Bank deposit not confirmed';
      await notifications.sendEmail(userId, 'deposit-failed');
      throw ApplicationFailure.nonRetryable('Bank deposit not confirmed');
    }
    
    // Check for cancellation
    if (shouldCancel) {
      console.log(`[WORKFLOW] Deposit cancelled by user before compliance`);
      await bank.reverseBankDeposit(bankTransactionId);
      currentStatus.step = 'failed';
      currentStatus.error = 'Cancelled by user';
      return { success: false, txId: '' };
    }
    
    // Step 2: Run compliance checks
    console.log(`[WORKFLOW] Step 2: Running compliance checks...`);
    currentStatus.step = 'compliance';
    
    const limitsOk = await compliance.checkTransactionLimits(userId, amount);
    if (!limitsOk) {
      await bank.reverseBankDeposit(bankTransactionId);
      await notifications.sendEmail(userId, 'compliance-failed');
      currentStatus.step = 'failed';
      currentStatus.error = 'Transaction limits exceeded';
      throw ApplicationFailure.nonRetryable('Transaction limits exceeded');
    }
    
    const complianceResult = await compliance.runComplianceCheck(userId, amount);
    if (!complianceResult.approved) {
      await bank.reverseBankDeposit(bankTransactionId);
      await notifications.sendEmail(userId, 'compliance-failed');
      currentStatus.step = 'failed';
      currentStatus.error = complianceResult.reason || 'Compliance check failed';
      throw ApplicationFailure.nonRetryable(`Compliance check failed: ${complianceResult.reason}`);
    }
    
    // Step 3: Record transaction in database
    console.log(`[WORKFLOW] Step 3: Recording transaction...`);
    txId = await database.recordTransaction({
      userId,
      amount,
      bankTxId: bankTransactionId,
      status: 'PENDING_MINT'
    });
    
    // Check for cancellation before expensive blockchain operation
    if (shouldCancel) {
      console.log(`[WORKFLOW] Deposit cancelled by user before minting`);
      await database.updateTransactionStatus(txId, 'CANCELLED');
      await bank.reverseBankDeposit(bankTransactionId);
      currentStatus.step = 'failed';
      currentStatus.error = 'Cancelled by user';
      return { success: false, txId };
    }
    
    // Step 4: Mint tokens on blockchain
    console.log(`[WORKFLOW] Step 4: Minting ${amount} tokens to ${userEthAddress}...`);
    currentStatus.step = 'minting';
    
    const mintResult = await blockchain.mintStablecoin(userEthAddress, amount);
    currentStatus.txHash = mintResult.txHash;
    
    await database.updateTransactionStatus(txId, 'MINTED', mintResult.txHash);
    
    // Step 5: Wait for blockchain confirmation
    console.log(`[WORKFLOW] Step 5: Waiting for blockchain confirmation...`);
    currentStatus.step = 'confirming';
    
    const confirmation = await blockchain.waitForConfirmation(mintResult.txHash);
    
    if (!confirmation.success) {
      // Critical: mint was attempted but failed
      // This requires manual reconciliation
      await database.updateTransactionStatus(
        txId,
        'FAILED',
        mintResult.txHash,
        'Blockchain confirmation failed - REQUIRES MANUAL REVIEW'
      );
      currentStatus.step = 'failed';
      currentStatus.error = 'Mint transaction reverted';
      await notifications.sendEmail(userId, 'deposit-failed');
      throw ApplicationFailure.nonRetryable('Mint transaction reverted on blockchain - REQUIRES MANUAL REVIEW');
    }
    
    // Step 6: Verify balance
    console.log(`[WORKFLOW] Step 6: Verifying user balance...`);
    await blockchain.verifyUserBalance(userEthAddress, amount);
    
    // Step 7: Update internal state
    console.log(`[WORKFLOW] Step 7: Finalizing...`);
    await database.updateUserBalance(userId, amount);
    await database.updateTransactionStatus(txId, 'COMPLETED', mintResult.txHash);
    await bank.confirmBankDepositProcessed(bankTransactionId);
    
    // Step 8: Send success notifications
    currentStatus.step = 'completed';
    await notifications.sendEmail(userId, 'deposit-confirmed');
    await notifications.sendPushNotification(
      userId,
      `${amount} stablecoins minted successfully! Tx: ${mintResult.txHash.substring(0, 10)}...`
    );
    
    console.log(`[WORKFLOW] ✓ Deposit workflow completed successfully`);
    console.log(`[WORKFLOW] Transaction ID: ${txId}`);
    console.log(`[WORKFLOW] Ethereum TX: ${mintResult.txHash}`);
    
    return {
      success: true,
      txId,
      ethTxHash: mintResult.txHash
    };
    
  } catch (error: any) {
    console.error(`[WORKFLOW] ❌ Workflow failed:`, error.message);
    currentStatus.step = 'failed';
    currentStatus.error = error.message;
    
    // Record failure if we have a txId
    if (txId) {
      await database.updateTransactionStatus(txId, 'FAILED', undefined, error.message);
    }
    
    throw error;
  }
}
