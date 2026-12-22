const connection = require('./connection');

const FormationsModel = {
  createFormation: async function (label, duree, description) {
    await connection.query(
      'INSERT INTO formations (label, duree, description) VALUES (?, ?, ?)',
      [label, duree, description]
    );
  },

  getAllFormations: async function () {
    const [results] = await connection.execute(
      'SELECT * FROM formations ORDER BY duree DESC, id DESC'
    );
    return results;
  },

  updateFormations: async function (id, label, duree, description) {
    const [results] = await connection.execute(
      'UPDATE formations SET label = ?, duree = ?, description = ? WHERE id = ?',
      [label, duree, description, id]
    );
    return results;
  },

  deleteFormation: async function (id) {
    const [results] = await connection.execute('DELETE FROM formations WHERE id = ?', [id]);
    return results;
  },

  getFormationById: async function (id) {
    const [results] = await connection.execute('SELECT * FROM formations WHERE id = ?', [id]);
    return results[0];
  },

  maxFormationId: async function () {
    const [results] = await connection.query('SELECT MAX(id) AS maxId FROM formations');
    return results;
  },

  insertFormationimages: async function (FormationId, path) {
    await connection.query(
      'INSERT INTO formations_images (formationID, path) VALUES (?, ?)',
      [FormationId, path]
    );
  },

  getFormationImages: async function (Formationid) {
    const [result] = await connection.execute(
      'SELECT id, path FROM formations_images WHERE formationID = ? ORDER BY id',
      [Formationid]
    );
    return result;
  },

  deleteImage: async function (id) {
    const [results] = await connection.execute(
      'DELETE FROM formations_images WHERE id = ?',
      [id]
    );
    return results;
  },

  getPathByImage: async function (id) {
    const [result] = await connection.execute(
      'SELECT path FROM formations_images WHERE id = ?',
      [id]
    );
    return result[0];
  },

  getPathByFormationId: async (id) => {
    const [results] = await connection.query(
      'SELECT path FROM formations_images WHERE formationID = ?',
      [id]
    );
    return results;
  },

  getFormationsLongDuree: async function () {
    const [results] = await connection.execute(
      'SELECT * FROM formations WHERE duree = 2 ORDER BY id DESC'
    );
    return results;
  },

  getFormationsImages: async () => {
    const [results] = await connection.query(
      'SELECT path, formationID AS formationid FROM formations_images ORDER BY id'
    );
    return results;
  },

  getFormations1jDuree: async function () {
    const [results] = await connection.execute(
      'SELECT * FROM formations WHERE duree = 1 ORDER BY id DESC'
    );
    return results;
  },

  searchFormations: async function (keyword) {
    const likePattern = `%${keyword}%`;
    const [results] = await connection.execute(
      'SELECT * FROM formations WHERE label LIKE ? OR description LIKE ? ORDER BY id DESC LIMIT 20',
      [likePattern, likePattern]
    );
    return results;
  },
};

module.exports = FormationsModel;
