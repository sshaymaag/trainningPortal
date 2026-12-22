const connection = require('./connection');

const courEtudiantModel = {
  addCourEtudiant: async function (id_cours, id_etudiant) {
    await connection.execute(
      'INSERT IGNORE INTO etudiant_cour(id_cours, id_etudiant) VALUES (?, ?)',
      [id_cours, id_etudiant]
    );
  },

  deleteCourEtudiant: async function (id_cours, id_etudiant) {
    await connection.execute(
      'DELETE FROM etudiant_cour WHERE id_cours = ? AND id_etudiant = ?',
      [id_cours, id_etudiant]
    );
  },

  findCourEtudiant: async function (id_cours, id_etudiant) {
    const [result] = await connection.execute(
      'SELECT * FROM etudiant_cour WHERE id_cours = ? AND id_etudiant = ?',
      [id_cours, id_etudiant]
    );
    return result[0];
  },

  findEtudiantParCours: async function (id_cours) {
    const [result] = await connection.execute(
      'SELECT * FROM etudiant_cour WHERE id_cours = ?',
      [id_cours]
    );
    return result;
  },

  findCoursByEtudiant: async function (id_etudiant) {
    const [result] = await connection.execute(
      `SELECT c.*, ec.DateEnrollement, p.payement_montant, p.payement_method, p.payement_date
       FROM etudiant_cour ec
       INNER JOIN cours c ON ec.id_cours = c.id
       LEFT JOIN payement p ON p.id_cours = ec.id_cours AND p.id_etudiant = ec.id_etudiant
       WHERE ec.id_etudiant = ?
       ORDER BY ec.id DESC`,
      [id_etudiant]
    );
    return result;
  },
};

module.exports = courEtudiantModel;
