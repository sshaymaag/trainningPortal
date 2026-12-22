const eventModel = require('../models/eventsModel.js');
const formationModel = require('../models/formationsModel.js');
const coursModel = require('../models/coursModel.js');
const courEtudiantModel = require('../models/courEtudiantModel.js');
const formateurModel = require('../models/formateursModel.js');
const payementModel = require('../models/payementModel.js');
const { resolveMediaPath, normalizeUrlPath } = require('../utilities/media.js');

function renderNotFound(res, entityLabel) {
  return res.status(404).render('error', {
    title: 'Contenu introuvable',
    statusCode: 404,
    heading: `${entityLabel} introuvable`,
    message: "L'élément demandé n'existe pas ou a été supprimé.",
  });
}

const controller = {
  index: async (req, res, next) => {
    try {
      const [events, rawEventImages, formationLongDuree, rawFormationImages, formation1jDuree, allCours, formateurs] =
        await Promise.all([
          eventModel.getAllEvents(),
          eventModel.getTopSixEventsImages(),
          formationModel.getFormationsLongDuree(),
          formationModel.getFormationsImages(),
          formationModel.getFormations1jDuree(),
          coursModel.getAllCours(),
          formateurModel.getAllformateurs(),
        ]);

      const images = rawEventImages.map((img) => ({
        ...img,
        path: resolveMediaPath(img.path, '/eventsUploads/event-bootcamp.png'),
      }));

      const formationImages = rawFormationImages.map((img) => ({
        ...img,
        path: resolveMediaPath(img.path, '/formationsUploads/formation-web.png'),
      }));

      res.render('acceuil', {
        title: 'NovaSkill Academy — Formations Certifiantes & Cours en Ligne',
        events,
        images,
        formationLongDuree,
        formationImages,
        formation1jDuree,
        featuredCours: allCours.slice(0, 6),
        stats: {
          formations: formationLongDuree.length + formation1jDuree.length,
          cours: allCours.length,
          formateurs: formateurs.length,
          events: events.length,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  getManagePage: async function (req, res, next) {
    try {
      const currentUser = res.locals.currentUser;

      if (currentUser && currentUser.type === 'formateur') {
        const myCoursRaw = await coursModel.getByTutorWithStats(currentUser.id);
        const myCours = myCoursRaw.map((c) => ({
          ...c,
          cours_path: normalizeUrlPath(c.cours_path),
          enrolled_count: Number(c.enrolled_count) || 0,
          pending_count: Number(c.pending_count) || 0,
          approved_revenue: Number(c.approved_revenue) || 0,
        }));

        const tutorStats = {
          total: myCours.length,
          free: myCours.filter((c) => Number(c.payant) === 0).length,
          paid: myCours.filter((c) => Number(c.payant) === 1).length,
          enrolledTotal: myCours.reduce((sum, c) => sum + c.enrolled_count, 0),
          pendingTotal: myCours.reduce((sum, c) => sum + c.pending_count, 0),
          revenueTotal: myCours.reduce((sum, c) => sum + c.approved_revenue, 0),
        };

        return res.render('manage', {
          title: 'Mes cours — Tableau de bord formateur',
          counts: { cours: myCours.length },
          myCours,
          tutorStats,
        });
      }

      const [events, formations, formateurs, cours, pendingCount] = await Promise.all([
        eventModel.getAllEvents(),
        formationModel.getAllFormations(),
        formateurModel.getAllformateurs(),
        coursModel.getAllCours(),
        payementModel.getPendingCount(),
      ]);
      res.render('manage', {
        title: 'Tableau de bord — NovaSkill Academy',
        counts: {
          events: events.length,
          formations: formations.length,
          formateurs: formateurs.length,
          cours: cours.length,
          pendingAccess: pendingCount,
        },
        myCours: [],
        tutorStats: null,
      });
    } catch (err) {
      next(err);
    }
  },

  eventDetails: async (req, res, next) => {
    try {
      const id = req.params.id;
      const events = await eventModel.getEventById(id);
      if (!events) return renderNotFound(res, 'Événement');
      const rawImages = await eventModel.getPathByEventId(id);
      const images = rawImages.map((img) => ({
        ...img,
        path: resolveMediaPath(img.path, '/eventsUploads/event-bootcamp.png'),
      }));
      res.render('eventDetails', {
        title: `${events.label} — NovaSkill Academy`,
        events,
        images,
      });
    } catch (err) {
      next(err);
    }
  },

  formationDetails: async (req, res, next) => {
    try {
      const id = req.params.id;
      const formations = await formationModel.getFormationById(id);
      if (!formations) return renderNotFound(res, 'Formation');
      const rawImages = await formationModel.getPathByFormationId(id);
      const images = rawImages.map((img) => ({
        ...img,
        path: resolveMediaPath(img.path, '/formationsUploads/formation-web.png'),
      }));
      res.render('formationDetails', {
        title: `${formations.label} — NovaSkill Academy`,
        formationsD: formations,
        images,
      });
    } catch (err) {
      next(err);
    }
  },

  allFormations: async (req, res, next) => {
    try {
      const rawFormationImages = await formationModel.getFormationsImages();
      const formationImages = rawFormationImages.map((img) => ({
        ...img,
        path: resolveMediaPath(img.path, '/formationsUploads/formation-web.png'),
      }));
      res.render('allFormations', {
        title: 'Toutes les formations — NovaSkill Academy',
        formationImages,
      });
    } catch (err) {
      next(err);
    }
  },

  coursDetails: async (req, res, next) => {
    try {
      const id = req.params.id;
      const cours = await coursModel.findCourById(id);
      if (!cours) return renderNotFound(res, 'Cours');

      const currentUser = res.locals.currentUser;
      const etudientsAcces = await courEtudiantModel.findEtudiantParCours(id);
      const etudientAcces = etudientsAcces.map((e) => e.id_etudiant);

      const isStaff =
        currentUser &&
        (currentUser.type === 'secretaire' || (currentUser.type === 'formateur' && currentUser.id === cours.tutor_id));
      const isEnrolled = currentUser ? etudientAcces.includes(currentUser.id) : false;
      const hasAccess = Boolean(currentUser && (cours.payant === 0 || isEnrolled || isStaff));
      const paymentRequest = currentUser
        ? await payementModel.findByCourseAndStudent(id, currentUser.id)
        : null;

      const message = req.session.message || null;
      delete req.session.message;

      res.render('coursDetails', {
        title: `${cours.titre} — NovaSkill Academy`,
        cours: {
          ...cours,
          cours_path: normalizeUrlPath(cours.cours_path),
        },
        etudientAcces,
        etudient: currentUser ? currentUser.id : null,
        hasAccess,
        isEnrolled,
        paymentRequest,
        message,
      });
    } catch (err) {
      next(err);
    }
  },

  allcours: async (req, res, next) => {
    try {
      const currentUser = res.locals.currentUser;
      let enrolledIds = [];
      let pendingIds = [];
      if (currentUser) {
        const [myCours, myPayments] = await Promise.all([
          courEtudiantModel.findCoursByEtudiant(currentUser.id),
          payementModel.findByStudent(currentUser.id),
        ]);
        enrolledIds = myCours.map((c) => c.id);
        pendingIds = myPayments.filter((p) => p.status === 'pending').map((p) => p.id_cours);
      }
      res.render('allCours', {
        title: 'Tous les cours — NovaSkill Academy',
        enrolledIds,
        pendingIds,
      });
    } catch (err) {
      next(err);
    }
  },

  search: async (req, res, next) => {
    try {
      const q = (req.query.q || '').trim();
      let matchedCours = [];
      let matchedFormations = [];
      let matchedEvents = [];

      if (q) {
        [matchedCours, matchedFormations, matchedEvents] = await Promise.all([
          coursModel.Top10CoursByKeyword(q),
          formationModel.searchFormations(q),
          eventModel.searchEvents(q),
        ]);
      }

      res.render('search', {
        title: q ? `Recherche : ${q} — NovaSkill Academy` : 'Recherche — NovaSkill Academy',
        query: q,
        matchedCours,
        matchedFormations,
        matchedEvents,
      });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = controller;
