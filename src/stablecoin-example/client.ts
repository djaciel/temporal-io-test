import { Client, Connection } from '@temporalio/client';
import { depositToStablecoinWorkflow, statusQuery } from './workflows';
import { DepositRequest } from './types';
import { generateDepositData } from './mock-data-generator';

async function simulateDeposit() {
  // Generate realistic mock data
  const mockData = generateDepositData();
  const { userId, amount, bankTransactionId, userEthAddress, fullName, email } = mockData;
  
  console.log('\n='.repeat(60));
  console.log('🏦 SIMULATING STABLECOIN DEPOSIT');
  console.log('='.repeat(60));
  console.log(`👤 User: ${fullName} (${userId})`);
  console.log(`📧 Email: ${email}`);
  console.log(`💰 Amount: $${amount.toLocaleString()}`);
  console.log(`🏦 Bank TX: ${bankTransactionId}`);
  console.log(`🔗 ETH Address: ${userEthAddress}`);
  console.log('='.repeat(60) + '\n');
  
  const connection = await Connection.connect({ address: 'localhost:7233' });
  
  const client = new Client({
    connection,
  });
  
  const request: DepositRequest = {
    userId,
    amount,
    bankTransactionId,
    userEthAddress
  };
  
  // Use bankTransactionId as workflowId for idempotency
  const workflowId = `deposit-${bankTransactionId}`;
  let queryInterval: NodeJS.Timeout | undefined;
  
  try {
    const handle = await client.workflow.start(depositToStablecoinWorkflow, {
      taskQueue: 'orchestration',
      args: [request],
      workflowId,
      // Timeout de seguridad: si el workflow no termina en 15 minutos, falla
      workflowExecutionTimeout: '15 minutes',
    });
    
    console.log(`✓ Workflow started: ${handle.workflowId}`);
    console.log(`📊 View in UI: http://localhost:8233/namespaces/default/workflows/${handle.workflowId}\n`);
    
    // Query status while running
    let lastStep = '';
    queryInterval = setInterval(async () => {
      try {
        const status = await handle.query(statusQuery);
        if (status.step !== lastStep) {
          console.log(`[${new Date().toISOString().substring(11, 19)}] 📍 ${status.step.toUpperCase()}`);
          lastStep = status.step;
        }
      } catch (error) {
        // Workflow might have completed
        clearInterval(queryInterval);
      }
    }, 1000);
    
    // Wait for result with timeout
    const timeoutMs = 3 * 60 * 1000; // 3 minutos máximo de espera del cliente
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Client timeout: Workflow taking too long')), timeoutMs);
    });
    
    const result = await Promise.race([
      handle.result(),
      timeoutPromise
    ]);
    
    clearInterval(queryInterval);
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ DEPOSIT COMPLETED SUCCESSFULLY');
    console.log('='.repeat(60));
    console.log(`👤 User: ${fullName}`);
    console.log(`💰 Amount: $${amount.toLocaleString()} USDC`);
    console.log(`📝 Internal TX ID: ${result.txId}`);
    console.log(`🔗 Ethereum TX: ${result.ethTxHash}`);
    console.log(`🏦 Bank TX: ${bankTransactionId}`);
    console.log('='.repeat(60) + '\n');
    
  } catch (error: any) {
    if (queryInterval) clearInterval(queryInterval);
    
    console.error('\n' + '='.repeat(60));
    console.error('❌ WORKFLOW FAILED');
    console.error('='.repeat(60));
    
    // Determine error type
    if (error.name === 'WorkflowFailedError' && error.cause) {
      const cause = error.cause;
      
      // ApplicationFailure = business logic error (no retry)
      if (cause.name === 'ApplicationFailure') {
        console.error('Type: Business Logic Error (No Retry)');
        console.error(`Reason: ${cause.message}`);
        
        // Show specific guidance based on error
        if (cause.message.includes('Compliance')) {
          console.error('\n💡 Action Required: Transaction flagged by compliance system');
          console.error('   - User may need additional KYC verification');
          console.error('   - Check AML screening results');
        } else if (cause.message.includes('MANUAL REVIEW')) {
          console.error('\n⚠️  CRITICAL: Requires manual reconciliation');
          console.error('   - Blockchain transaction may have consumed gas');
          console.error('   - Check transaction status on blockchain explorer');
          console.error('   - Review internal transaction records');
        } else if (cause.message.includes('limits')) {
          console.error('\n💡 Action Required: Transaction exceeds limits');
          console.error('   - Check user daily/monthly limits');
          console.error('   - User may need limit increase');
        }
      } else {
        // Other error types
        console.error('Type: Technical Error (Retried and Failed)');
        console.error(`Reason: ${cause.message || error.message}`);
        console.error('\n💡 Action Required: Technical issue - check worker logs');
      }
    } else if (error.message?.includes('Client timeout')) {
      console.error('Type: Client Timeout');
      console.error(`Reason: Workflow did not complete within 3 minutes`);
      console.error(`\n💡 Workflow is still running: http://localhost:8233/namespaces/default/workflows/${workflowId}`);
      console.error('   You can check the status in Temporal UI');
    } else {
      console.error('Type: Unknown Error');
      console.error(`Reason: ${error.message}`);
    }
    
    console.error('\nWorkflow ID: ' + workflowId);
    console.error('Temporal UI: http://localhost:8233');
    console.error('='.repeat(60) + '\n');
  }
}

// Allow multiple deposits simulation
const args = process.argv.slice(2);
const numDeposits = args.length > 0 ? parseInt(args[0]) : 1;

async function run() {
  for (let i = 0; i < numDeposits; i++) {
    if (i > 0) {
      console.log(`\nWaiting 3 seconds before next deposit...\n`);
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
    await simulateDeposit();
  }
}

run().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
