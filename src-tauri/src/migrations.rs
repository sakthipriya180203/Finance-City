use crate::error::{AppError, AppResult};
use rusqlite::Connection;

pub struct Migration {
    pub version: i32,
    pub name: &'static str,
    pub sql: &'static str,
}

/// Add new migrations at the end. Never edit a migration that has shipped.
pub const MIGRATIONS: &[Migration] = &[Migration {
    version: 1,
    name: "initial schema",
    sql: include_str!("../migrations/0001_initial.sql"),
}];

pub fn latest_version() -> i32 {
    MIGRATIONS.last().map(|m| m.version).unwrap_or(0)
}

pub fn current_version(conn: &Connection) -> AppResult<i32> {
    let version: i32 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    Ok(version)
}

/// Brings the database up to the latest schema. Each step runs in its own transaction.
/// A database created by a NEWER version of the app is refused, never modified.
pub fn migrate(conn: &mut Connection) -> AppResult<()> {
    let current = current_version(conn)?;
    let latest = latest_version();
    if current > latest {
        return Err(AppError::Migration(format!(
            "This data was created by a newer version of Finance City (schema {}). \
             This version only understands schema {}. Please install the newer version.",
            current, latest
        )));
    }
    for migration in MIGRATIONS.iter().filter(|m| m.version > current) {
        let tx = conn.transaction()?;
        tx.execute_batch(migration.sql).map_err(|e| {
            AppError::Migration(format!(
                "Migration {} ({}) failed: {}",
                migration.version, migration.name, e
            ))
        })?;
        tx.execute_batch(&format!("PRAGMA user_version = {};", migration.version))?;
        tx.commit()?;
    }
    Ok(())
}