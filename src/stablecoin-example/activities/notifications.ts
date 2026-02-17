import * as fs from 'fs/promises';
import * as path from 'path';
import { DATA_FILES } from '../config';

interface Notification {
  id: string;
  userId: string;
  type: 'email' | 'push';
  template: string;
  message: string;
  timestamp: Date;
}

async function ensureDataFile(filePath: string): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  
  try {
    await fs.access(filePath);
  } catch {
    await fs.writeFile(filePath, JSON.stringify([], null, 2));
  }
}

async function saveNotification(notification: Notification): Promise<void> {
  await ensureDataFile(DATA_FILES.NOTIFICATIONS);
  const content = await fs.readFile(DATA_FILES.NOTIFICATIONS, 'utf-8');
  const notifications = JSON.parse(content);
  notifications.push(notification);
  await fs.writeFile(DATA_FILES.NOTIFICATIONS, JSON.stringify(notifications, null, 2));
}

export async function sendEmail(
  userId: string,
  template: string,
  data?: Record<string, any>
): Promise<void> {
  console.log(`[NOTIFICATIONS] 📧 Sending email to ${userId} (${template})...`);
  
  const messages: Record<string, string> = {
    'deposit-processing': '🔄 Your ${{amount}} deposit is being processed',
    'deposit-confirmed': '✅ Success! ${{amount}} USDC has been deposited to your wallet',
    'deposit-failed': '❌ Your deposit could not be completed. Please contact support.',
    'compliance-failed': '⚠️  Transaction blocked: Compliance verification required'
  };
  
  await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 400));
  
  const notification: Notification = {
    id: `email-${Date.now()}-${Math.random().toString(36).substring(7)}`,
    userId,
    type: 'email',
    template,
    message: messages[template] || 'Notification',
    timestamp: new Date()
  };
  
  await saveNotification(notification);
  console.log(`[NOTIFICATIONS] ✓ Email queued for ${userId}`);
}

export async function sendPushNotification(
  userId: string,
  message: string
): Promise<void> {
  console.log(`[NOTIFICATIONS] 📱 Push notification to ${userId}...`);
  
  await new Promise(resolve => setTimeout(resolve, 200 + Math.random() * 300));
  
  const notification: Notification = {
    id: `push-${Date.now()}-${Math.random().toString(36).substring(7)}`,
    userId,
    type: 'push',
    template: 'custom',
    message,
    timestamp: new Date()
  };
  
  await saveNotification(notification);
  console.log(`[NOTIFICATIONS] ✓ Push sent: "${message}"`);
}
