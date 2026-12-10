// Translates the MySQL-flavoured SQL used throughout this codebase into
// PostgreSQL, so the route files can stay written one way.
//
// Rewriting ~490 placeholders by hand across 15 files would be the risky
// approach: Postgres parameters are positional, so a slip substitutes the wrong
// value silently instead of raising an error. Doing it here means one piece of
// logic to get right and to test.

/**
 * Walk the SQL once, rewriting outside of string literals only.
 *
 *   ?            -> $1, $2, …
 *   `ident`      -> "ident"
 *   LIKE         -> ILIKE   (MySQL's default collation is case-insensitive)
 *   INSERT IGNORE INTO -> INSERT INTO … ON CONFLICT DO NOTHING
 */
/** MySQL's DATE_FORMAT patterns -> to_char() patterns. */
const FMT = {
  '%Y': 'YYYY', '%y': 'YY', '%m': 'MM', '%c': 'FMMM', '%d': 'DD', '%e': 'FMDD',
  '%b': 'Mon', '%M': 'Month', '%a': 'Dy', '%W': 'Day',
  '%H': 'HH24', '%h': 'HH12', '%i': 'MI', '%s': 'SS', '%S': 'SS', '%p': 'AM', '%%': '%',
};

/**
 * MySQL date functions have no direct equivalents in Postgres. Rewritten before
 * the main pass, which leaves placeholder numbering untouched because nothing
 * here adds or removes a `?`.
 */
function rewriteDateFunctions(sql) {
  let s = sql;

  // DATE_SUB(x, INTERVAL 7 DAY) -> (x - INTERVAL '7 days')
  s = s.replace(
    /\bDATE_(SUB|ADD)\s*\(\s*([^,()]+(?:\([^()]*\))?[^,()]*)\s*,\s*INTERVAL\s+(\d+)\s+(DAY|WEEK|MONTH|YEAR|HOUR|MINUTE|SECOND)S?\s*\)/gi,
    (_m, op, expr, n, unit) => `(${expr.trim()} ${op.toUpperCase() === 'SUB' ? '-' : '+'} INTERVAL '${n} ${unit.toLowerCase()}')`,
  );

  // CURDATE() -> CURRENT_DATE  (NOW() exists in both)
  s = s.replace(/\bCURDATE\s*\(\s*\)/gi, 'CURRENT_DATE');

  // DATE_FORMAT(x, '%Y-%m') -> to_char(x, 'YYYY-MM')
  s = s.replace(/\bDATE_FORMAT\s*\(\s*([^,]+?)\s*,\s*'([^']*)'\s*\)/gi, (_m, expr, fmt) => {
    const pg = fmt.replace(/%./g, (t) => FMT[t] ?? t);
    return `to_char(${expr.trim()}, '${pg}')`;
  });

  // YEAR(x) / MONTH(x) / DAY(x) -> EXTRACT(... )
  s = s.replace(/\b(YEAR|MONTH|DAY)\s*\(\s*([^()]+?)\s*\)/gi,
    (_m, part, expr) => `EXTRACT(${part.toUpperCase()} FROM ${expr.trim()})::int`);

  return s;
}

export function toPostgres(rawSql) {
  const sql = rewriteDateFunctions(rawSql);
  let out = '';
  let n = 0;
  let ignoreInsert = false;

  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];

    // '…' string literal — copied verbatim, '' is an escaped quote
    if (c === "'") {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === "'") {
          if (sql[j + 1] === "'") { j += 2; continue; }
          break;
        }
        j++;
      }
      out += sql.slice(i, j + 1);
      i = j;
      continue;
    }

    // -- line comment
    if (c === '-' && sql[i + 1] === '-') {
      const e = sql.indexOf('\n', i);
      const end = e < 0 ? sql.length : e;
      out += sql.slice(i, end);
      i = end - 1;
      continue;
    }

    // `identifier` -> "identifier"
    if (c === '`') {
      const e = sql.indexOf('`', i + 1);
      if (e < 0) { out += c; continue; }
      out += '"' + sql.slice(i + 1, e).replace(/"/g, '""') + '"';
      i = e;
      continue;
    }

    if (c === '?') { out += '$' + ++n; continue; }

    // Keyword rewrites, only at a word boundary
    const rest = sql.slice(i);
    if (/^INSERT\s+IGNORE\s+INTO\b/i.test(rest)) {
      const m = rest.match(/^INSERT\s+IGNORE\s+INTO\b/i);
      out += 'INSERT INTO';
      i += m[0].length - 1;
      ignoreInsert = true;
      continue;
    }
    if (/^LIKE\b/i.test(rest) && !/[\w"]$/.test(out)) {
      out += 'ILIKE';
      i += 3;
      continue;
    }

    out += c;
  }

  if (ignoreInsert) out += ' ON CONFLICT DO NOTHING';
  return out;
}

/** `SELECT … LIMIT ? OFFSET ?` is valid in both, so only identifiers differ. */
export const quoteIdent = (name) => '"' + String(name).replace(/"/g, '""') + '"';

/**
 * MySQL's INSERT returns insertId for free; Postgres needs RETURNING, and the
 * primary-key column differs per table (id, id_tag, id_auto, id_log…).
 * Returns the table name an INSERT targets, or null.
 */
export function insertTarget(sql) {
  const m = sql.match(/^\s*INSERT\s+(?:IGNORE\s+)?INTO\s+(?:`([^`]+)`|"([^"]+)"|([A-Za-z_][\w$-]*))/i);
  return m ? (m[1] ?? m[2] ?? m[3]) : null;
}

/**
 * MySQL's `ON DUPLICATE KEY UPDATE a = a + 1` becomes Postgres's
 * `ON CONFLICT (<key>) DO UPDATE SET a = <table>.a + 1`.
 *
 * Two things differ: Postgres needs the conflicting column named, and a bare
 * column on the right-hand side means the *proposed* row there, so references
 * to the existing row have to be qualified with the table name.
 *
 * @param {string} text   already converted by toPostgres()
 * @param {string} table  the INSERT target
 * @param {string[]} keyCols  primary-key columns
 * @param {Iterable<string>} allCols  every column of the table
 */
export function applyUpsert(text, table, keyCols, allCols) {
  const m = text.match(/\bON\s+DUPLICATE\s+KEY\s+UPDATE\b/i);
  if (!m) return text;
  const head = text.slice(0, m.index);
  let set = text.slice(m.index + m[0].length);

  // Qualify bare column references so they read the existing row.
  const names = [...allCols].sort((a, b) => b.length - a.length);
  for (const col of names) {
    set = set.replace(
      new RegExp(`(^|[^\\w."])(${col.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b(\\s*=)?`, 'gi'),
      (full, pre, name, eq) => (eq ? full : `${pre}${quoteIdent(table)}.${quoteIdent(name)}`),
    );
  }
  const target = keyCols.length ? `(${keyCols.map(quoteIdent).join(', ')})` : '';
  return `${head} ON CONFLICT ${target} DO UPDATE SET ${set.trim()}`;
}

/** Postgres reports DATE/TIMESTAMP as Date objects; the app expects strings. */
export function configureTypeParsers(pgTypes) {
  const asString = (v) => v;
  pgTypes.setTypeParser(1082, asString); // date
  pgTypes.setTypeParser(1114, asString); // timestamp without time zone
  pgTypes.setTypeParser(1184, asString); // timestamptz
  pgTypes.setTypeParser(20, (v) => (v === null ? null : Number(v))); // bigint -> number, as mysql2 does
  pgTypes.setTypeParser(1700, (v) => (v === null ? null : Number(v))); // numeric
}
