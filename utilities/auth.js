/**
 * Express middleware ensuring the user is logged in.
 */
function requireAuth(req, res, next) {
  if (!res.locals.currentUser) {
    req.session.message = 'Veuillez vous connecter pour accéder à cette page.';
    return res.redirect('/login');
  }
  return next();
}

/**
 * Express middleware restricting access to specific user roles.
 */
function requireRole(...roles) {
  return (req, res, next) => {
    const userType = res.locals.user;
    if (!userType) {
      req.session.message = 'Veuillez vous connecter pour accéder à l’espace de gestion.';
      return res.redirect('/login');
    }
    if (!roles.includes(userType)) {
      return res.status(403).render('error', {
        title: 'Accès refusé',
        statusCode: 403,
        heading: 'Accès restreint',
        message: "Vous n'avez pas les autorisations nécessaires pour accéder à cette section.",
      });
    }
    return next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
};
