import { HttpError } from '../utils/http.js';

// Replaces the `if (!isset($_SESSION['user_id'])) header("Location: ../login.php")`
// guard at the top of every admin page.
export function requireAuth(req, _res, next) {
  if (!req.session?.user?.id) return next(new HttpError(401, 'Sila log masuk.'));
  next();
}

export function requireSuperadmin(req, _res, next) {
  if (req.session?.user?.role !== 'superadmin') {
    return next(new HttpError(403, 'Tindakan ini hanya untuk akaun Superadmin.'));
  }
  next();
}
