const mysql = require('mysql2/promise');
require('dotenv').config({ quiet: true });
const optionsMysql = require('./connexion-mysql');

const pool = mysql.createPool(optionsMysql({
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: false,
}));

module.exports = pool;
