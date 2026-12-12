import { env } from './config/env';
import app from './app';

const server = app.listen(env.port, () => {
  console.log(`Server listening on port ${env.port} (${env.nodeEnv})`);
});

export default server;
