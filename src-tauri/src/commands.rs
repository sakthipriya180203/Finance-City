use crate::accounts::{self, NewAccount, UpdateAccount};
use crate::business;
use crate::categories;
use crate::db::{self, DbStats};
use crate::error::{AppError, AppResult};
use crate::models::{AccountView, BusinessProfile, Category, CategoryKind, TransactionPage, TransactionRecord, TransferResult};
use crate::money;
use crate::summary::{self, Summary, SummaryRequest};
use crate::transactions::{self, NewTransaction, NewTransfer, TransactionFilter, UpdateTransaction};
use rusqlite::Connection;
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};
use tauri::{Manager, State};

/// Shared application state: the one open database connection.
pub struct AppState {
    pub db: Mutex<Connection>,
    pub db_path: PathBuf,
}

fn lock<'a>(state: &'a State<'_, AppState>) -> AppResult<MutexGuard<'a, Connection>> {
    state.db.lock().map_err(|_| {
        AppError::database("The database is in an invalid state. Please restart Finance City.")
    })
}

#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub app_name: String,
    pub version: String,
    pub data_dir: String,
    pub database_path: String,
    pub schema_version: i32,
    pub account_count: i64,
    pub transaction_count: i64,
    pub category_count: i64,
    pub network_policy: String,
}

pub fn build_app_info(version: &str, data_dir: &Path, db_path: &Path, stats: &DbStats) -> AppInfo {
    AppInfo {
        app_name: "Finance City".to_string(),
        version: version.to_string(),
        data_dir: data_dir.to_string_lossy().to_string(),
        database_path: db_path.to_string_lossy().to_string(),
        schema_version: stats.schema_version,
        account_count: stats.account_count,
        transaction_count: stats.transaction_count,
        category_count: stats.category_count,
        network_policy: "No network access required or used".to_string(),
    }
}

#[tauri::command]
pub fn get_app_info(app: tauri::AppHandle, state: State<'_, AppState>) -> AppResult<AppInfo> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| AppError::Io(e.to_string()))?;
    let conn = lock(&state)?;
    let stats = db::stats(&conn)?;
    Ok(build_app_info(
        &app.package_info().version.to_string(),
        &data_dir,
        &state.db_path,
        &stats,
    ))
}

/// Returns a list of problems. An empty list means the database is consistent.
#[tauri::command]
pub fn run_integrity_check(state: State<'_, AppState>) -> AppResult<Vec<String>> {
    let conn = lock(&state)?;
    db::integrity_report(&conn)
}

#[tauri::command]
pub fn parse_amount(input: String) -> AppResult<i64> {
    money::parse_amount_to_minor(&input)
}

#[tauri::command]
pub fn get_business(state: State<'_, AppState>) -> AppResult<BusinessProfile> {
    let conn = lock(&state)?;
    business::get_business(&conn)
}

#[tauri::command]
pub fn update_business(
    state: State<'_, AppState>,
    business_name: String,
    currency_code: String,
) -> AppResult<BusinessProfile> {
    let conn = lock(&state)?;
    business::update_business(&conn, &business_name, &currency_code)
}

#[tauri::command]
pub fn list_categories(state: State<'_, AppState>) -> AppResult<Vec<Category>> {
    let conn = lock(&state)?;
    categories::list_categories(&conn)
}

#[tauri::command]
pub fn add_category(state: State<'_, AppState>, name: String, kind: CategoryKind) -> AppResult<Category> {
    let conn = lock(&state)?;
    categories::add_category(&conn, &name, kind)
}

#[tauri::command]
pub fn rename_category(state: State<'_, AppState>, id: i64, name: String) -> AppResult<Category> {
    let conn = lock(&state)?;
    categories::rename_category(&conn, id, &name)
}

#[tauri::command]
pub fn delete_category(state: State<'_, AppState>, id: i64) -> AppResult<()> {
    let conn = lock(&state)?;
    categories::delete_category(&conn, id)
}

#[tauri::command]
pub fn list_accounts(state: State<'_, AppState>, include_archived: bool) -> AppResult<Vec<AccountView>> {
    let conn = lock(&state)?;
    accounts::list_accounts(&conn, include_archived)
}

#[tauri::command]
pub fn get_account(state: State<'_, AppState>, id: i64) -> AppResult<AccountView> {
    let conn = lock(&state)?;
    accounts::get_account(&conn, id)
}

#[tauri::command]
pub fn create_account(state: State<'_, AppState>, input: NewAccount) -> AppResult<AccountView> {
    let mut conn = lock(&state)?;
    accounts::create_account(&mut *conn, &input)
}

#[tauri::command]
pub fn update_account(state: State<'_, AppState>, id: i64, input: UpdateAccount) -> AppResult<AccountView> {
    let mut conn = lock(&state)?;
    accounts::update_account(&mut *conn, id, &input)
}

#[tauri::command]
pub fn set_account_archived(state: State<'_, AppState>, id: i64, archived: bool) -> AppResult<AccountView> {
    let conn = lock(&state)?;
    accounts::set_account_archived(&conn, id, archived)
}

#[tauri::command]
pub fn delete_account(state: State<'_, AppState>, id: i64) -> AppResult<()> {
    let conn = lock(&state)?;
    accounts::delete_account(&conn, id)
}

#[tauri::command]
pub fn create_transaction(state: State<'_, AppState>, input: NewTransaction) -> AppResult<TransactionRecord> {
    let mut conn = lock(&state)?;
    transactions::add_transaction(&mut *conn, &input)
}

#[tauri::command]
pub fn update_transaction(
    state: State<'_, AppState>,
    id: i64,
    input: UpdateTransaction,
) -> AppResult<TransactionRecord> {
    let mut conn = lock(&state)?;
    transactions::update_transaction(&mut *conn, id, &input)
}

#[tauri::command]
pub fn delete_transaction(state: State<'_, AppState>, id: i64) -> AppResult<i64> {
    let mut conn = lock(&state)?;
    transactions::delete_transaction(&mut *conn, id)
}

#[tauri::command]
pub fn create_transfer(state: State<'_, AppState>, input: NewTransfer) -> AppResult<TransferResult> {
    let mut conn = lock(&state)?;
    transactions::create_transfer(&mut *conn, &input)
}

#[tauri::command]
pub fn list_transactions(state: State<'_, AppState>, filter: TransactionFilter) -> AppResult<TransactionPage> {
    let conn = lock(&state)?;
    transactions::list_transactions(&conn, &filter)
}

#[tauri::command]
pub fn get_summary(state: State<'_, AppState>, request: SummaryRequest) -> AppResult<Summary> {
    let conn = lock(&state)?;
    summary::get_summary(&conn, &request)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn app_info_contains_expected_values() {
        let stats = DbStats {
            schema_version: 1,
            account_count: 2,
            transaction_count: 5,
            category_count: 9,
        };
        let info = build_app_info(
            "1.2.3",
            Path::new("C:\\Data\\FinanceCity"),
            Path::new("C:\\Data\\FinanceCity\\finance-city.db"),
            &stats,
        );
        assert_eq!(info.app_name, "Finance City");
        assert_eq!(info.version, "1.2.3");
        assert_eq!(info.data_dir, "C:\\Data\\FinanceCity");
        assert_eq!(info.database_path, "C:\\Data\\FinanceCity\\finance-city.db");
        assert_eq!(info.schema_version, 1);
        assert_eq!(info.account_count, 2);
        assert!(info.network_policy.contains("No network"));
    }
}