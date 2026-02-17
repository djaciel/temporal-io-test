import { MintResult } from '../types';
import { FAILURE_PROBABILITIES } from '../config';
import { generateEthTxHash, generateBlockNumber } from '../mock-data-generator';

function simulateFailure(probability: number): boolean {
  return Math.random() < probability;
}

function generateRealisticGasUsed(): string {
  // ERC20 mint typically uses 50k-70k gas
  const baseGas = 50000;
  const variableGas = Math.floor(Math.random() * 20000);
  return (baseGas + variableGas).toString();
}

export async function mintStablecoin(
  userAddress: string,
  amount: number
): Promise<MintResult> {
  console.log(`[BLOCKCHAIN] Minting ${amount} USDC to ${userAddress.substring(0, 10)}...`);
  
  // Simulate blockchain delay (variable)
  const delay = 1500 + Math.random() * 1500; // 1.5-3 segundos
  await new Promise(resolve => setTimeout(resolve, delay));
  
  if (simulateFailure(FAILURE_PROBABILITIES.MINT_TRANSACTION)) {
    console.log(`[BLOCKCHAIN] ❌ Mint transaction FAILED (insufficient gas or contract error)`);
    throw new Error('Mint transaction failed: gas estimation error');
  }
  
  const txHash = generateEthTxHash();
  const blockNumber = generateBlockNumber();
  const gasUsed = generateRealisticGasUsed();
  
  console.log(`[BLOCKCHAIN] ✓ Mint transaction submitted`);
  console.log(`[BLOCKCHAIN]   TX Hash: ${txHash.substring(0, 16)}...`);
  console.log(`[BLOCKCHAIN]   Gas Used: ${parseInt(gasUsed).toLocaleString()} wei`);
  
  return {
    txHash,
    blockNumber,
    gasUsed
  };
}

export async function waitForConfirmation(txHash: string): Promise<{ success: boolean }> {
  const shortHash = `${txHash.substring(0, 10)}...${txHash.substring(txHash.length - 8)}`;
  console.log(`[BLOCKCHAIN] Waiting for confirmation of ${shortHash}...`);
  
  // Simulate waiting for block confirmations (variable time)
  const confirmations = 3;
  for (let i = 1; i <= confirmations; i++) {
    await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 400));
    if (i < confirmations) {
      console.log(`[BLOCKCHAIN]   ${i}/${confirmations} confirmations...`);
    }
  }
  
  if (simulateFailure(FAILURE_PROBABILITIES.BLOCKCHAIN_CONFIRMATION)) {
    console.log(`[BLOCKCHAIN] ❌ Transaction ${shortHash} REVERTED`);
    return { success: false };
  }
  
  console.log(`[BLOCKCHAIN] ✓ Transaction ${shortHash} CONFIRMED (${confirmations} blocks)`);
  return { success: true };
}

export async function verifyUserBalance(
  userAddress: string,
  expectedAmount: number
): Promise<boolean> {
  const shortAddress = `${userAddress.substring(0, 6)}...${userAddress.substring(userAddress.length - 4)}`;
  console.log(`[BLOCKCHAIN] Verifying balance for ${shortAddress}...`);
  await new Promise(resolve => setTimeout(resolve, 500));
  
  // Mock: always return true if we got here
  console.log(`[BLOCKCHAIN] ✓ Balance verified: ${expectedAmount.toLocaleString()} USDC`);
  return true;
}
