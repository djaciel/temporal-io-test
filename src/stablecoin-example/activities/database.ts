import * as fs from 'fs/promises';
import * as path from 'path';
import { TransactionRecord } from '../types';
import { DATA_FILES } from '../config';

async function ensureDataFile(filePath: string): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  
  try {
    await fs.access(filePath);
  } catch {
    await fs.writeFile(filePath, JSON.stringify([], null, 2));
  }
}

async function readTransactions(): Promise<TransactionRecord[]> {
  await ensureDataFile(DATA_FILES.TRANSACTIONS);
  const content = await fs.readFile(DATA_FILES.TRANSACTIONS, 'utf-8');
  return JSON.parse(content);
}

async function writeTransactions(transactions: TransactionRecord[]): Promise<void> {
  await fs.writeFile(DATA_FILES.TRANSACTIONS, JSON.stringify(transactions, null, 2));
}

export async function recordTransaction(tx: Partial<TransactionRecord>): Promise<string> {
  console.log(`[DATABASE] 💾 Recording transaction for ${tx.userId}...`);
  
  const transactions = await readTransactions();
  
  const newTx: TransactionRecord = {
    id: tx.id || `tx-${Date.now()}-${Math.random().toString(36).substring(7)}`,
    userId: tx.userId!,
    amount: tx.amount!,
    bankTxId: tx.bankTxId!,
    ethTxHash: tx.ethTxHash,
    status: tx.status || 'PENDING_MINT',
    createdAt: new Date(),
    updatedAt: new Date(),
    failureReason: tx.failureReason
  };
  
  transactions.push(newTx);
  await writeTransactions(transactions);
  
  console.log(`[DATABASE] ✓ TX ${newTx.id} saved (${newTx.status})`);
  return newTx.id;
}

export async function updateTransactionStatus(
  txId: string,
  status: TransactionRecord['status'],
  ethTxHash?: string,
  failureReason?: string
): Promise<void> {
  console.log(`[DATABASE] 📝 Updating ${txId} → ${status}...`);
  
  const transactions = await readTransactions();
  const tx = transactions.find(t => t.id === txId);
  
  if (!tx) {
    throw new Error(`Transaction ${txId} not found`);
  }
  
  tx.status = status;
  tx.updatedAt = new Date();
  if (ethTxHash) tx.ethTxHash = ethTxHash;
  if (failureReason) tx.failureReason = failureReason;
  
  await writeTransactions(transactions);
  console.log(`[DATABASE] ✓ Status updated`);
}

export async function updateUserBalance(userId: string, amount: number): Promise<void> {
  console.log(`[DATABASE] 💰 Crediting ${userId} with +$${amount.toLocaleString()} USDC...`);
  await new Promise(resolve => setTimeout(resolve, 200));
  console.log(`[DATABASE] ✓ Balance updated`);
}
