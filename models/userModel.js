const connection = require('./connection');

const userModel = {
  getNumberUsersByEmail: async function (email) {
    const [result] = await connection.execute('SELECT COUNT(*) AS n FROM users WHERE email = ?', [email]);
    return result;
  },

  getUnverifiedUsersByToken: async function (token) {
    const [result] = await connection.execute(
      'SELECT * FROM users WHERE Verify_Token = ? AND Mail_Verified = false',
      [token]
    );
    return result[0];
  },

  getUserBySessionKey: async function (sessionKey) {
    const [results] = await connection.execute('SELECT * FROM users WHERE session_key = ?', [sessionKey]);
    return results[0];
  },

  getUserByEmail: async function (email) {
    const [results] = await connection.execute('SELECT * FROM users WHERE email = ?', [email]);
    return results[0];
  },

  getAllStudents: async function () {
    const [results] = await connection.execute(
      "SELECT id, nom, prenom, email, type FROM users WHERE type = 'user' ORDER BY id DESC"
    );
    return results;
  },

  getAllUsers: async function () {
    const [results] = await connection.execute(
      'SELECT id, nom, prenom, email, type FROM users ORDER BY nom ASC, prenom ASC'
    );
    return results;
  },

  createUser: async function (email, nom, prenom, password, verifyToken) {
    await connection.execute(
      'INSERT INTO users (email, nom, prenom, password, Verify_Token) VALUES (?, ?, ?, ?, ?)',
      [email, nom, prenom, password, verifyToken]
    );
  },

  updateSessionKey: async function (sessionKey, id) {
    await connection.execute('UPDATE users SET session_key = ? WHERE id = ?', [sessionKey, id]);
  },

  getAllUserDataByEmail: async function (email) {
    const [results] = await connection.execute('SELECT * FROM users WHERE email = ?', [email]);
    return results[0];
  },

  activateUserByToken: async function (token) {
    await connection.execute('UPDATE users SET Mail_Verified = true WHERE Verify_Token = ?', [token]);
  },
};

module.exports = userModel;
