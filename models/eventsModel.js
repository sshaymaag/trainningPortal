const connection = require('./connection');

const eventsModel = {
  createEvent: async function (label, caption, description) {
    await connection.query(
      'INSERT INTO events (label, caption, description) VALUES (?, ?, ?)',
      [label, caption, description]
    );
  },

  getAllEvents: async function () {
    const [results] = await connection.execute('SELECT * FROM events ORDER BY id DESC');
    return results;
  },

  updateEvents: async function (id, label, caption, description) {
    const [results] = await connection.execute(
      'UPDATE events SET label = ?, caption = ?, description = ? WHERE id = ?',
      [label, caption, description, id]
    );
    return results;
  },

  deleteEvent: async function (id) {
    const [results] = await connection.execute('DELETE FROM events WHERE id = ?', [id]);
    return results;
  },

  getEventById: async function (id) {
    const [results] = await connection.execute('SELECT * FROM events WHERE id = ?', [id]);
    return results[0];
  },

  maxEventId: async function () {
    const [results] = await connection.query('SELECT MAX(id) AS maxId FROM events');
    return results;
  },

  insertEventimages: async function (eventId, path) {
    await connection.query(
      'INSERT INTO events_images (eventID, path) VALUES (?, ?)',
      [eventId, path]
    );
  },

  getEventImages: async function (eventid) {
    const [result] = await connection.execute(
      'SELECT id, path FROM events_images WHERE eventID = ? ORDER BY id',
      [eventid]
    );
    return result;
  },

  deleteImage: async function (id) {
    const [results] = await connection.execute('DELETE FROM events_images WHERE id = ?', [id]);
    return results;
  },

  getPathByImage: async function (id) {
    const [result] = await connection.execute(
      'SELECT path FROM events_images WHERE id = ?',
      [id]
    );
    return result[0];
  },

  getPathByEventId: async (id) => {
    const [results] = await connection.query(
      'SELECT path FROM events_images WHERE eventID = ?',
      [id]
    );
    return results;
  },

  getTopSixEventsImages: async () => {
    const [results] = await connection.query(
      'SELECT path, eventID AS eventid FROM events_images ORDER BY id'
    );
    return results;
  },

  searchEvents: async function (keyword) {
    const likePattern = `%${keyword}%`;
    const [results] = await connection.execute(
      'SELECT * FROM events WHERE label LIKE ? OR caption LIKE ? OR description LIKE ? ORDER BY id DESC LIMIT 20',
      [likePattern, likePattern, likePattern]
    );
    return results;
  },
};

module.exports = eventsModel;
