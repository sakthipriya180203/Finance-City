pub mod accounts;
pub mod business;
pub mod categories;
pub mod commands;
pub mod dates;
pub mod db;
pub mod error;
pub mod migrations;
pub mod models;
pub mod money;
pub mod summary;
pub mod transactions;

#[cfg(test)]
mod tests;

use std::sync::Mutex;
use tauri::Manager;

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // The user's data lives in the OS user-data folder, never in the install folder.
            let data_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&data_dir)?;
            let db_path = data_dir.join(db::DATABASE_FILE_NAME);
            let conn = db::open_database(&db_path)?;
            app.manage(commands::AppState {
                db: Mutex::new(conn),
                db_path,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_app_info,
            commands::run_integrity_check,
            commands::parse_amount,
            commands::get_business,
            commands::update_business,
            commands::list_categories,
            commands::add_category,
            commands::rename_category,
            commands::delete_category,
            commands::list_accounts,
            commands::get_account,
            commands::create_account,
            commands::update_account,
            commands::set_account_archived,
            commands::delete_account,
            commands::create_transaction,
            commands::update_transaction,
            commands::delete_transaction,
            commands::create_transfer,
            commands::list_transactions,
            commands::get_summary,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Finance City");
}