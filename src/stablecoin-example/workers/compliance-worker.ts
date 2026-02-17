import { NativeConnection, Worker } from '@temporalio/worker';
import * as complianceActivities from '../activities/compliance';

async function run() {
  const connection = await NativeConnection.connect({
    address: 'localhost:7233',
  });

  try {
    const worker = await Worker.create({
      connection,
      namespace: 'default',
      taskQueue: 'compliance-operations',
      activities: complianceActivities,
    });

    console.log('[COMPLIANCE WORKER] Started and listening on task queue: compliance-operations');
    await worker.run();
  } finally {
    await connection.close();
  }
}

run().catch((err) => {
  console.error('[COMPLIANCE WORKER] Failed:', err);
  process.exit(1);
});
