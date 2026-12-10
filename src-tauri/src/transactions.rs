use crate::accounts::{self, AccountCore};
use crate::dates;
use crate::error::{AppError, AppResult};
use crate::models::{CategoryKind, TransactionPage, TransactionRecord, TransactionType, TransferResult};
use crate::money::{self, MAX_AMOUNT_MINOR};
use rusqlite::types::Value;
use rusqlite::{params, params_from_iter, Connection, OptionalExtension};
use serde::Deserialize;

const DESCRIPTION_MAX: usize = 200;
const REFERENCE_MAX: usize = 60;
const DEFAULT_PAGE_SIZE: i64 = 200;
const MAX_PAGE_SIZE: i64 = 1000;

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct NewTransaction {
    pub account_id: i64,
    /// "payment" (money in) or "expense" (money out).
    #[serde(rename = "type")]
    pub kind: TransactionType,
    pub amount_minor: i64,
    pub transaction_date: String,
    pub description: String,
    pub category_id: i64,
    #[serde(default)]
    pub reference: Option<String>,
    /// Set to true after the user confirmed "add anyway" for a duplicate warning.
    #[serde(default)]
    pub allow_duplicate: bool,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct UpdateTransaction {
    pub amount_minor: i64,
    pub transaction_date: String,
    pub description: String,
    /// Required for payments and expenses. Must be absent for transfers.
    #[serde(default)]
    pub category_id: Option<i64>,
    #[serde(default)]
    pub reference: Option<String>,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct NewTransfer {
    pub from_account_id: i64,
    pub to_account_id: i64,
    pub amount_minor: i64,
    pub transaction_date: String,
    pub description: String,
    #[serde(default)]
    pub reference: Option<String>,
    #[serde(default)]
    pub allow_duplicate: bool,
}

#[derive(Deserialize, Debug, Clone, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct TransactionFilter {
    pub account_id: Option<i64>,
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    pub category_id: Option<i64>,
    #[serde(rename = "type")]
    pub kind: Option<TransactionType>,
    pub search: Option<String>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

// ---------------------------------------------------------------- validation helpers

fn validate_amount(amount: i64) -> AppResult<()> {
    if amount <= 0 {
        return Err(AppError::validation("The amount must be greater than zero."));
    }
    if amount > MAX_AMOUNT_MINOR {
        return Err(AppError::validation("The amount is too large."));
    }
    Ok(())
}

fn clean_description(value: &str) -> AppResult<String> {
    let text = value.trim();
    if text.is_empty() {
        return Err(AppError::validation("A description is required."));
    }
    if text.chars().count() > DESCRIPTION_MAX {
        return Err(AppError::validation(format!(
            "The description must be at most {} characters.",
            DESCRIPTION_MAX
        )));
    }
    Ok(text.to_string())
}

fn clean_reference(value: Option<&str>) -> AppResult<String> {
    let text = value.unwrap_or("").trim();
    if text.chars().count() > REFERENCE_MAX {
        return Err(AppError::validation(format!(
            "The reference must be at most {} characters.",
            REFERENCE_MAX
        )));
    }
    Ok(text.to_string())
}

fn check_category(conn: &Connection, category_id: i64, kind: TransactionType) -> AppResult<()> {
    let category_kind: CategoryKind = conn
        .query_row(
            "SELECT kind FROM category WHERE id = ?1",
            params![category_id],
            |r| r.get::<_, CategoryKind>(0),
        )
        .optional()?
        .ok_or_else(|| AppError::validation("Choose a valid category."))?;
    let fits = match (kind, category_kind) {
        (_, CategoryKind::Both) => true,
        (TransactionType::Payment, CategoryKind::Income) => true,
        (TransactionType::Expense, CategoryKind::Expense) => true,
        _ => false,
    };
    if !fits {
        return Err(AppError::validation(format!(
            "This category cannot be used for a {}.",
            kind.as_str()
        )));
    }
    Ok(())
}

fn check_account_open_for_entry(core: &AccountCore, date: &str) -> AppResult<()> {
    if core.is_archived {
        return Err(AppError::rule(format!(
            "The account \"{}\" is archived. Restore it before adding or changing transactions.",
            core.label
        )));
    }
    if date < core.opening_date.as_str() {
        return Err(AppError::rule(format!(
            "The date {} is before the opening date of \"{}\" ({}).",
            date, core.label, core.opening_date
        )));
    }
    Ok(())
}

fn find_duplicate(
    conn: &Connection,
    account_id: i64,
    kind: TransactionType,
    date: &str,
    amount: i64,
    description: &str,
) -> AppResult<bool> {
    let n: i64 = conn.query_row(
        "SELECT COUNT(*) FROM transactions \
         WHERE account_id = ?1 AND type = ?2 AND transaction_date = ?3 \
         AND amount_minor = ?4 AND description = ?5 COLLATE NOCASE",
        params![account_id, kind, date, amount, description],
        |r| r.get(0),
    )?;
    Ok(n > 0)
}

fn duplicate_error(kind: TransactionType, amount: i64, date: &str) -> AppError {
    AppError::duplicate(format!(
        "A {} of {} on {} with the same description already exists in this account. \
         If this is a separate entry, confirm to add it anyway.",
        kind.as_str(),
        money::format_inr(amount),
        date
    ))
}

#[allow(clippy::too_many_arguments)]
fn insert_entry(
    conn: &Connection,
    account_id: i64,
    kind: TransactionType,
    amount: i64,
    date: &str,
    description: &str,
    category_id: Option<i64>,
    reference: &str,
    now: &str,
) -> AppResult<i64> {
    conn.execute(
        "INSERT INTO transactions \
         (account_id, type, amount_minor, transaction_date, description, category_id, reference, \
          linked_transfer_id, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, NULL, ?8, ?8)",
        params![account_id, kind, amount, date, description, category_id, reference, now],
    )?;
    Ok(conn.last_insert_rowid())
}

fn load_entry_header(conn: &Connection, id: i64) -> AppResult<(i64, TransactionType, Option<i64>)> {
    conn.query_row(
        "SELECT account_id, type, linked_transfer_id FROM transactions WHERE id = ?1",
        params![id],
        |r| {
            Ok((
                r.get::<_, i64>(0)?,
                r.get::<_, TransactionType>(1)?,
                r.get::<_, Option<i64>>(2)?,
            ))
        },
    )
    .optional()?
    .ok_or_else(|| AppError::not_found(format!("Transaction {} was not found.", id)))
}

// ---------------------------------------------------------------- reading

const SELECT_COLUMNS: &str = "SELECT t.id, t.account_id, a.account_label, t.type, t.amount_minor, \
    t.transaction_date, t.description, t.category_id, c.name, t.reference, t.linked_transfer_id, \
    lt.account_id, la.account_label, t.created_at, t.updated_at";

const FROM_CLAUSE: &str = "FROM transactions t \
    JOIN bank_account a ON a.id = t.account_id \
    LEFT JOIN category c ON c.id = t.category_id \
    LEFT JOIN transactions lt ON lt.id = t.linked_transfer_id \
    LEFT JOIN bank_account la ON la.id = lt.account_id";

fn map_record(r: &rusqlite::Row<'_>) -> rusqlite::Result<TransactionRecord> {
    Ok(TransactionRecord {
        id: r.get(0)?,
        account_id: r.get(1)?,
        account_label: r.get(2)?,
        kind: r.get(3)?,
        amount_minor: r.get(4)?,
        transaction_date: r.get(5)?,
        description: r.get(6)?,
        category_id: r.get(7)?,
        category_name: r.get(8)?,
        reference: r.get(9)?,
        linked_transfer_id: r.get(10)?,
        counterpart_account_id: r.get(11)?,
        counterpart_account_label: r.get(12)?,
        created_at: r.get(13)?,
        updated_at: r.get(14)?,
    })
}

pub fn get_transaction(conn: &Connection, id: i64) -> AppResult<TransactionRecord> {
    let sql = format!("{} {} WHERE t.id = ?1", SELECT_COLUMNS, FROM_CLAUSE);
    conn.query_row(&sql, params![id], map_record)
        .optional()?
        .ok_or_else(|| AppError::not_found(format!("Transaction {} was not found.", id)))
}

fn escape_like(text: &str) -> String {
    text.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_")
}

/// Searchable, filterable, paged history. Newest first.
pub fn list_transactions(conn: &Connection, filter: &TransactionFilter) -> AppResult<TransactionPage> {
    let mut clauses: Vec<String> = Vec::new();
    let mut values: Vec<Value> = Vec::new();

    if let Some(id) = filter.account_id {
        clauses.push("t.account_id = ?".to_string());
        values.push(Value::Integer(id));
    }
    if let Some(from) = &filter.date_from {
        dates::validate_date(from)?;
        clauses.push("t.transaction_date >= ?".to_string());
        values.push(Value::Text(from.clone()));
    }
    if let Some(to) = &filter.date_to {
        dates::validate_date(to)?;
        clauses.push("t.transaction_date <= ?".to_string());
        values.push(Value::Text(to.clone()));
    }
    if let Some(id) = filter.category_id {
        clauses.push("t.category_id = ?".to_string());
        values.push(Value::Integer(id));
    }
    if let Some(kind) = filter.kind {
        clauses.push("t.type = ?".to_string());
        values.push(Value::Text(kind.as_str().to_string()));
    }
    if let Some(search) = &filter.search {
        let trimmed = search.trim();
        if !trimmed.is_empty() {
            let pattern = format!("%{}%", escape_like(trimmed));
            clauses.push(
                "(t.description LIKE ? ESCAPE '\\' OR t.reference LIKE ? ESCAPE '\\' OR c.name LIKE ? ESCAPE '\\')"
                    .to_string(),
            );
            for _ in 0..3 {
                values.push(Value::Text(pattern.clone()));
            }
        }
    }

    let where_sql = if clauses.is_empty() {
        String::new()
    } else {
        format!(" WHERE {}", clauses.join(" AND "))
    };

    let count_sql = format!("SELECT COUNT(*) {}{}", FROM_CLAUSE, where_sql);
    let total: i64 = conn.query_row(&count_sql, params_from_iter(values.iter()), |r| r.get(0))?;

    let limit = filter.limit.unwrap_or(DEFAULT_PAGE_SIZE).clamp(1, MAX_PAGE_SIZE);
    let offset = filter.offset.unwrap_or(0).max(0);
    let mut page_values = values.clone();
    page_values.push(Value::Integer(limit));
    page_values.push(Value::Integer(offset));

    let items_sql = format!(
        "{} {}{} ORDER BY t.transaction_date DESC, t.id DESC LIMIT ? OFFSET ?",
        SELECT_COLUMNS, FROM_CLAUSE, where_sql
    );
    let mut stmt = conn.prepare(&items_sql)?;
    let rows = stmt.query_map(params_from_iter(page_values.iter()), map_record)?;
    let mut items = Vec::new();
    for row in rows {
        items.push(row?);
    }
    Ok(TransactionPage { items, total })
}

// ---------------------------------------------------------------- writing

/// Adds a payment (money in) or an expense (money out).
pub fn add_transaction(conn: &mut Connection, input: &NewTransaction) -> AppResult<TransactionRecord> {
    if input.kind.is_transfer() {
        return Err(AppError::validation(
            "Use a transfer to move money between your own accounts.",
        ));
    }
    validate_amount(input.amount_minor)?;
    let date = input.transaction_date.trim().to_string();
    dates::validate_date(&date)?;
    let description = clean_description(&input.description)?;
    let reference = clean_reference(input.reference.as_deref())?;

    let tx = conn.transaction()?;
    let core = accounts::load_core(&tx, input.account_id)?;
    check_account_open_for_entry(&core, &date)?;
    check_category(&tx, input.category_id, input.kind)?;
    if !input.allow_duplicate
        && find_duplicate(&tx, core.id, input.kind, &date, input.amount_minor, &description)?
    {
        return Err(duplicate_error(input.kind, input.amount_minor, &date));
    }
    let now = dates::now_iso();
    let id = insert_entry(
        &tx,
        core.id,
        input.kind,
        input.amount_minor,
        &date,
        &description,
        Some(input.category_id),
        &reference,
        &now,
    )?;
    accounts::enforce_balance_rule(&tx, core.id)?;
    tx.commit()?;
    get_transaction(conn, id)
}

/// Edits a payment, expense or transfer. Editing a transfer updates both of its entries.
pub fn update_transaction(
    conn: &mut Connection,
    id: i64,
    input: &UpdateTransaction,
) -> AppResult<TransactionRecord> {
    validate_amount(input.amount_minor)?;
    let date = input.transaction_date.trim().to_string();
    dates::validate_date(&date)?;
    let description = clean_description(&input.description)?;
    let reference = clean_reference(input.reference.as_deref())?;

    let tx = conn.transaction()?;
    let (account_id, kind, linked) = load_entry_header(&tx, id)?;
    let now = dates::now_iso();

    if kind.is_transfer() {
        if input.category_id.is_some() {
            return Err(AppError::validation("Transfers do not have a category."));
        }
        let other_id = linked.ok_or_else(|| {
            AppError::database("This transfer is missing its linked entry. Run the database integrity check.")
        })?;
        let (other_account_id, _, _) = load_entry_header(&tx, other_id)?;
        for account in [account_id, other_account_id] {
            let core = accounts::load_core(&tx, account)?;
            check_account_open_for_entry(&core, &date)?;
        }
        for entry_id in [id, other_id] {
            tx.execute(
                "UPDATE transactions SET amount_minor = ?1, transaction_date = ?2, description = ?3, \
                 reference = ?4, updated_at = ?5 WHERE id = ?6",
                params![input.amount_minor, date, description, reference, now, entry_id],
            )?;
        }
        accounts::enforce_balance_rule(&tx, account_id)?;
        accounts::enforce_balance_rule(&tx, other_account_id)?;
    } else {
        let category_id = input
            .category_id
            .ok_or_else(|| AppError::validation("Choose a category."))?;
        check_category(&tx, category_id, kind)?;
        let core = accounts::load_core(&tx, account_id)?;
        check_account_open_for_entry(&core, &date)?;
        tx.execute(
            "UPDATE transactions SET amount_minor = ?1, transaction_date = ?2, description = ?3, \
             category_id = ?4, reference = ?5, updated_at = ?6 WHERE id = ?7",
            params![input.amount_minor, date, description, category_id, reference, now, id],
        )?;
        accounts::enforce_balance_rule(&tx, account_id)?;
    }
    tx.commit()?;
    get_transaction(conn, id)
}

/// Deletes a transaction. Deleting one side of a transfer deletes both sides.
/// Returns how many entries were removed.
pub fn delete_transaction(conn: &mut Connection, id: i64) -> AppResult<i64> {
    let tx = conn.transaction()?;
    let (account_id, kind, linked) = load_entry_header(&tx, id)?;

    let mut ids = vec![id];
    let mut affected_accounts = vec![account_id];
    if kind.is_transfer() {
        if let Some(other_id) = linked {
            let (other_account_id, _, _) = load_entry_header(&tx, other_id)?;
            ids.push(other_id);
            affected_accounts.push(other_account_id);
        }
    }

    for account in &affected_accounts {
        let core = accounts::load_core(&tx, *account)?;
        if core.is_archived {
            return Err(AppError::rule(format!(
                "The account \"{}\" is archived. Restore it before deleting its transactions.",
                core.label
            )));
        }
    }

    // The two halves of a transfer point at each other, so unlink before deleting.
    for entry_id in &ids {
        tx.execute(
            "UPDATE transactions SET linked_transfer_id = NULL WHERE id = ?1",
            params![entry_id],
        )?;
    }
    for entry_id in &ids {
        tx.execute("DELETE FROM transactions WHERE id = ?1", params![entry_id])?;
    }
    for account in &affected_accounts {
        accounts::enforce_balance_rule(&tx, *account)?;
    }
    tx.commit()?;
    Ok(ids.len() as i64)
}

/// Moves money between two of your own accounts. Creates two linked entries.
/// Transfers never count as income or expense.
pub fn create_transfer(conn: &mut Connection, input: &NewTransfer) -> AppResult<TransferResult> {
    validate_amount(input.amount_minor)?;
    let date = input.transaction_date.trim().to_string();
    dates::validate_date(&date)?;
    let description = clean_description(&input.description)?;
    let reference = clean_reference(input.reference.as_deref())?;
    if input.from_account_id == input.to_account_id {
        return Err(AppError::validation(
            "Choose two different accounts for a transfer.",
        ));
    }

    let tx = conn.transaction()?;
    let from = accounts::load_core(&tx, input.from_account_id)?;
    let to = accounts::load_core(&tx, input.to_account_id)?;
    check_account_open_for_entry(&from, &date)?;
    check_account_open_for_entry(&to, &date)?;
    if !input.allow_duplicate
        && find_duplicate(
            &tx,
            from.id,
            TransactionType::TransferOut,
            &date,
            input.amount_minor,
            &description,
        )?
    {
        return Err(duplicate_error(TransactionType::TransferOut, input.amount_minor, &date));
    }

    let now = dates::now_iso();
    let out_id = insert_entry(
        &tx,
        from.id,
        TransactionType::TransferOut,
        input.amount_minor,
        &date,
        &description,
        None,
        &reference,
        &now,
    )?;
    let in_id = insert_entry(
        &tx,
        to.id,
        TransactionType::TransferIn,
        input.amount_minor,
        &date,
        &description,
        None,
        &reference,
        &now,
    )?;
    tx.execute(
        "UPDATE transactions SET linked_transfer_id = ?1 WHERE id = ?2",
        params![in_id, out_id],
    )?;
    tx.execute(
        "UPDATE transactions SET linked_transfer_id = ?1 WHERE id = ?2",
        params![out_id, in_id],
    )?;
    accounts::enforce_balance_rule(&tx, from.id)?;
    accounts::enforce_balance_rule(&tx, to.id)?;
    tx.commit()?;
    Ok(TransferResult { out_id, in_id })
}