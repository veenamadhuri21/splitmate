import 'dotenv/config';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import Settlement from './models/Settlement.js';

const port = Number(process.env.PORT) || 5000;

async function startServer() {
  await connectDatabase();
  await Settlement.createIndexes();
  const app = createApp();

  app.listen(port, () => {
    console.log(`SplitMate API listening on port ${port}`);
  });
}

startServer().catch((error) => {
  console.error('Unable to start SplitMate API:', error.message);
  process.exit(1);
});
