import { NativeConnection, Worker } from '@temporalio/worker';
import * as blockchainActivities from '../activities/blockchain';

async function run() {
  const connection = await NativeConnection.connect({
    address: 'localhost:7233',
  });

  try {
    const worker = await Worker.create({
      connection,
      namespace: 'default',
      taskQueue: 'blockchain-operations',
      activities: blockchainActivities,
    });

    console.log('[BLOCKCHAIN WORKER] Started and listening on task queue: blockchain-operations');
    await worker.run();
  } finally {
    await connection.close();
  }
}

run().catch((err) => {
  console.error('[BLOCKCHAIN WORKER] Failed:', err);
  process.exit(1);
});
