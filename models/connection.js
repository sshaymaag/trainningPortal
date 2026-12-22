const mysql = require('mysql2/promise');

const dbUrl = process.env.DATABASE_URL || process.env.DB_URL || process.env.MYSQL_URL;
const useSsl =
  process.env.DB_SSL === 'true' ||
  (process.env.DB_HOST || dbUrl || '').includes('tidbcloud.com');
const sslConfig = useSsl
  ? {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
    }
  : undefined;

const connectionLimit =
  Number(process.env.DB_CONNECTION_LIMIT) || (process.env.VERCEL ? 5 : 10);

const poolConfig = dbUrl
  ? {
      uri: dbUrl,
      waitForConnections: true,
      connectionLimit,
      ...(sslConfig ? { ssl: sslConfig } : {}),
    }
  : {
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password:
        process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : '12345678',
      database: process.env.DB_NAME || 'lineopole',
      waitForConnections: true,
      connectionLimit,
      ...(sslConfig ? { ssl: sslConfig } : {}),
    };

const connection = mysql.createPool(poolConfig);

module.exports = connection;
