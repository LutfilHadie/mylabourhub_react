import { HttpError } from '../utils/http.js';

// Replaces the `if (!isset($_SESSION['user_id'])) header("Location: ../login.php")`
// guard at the top of every admin page.
export function requireAuth(req, _res, next) {
  if (!req.session?.user?.id) return next(new HttpError(401, 'Sila log masuk.'));
  next();
}

/**
 * The admin panel is for staff accounts only.
 *
 * Being signed in is not enough: the portal also carries public `user` accounts
 * registered from the front end, and without this check any of them could call
 * every /api/admin endpoint — listing, editing and deleting publications,
 * media, terms and other users — simply by requesting the URL.
 */
export const ADMIN_ROLES = ['admin', 'superadmin'];

export function requireAdmin(req, _res, next) {
  if (!ADMIN_ROLES.includes(req.session?.user?.role)) {
    return next(new HttpError(403, 'Tindakan ini hanya untuk akaun pentadbir.'));
  }
  next();
}

export function requireSuperadmin(req, _res, next) {
  if (req.session?.user?.role !== 'superadmin') {
    return next(new HttpError(403, 'Tindakan ini hanya untuk akaun Superadmin.'));
  }
  next();
}
