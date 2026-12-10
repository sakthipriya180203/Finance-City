use crate::dates;
use crate::error::{AppError, AppResult};
use crate::models::{AccountType, AccountView};
use crate::money::{self, MAX_AMOUNT_MINOR};
use rusqlite::{params, Connection, OptionalExtension, ToSql};
use serde::Deserialize;

const NAME_MAX: usize = 60;

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct NewAccount {
    pub bank_name: String,
    pub account_label: String,
    pub account_type: AccountType,
    pub opening_balance_minor: i64,
    pub opening_date: String,
    /// 0 to 3 selects one of the four building looks. Omit to rotate automatically.
    #[serde(default)]
    pub theme: Option<i64>,
}

#[derive(Deserialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct UpdateAccount {
    pub bank_name: String,
    pub account_label: String,
    pub account_type: AccountType,
    pub opening_balance_minor: i64,
    pub opening_date: String,
    pub theme: i64,
}

/// The few account fields other modules need for rule checks.
pub struct AccountCore {
    pub id: i64,
    pub label: String,
    pub account_type: AccountType,
    pub is_archived: bool,
    pub opening_balance_minor: i64,
    pub opening_date: String,
}

pub fn load_core(conn: &Connection, id: i64) -> AppResult<AccountCore> {
    conn.query_row(
        "SELECT id, account_label, account_type, is_archived, opening_balance_minor, opening_date \
         FROM bank_account WHERE id = ?1",
        params![id],
        |r| {
            Ok(AccountCore {
                id: r.get(0)?,
                label: r.get(1)?,
                account_type: r.get(2)?,
                is_archived: r.get::<_, i64>(3)? != 0,
                opening_balance_minor: r.get(4)?,
                opening_date: r.get(5)?,
            })
        },
    )
    .optional()?
    .ok_or_else(|| AppError::not_found(format!("Account {} was not found.", id)))
}

/// Current balance computed from the opening balance and every transaction.
pub fn account_balance(conn: &Connection, account_id: i64) -> AppResult<i64> {
    let balance: Option<i64> = conn
        .query_row(
            "SELECT a.opening_balance_minor + COALESCE(SUM(CASE t.type \
                WHEN 'payment' THEN t.amount_minor \
                WHEN 'transfer_in' THEN t.amount_minor \
                WHEN 'expense' THEN -t.amount_minor \
                WHEN 'transfer_out' THEN -t.amount_minor END), 0) \
             FROM bank_account a LEFT JOIN transactions t ON t.account_id = a.id \
             WHERE a.id = ?1 GROUP BY a.id",
            params![account_id],
            |r| r.get(0),
        )
        .optional()?;
    balance.ok_or_else(|| AppError::not_found(format!("Account {} was not found.", account_id)))
}

/// Only Overdraft / Cash Credit accounts may be below zero. Call this inside the database
/// transaction after changing data. An error makes the caller roll everything back.
pub fn enforce_balance_rule(conn: &Connection, account_id: i64) -> AppResult<()> {
    let core = load_core(conn, account_id)?;
    if core.account_type.allows_negative() {
        return Ok(());
    }
    let balance = account_balance(conn, account_id)?;
    if balance < 0 {
        return Err(AppError::rule(format!(
            "This change would make the balance of \"{}\" negative ({}). \
             Only Overdraft / Cash Credit accounts may go below zero.",
            core.label,
            money::format_inr(balance)
        )));
    }
    Ok(())
}

fn clean_name(value: &str, field: &str) -> AppResult<String> {
    let text = value.trim();
    if text.is_empty() {
        return Err(AppError::validation(format!("{} is required.", field)));
    }
    if text.chars().count() > NAME_MAX {
        return Err(AppError::validation(format!(
            "{} must be at most {} characters.",
            field, NAME_MAX
        )));
    }
    Ok(text.to_string())
}

fn validate_theme(theme: i64) -> AppResult<i64> {
    if (0..=3).contains(&theme) {
        Ok(theme)
    } else {
        Err(AppError::validation("Building style must be between 0 and 3."))
    }
}

fn validate_opening(account_type: AccountType, opening_minor: i64, opening_date: &str) -> AppResult<()> {
    dates::validate_date(opening_date)?;
    if opening_minor.abs() > MAX_AMOUNT_MINOR {
        return Err(AppError::validation("The opening balance is too large."));
    }
    if opening_minor < 0 && !account_type.allows_negative() {
        return Err(AppError::rule(
            "Only Overdraft / Cash Credit accounts can have a negative opening balance.",
        ));
    }
    Ok(())
}

const VIEW_SQL_START: &str = "SELECT a.id, a.bank_name, a.account_label, a.account_type, \
    a.opening_balance_minor, a.opening_date, a.theme, a.is_archived, a.created_at, \
    COALESCE(SUM(CASE WHEN t.type = 'payment' THEN t.amount_minor END), 0), \
    COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_minor END), 0), \
    COALESCE(SUM(CASE WHEN t.type = 'transfer_in' THEN t.amount_minor END), 0), \
    COALESCE(SUM(CASE WHEN t.type = 'transfer_out' THEN t.amount_minor END), 0), \
    COUNT(t.id) \
    FROM bank_account a LEFT JOIN transactions t ON t.account_id = a.id";

const VIEW_SQL_END: &str = "GROUP BY a.id ORDER BY a.is_archived, a.id";

fn map_view(r: &rusqlite::Row<'_>) -> rusqlite::Result<AccountView> {
    let opening: i64 = r.get(4)?;
    let payments: i64 = r.get(9)?;
    let expenses: i64 = r.get(10)?;
    let transfers_in: i64 = r.get(11)?;
    let transfers_out: i64 = r.get(12)?;
    let credits = payments.saturating_add(transfers_in);
    let debits = expenses.saturating_add(transfers_out);
    Ok(AccountView {
        id: r.get(0)?,
        bank_name: r.get(1)?,
        account_label: r.get(2)?,
        account_type: r.get(3)?,
        opening_balance_minor: opening,
        opening_date: r.get(5)?,
        theme: r.get(6)?,
        is_archived: r.get::<_, i64>(7)? != 0,
        created_at: r.get(8)?,
        total_payments_minor: payments,
        total_expenses_minor: expenses,
        transfers_in_minor: transfers_in,
        transfers_out_minor: transfers_out,
        total_credits_minor: credits,
        total_debits_minor: debits,
        balance_minor: opening.saturating_add(credits).saturating_sub(debits),
        transaction_count: r.get(13)?,
    })
}

fn query_views(conn: &Connection, filter: &str, args: &[&dyn ToSql]) -> AppResult<Vec<AccountView>> {
    let sql = format!("{} {} {}", VIEW_SQL_START, filter, VIEW_SQL_END);
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map(args, map_view)?;
    let mut views = Vec::new();
    for row in rows {
        views.push(row?);
    }
    Ok(views)
}

pub fn list_accounts(conn: &Connection, include_archived: bool) -> AppResult<Vec<AccountView>> {
    let filter = if include_archived { "" } else { "WHERE a.is_archived = 0" };
    query_views(conn, filter, &[])
}

pub fn get_account(conn: &Connection, id: i64) -> AppResult<AccountView> {
    let views = query_views(conn, "WHERE a.id = ?1", &[&id as &dyn ToSql])?;
    views
        .into_iter()
        .next()
        .ok_or_else(|| AppError::not_found(format!("Account {} was not found.", id)))
}

fn name_taken(conn: &Connection, bank: &str, label: &str, except_id: i64) -> AppResult<bool> {
    let n: i64 = conn.query_row(
        "SELECT COUNT(*) FROM bank_account \
         WHERE bank_name = ?1 COLLATE NOCASE AND account_label = ?2 COLLATE NOCASE AND id <> ?3",
        params![bank, label, except_id],
        |r| r.get(0),
    )?;
    Ok(n > 0)
}

pub fn create_account(conn: &mut Connection, input: &NewAccount) -> AppResult<AccountView> {
    let bank_name = clean_name(&input.bank_name, "Bank name")?;
    let account_label = clean_name(&input.account_label, "Account name")?;
    let opening_date = input.opening_date.trim().to_string();
    validate_opening(input.account_type, input.opening_balance_minor, &opening_date)?;

    let tx = conn.transaction()?;
    if name_taken(&tx, &bank_name, &account_label, 0)? {
        return Err(AppError::duplicate(format!(
            "An account named \"{}\" at {} already exists.",
            account_label, bank_name
        )));
    }
    let theme = match input.theme {
        Some(value) => validate_theme(value)?,
        None => {
            let count: i64 = tx.query_row("SELECT COUNT(*) FROM bank_account", [], |r| r.get(0))?;
            count % 4
        }
    };
    let now = dates::now_iso();
    tx.execute(
        "INSERT INTO bank_account \
         (bank_name, account_label, account_type, opening_balance_minor, opening_date, theme, is_archived, created_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7)",
        params![
            bank_name,
            account_label,
            input.account_type,
            input.opening_balance_minor,
            opening_date,
            theme,
            now
        ],
    )?;
    let id = tx.last_insert_rowid();
    tx.commit()?;
    get_account(conn, id)
}

pub fn update_account(conn: &mut Connection, id: i64, input: &UpdateAccount) -> AppResult<AccountView> {
    let bank_name = clean_name(&input.bank_name, "Bank name")?;
    let account_label = clean_name(&input.account_label, "Account name")?;
    let opening_date = input.opening_date.trim().to_string();
    validate_opening(input.account_type, input.opening_balance_minor, &opening_date)?;
    let theme = validate_theme(input.theme)?;

    let tx = conn.transaction()?;
    let core = load_core(&tx, id)?;
    if core.is_archived {
        return Err(AppError::rule(
            "This account is archived. Restore it before editing.",
        ));
    }
    if name_taken(&tx, &bank_name, &account_label, id)? {
        return Err(AppError::duplicate(format!(
            "An account named \"{}\" at {} already exists.",
            account_label, bank_name
        )));
    }
    let earliest: Option<String> = tx.query_row(
        "SELECT MIN(transaction_date) FROM transactions WHERE account_id = ?1",
        params![id],
        |r| r.get(0),
    )?;
    if let Some(first_date) = earliest {
        if opening_date > first_date {
            return Err(AppError::rule(format!(
                "The opening date cannot be after the first transaction ({}).",
                first_date
            )));
        }
    }
    tx.execute(
        "UPDATE bank_account SET bank_name = ?1, account_label = ?2, account_type = ?3, \
         opening_balance_minor = ?4, opening_date = ?5, theme = ?6 WHERE id = ?7",
        params![
            bank_name,
            account_label,
            input.account_type,
            input.opening_balance_minor,
            opening_date,
            theme,
            id
        ],
    )?;
    enforce_balance_rule(&tx, id)?;
    tx.commit()?;
    get_account(conn, id)
}

/// Archiving hides an account from the active town and totals but keeps all history.
pub fn set_account_archived(conn: &Connection, id: i64, archived: bool) -> AppResult<AccountView> {
    load_core(conn, id)?;
    conn.execute(
        "UPDATE bank_account SET is_archived = ?1 WHERE id = ?2",
        params![if archived { 1 } else { 0 }, id],
    )?;
    get_account(conn, id)
}

/// Permanently deletes an account. Only allowed when it has no transactions.
pub fn delete_account(conn: &Connection, id: i64) -> AppResult<()> {
    load_core(conn, id)?;
    let count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM transactions WHERE account_id = ?1",
        params![id],
        |r| r.get(0),
    )?;
    if count > 0 {
        return Err(AppError::rule(format!(
            "This account has {} transaction(s). Archive it instead of deleting it.",
            count
        )));
    }
    conn.execute("DELETE FROM bank_account WHERE id = ?1", params![id])?;
    Ok(())
}