const formationModel = require('../models/formationsModel.js');
const multer = require('multer');
const path = require('path');
const { normalizeUrlPath, removePublicFile } = require('../utilities/media.js');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'public/formationsUploads');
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
  { name: 'duree' },
  { name: 'description' },
]);

const formationsController = {
  getAddformationsPage: async function (req, res) {
    const message = req.session.m || null;
    delete req.session.m;
    res.render('addFormations', { title: 'Ajouter une formation', message });
  },

  getManageformationsPage: async function (req, res, next) {
    try {
      const formations = await formationModel.getAllFormations();
      res.render('manageFormations', { title: 'Gérer les formations', formations });
    } catch (err) {
      next(err);
    }
  },

  addformation: function (req, res) {
    upload(req, res, async (err) => {
      try {
        if (err) {
          req.session.m = err.message || "Erreur lors de l'envoi des images.";
          return res.redirect('/addFormations');
        }
        const label = (req.body.label || '').trim();
        const duree = Number(req.body.duree) === 1 ? 1 : 2;
        const description = (req.body.description || '').trim();
        const images = req.files && req.files.myImage ? req.files.myImage : [];

        await formationModel.createFormation(label, duree, description);
        if (images.length > 0) {
          const idRows = await formationModel.maxFormationId();
          const maxId = idRows[0].maxId;
          for (const file of images) {
            await formationModel.insertFormationimages(maxId, `/formationsUploads/${file.filename}`);
          }
        }
        return res.redirect('/manageFormations');
      } catch (e) {
        console.error(e);
        req.session.m = 'Impossible de créer la formation.';
        return res.redirect('/addFormations');
      }
    });
  },

  getdeleteformation: async function (req, res, next) {
    try {
      const formationId = req.params.id;
      const paths = await formationModel.getPathByFormationId(formationId);
      for (const p of paths) {
        removePublicFile(p.path);
      }
      await formationModel.deleteFormation(formationId);
      res.redirect('/manageFormations');
    } catch (err) {
      next(err);
    }
  },

  getdeleteImage: async function (req, res, next) {
    try {
      const imageId = req.params.id;
      const p = await formationModel.getPathByImage(imageId);
      await formationModel.deleteImage(imageId);
      if (p && p.path) {
        removePublicFile(p.path);
      }
      res.json({ message: 'Image supprimée avec succès.' });
    } catch (err) {
      next(err);
    }
  },

  getUpdateformation: async function (req, res, next) {
    try {
      const formationId = req.params.id;
      const formation = await formationModel.getFormationById(formationId);
      if (!formation) return res.redirect('/manageFormations');
      const images = await formationModel.getFormationImages(formationId);
      const img = images.map((image) => normalizeUrlPath(image.path));
      const ids = images.map((image) => image.id);
      const message = req.session.m || null;
      delete req.session.m;
      res.render('updateFormation', {
        title: 'Modifier une formation',
        formation,
        images: img,
        ids,
        message,
      });
    } catch (err) {
      next(err);
    }
  },

  updateformation: function (req, res) {
    upload(req, res, async (err) => {
      try {
        const Id = req.body.id;
        if (err) {
          req.session.m = err.message || 'Erreur lors de la mise à jour.';
          return res.redirect(`/updateFormation/${Id}`);
        }
        const label = (req.body.label || '').trim();
        const duree = Number(req.body.duree) === 1 ? 1 : 2;
        const description = (req.body.description || '').trim();
        await formationModel.updateFormations(Id, label, duree, description);

        const images = req.files && req.files.myImage ? req.files.myImage : [];
        for (const file of images) {
          await formationModel.insertFormationimages(Id, `/formationsUploads/${file.filename}`);
        }
        return res.redirect('/manageFormations');
      } catch (e) {
        console.error(e);
        return res.redirect('/manageFormations');
      }
    });
  },
};

module.exports = formationsController;
