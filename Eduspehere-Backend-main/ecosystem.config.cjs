module.exports = {
  apps: [
    {
      name: 'Backend API Server',
      script: 'app.js',
      interpreter: 'node', // explicitly use node
      interpreter_args: '--import ./loader.js', // pass import option correctly
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: 'production',
      },
    },
    {
      name: 'Backend Queue Worker',
      script: './src/queues/workers/queue.worker.js',
      interpreter: 'node',
      interpreter_args: '--import ./loader.js',
      autorestart: true,
      watch: false,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
