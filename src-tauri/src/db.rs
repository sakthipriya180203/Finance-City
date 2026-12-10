use crate::error::{AppError, AppResult};
use crate::migrations;
use rusqlite::Connection;
use serde::Serialize;
use std::path::Path;

pub const DATABASE_FILE_NAME: &str = "finance-city.db";

fn configure(conn: &Connection) -> AppResult<()> {
    // Foreign keys are off by default in SQLite and must be enabled per connection.
    conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA synchronous = FULL;")?;
    Ok(())
}

/// Opens (or creates) the database file, makes a safety copy first if a migration is
/// about to change an existing database, then applies migrations.
pub fn open_database(path: &Path) -> AppResult<Connection> {
    let mut conn = Connection::open(path)?;
    configure(&conn)?;

    let current = migrations::current_version(&conn)?;
    let latest = migrations::latest_version();
    if current > 0 && current < latest {
        let backup_name = format!("{}.pre-migration-v{}.bak", DATABASE_FILE_NAME, current);
        let backup_path = path.with_file_name(backup_name);
        if backup_path.exists() {
            std::fs::remove_file(&backup_path)?;
        }
        backup_database_to(&conn, &backup_path)?;
    }

    migrations::migrate(&mut conn)?;
    Ok(conn)
}

/// A private, throw-away database in memory. Used by tests.
pub fn open_in_memory() -> AppResult<Connection> {
    let mut conn = Connection::open_in_memory()?;
    configure(&conn)?;
    migrations::migrate(&mut conn)?;
    Ok(conn)
}

/// Writes a consistent single-file copy of the database. Refuses to overwrite a file.
pub fn backup_database_to(conn: &Connection, target: &Path) -> AppResult<()> {
    if target.exists() {
        return Err(AppError::Io(format!(
            "The file {} already exists. Choose a new file name.",
            target.display()
        )));
    }
    let text = target
        .to_str()
        .ok_or_else(|| AppError::Io("The backup path is not valid text.".to_string()))?;
    let escaped = text.replace('\'', "''");
    conn.execute_batch(&format!("VACUUM INTO '{}';", escaped))?;
    Ok(())
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DbStats {
    pub schema_version: i32,
    pub account_count: i64,
    pub transaction_count: i64,
    pub category_count: i64,
}

pub fn stats(conn: &Connection) -> AppResult<DbStats> {
    let count = |table: &str| -> AppResult<i64> {
        let n: i64 = conn.query_row(&format!("SELECT COUNT(*) FROM {}", table), [], |r| r.get(0))?;
        Ok(n)
    };
    Ok(DbStats {
        schema_version: migrations::current_version(conn)?,
        account_count: count("bank_account")?,
        transaction_count: count("transactions")?,
        category_count: count("category")?,
    })
}

const BROKEN_TRANSFER_SQL: &str = "SELECT t.id FROM transactions t \
    WHERE t.type IN ('transfer_in', 'transfer_out') \
    AND (t.linked_transfer_id IS NULL OR NOT EXISTS ( \
        SELECT 1 FROM transactions l \
        WHERE l.id = t.linked_transfer_id \
        AND l.linked_transfer_id = t.id \
        AND l.type IN ('transfer_in', 'transfer_out') \
        AND l.type <> t.type \
        AND l.amount_minor = t.amount_minor \
        AND l.transaction_date = t.transaction_date \
        AND l.account_id <> t.account_id))";

const STRAY_LINK_SQL: &str = "SELECT id FROM transactions \
    WHERE type IN ('payment', 'expense') AND linked_transfer_id IS NOT NULL";

const NEGATIVE_BALANCE_SQL: &str = "SELECT a.id FROM bank_account a \
    LEFT JOIN transactions t ON t.account_id = a.id \
    WHERE a.account_type <> 'overdraft' \
    GROUP BY a.id \
    HAVING a.opening_balance_minor + COALESCE(SUM(CASE t.type \
        WHEN 'payment' THEN t.amount_minor \
        WHEN 'transfer_in' THEN t.amount_minor \
        WHEN 'expense' THEN -t.amount_minor \
        WHEN 'transfer_out' THEN -t.amount_minor END), 0) < 0";

fn collect_ids(conn: &Connection, sql: &str) -> AppResult<Vec<i64>> {
    let mut stmt = conn.prepare(sql)?;
    let rows = stmt.query_map([], |row| row.get::<_, i64>(0))?;
    let mut ids = Vec::new();
    for row in rows {
        ids.push(row?);
    }
    Ok(ids)
}

/// Checks the database for problems. An empty list means everything is consistent.
pub fn integrity_report(conn: &Connection) -> AppResult<Vec<String>> {
    let mut problems: Vec<String> = Vec::new();

    let status: String = conn.query_row("PRAGMA integrity_check", [], |r| r.get(0))?;
    if status != "ok" {
        problems.push(format!("SQLite integrity check reported: {}", status));
    }

    let broken_links = {
        let mut stmt = conn.prepare("PRAGMA foreign_key_check")?;
        let count = stmt.query_map([], |_row| Ok(()))?.count();
        count
    };
    if broken_links > 0 {
        problems.push(format!(
            "{} row(s) refer to records that do not exist.",
            broken_links
        ));
    }

    for id in collect_ids(conn, BROKEN_TRANSFER_SQL)? {
        problems.push(format!(
            "Transfer entry {} does not match its linked entry.",
            id
        ));
    }
    for id in collect_ids(conn, STRAY_LINK_SQL)? {
        problems.push(format!(
            "Entry {} is not a transfer but has a transfer link.",
            id
        ));
    }
    for id in collect_ids(conn, NEGATIVE_BALANCE_SQL)? {
        problems.push(format!(
            "Account {} has a negative balance but is not an Overdraft / Cash Credit account.",
            id
        ));
    }
    Ok(problems)
}