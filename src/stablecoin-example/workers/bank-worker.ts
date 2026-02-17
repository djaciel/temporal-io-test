import { NativeConnection, Worker } from '@temporalio/worker';
import * as bankActivities from '../activities/bank';

async function run() {
  const connection = await NativeConnection.connect({
    address: 'localhost:7233',
  });

  try {
    const worker = await Worker.create({
      connection,
      namespace: 'default',
      taskQueue: 'bank-operations',
      activities: bankActivities,
    });

    console.log('[BANK WORKER] Started and listening on task queue: bank-operations');
    await worker.run();
  } finally {
    await connection.close();
  }
}

run().catch((err) => {
  console.error('[BANK WORKER] Failed:', err);
  process.exit(1);
});
