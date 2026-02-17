import { ComplianceResult } from '../types';
import { FAILURE_PROBABILITIES } from '../config';

function simulateFailure(probability: number): boolean {
  return Math.random() < probability;
}

export async function runComplianceCheck(
  userId: string,
  amount: number
): Promise<ComplianceResult> {
  console.log(`[COMPLIANCE] 🔍 Running AML/KYC for ${userId} ($${amount.toLocaleString()})...`);
  
  // Simulate external API call (variable delay based on "complexity")
  const delay = 1000 + Math.random() * 1500;
  await new Promise(resolve => setTimeout(resolve, delay));
  
  if (simulateFailure(FAILURE_PROBABILITIES.COMPLIANCE_CHECK)) {
    const riskScore = Math.floor(Math.random() * 20) + 75; // 75-95
    const reasons = [
      'Transaction flagged by AML system',
      'Suspicious transaction pattern detected',
      'User requires enhanced due diligence',
      'Geographic risk factor identified'
    ];
    const reason = reasons[Math.floor(Math.random() * reasons.length)];
    
    console.log(`[COMPLIANCE] ❌ REJECTED - ${reason} (Risk: ${riskScore})`);
    return {
      approved: false,
      reason,
      riskScore
    };
  }
  
  const riskScore = Math.floor(Math.random() * 30) + 10; // 10-40 (low risk)
  console.log(`[COMPLIANCE] ✓ APPROVED - Risk score: ${riskScore}/100`);
  
  return {
    approved: true,
    riskScore
  };
}

export async function checkTransactionLimits(
  userId: string,
  amount: number
): Promise<boolean> {
  console.log(`[COMPLIANCE] 📊 Checking limits for ${userId}...`);
  await new Promise(resolve => setTimeout(resolve, 200 + Math.random() * 300));
  
  // Variable daily limit between 10k-25k
  const dailyLimit = 10000 + Math.floor(Math.random() * 15000);
  const isWithinLimit = amount <= dailyLimit;
  
  if (!isWithinLimit) {
    console.log(`[COMPLIANCE] ❌ $${amount.toLocaleString()} exceeds daily limit of $${dailyLimit.toLocaleString()}`);
    return false;
  }
  
  console.log(`[COMPLIANCE] ✓ Within limits ($${amount.toLocaleString()} / $${dailyLimit.toLocaleString()} daily)`);
  return true;
}
