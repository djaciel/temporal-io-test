export const FAILURE_PROBABILITIES = {
  BANK_DEPOSIT_CHECK: 0.2,    // 20% chance of bank check failure
  COMPLIANCE_CHECK: 0.2,       // 20% chance of compliance failure
  MINT_TRANSACTION: 0.2,       // 20% chance of mint failure
  BLOCKCHAIN_CONFIRMATION: 0.1 // 10% chance of confirmation failure
};

export const TIMEOUTS = {
  BANK_CHECK: '30 seconds',
  COMPLIANCE: '1 minute',
  MINT: '5 minutes',
  CONFIRMATION: '10 minutes',
  NOTIFICATION: '30 seconds'
};

export const RETRY_POLICY = {
  maximumAttempts: 3,
  initialInterval: '2 seconds',
  maximumInterval: '30 seconds',
  backoffCoefficient: 2
};

export const DATA_FILES = {
  TRANSACTIONS: 'src/stablecoin-example/data/transactions.json',
  NOTIFICATIONS: 'src/stablecoin-example/data/notifications.json',
  METRICS: 'src/stablecoin-example/data/metrics.json'
};
