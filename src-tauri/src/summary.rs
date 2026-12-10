use crate::accounts;
use crate::dates;
use crate::error::{AppError, AppResult};
use crate::models::{AccountView, TransactionType};
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, Debug, Clone, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct SummaryRequest {
    /// First day to include (YYYY-MM-DD). Omit for "from the beginning".
    pub from: Option<String>,
    /// Last day to include (YYYY-MM-DD). Omit for "until today and beyond".
    pub to: Option<String>,
    /// Archived accounts are excluded unless this is true.
    pub include_archived: bool,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CategoryTotal {
    pub category_id: i64,
    pub category_name: String,
    #[serde(rename = "type")]
    pub kind: TransactionType,
    pub total_minor: i64,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    pub from: Option<String>,
    pub to: Option<String>,
    pub include_archived: bool,
    /// Current balance of the included accounts (all dates).
    pub combined_balance_minor: i64,
    /// Payments in the date range. Transfers are never counted.
    pub total_income_minor: i64,
    /// Expenses in the date range. Transfers are never counted.
    pub total_expenses_minor: i64,
    pub net_minor: i64,
    pub account_count: i64,
    pub accounts: Vec<AccountView>,
    pub by_category: Vec<CategoryTotal>,
}

const SCOPE: &str = "(?1 = 1 OR a.is_archived = 0) \
    AND (?2 IS NULL OR t.transaction_date >= ?2) \
    AND (?3 IS NULL OR t.transaction_date <= ?3)";

pub fn get_summary(conn: &Connection, request: &SummaryRequest) -> AppResult<Summary> {
    if let Some(from) = &request.from {
        dates::validate_date(from)?;
    }
    if let Some(to) = &request.to {
        dates::validate_date(to)?;
    }
    if let (Some(from), Some(to)) = (&request.from, &request.to) {
        if from > to {
            return Err(AppError::validation("The start date must not be after the end date."));
        }
    }
    let include = if request.include_archived { 1 } else { 0 };

    let account_list = accounts::list_accounts(conn, request.include_archived)?;
    let combined = account_list
        .iter()
        .fold(0i64, |sum, account| sum.saturating_add(account.balance_minor));

    let totals_sql = format!(
        "SELECT \
            COALESCE(SUM(CASE WHEN t.type = 'payment' THEN t.amount_minor END), 0), \
            COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount_minor END), 0) \
         FROM transactions t JOIN bank_account a ON a.id = t.account_id WHERE {}",
        SCOPE
    );
    let (income, expenses): (i64, i64) = conn.query_row(
        &totals_sql,
        params![include, request.from, request.to],
        |r| Ok((r.get::<_, i64>(0)?, r.get::<_, i64>(1)?)),
    )?;

    let category_sql = format!(
        "SELECT c.id, c.name, t.type, COALESCE(SUM(t.amount_minor), 0) AS total \
         FROM transactions t \
         JOIN bank_account a ON a.id = t.account_id \
         JOIN category c ON c.id = t.category_id \
         WHERE t.type IN ('payment', 'expense') AND {} \
         GROUP BY c.id, t.type ORDER BY t.type, total DESC, c.name",
        SCOPE
    );
    let mut stmt = conn.prepare(&category_sql)?;
    let rows = stmt.query_map(params![include, request.from, request.to], |r| {
        Ok(CategoryTotal {
            category_id: r.get(0)?,
            category_name: r.get(1)?,
            kind: r.get(2)?,
            total_minor: r.get(3)?,
        })
    })?;
    let mut by_category = Vec::new();
    for row in rows {
        by_category.push(row?);
    }

    Ok(Summary {
        from: request.from.clone(),
        to: request.to.clone(),
        include_archived: request.include_archived,
        combined_balance_minor: combined,
        total_income_minor: income,
        total_expenses_minor: expenses,
        net_minor: income.saturating_sub(expenses),
        account_count: account_list.len() as i64,
        accounts: account_list,
        by_category,
    })
}