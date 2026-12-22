const eventModel = require('../models/eventsModel.js');
const multer = require('multer');
const path = require('path');
const { normalizeUrlPath, removePublicFile } = require('../utilities/media.js');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'public/eventsUploads');
  },
  filename: (req, file, cb) => {
    cb(null, `${file.fieldname}.${Date.now()}.${Math.round(Math.random() * 1e6)}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1000 * 1000 },
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|gif|webp/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);
    if (mimetype && extname) {
      cb(null, true);
    } else {
      cb(new Error('Images uniquement (jpeg, jpg, png, gif, webp).'), false);
    }
  },
}).fields([
  { name: 'myImage' },
  { name: 'label' },
  { name: 'caption' },
  { name: 'description' },
]);

const eventsController = {
  getAddEventsPage: async function (req, res) {
    const message = req.session.m || null;
    delete req.session.m;
    res.render('addEvents', { title: 'Ajouter un événement', message });
  },

  getManageEventsPage: async function (req, res, next) {
    try {
      const events = await eventModel.getAllEvents();
      res.render('manageEvents', { title: 'Gérer les événements', events });
    } catch (err) {
      next(err);
    }
  },

  addEvent: function (req, res) {
    upload(req, res, async (err) => {
      try {
        if (err) {
          req.session.m = err.message || "Erreur lors de l'envoi des images.";
          return res.redirect('/addEvents');
        }
        const label = (req.body.label || '').trim();
        const caption = (req.body.caption || '').trim();
        const description = (req.body.description || '').trim();
        await eventModel.createEvent(label, caption, description);

        const images = req.files && req.files.myImage ? req.files.myImage : [];
        if (images.length > 0) {
          const idRows = await eventModel.maxEventId();
          const maxId = idRows[0].maxId;
          for (const file of images) {
            await eventModel.insertEventimages(maxId, `/eventsUploads/${file.filename}`);
          }
        }
        return res.redirect('/manageEvents');
      } catch (e) {
        console.error(e);
        req.session.m = "Impossible de créer l'événement.";
        return res.redirect('/addEvents');
      }
    });
  },

  getdeleteEvent: async function (req, res, next) {
    try {
      const eventId = req.params.id;
      const paths = await eventModel.getPathByEventId(eventId);
      for (const p of paths) {
        removePublicFile(p.path);
      }
      await eventModel.deleteEvent(eventId);
      res.redirect('/manageEvents');
    } catch (err) {
      next(err);
    }
  },

  getdeleteImage: async function (req, res, next) {
    try {
      const imageId = req.params.id;
      const p = await eventModel.getPathByImage(imageId);
      await eventModel.deleteImage(imageId);
      if (p && p.path) {
        removePublicFile(p.path);
      }
      res.json({ message: 'Image supprimée avec succès.' });
    } catch (err) {
      next(err);
    }
  },

  getUpdateEvent: async function (req, res, next) {
    try {
      const eventId = req.params.id;
      const event = await eventModel.getEventById(eventId);
      if (!event) return res.redirect('/manageEvents');
      const images = await eventModel.getEventImages(eventId);
      const img = images.map((image) => normalizeUrlPath(image.path));
      const ids = images.map((image) => image.id);
      const message = req.session.m || null;
      delete req.session.m;
      res.render('updateEvent', {
        title: 'Modifier un événement',
        event,
        images: img,
        ids,
        message,
      });
    } catch (err) {
      next(err);
    }
  },

  updateEvent: function (req, res) {
    upload(req, res, async (err) => {
      try {
        const Id = req.body.id;
        if (err) {
          req.session.m = err.message || 'Erreur lors de la mise à jour.';
          return res.redirect(`/updateEvent/${Id}`);
        }
        const label = (req.body.label || '').trim();
        const caption = (req.body.caption || '').trim();
        const description = (req.body.description || '').trim();
        await eventModel.updateEvents(Id, label, caption, description);

        const images = req.files && req.files.myImage ? req.files.myImage : [];
        for (const file of images) {
          await eventModel.insertEventimages(Id, `/eventsUploads/${file.filename}`);
        }
        return res.redirect('/manageEvents');
      } catch (e) {
        console.error(e);
        return res.redirect('/manageEvents');
      }
    });
  },
};

module.exports = eventsController;
