const connection = require('./connection');

const coursModel = {
  addCour: async function (tutor_id, titre, cours_path, description, montant, payant, password) {
    await connection.execute(
      'INSERT INTO cours(tutor_id, titre, cours_path, description, montant, payant, password) VALUES (?,?,?,?,?,?,?)',
      [tutor_id, titre, cours_path, description, montant, payant, password]
    );
  },

  updateCourById: async function (id, tutor_id, titre, cours_path, description, montant, payant, password) {
    await connection.execute(
      'UPDATE cours SET tutor_id = ?, titre = ?, cours_path = ?, description = ?, montant = ?, payant = ?, password = ? WHERE id = ?',
      [tutor_id, titre, cours_path, description, montant, payant, password, id]
    );
  },

  deleteCourById: async function (id) {
    await connection.execute('DELETE FROM cours WHERE id = ?', [id]);
  },

  getAllCours: async function () {
    const [results] = await connection.execute(
      `SELECT c.*, CONCAT(COALESCE(u.prenom, ''), ' ', COALESCE(u.nom, '')) AS tutor_name
       FROM cours c
       LEFT JOIN users u ON c.tutor_id = u.id
       ORDER BY c.id DESC`
    );
    return results;
  },

  getByTutorWithStats: async function (tutorId) {
    const [results] = await connection.execute(
      `SELECT c.*,
              (SELECT COUNT(*) FROM etudiant_cour ce WHERE ce.id_cours = c.id) AS enrolled_count,
              (SELECT COUNT(*) FROM payement p WHERE p.id_cours = c.id AND p.status = 'pending') AS pending_count,
              (SELECT COALESCE(SUM(p.payement_montant), 0) FROM payement p WHERE p.id_cours = c.id AND p.status = 'approved') AS approved_revenue
       FROM cours c
       WHERE c.tutor_id = ?
       ORDER BY c.id DESC`,
      [tutorId]
    );
    return results;
  },

  findCourById: async function (id) {
    const [results] = await connection.execute(
      `SELECT c.*, CONCAT(COALESCE(u.prenom, ''), ' ', COALESCE(u.nom, '')) AS tutor_name
       FROM cours c
       LEFT JOIN users u ON c.tutor_id = u.id
       WHERE c.id = ?`,
      [id]
    );
    return results[0];
  },

  updateCoursPathById: async (id, coursPath) => {
    await connection.execute('UPDATE cours SET cours_path = ? WHERE id = ?', [coursPath, id]);
  },

  Top10CoursByKeyword: async function (keyword) {
    const likePattern = `%${keyword}%`;
    const [results] = await connection.execute(
      `SELECT id, titre, description, montant, payant
       FROM cours
       WHERE titre LIKE ? OR description LIKE ?
       ORDER BY (titre LIKE ?) DESC, id DESC
       LIMIT 10`,
      [likePattern, likePattern, likePattern]
    );
    return results;
  },
};

module.exports = coursModel;
