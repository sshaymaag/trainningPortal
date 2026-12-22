const connection = require('./connection');

const payementModel = {
  createOrUpdateRequest: async function (id_cours, id_etudiant, montant, method, txId, status = 'pending', note = null) {
    await connection.execute(
      `INSERT INTO payement (id_cours, id_etudiant, payement_montant, payement_method, payement_transaction_id, status, note, payement_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, CURDATE())
       ON DUPLICATE KEY UPDATE
         payement_montant = VALUES(payement_montant),
         payement_method = VALUES(payement_method),
         payement_transaction_id = VALUES(payement_transaction_id),
         status = VALUES(status),
         note = VALUES(note),
         payement_date = CURDATE()`,
      [id_cours, id_etudiant, montant, method, txId, status, note]
    );
  },

  findById: async function (id) {
    const [rows] = await connection.execute('SELECT * FROM payement WHERE id = ?', [id]);
    return rows[0];
  },

  findByCourseAndStudent: async function (id_cours, id_etudiant) {
    const [rows] = await connection.execute(
      'SELECT * FROM payement WHERE id_cours = ? AND id_etudiant = ?',
      [id_cours, id_etudiant]
    );
    return rows[0];
  },

  findByStudent: async function (id_etudiant) {
    const [rows] = await connection.execute(
      `SELECT p.*, c.titre, c.montant, c.payant
       FROM payement p
       INNER JOIN cours c ON p.id_cours = c.id
       WHERE p.id_etudiant = ?
       ORDER BY p.id DESC`,
      [id_etudiant]
    );
    return rows;
  },

  getAllPaymentsWithDetails: async function () {
    const [rows] = await connection.execute(
      `SELECT p.*,
              u.nom AS student_nom, u.prenom AS student_prenom, u.email AS student_email,
              c.titre AS cours_titre, c.montant AS cours_montant
       FROM payement p
       INNER JOIN users u ON p.id_etudiant = u.id
       INNER JOIN cours c ON p.id_cours = c.id
       ORDER BY FIELD(p.status, 'pending', 'approved', 'rejected'), p.id DESC`
    );
    return rows;
  },

  getPendingCount: async function () {
    const [rows] = await connection.execute(
      "SELECT COUNT(*) AS cnt FROM payement WHERE status = 'pending'"
    );
    return rows[0] ? rows[0].cnt : 0;
  },

  updateStatus: async function (id, status) {
    await connection.execute('UPDATE payement SET status = ?, payement_date = CURDATE() WHERE id = ?', [
      status,
      id,
    ]);
  },

  updateStatusWithNote: async function (id, status, note = null) {
    if (note !== null && note !== undefined && String(note).trim() !== '') {
      await connection.execute(
        'UPDATE payement SET status = ?, note = ?, payement_date = CURDATE() WHERE id = ?',
        [status, String(note).trim(), id]
      );
    } else {
      await this.updateStatus(id, status);
    }
  },

  deletePayement: async function (id_cours, id_etudiant) {
    await connection.execute('DELETE FROM payement WHERE id_cours = ? AND id_etudiant = ?', [
      id_cours,
      id_etudiant,
    ]);
  },
};

module.exports = payementModel;
