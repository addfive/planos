module.exports = {
  apps: [
    {
      name: "planos",
      script: "node_modules/next/dist/bin/next",
      args: `start -H 0.0.0.0 -p ${process.env.APP_PORT || 3000}`,
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        DATABASE_URL: "file:./prod.db"
      },
      max_memory_restart: "512M",
      out_file: "./logs/planos.out.log",
      error_file: "./logs/planos.err.log",
      merge_logs: true
    }
  ]
};
