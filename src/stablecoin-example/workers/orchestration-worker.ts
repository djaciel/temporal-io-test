import { NativeConnection, Worker } from '@temporalio/worker';
import * as databaseActivities from '../activities/database';
import * as notificationActivities from '../activities/notifications';

async function run() {
  const connection = await NativeConnection.connect({
    address: 'localhost:7233',
  });

  try {
    const worker = await Worker.create({
      connection,
      namespace: 'default',
      taskQueue: 'orchestration',
      workflowsPath: require.resolve('../workflows'),
      activities: {
        ...databaseActivities,
        ...notificationActivities
      },
    });

    console.log('[ORCHESTRATION WORKER] Started and listening on task queue: orchestration');
    await worker.run();
  } finally {
    await connection.close();
  }
}

run().catch((err) => {
  console.error('[ORCHESTRATION WORKER] Failed:', err);
  process.exit(1);
});
