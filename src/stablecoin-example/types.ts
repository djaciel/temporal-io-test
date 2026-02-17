export interface DepositRequest {
  userId: string;
  amount: number;
  bankTransactionId: string;
  userEthAddress: string;
}

export interface DepositStatus {
  status: 'CONFIRMED' | 'PENDING' | 'FAILED';
  amount: number;
  timestamp: Date;
}

export interface ComplianceResult {
  approved: boolean;
  reason?: string;
  riskScore: number;
}

export interface MintResult {
  txHash: string;
  blockNumber: number;
  gasUsed: string;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  amount: number;
  bankTxId: string;
  ethTxHash?: string;
  status: 'PENDING_MINT' | 'MINTED' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  createdAt: Date;
  updatedAt: Date;
  failureReason?: string;
}

export interface WorkflowStatus {
  step: 'bank_check' | 'compliance' | 'minting' | 'confirming' | 'completed' | 'failed';
  txHash?: string;
  amount: number;
  userId: string;
  error?: string;
}
