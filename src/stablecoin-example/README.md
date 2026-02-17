# Stablecoin Deposit System - Temporal Example

A complete example of a **fiat-to-stablecoin deposit workflow** using Temporal. This demonstrates how to build a reliable, distributed system that handles bank deposits, compliance checks, blockchain minting, and compensating transactions.

## What This Example Shows

- **Workflows**: Orchestrate complex multi-step processes
- **Activities**: Execute operations with side effects (bank, blockchain, database)
- **Workers**: Distributed processing with task queues
- **Error Handling**: Business vs technical errors, automatic retries
- **Compensation**: Reverse operations when something fails (Saga pattern)
- **Idempotency**: Prevent duplicate deposits
- **Real-time Monitoring**: Query workflow status while running

## Quick Start (3 Steps)

### 1. Start Temporal Server
```bash
docker run -p 7233:7233 -p 8233:8233 temporalio/auto-setup:latest
```

### 2. Start All Workers
```bash
./src/stablecoin-example/start-all-workers.sh
```

### 3. Simulate a Deposit
```bash
# Single deposit
pnpm stablecoin:deposit

# Multiple deposits
pnpm stablecoin:deposit 5
```

### View Results
```bash
./src/stablecoin-example/view-results.sh
```

## How It Works

### The Flow
```
User deposits $1,000 fiat
    ↓
Bank confirms deposit
    ↓
Compliance checks (AML/KYC)
    ↓
Mint 1,000 USDC on Ethereum
    ↓
Wait for blockchain confirmation
    ↓
Update user balance
    ↓
Send notifications
```

### Example Output (Success)
```
============================================================
🏦 SIMULATING STABLECOIN DEPOSIT
============================================================
👤 User: Emma Martinez (emma.martinez.3847)
📧 Email: emma.martinez.3847@gmail.com
💰 Amount: $1,250
🏦 Bank TX: ACH-71273193-8FD2A9
🔗 ETH Address: 0xa7b3c2d1e4f5g6h7...
============================================================

[20:15:30] 📍 BANK_CHECK
[20:15:32] 📍 COMPLIANCE
[20:15:35] 📍 MINTING
[20:15:40] 📍 CONFIRMING
[20:15:45] 📍 COMPLETED

============================================================
✅ DEPOSIT COMPLETED SUCCESSFULLY
============================================================
👤 User: Emma Martinez
💰 Amount: $1,250 USDC
📝 Internal TX ID: tx-1771273193365-a7b3c2
🔗 Ethereum TX: 0x9f8e7d6c5b4a...
🏦 Bank TX: ACH-71273193-8FD2A9
============================================================
```

### Example Output (Failure)
```
[20:16:12] 📍 COMPLIANCE
[COMPLIANCE] ❌ REJECTED - Geographic risk factor identified

============================================================
❌ WORKFLOW FAILED
============================================================
Type: Business Logic Error (No Retry)
Reason: Compliance check failed

💡 Action Required: Transaction flagged by compliance system
   - User may need additional KYC verification
   - Check AML screening results

Workflow ID: deposit-ACH-71273193-8FD2A9
Temporal UI: http://localhost:8233
============================================================
```

## Key Features

### 1. Intelligent Error Handling
- **Business Errors** (compliance fails): No retry - fails immediately
- **Technical Errors** (network timeout): Automatic retry with backoff
- **Client Timeout**: 3 minutes max wait time
- **Workflow Timeout**: 15 minutes safety net

### 2. Compensation (Saga Pattern)
When compliance fails after bank confirmation:
```typescript
// Automatically reverses the bank deposit
await bank.reverseBankDeposit(bankTxId);
await notifications.sendEmail(userId, 'compliance-failed');
throw ApplicationFailure.nonRetryable('Compliance failed');
```

### 3. Realistic Mock Data
- Real names: Alice Johnson, Bob Garcia, Charlie Rodriguez...
- Bank TX formats: ACH-xxx, WIRE-xxx, SWIFT-xxx, SEPA-xxx
- Realistic amounts: Distributed as 30% small, 40% medium, 20% large, 10% very large
- Valid Ethereum addresses and transaction hashes

### 4. Failure Simulation (Configurable)
Default probabilities in `config.ts`:
- Bank deposit check: 20%
- Compliance check: 20%
- Mint transaction: 20%
- Blockchain confirmation: 10%

Adjust these to test different scenarios.

### 5. Data Persistence
All transactions and notifications are saved to JSON files:
- `data/transactions.json` - All transaction records
- `data/notifications.json` - All sent notifications

## Architecture Overview

### Workers (4 Separate Processes)

```
orchestration-worker → Executes workflows + DB + notifications
bank-worker          → Bank operations only
blockchain-worker    → Blockchain operations only
compliance-worker    → Compliance checks only
```

**Why separate workers?**
- Isolate credentials (bank API keys, blockchain private keys)
- Scale independently (more blockchain workers during high load)
- Different resource requirements

### Task Queues

```
CLIENT
  │
  └─→ "orchestration" queue
         │
         ├─→ "bank-operations" → bank-worker
         ├─→ "blockchain-operations" → blockchain-worker
         ├─→ "compliance-operations" → compliance-worker
         └─→ "orchestration" → database + notifications
```

### File Structure
```
src/stablecoin-example/
├── workflows.ts              → Main workflow logic
├── client.ts                 → Deposit simulation script
├── config.ts                 → Failure rates, timeouts, retries
├── types.ts                  → TypeScript interfaces
├── mock-data-generator.ts    → Realistic test data
│
├── activities/
│   ├── bank.ts              → Bank deposit operations
│   ├── blockchain.ts        → Ethereum minting operations
│   ├── compliance.ts        → AML/KYC checks
│   ├── database.ts          → Transaction persistence
│   └── notifications.ts     → Email and push notifications
│
├── workers/
│   ├── orchestration-worker.ts
│   ├── bank-worker.ts
│   ├── blockchain-worker.ts
│   └── compliance-worker.ts
│
├── data/                     → Generated at runtime
│   ├── transactions.json
│   └── notifications.json
│
└── scripts/
    ├── start-all-workers.sh  → Start all workers
    └── view-results.sh       → View transaction data
```

## Configuration

### Adjust Failure Rates
Edit `config.ts`:
```typescript
export const FAILURE_PROBABILITIES = {
  BANK_DEPOSIT_CHECK: 0.5,      // 50% failure rate
  COMPLIANCE_CHECK: 0.5,
  MINT_TRANSACTION: 0.5,
  BLOCKCHAIN_CONFIRMATION: 0.5
};
```

### Adjust Timeouts
Edit `config.ts`:
```typescript
export const TIMEOUTS = {
  BANK_CHECK: '30 seconds',
  COMPLIANCE: '1 minute',
  MINT: '10 minutes',          // Increase if needed
  CONFIRMATION: '15 minutes',
  NOTIFICATION: '30 seconds'
};
```

### Adjust Retry Policy
Edit `config.ts`:
```typescript
export const RETRY_POLICY = {
  maximumAttempts: 5,           // More retries
  initialInterval: '5 seconds',
  maximumInterval: '1 minute',
  backoffCoefficient: 2
};
```

## Testing Scenarios

### Test 1: All Success
```bash
# Set failure to 0%
# Edit config.ts: FAILURE_PROBABILITIES = { ...: 0.0 }
pnpm stablecoin:deposit 5
# All 5 should succeed
```

### Test 2: Frequent Failures
```bash
# Set failure to 80%
# Edit config.ts: FAILURE_PROBABILITIES = { ...: 0.8 }
pnpm stablecoin:deposit 10
# Most will fail, observe different failure types
```

### Test 3: Idempotency
```bash
# Run same deposit twice
pnpm stablecoin:deposit
# Note the workflow ID, try to start it again with same bank TX ID
# Temporal will prevent duplicate
```

## Monitoring

### Temporal Web UI
Open http://localhost:8233 to:
- View all workflows
- See execution history
- Debug failures
- Check retry attempts

### View Data Files
```bash
# Transactions
cat src/stablecoin-example/data/transactions.json | jq

# Notifications
cat src/stablecoin-example/data/notifications.json | jq

# Or use the helper script
./src/stablecoin-example/view-results.sh
```

## npm Scripts

```json
{
  "stablecoin:orchestration": "Start orchestration worker",
  "stablecoin:bank": "Start bank worker",
  "stablecoin:blockchain": "Start blockchain worker",
  "stablecoin:compliance": "Start compliance worker",
  "stablecoin:deposit": "Simulate deposit"
}
```

## Common Issues

### Workers not connecting
- Ensure Temporal is running: `curl http://localhost:8233`
- Check all 4 workers are running

### Workflows not appearing in UI
- UI is on port 8233, not 7233
- Open http://localhost:8233

### TypeScript errors
```bash
pnpm tsc --noEmit
```

## Learning Path

1. **Run a successful deposit** - See the complete flow
2. **Run until one fails** - Understand compensation
3. **Open Temporal UI** - See workflow history
4. **Check data files** - See persisted transactions
5. **Modify failure rates** - Test different scenarios
6. **Read workflows.ts** - Understand orchestration logic
7. **Kill a worker** - See another worker pick up the task

## Production Considerations

This is an **educational example**. For production:

- [ ] Use real bank APIs (not mocks)
- [ ] Use real blockchain integration (ethers.js, web3.js)
- [ ] Add proper database (PostgreSQL, MongoDB)
- [ ] Implement real compliance providers (Chainalysis, etc)
- [ ] Add authentication and authorization
- [ ] Use environment variables for secrets
- [ ] Add proper logging (Winston, Pino)
- [ ] Add metrics and monitoring
- [ ] Use TLS for Temporal connections
- [ ] Implement proper error alerting
- [ ] Add transaction reconciliation processes

## Resources

- [Temporal Documentation](https://docs.temporal.io)
- [TypeScript SDK](https://typescript.temporal.io)
- [ARCHITECTURE.md](./ARCHITECTURE.md) - Deep dive into implementation details

## License

MIT - Educational purposes
