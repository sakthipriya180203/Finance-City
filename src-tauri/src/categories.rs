use crate::error::{AppError, AppResult};
use crate::models::{Category, CategoryKind};
use rusqlite::{params, Connection, OptionalExtension};

const NAME_MAX: usize = 40;

const SELECT_SQL: &str = "SELECT c.id, c.name, c.kind, c.is_default, \
    (SELECT COUNT(*) FROM transactions t WHERE t.category_id = c.id) FROM category c";

fn map_category(r: &rusqlite::Row<'_>) -> rusqlite::Result<Category> {
    Ok(Category {
        id: r.get(0)?,
        name: r.get(1)?,
        kind: r.get(2)?,
        is_default: r.get::<_, i64>(3)? != 0,
        usage_count: r.get(4)?,
    })
}

fn clean_name(value: &str) -> AppResult<String> {
    let name = value.trim();
    if name.is_empty() {
        return Err(AppError::validation("Category name is required."));
    }
    if name.chars().count() > NAME_MAX {
        return Err(AppError::validation(format!(
            "Category name must be at most {} characters.",
            NAME_MAX
        )));
    }
    Ok(name.to_string())
}

pub fn list_categories(conn: &Connection) -> AppResult<Vec<Category>> {
    let sql = format!("{} ORDER BY c.is_default DESC, c.id", SELECT_SQL);
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map([], map_category)?;
    let mut categories = Vec::new();
    for row in rows {
        categories.push(row?);
    }
    Ok(categories)
}

pub fn get_category(conn: &Connection, id: i64) -> AppResult<Category> {
    let sql = format!("{} WHERE c.id = ?1", SELECT_SQL);
    conn.query_row(&sql, params![id], map_category)
        .optional()?
        .ok_or_else(|| AppError::not_found(format!("Category {} was not found.", id)))
}

fn name_in_use(conn: &Connection, name: &str, except_id: i64) -> AppResult<bool> {
    let n: i64 = conn.query_row(
        "SELECT COUNT(*) FROM category WHERE name = ?1 COLLATE NOCASE AND id <> ?2",
        params![name, except_id],
        |r| r.get(0),
    )?;
    Ok(n > 0)
}

pub fn add_category(conn: &Connection, name: &str, kind: CategoryKind) -> AppResult<Category> {
    let name = clean_name(name)?;
    if name_in_use(conn, &name, 0)? {
        return Err(AppError::validation(format!(
            "A category named \"{}\" already exists.",
            name
        )));
    }
    conn.execute(
        "INSERT INTO category (name, kind, is_default) VALUES (?1, ?2, 0)",
        params![name, kind],
    )?;
    get_category(conn, conn.last_insert_rowid())
}

pub fn rename_category(conn: &Connection, id: i64, name: &str) -> AppResult<Category> {
    let existing = get_category(conn, id)?;
    if existing.is_default {
        return Err(AppError::rule("Default categories cannot be renamed."));
    }
    let name = clean_name(name)?;
    if name_in_use(conn, &name, id)? {
        return Err(AppError::validation(format!(
            "A category named \"{}\" already exists.",
            name
        )));
    }
    conn.execute(
        "UPDATE category SET name = ?1 WHERE id = ?2",
        params![name, id],
    )?;
    get_category(conn, id)
}

pub fn delete_category(conn: &Connection, id: i64) -> AppResult<()> {
    let existing = get_category(conn, id)?;
    if existing.is_default {
        return Err(AppError::rule("Default categories cannot be deleted."));
    }
    if existing.usage_count > 0 {
        return Err(AppError::rule(format!(
            "\"{}\" is used by {} transaction(s) and cannot be deleted.",
            existing.name, existing.usage_count
        )));
    }
    conn.execute("DELETE FROM category WHERE id = ?1", params![id])?;
    Ok(())
}