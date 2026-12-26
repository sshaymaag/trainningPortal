const express = require('express');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');
const bodyParser = require('body-parser');
const session = require('express-session');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const logger = require('./utilities/log/format.js');
const { requireAuth, requireRole } = require('./utilities/auth.js');

//----------- Controllers ------------
const controller = require('./controllers/controller.js');
const userController = require('./controllers/userController.js');
const eventsController = require('./controllers/eventsController.js');
const formationsController = require('./controllers/formationsController.js');
const formateursController = require('./controllers/formateursController.js');
const coursController = require('./controllers/coursController.js');
const etudiantController = require('./controllers/etudiantController.js');
const accessController = require('./controllers/accessController.js');
const chatController = require('./controllers/chatController.js');


//============ Models ============
const formationModel = require('./models/formationsModel.js');
const userModel = require('./models/userModel.js');
const coursModel = require('./models/coursModel.js');
const payementModel = require('./models/payementModel.js');

const app = express();
const port = Number(process.env.PORT) || 8000;

app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'novaskill-session-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  })
);

app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use(expressLayouts);
app.set('layout', './layouts/layout');

// Global auth & navigation locals middleware
app.use(async (req, res, next) => {
  res.locals.currentPath = req.path || '/';
  res.locals.pendingAccessCount = 0;
  res.locals.user = '';
  res.locals.currentUser = null;
  res.locals.formations = [];
  res.locals.courses = [];

  try {
    const cookie = req.cookies.Cookie;
    if (cookie) {
      const user = await userModel.getUserBySessionKey(cookie);
      if (user) {
        res.locals.user = user.type;
        res.locals.currentUser = user;
        if (user.type === 'secretaire') {
          res.locals.pendingAccessCount = await payementModel.getPendingCount();
        }
      } else {
        res.clearCookie('Cookie');
      }
    }

    const [formations, courses] = await Promise.all([
      formationModel.getAllFormations(),
      coursModel.getAllCours(),
    ]);
    res.locals.formations = formations || [];
    res.locals.courses = courses || [];
    next();
  } catch (err) {
    next(err);
  }
});

app.use(logger('FORMAT_MAIN'));

//-- Public Routes ---------------
app.get('/', controller.index);
app.get('/search', controller.search);
app.get('/eventDetails/:id', controller.eventDetails);
app.get('/formationDetails/:id', controller.formationDetails);
app.get('/allFormations', controller.allFormations);
app.get('/coursDetails/:id', controller.coursDetails);
app.get('/allCours', controller.allcours);
app.get('/api/cours', coursController.getCoursAPIEndpoint);

//-- Auth Routes ---------------
app.get('/login', userController.getLoginPage);
app.post('/login', userController.login);
app.get('/signup', userController.getSignupPage);
app.post('/signup', userController.signup);
app.get('/verify', userController.verifySignup);
app.get('/logout', userController.logout);

//-- Student / Course Access & Offline Payment Request Routes ---------------
app.get('/mes-cours', requireAuth, etudiantController.myCourses);
app.post('/demande-acces', requireAuth, etudiantController.requestCourseAccess);
app.post('/demande-acces/annuler', requireAuth, etudiantController.cancelCourseRequest);
app.get('/cour/:id', etudiantController.viewCourse);

//-- Admin / Staff Management Routes ---------------
app.get('/manage', requireRole('secretaire', 'formateur'), controller.getManagePage);

// Manual Payment & Student Access Validation (Secrétaire)
app.get('/manageAccess', (req, res) => res.redirect('/manageAcces'));
app.get('/manageAcces', requireRole('secretaire'), accessController.getManageAccessPage);
app.get('/manageAcces/export.csv', requireRole('secretaire'), accessController.exportCsv);
app.post('/manageAcces/approve-bulk', requireRole('secretaire'), accessController.approveBulk);
app.post('/manageAcces/approve/:id', requireRole('secretaire'), accessController.approveRequest);
app.post('/manageAcces/reject/:id', requireRole('secretaire'), accessController.rejectRequest);
app.post('/manageAcces/grant', requireRole('secretaire'), accessController.grantDirectAccess);
app.post('/manageAcces/revoke', requireRole('secretaire'), accessController.revokeAccess);

// Events (Secrétaire)
app.get('/addEvents', requireRole('secretaire'), eventsController.getAddEventsPage);
app.post('/addEvents', requireRole('secretaire'), eventsController.addEvent);
app.get('/manageEvents', requireRole('secretaire'), eventsController.getManageEventsPage);
app.get('/deleteEvent/:id', requireRole('secretaire'), eventsController.getdeleteEvent);
app.get('/updateEvent/:id', requireRole('secretaire'), eventsController.getUpdateEvent);
app.post('/updateEvent', requireRole('secretaire'), eventsController.updateEvent);
app.get('/deleteImage/:id', requireRole('secretaire'), eventsController.getdeleteImage);

// Formations (Secrétaire)
app.get('/addFormations', requireRole('secretaire'), formationsController.getAddformationsPage);
app.post('/addFormations', requireRole('secretaire'), formationsController.addformation);
app.get('/manageFormations', requireRole('secretaire'), formationsController.getManageformationsPage);
app.get('/deleteFormation/:id', requireRole('secretaire'), formationsController.getdeleteformation);
app.get('/updateFormation/:id', requireRole('secretaire'), formationsController.getUpdateformation);
app.post('/updateFormation', requireRole('secretaire'), formationsController.updateformation);
app.get('/deleteImage2/:id', requireRole('secretaire'), formationsController.getdeleteImage);

// Formateurs (Secrétaire)
app.get('/addformateur', requireRole('secretaire'), formateursController.getAddformateursPage);
app.post('/addformateurs', requireRole('secretaire'), formateursController.addformateur);
app.get('/manageformateurs', requireRole('secretaire'), formateursController.getManageformateursPage);
app.get('/deleteformateur/:id', requireRole('secretaire'), formateursController.getdeleteformateur);
app.get('/updateformateur/:id', requireRole('secretaire'), formateursController.getUpdateformateur);
app.post('/updateformateur', requireRole('secretaire'), formateursController.updateformateur);

// Cours (Secrétaire & Formateur)
app.get('/addCours', requireRole('secretaire', 'formateur'), coursController.getAddCoursPage);
app.post('/addCours', requireRole('secretaire', 'formateur'), coursController.addCours);
app.get('/manageCours', requireRole('secretaire', 'formateur'), coursController.getManageCoursPage);
app.get('/deleteCours/:id', requireRole('secretaire', 'formateur'), coursController.getdeleteCours);
app.get('/updateCours/:id', requireRole('secretaire', 'formateur'), coursController.getUpdateCours);
app.post('/updateCours', requireRole('secretaire', 'formateur'), coursController.updateCours);
app.get('/deleteCoursFile/:id', requireRole('secretaire', 'formateur'), coursController.getdeleteCoursFile);


// AI  root
app.post('/api/chat', chatController.chat);


//-- 404 & Error Handlers ---------------
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page introuvable — NovaSkill Academy',
    statusCode: 404,
    heading: 'Page introuvable',
    message: "La page que vous recherchez n'existe pas ou a été déplacée.",
  });
});

app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(500).render('error', {
    title: 'Erreur serveur — NovaSkill Academy',
    statusCode: 500,
    heading: 'Une erreur est survenue',
    message: 'Un problème technique temporaire est survenu. Veuillez réessayer.',
  });
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`NovaSkill Academy server running on http://localhost:${port}`);
  });
}


module.exports = app;
