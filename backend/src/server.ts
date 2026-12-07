import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/db';
import { env } from './config/env';

const startServer = async (): Promise<void> => {
  try {
    await connectDatabase();

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(
        `[Server] Jungle Life (Sigiriya) API running on http://localhost:${env.port} (${env.nodeEnv})`
      );
    });

    const gracefulShutdown = async (signal: string): Promise<void> => {
      console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
  } catch (error) {
    console.error('[Server] Failed to start server:', error);
    process.exit(1);
  }
};

void startServer();
