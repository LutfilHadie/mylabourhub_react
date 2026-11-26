import { exec } from '../db.js';

/**
 * Port of log_admin_activity() / log_act() / log_action() from the PHP files.
 * Uses a prepared statement instead of string concatenation.
 */
export async function logActivity(userId, actionType, tableName, recordId, details, conn) {
  try {
    await exec(
      'INSERT INTO activity_logs (user_id, action_type, table_name, record_id, details) VALUES (?,?,?,?,?)',
      [Number(userId) || 0, actionType, tableName, Number(recordId) || 0, details ?? ''],
      conn,
    );
  } catch (err) {
    // The PHP version ignored logging failures too; never block the main action.
    console.warn('[activity_logs] insert failed:', err.message);
  }
}
