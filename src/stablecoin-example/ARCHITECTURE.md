# Architecture Deep Dive

Technical details about the stablecoin deposit system implementation.

## Table of Contents
- [Workflow Design](#workflow-design)
- [Error Handling Strategy](#error-handling-strategy)
- [Workers and Task Queues](#workers-and-task-queues)
- [Mock Data Generation](#mock-data-generation)
- [Client Improvements](#client-improvements)

---

## Workflow Design

### Main Workflow: `depositToStablecoinWorkflow`

Located in `workflows.ts`, this orchestrates the entire deposit process.

#### Key Characteristics
- **Deterministic**: Same inputs always produce same outputs
- **Durable**: Survives crashes and restarts
- **Stateful**: Can be queried and signaled during execution
- **Compensating**: Reverses operations on failure

#### Workflow Steps

```typescript
1. Send initial notification
2. Check bank deposit
   └─ If failed → Notify and exit
3. Check transaction limits
   └─ If exceeded → Reverse deposit and exit
4. Run compliance check (AML/KYC)
   └─ If failed → Reverse deposit and exit
5. Record transaction in database
6. Check for cancellation signal
   └─ If cancelled → Mark cancelled and exit
7. Mint stablecoin on blockchain
8. Wait for blockchain confirmation
   └─ If reverted → Mark for manual review and exit
9. Verify user balance
10. Update internal state
11. Confirm to bank
12. Send success notifications
```

#### State Management

```typescript
let currentStatus: WorkflowStatus = {
  step: 'bank_check',
  amount,
  userId
};
```

The workflow tracks its current step, allowing real-time queries from clients.

#### Query Handler

```typescript
setHandler(statusQuery, () => currentStatus);
```

Clients can query the workflow status without affecting execution:
```typescript
const status = await handle.query(statusQuery);
// { step: 'minting', txHash: '0x...', amount: 1000, userId: 'alice...' }
```

#### Signal Handler

```typescript
setHandler(cancelSignal, () => {
  shouldCancel = true;
});
```

Allows external cancellation before expensive operations (minting).

---

## Error Handling Strategy

### Three Timeout Levels

```
┌─────────────────────────────────────────┐
│ Workflow: 15 min (safety net)          │
│  ┌─────────────────────────────────┐   │
│  │ Client: 3 min (UX)              │   │
│  │  ┌─────────────────────────┐    │   │
│  │  │ Activity: 30s-5min      │    │   │
│  │  └─────────────────────────┘    │   │
│  └─────────────────────────────────┘   │
└─────────────────────────────────────────┘
```

**Why three levels?**
1. **Activity**: Prevents individual operations from hanging
2. **Client**: Provides quick feedback to users
3. **Workflow**: Safety net to kill zombie workflows

### Error Types

#### 1. Business Logic Errors (No Retry)

```typescript
throw ApplicationFailure.nonRetryable('Compliance check failed');
```

**When to use:**
- User fails compliance
- Transaction exceeds limits
- Mint transaction reverted (requires manual review)
- Any decision based on business rules

**Why no retry?**
- Retrying won't change the outcome
- The failure is a decision, not a transient error

**Example:**
```typescript
if (!complianceResult.approved) {
  await bank.reverseBankDeposit(bankTxId);
  await notifications.sendEmail(userId, 'compliance-failed');
  throw ApplicationFailure.nonRetryable(
    `Compliance failed: ${complianceResult.reason}`
  );
}
```

#### 2. Technical Errors (Auto Retry)

```typescript
throw new Error('RPC timeout'); // Will retry automatically
```

**When to use:**
- Network timeouts
- Database connection lost
- External API temporarily down
- Blockchain node unavailable

**Why retry?**
- Transient errors often resolve themselves
- Infrastructure issues are temporary

**Retry Configuration:**
```typescript
const blockchain = proxyActivities<typeof blockchainActivities>({
  startToCloseTimeout: '5 minutes',
  retry: {
    maximumAttempts: 5,
    initialInterval: '2 seconds',
    maximumInterval: '30 seconds',
    backoffCoefficient: 2
  }
});
```

**Backoff sequence:**
- Attempt 1: Immediate
- Attempt 2: +2s
- Attempt 3: +4s
- Attempt 4: +8s
- Attempt 5: +16s

### Error Detection in Client

```typescript
catch (error: any) {
  if (error.name === 'WorkflowFailedError' && error.cause) {
    if (error.cause.name === 'ApplicationFailure') {
      // Business logic error - provide specific guidance
      if (error.cause.message.includes('Compliance')) {
        console.error('💡 Check KYC verification');
      } else if (error.cause.message.includes('MANUAL REVIEW')) {
        console.error('⚠️ Requires reconciliation');
      }
    } else {
      // Technical error - check infrastructure
      console.error('💡 Check worker logs');
    }
  }
}
```

---

## Workers and Task Queues

### Why Separate Workers?

#### 1. Credential Isolation
```typescript
// Bank worker has bank API credentials
// Blockchain worker has private keys
// Compliance worker has third-party service keys
// Orchestration worker only has DB credentials
```

**Security benefit:** If one worker is compromised, others remain secure.

#### 2. Independent Scaling

```bash
# High blockchain load? Start more blockchain workers
docker run worker:blockchain # Instance 1
docker run worker:blockchain # Instance 2
docker run worker:blockchain # Instance 3
```

Temporal automatically load-balances across workers on the same task queue.

#### 3. Resource Requirements

```
Bank Worker:        Low CPU, Low Memory
Compliance Worker:  Low CPU, Medium Memory (ML models)
Blockchain Worker:  High CPU, High Memory (crypto operations)
Orchestration:      Low CPU, Medium Memory
```

Each can run on appropriately sized infrastructure.

### Task Queue Routing

```typescript
// Workflow specifies which queue for each activity
const bank = proxyActivities<typeof bankActivities>({
  taskQueue: 'bank-operations'  // Routed to bank-worker
});

const blockchain = proxyActivities<typeof blockchainActivities>({
  taskQueue: 'blockchain-operations'  // Routed to blockchain-worker
});
```

**Flow:**
1. Workflow calls `bank.checkBankDeposit()`
2. Task placed on `bank-operations` queue
3. Bank worker polls queue and executes
4. Result returned to workflow
5. Workflow continues to next step

### Worker Registration

Each worker registers which activities it can execute:

```typescript
// bank-worker.ts
const worker = await Worker.create({
  taskQueue: 'bank-operations',
  activities: {
    checkBankDeposit,
    reverseBankDeposit,
    confirmBankDepositProcessed
  }
});
```

**Critical:** All workers on same queue must register the same activities.

---

## Mock Data Generation

### Realistic User Generation

```typescript
export function generateUserId(): string {
  const firstName = FIRST_NAMES[random()];
  const lastName = LAST_NAMES[random()];
  const randomNum = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
  return `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${randomNum}`;
}
```

**Output:** `alice.johnson.3847`, `bob.garcia.7291`

**Benefit:** Logs are easier to follow when testing multiple deposits.

### Amount Distribution

```typescript
const AMOUNT_RANGES = [
  { min: 50, max: 200, weight: 0.3 },      // 30% small
  { min: 200, max: 1000, weight: 0.4 },    // 40% medium
  { min: 1000, max: 5000, weight: 0.2 },   // 20% large
  { min: 5000, max: 20000, weight: 0.1 }   // 10% very large
];
```

**Why weighted?**
- Mimics real-world distribution
- Tests edge cases (large amounts hit limits more often)
- More realistic for demos

### Bank Transaction IDs

```typescript
export function generateBankTxId(): string {
  const prefix = ['ACH', 'WIRE', 'SWIFT', 'SEPA'][random()];
  const timestamp = Date.now().toString().slice(-8);
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}
```

**Output:** `ACH-71273193-8FD2A9`, `WIRE-71273194-B3E7C2`

**Benefit:** Looks like real bank transaction IDs in logs.

### Ethereum Addresses

```typescript
export function generateEthAddress(): string {
  return '0x' + Array.from({ length: 40 }, () => 
    Math.floor(Math.random() * 16).toString(16)
  ).join('');
}
```

**Output:** Valid 40-character hex address with `0x` prefix.

### Variable Delays

Activities use random delays to simulate real-world variability:

```typescript
// Bank check: 0.8s - 1.6s
const delay = 800 + Math.random() * 800;
await new Promise(resolve => setTimeout(resolve, delay));

// Compliance: 1s - 2.5s (simulates ML model)
const delay = 1000 + Math.random() * 1500;
```

**Benefit:** More realistic testing, catches race conditions.

---

## Client Improvements

### Problem: Long Wait Times

**Original:** Client waits up to 15 minutes (workflow timeout).

**Issue:** Poor user experience - users don't want to wait that long.

### Solution: Client Timeout

```typescript
const timeoutMs = 3 * 60 * 1000; // 3 minutes
const timeoutPromise = new Promise<never>((_, reject) => {
  setTimeout(() => reject(new Error('Client timeout')), timeoutMs);
});

const result = await Promise.race([
  handle.result(),
  timeoutPromise
]);
```

**Behavior:**
- If workflow completes within 3 min → Client shows result
- If workflow takes longer → Client times out and shows UI link
- Workflow continues running in background

**Key insight:** Client timeout ≠ Workflow timeout

### Progress Display

**Problem:** Users see nothing for several seconds.

**Solution:** Real-time status updates.

```typescript
const queryInterval = setInterval(async () => {
  const status = await handle.query(statusQuery);
  if (status.step !== lastStep) {
    console.log(`[${timestamp}] 📍 ${status.step.toUpperCase()}`);
    lastStep = status.step;
  }
}, 1000);
```

**Output:**
```
[20:15:30] 📍 BANK_CHECK
[20:15:32] 📍 COMPLIANCE
[20:15:35] 📍 MINTING
[20:15:40] 📍 CONFIRMING
```

**Benefit:** Users know progress is happening.

### Detailed Error Messages

Instead of generic "failed", provide actionable guidance:

```typescript
if (cause.message.includes('Compliance')) {
  console.error('💡 Action Required: Transaction flagged by compliance system');
  console.error('   - User may need additional KYC verification');
  console.error('   - Check AML screening results');
}
```

**Benefit:** Developers/operators know exactly what to do next.

### Link to Temporal UI

```typescript
console.log(`📊 View in UI: http://localhost:8233/namespaces/default/workflows/${workflowId}`);
```

**Benefit:** Even if client times out, user can check workflow status in UI.

---

## Best Practices Demonstrated

### 1. Idempotency

```typescript
const workflowId = `deposit-${bankTransactionId}`;
```

Using bank transaction ID as workflow ID ensures:
- Same deposit can't run twice
- Safe to retry client requests
- Automatic deduplication

### 2. Compensation

```typescript
if (!complianceResult.approved) {
  await bank.reverseBankDeposit(bankTxId);  // Undo previous step
  throw ApplicationFailure.nonRetryable('Compliance failed');
}
```

Implements the Saga pattern for distributed transactions.

### 3. Observability

- **Logs:** Structured with emojis and context
- **Queries:** Real-time status without side effects
- **Signals:** External control of running workflows
- **Persistence:** All transactions saved to JSON

### 4. Separation of Concerns

```
workflows.ts     → Orchestration logic only
activities/*.ts  → Business logic with side effects
workers/*.ts     → Runtime configuration
config.ts        → All configurable values
```

Each file has a single responsibility.

### 5. Type Safety

```typescript
import type * as activities from './activities';
const { greet } = proxyActivities<typeof activities>({...});
```

Full TypeScript type checking across workflow/activity boundaries.

---

## Performance Considerations

### Activity Parallelization

Currently sequential:
```typescript
await bank.checkBankDeposit(bankTxId);
await compliance.runComplianceCheck(userId, amount);
```

Could be parallel if independent:
```typescript
const [bankResult, complianceResult] = await Promise.all([
  bank.checkBankDeposit(bankTxId),
  compliance.runComplianceCheck(userId, amount)
]);
```

**Trade-off:** Parallel = faster, but wastes compliance check if bank fails.

### Worker Pools

Start multiple workers on same queue:
```bash
# Terminal 1
pnpm stablecoin:blockchain

# Terminal 2
pnpm stablecoin:blockchain

# Terminal 3
pnpm stablecoin:blockchain
```

Temporal load-balances automatically.

### Database Batching

Current: One write per transaction.

Production: Could batch writes:
```typescript
// Batch 100 transactions into single DB write
const batch = [];
for (let i = 0; i < 100; i++) {
  batch.push(await workflow.result());
}
await database.batchWrite(batch);
```

---

## Testing Strategy

### Unit Tests (Not Implemented)

Test individual activities:
```typescript
it('should reverse bank deposit', async () => {
  await reverseBankDeposit('ACH-123');
  // Assert API was called correctly
});
```

### Integration Tests (Manual)

Test full workflow with different failure scenarios:
```bash
# All failures at 0% - should succeed
pnpm stablecoin:deposit 10

# All failures at 100% - should fail at first step
pnpm stablecoin:deposit 10
```

### Chaos Testing

Kill workers during execution to test durability:
```bash
# Start deposit
pnpm stablecoin:deposit

# Kill orchestration worker (Ctrl+C)
# Start it again
pnpm stablecoin:orchestration

# Workflow should continue from where it stopped
```

---

## Security Considerations

### Secrets Management

Current (example only):
```typescript
address: 'localhost:7233'  // Hardcoded
```

Production should use:
```typescript
address: process.env.TEMPORAL_ADDRESS
```

### Activity Permissions

Each worker should have minimal permissions:
- Bank worker: Only bank API access
- Blockchain worker: Only mint permission (not transfer)
- Compliance worker: Read-only compliance API

### Input Validation

All activities should validate inputs:
```typescript
export async function mintStablecoin(address: string, amount: number) {
  if (!isValidAddress(address)) {
    throw new Error('Invalid address');
  }
  if (amount <= 0 || amount > MAX_MINT) {
    throw new Error('Invalid amount');
  }
  // ... rest of logic
}
```

---

## Monitoring and Alerting

### What to Monitor

1. **Workflow Success Rate**
   - Alert if < 90% success rate

2. **Activity Latency**
   - P50, P95, P99 for each activity
   - Alert if blockchain operations > 5 min

3. **Queue Depth**
   - Alert if tasks waiting > 1 minute

4. **Failed Workflows**
   - Alert on any `ApplicationFailure` with "MANUAL REVIEW"

### Metrics to Track

```typescript
// Example with Prometheus
metrics.workflowDuration.observe(duration);
metrics.activityRetries.inc({ activity: 'mintStablecoin' });
metrics.complianceRejections.inc({ reason: 'AML' });
```

### Log Aggregation

Production should send logs to centralized system:
- Datadog
- ELK Stack
- CloudWatch

Current implementation logs to console only.

---

## Further Reading

- [Temporal Best Practices](https://docs.temporal.io/dev-guide/go/best-practices)
- [Saga Pattern](https://microservices.io/patterns/data/saga.html)
- [Circuit Breaker Pattern](https://martinfowler.com/bliki/CircuitBreaker.html)
- [Idempotency](https://stripe.com/blog/idempotency)
