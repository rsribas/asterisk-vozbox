import { createApp } from './app';
import { env } from './config/env';
import { isCdrAvailable, testDatabaseConnection } from './config/database';
import './models';

async function bootstrap(): Promise<void> {
  try {
    await testDatabaseConnection();
  } catch (error) {
    console.error('Falha ao conectar no MySQL da aplicação:', error);
    process.exit(1);
  }

  const app = createApp();

  app.listen(env.port, () => {
    console.log(`Servidor VozBox rodando em http://localhost:${env.port}`);
    console.log(`Ambiente: ${env.nodeEnv}`);
    console.log(`CDR: ${isCdrAvailable() ? 'conectado' : 'indisponível (rotas CDR em 503)'}`);
  });
}

bootstrap();
