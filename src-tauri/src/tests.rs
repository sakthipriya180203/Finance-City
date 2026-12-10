use crate::accounts::{self, NewAccount, UpdateAccount};
use crate::business;
use crate::categories;
use crate::db;
use crate::error::AppError;
use crate::migrations;
use crate::models::{AccountType, CategoryKind, TransactionRecord, TransactionType, TransferResult};
use crate::money;
use crate::summary::{self, SummaryRequest};
use crate::transactions::{self, NewTransaction, NewTransfer, TransactionFilter, UpdateTransaction};
use rusqlite::Connection;

// ------------------------------------------------------------------ helpers

fn setup() -> Connection {
    db::open_in_memory().expect("open in-memory database")
}

fn account_input(label: &str, kind: AccountType, opening: i64) -> NewAccount {
    NewAccount {
        bank_name: "Test Bank".to_string(),
        account_label: label.to_string(),
        account_type: kind,
        opening_balance_minor: opening,
        opening_date: "2026-01-01".to_string(),
        theme: None,
    }
}

fn new_account(conn: &mut Connection, label: &str, kind: AccountType, opening: i64) -> i64 {
    accounts::create_account(conn, &account_input(label, kind, opening))
        .expect("create account")
        .id
}

fn update_input(bank: &str, label: &str, kind: AccountType, opening: i64, date: &str, theme: i64) -> UpdateAccount {
    UpdateAccount {
        bank_name: bank.to_string(),
        account_label: label.to_string(),
        account_type: kind,
        opening_balance_minor: opening,
        opening_date: date.to_string(),
        theme,
    }
}

fn category_id(conn: &Connection, name: &str) -> i64 {
    conn.query_row("SELECT id FROM category WHERE name = ?1", [name], |r| r.get(0))
        .expect("category exists")
}

fn entry(
    conn: &Connection,
    account: i64,
    kind: TransactionType,
    amount: i64,
    date: &str,
    description: &str,
    allow_duplicate: bool,
) -> NewTransaction {
    let category = if kind == TransactionType::Payment {
        category_id(conn, "Sales")
    } else {
        category_id(conn, "Rent")
    };
    NewTransaction {
        account_id: account,
        kind,
        amount_minor: amount,
        transaction_date: date.to_string(),
        description: description.to_string(),
        category_id: category,
        reference: None,
        allow_duplicate,
    }
}

fn add(
    conn: &mut Connection,
    account: i64,
    kind: TransactionType,
    amount: i64,
    date: &str,
    description: &str,
) -> Result<TransactionRecord, AppError> {
    let input = entry(conn, account, kind, amount, date, description, false);
    transactions::add_transaction(conn, &input)
}

fn pay(conn: &mut Connection, account: i64, amount: i64, date: &str, description: &str) -> i64 {
    add(conn, account, TransactionType::Payment, amount, date, description)
        .expect("add payment")
        .id
}

fn spend(conn: &mut Connection, account: i64, amount: i64, date: &str, description: &str) -> i64 {
    add(conn, account, TransactionType::Expense, amount, date, description)
        .expect("add expense")
        .id
}

fn transfer(
    conn: &mut Connection,
    from: i64,
    to: i64,
    amount: i64,
    date: &str,
) -> Result<TransferResult, AppError> {
    transactions::create_transfer(
        conn,
        &NewTransfer {
            from_account_id: from,
            to_account_id: to,
            amount_minor: amount,
            transaction_date: date.to_string(),
            description: "Move funds".to_string(),
            reference: None,
            allow_duplicate: false,
        },
    )
}

fn edit_input(amount: i64, date: &str, description: &str, category: Option<i64>) -> UpdateTransaction {
    UpdateTransaction {
        amount_minor: amount,
        transaction_date: date.to_string(),
        description: description.to_string(),
        category_id: category,
        reference: None,
    }
}

fn balance(conn: &Connection, account: i64) -> i64 {
    accounts::get_account(conn, account).expect("account").balance_minor
}

fn assert_clean(conn: &Connection) {
    let problems = db::integrity_report(conn).expect("integrity report");
    assert!(problems.is_empty(), "integrity problems: {:?}", problems);
}

fn temp_path(name: &str) -> std::path::PathBuf {
    let mut path = std::env::temp_dir();
    path.push(format!("finance-city-test-{}-{}", std::process::id(), name));
    path
}

// ------------------------------------------------------------------ database

#[test]
fn fresh_database_is_seeded() {
    let conn = setup();
    let stats = db::stats(&conn).unwrap();
    assert_eq!(stats.schema_version, migrations::latest_version());
    assert_eq!(stats.category_count, 9);
    assert_eq!(stats.account_count, 0);
    assert_eq!(stats.transaction_count, 0);

    let business = business::get_business(&conn).unwrap();
    assert_eq!(business.currency_code, "INR");

    let names: Vec<String> = categories::list_categories(&conn)
        .unwrap()
        .into_iter()
        .map(|c| c.name)
        .collect();
    assert_eq!(
        names,
        vec!["Sales", "Rent", "Salaries", "Utilities", "Travel", "Purchases", "Taxes", "Maintenance", "Others"]
    );
    assert_clean(&conn);
}

#[test]
fn migrations_are_idempotent_and_refuse_newer_databases() {
    let mut conn = setup();
    migrations::migrate(&mut conn).unwrap();
    assert_eq!(db::stats(&conn).unwrap().category_count, 9);

    conn.execute_batch("PRAGMA user_version = 99;").unwrap();
    assert!(matches!(
        migrations::migrate(&mut conn),
        Err(AppError::Migration(_))
    ));
}

#[test]
fn business_profile_validation() {
    let conn = setup();
    assert!(matches!(business::update_business(&conn, "  ", "INR"), Err(AppError::Validation(_))));
    assert!(matches!(business::update_business(&conn, "Acme", "inr"), Err(AppError::Validation(_))));
    assert!(matches!(business::update_business(&conn, "Acme", "RUPEE"), Err(AppError::Validation(_))));
    let updated = business::update_business(&conn, "  Acme Traders  ", "INR").unwrap();
    assert_eq!(updated.business_name, "Acme Traders");
}

#[test]
fn database_backup_can_be_reopened_with_identical_data() {
    let source = temp_path("source.db");
    let copy = temp_path("copy.db");
    let _ = std::fs::remove_file(&source);
    let _ = std::fs::remove_file(&copy);
    {
        let mut conn = db::open_database(&source).unwrap();
        let account = new_account(&mut conn, "Main", AccountType::Current, 100_000);
        pay(&mut conn, account, 25_000, "2026-02-01", "Invoice");
        db::backup_database_to(&conn, &copy).unwrap();
        // An existing file is never overwritten.
        assert!(db::backup_database_to(&conn, &copy).is_err());
    }
    {
        let conn = db::open_database(&copy).unwrap();
        let list = accounts::list_accounts(&conn, true).unwrap();
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].balance_minor, 125_000);
        assert_eq!(db::stats(&conn).unwrap().schema_version, migrations::latest_version());
        assert_clean(&conn);
    }
    let _ = std::fs::remove_file(&source);
    let _ = std::fs::remove_file(&copy);
}

#[test]
fn integrity_check_detects_tampering() {
    let mut conn = setup();
    let a = new_account(&mut conn, "A", AccountType::Current, 100_000);
    let b = new_account(&mut conn, "B", AccountType::Current, 0);
    let result = transfer(&mut conn, a, b, 10_000, "2026-02-01").unwrap();
    assert_clean(&conn);

    conn.execute(
        "UPDATE transactions SET amount_minor = 1 WHERE id = ?1",
        [result.out_id],
    )
    .unwrap();
    assert!(!db::integrity_report(&conn).unwrap().is_empty());
}

// ------------------------------------------------------------------ accounts

#[test]
fn account_creation_rules() {
    let mut conn = setup();

    let blank = account_input("   ", AccountType::Current, 0);
    assert!(matches!(accounts::create_account(&mut conn, &blank), Err(AppError::Validation(_))));

    let mut bad_date = account_input("Main", AccountType::Current, 0);
    bad_date.opening_date = "2026-02-30".to_string();
    assert!(matches!(accounts::create_account(&mut conn, &bad_date), Err(AppError::Validation(_))));

    let huge = account_input("Huge", AccountType::Overdraft, money::MAX_AMOUNT_MINOR + 1);
    assert!(matches!(accounts::create_account(&mut conn, &huge), Err(AppError::Validation(_))));

    for kind in [AccountType::Current, AccountType::Savings, AccountType::Cash] {
        let input = account_input(&format!("Negative {}", kind.as_str()), kind, -1);
        assert!(
            matches!(accounts::create_account(&mut conn, &input), Err(AppError::Rule(_))),
            "{} must not start negative",
            kind.as_str()
        );
    }

    let overdraft = accounts::create_account(&mut conn, &account_input("OD", AccountType::Overdraft, -50_000_000)).unwrap();
    assert_eq!(overdraft.balance_minor, -50_000_000);
    assert_eq!(overdraft.theme, 0);

    let main = accounts::create_account(&mut conn, &account_input("Main", AccountType::Current, 0)).unwrap();
    assert_eq!(main.theme, 1);

    let duplicate = account_input("main", AccountType::Savings, 0);
    assert!(matches!(accounts::create_account(&mut conn, &duplicate), Err(AppError::Duplicate(_))));

    let mut bad_theme = account_input("Styled", AccountType::Cash, 0);
    bad_theme.theme = Some(9);
    assert!(matches!(accounts::create_account(&mut conn, &bad_theme), Err(AppError::Validation(_))));
}

#[test]
fn balances_and_totals_follow_the_formula() {
    let mut conn = setup();
    // Rs 1,000.00 opening + Rs 500.50 payment - Rs 200.25 expense = Rs 1,300.25
    let account = new_account(&mut conn, "Main", AccountType::Current, 100_000);
    pay(&mut conn, account, 50_050, "2026-02-01", "Invoice");
    spend(&mut conn, account, 20_025, "2026-02-02", "Supplies");

    let view = accounts::get_account(&conn, account).unwrap();
    assert_eq!(view.balance_minor, 130_025);
    assert_eq!(view.total_payments_minor, 50_050);
    assert_eq!(view.total_expenses_minor, 20_025);
    assert_eq!(view.total_credits_minor, 50_050);
    assert_eq!(view.total_debits_minor, 20_025);
    assert_eq!(view.transaction_count, 2);
    assert_eq!(money::format_inr(view.balance_minor), "₹1,300.25");
    assert_clean(&conn);
}

#[test]
fn thousand_small_amounts_add_up_exactly() {
    let mut conn = setup();
    let account = new_account(&mut conn, "Coins", AccountType::Overdraft, 0);
    for _ in 0..1000 {
        let input = entry(&conn, account, TransactionType::Payment, 10, "2026-02-01", "Ten paise", true);
        transactions::add_transaction(&mut conn, &input).unwrap();
    }
    let total = balance(&conn, account);
    assert_eq!(total, 10_000);
    assert_eq!(money::format_plain(total), "100.00");
}

#[test]
fn update_account_rules() {
    let mut conn = setup();
    let main = new_account(&mut conn, "Main", AccountType::Current, 100_000);

    let view = accounts::update_account(
        &mut conn,
        main,
        &update_input("Renamed Bank", "Main", AccountType::Current, 200_000, "2026-01-01", 2),
    )
    .unwrap();
    assert_eq!(view.bank_name, "Renamed Bank");
    assert_eq!(view.balance_minor, 200_000);
    assert_eq!(view.theme, 2);

    // A negative opening balance is refused for a Current account.
    assert!(matches!(
        accounts::update_account(&mut conn, main, &update_input("Renamed Bank", "Main", AccountType::Current, -1, "2026-01-01", 2)),
        Err(AppError::Rule(_))
    ));

    // The opening date cannot move past the first transaction.
    pay(&mut conn, main, 5_000, "2026-03-01", "Invoice");
    assert!(matches!(
        accounts::update_account(&mut conn, main, &update_input("Renamed Bank", "Main", AccountType::Current, 200_000, "2026-04-01", 2)),
        Err(AppError::Rule(_))
    ));
    accounts::update_account(&mut conn, main, &update_input("Renamed Bank", "Main", AccountType::Current, 200_000, "2026-03-01", 2)).unwrap();

    // Switching an overdrawn Overdraft account to Current would leave it negative.
    let od = new_account(&mut conn, "OD", AccountType::Overdraft, 0);
    spend(&mut conn, od, 1_000, "2026-02-01", "Draw");
    assert!(matches!(
        accounts::update_account(&mut conn, od, &update_input("Test Bank", "OD", AccountType::Current, 0, "2026-01-01", 0)),
        Err(AppError::Rule(_))
    ));
    assert_eq!(accounts::get_account(&conn, od).unwrap().account_type, AccountType::Overdraft);

    // Names must stay unique.
    new_account(&mut conn, "Other", AccountType::Savings, 0);
    assert!(matches!(
        accounts::update_account(&mut conn, main, &update_input("Test Bank", "Other", AccountType::Current, 200_000, "2026-03-01", 2)),
        Err(AppError::Duplicate(_))
    ));
    assert_clean(&conn);
}

#[test]
fn archiving_keeps_history_and_blocks_changes() {
    let mut conn = setup();
    let a = new_account(&mut conn, "A", AccountType::Current, 100_000);
    pay(&mut conn, a, 5_000, "2026-02-01", "Invoice");

    let archived = accounts::set_account_archived(&conn, a, true).unwrap();
    assert!(archived.is_archived);
    assert_eq!(accounts::list_accounts(&conn, false).unwrap().len(), 0);
    let all = accounts::list_accounts(&conn, true).unwrap();
    assert_eq!(all.len(), 1);
    assert_eq!(all[0].balance_minor, 105_000);

    // History is still readable.
    let page = transactions::list_transactions(&conn, &TransactionFilter { account_id: Some(a), ..Default::default() }).unwrap();
    assert_eq!(page.total, 1);

    // Archived accounts are read-only.
    assert!(matches!(
        add(&mut conn, a, TransactionType::Payment, 100, "2026-02-02", "More"),
        Err(AppError::Rule(_))
    ));
    let id = page.items[0].id;
    assert!(matches!(transactions::delete_transaction(&mut conn, id), Err(AppError::Rule(_))));

    // An account with transactions cannot be deleted.
    assert!(matches!(accounts::delete_account(&conn, a), Err(AppError::Rule(_))));

    // Restoring makes it active again.
    accounts::set_account_archived(&conn, a, false).unwrap();
    pay(&mut conn, a, 100, "2026-02-02", "More");

    // An empty account can be deleted for good.
    let empty = new_account(&mut conn, "Empty", AccountType::Cash, 0);
    accounts::delete_account(&conn, empty).unwrap();
    assert!(matches!(accounts::get_account(&conn, empty), Err(AppError::NotFound(_))));
    assert_clean(&conn);
}

// ------------------------------------------------------------------ payments and expenses

#[test]
fn transaction_validation() {
    let mut conn = setup();
    let account = new_account(&mut conn, "Main", AccountType::Current, 1_000_000);

    for amount in [0, -5, money::MAX_AMOUNT_MINOR + 1] {
        assert!(
            matches!(add(&mut conn, account, TransactionType::Payment, amount, "2026-03-01", "x"), Err(AppError::Validation(_))),
            "amount {} must be rejected",
            amount
        );
    }
    assert!(matches!(add(&mut conn, account, TransactionType::Payment, 100, "2026-03-01", "   "), Err(AppError::Validation(_))));
    assert!(matches!(add(&mut conn, account, TransactionType::Payment, 100, "2026-02-30", "x"), Err(AppError::Validation(_))));
    assert!(matches!(add(&mut conn, account, TransactionType::Payment, 100, "01/03/2026", "x"), Err(AppError::Validation(_))));
    assert!(matches!(add(&mut conn, account, TransactionType::Payment, 100, "2025-12-31", "x"), Err(AppError::Rule(_))));
    assert!(matches!(add(&mut conn, 999, TransactionType::Payment, 100, "2026-03-01", "x"), Err(AppError::NotFound(_))));

    // Wrong category kind.
    let mut wrong = entry(&conn, account, TransactionType::Expense, 100, "2026-03-01", "x", false);
    wrong.category_id = category_id(&conn, "Sales");
    assert!(matches!(transactions::add_transaction(&mut conn, &wrong), Err(AppError::Validation(_))));
    let mut wrong_payment = entry(&conn, account, TransactionType::Payment, 100, "2026-03-01", "x", false);
    wrong_payment.category_id = category_id(&conn, "Rent");
    assert!(matches!(transactions::add_transaction(&mut conn, &wrong_payment), Err(AppError::Validation(_))));

    // Unknown category.
    let mut unknown = entry(&conn, account, TransactionType::Payment, 100, "2026-03-01", "x", false);
    unknown.category_id = 9_999;
    assert!(matches!(transactions::add_transaction(&mut conn, &unknown), Err(AppError::Validation(_))));

    // Transfers cannot be created through the payment/expense path.
    let mut as_transfer = entry(&conn, account, TransactionType::Payment, 100, "2026-03-01", "x", false);
    as_transfer.kind = TransactionType::TransferIn;
    assert!(matches!(transactions::add_transaction(&mut conn, &as_transfer), Err(AppError::Validation(_))));

    // "Others" works for both directions.
    let others = category_id(&conn, "Others");
    let mut both = entry(&conn, account, TransactionType::Payment, 100, "2026-03-01", "x", false);
    both.category_id = others;
    transactions::add_transaction(&mut conn, &both).unwrap();
    let mut both_expense = entry(&conn, account, TransactionType::Expense, 100, "2026-03-01", "y", false);
    both_expense.category_id = others;
    transactions::add_transaction(&mut conn, &both_expense).unwrap();

    assert_eq!(accounts::get_account(&conn, account).unwrap().transaction_count, 2);
    assert_clean(&conn);
}

#[test]
fn only_overdraft_accounts_may_go_negative() {
    let mut conn = setup();
    let current = new_account(&mut conn, "Current", AccountType::Current, 10_000);
    assert!(matches!(
        add(&mut conn, current, TransactionType::Expense, 10_001, "2026-02-01", "Too much"),
        Err(AppError::Rule(_))
    ));
    assert_eq!(balance(&conn, current), 10_000);
    spend(&mut conn, current, 10_000, "2026-02-01", "Exactly all");
    assert_eq!(balance(&conn, current), 0);

    let cash = new_account(&mut conn, "Till", AccountType::Cash, 500);
    assert!(matches!(
        add(&mut conn, cash, TransactionType::Expense, 501, "2026-02-01", "Too much"),
        Err(AppError::Rule(_))
    ));

    let overdraft = new_account(&mut conn, "OD", AccountType::Overdraft, 0);
    spend(&mut conn, overdraft, 50_000, "2026-02-01", "Draw");
    assert_eq!(balance(&conn, overdraft), -50_000);
    assert_clean(&conn);
}

#[test]
fn duplicate_entries_need_confirmation() {
    let mut conn = setup();
    let account = new_account(&mut conn, "Main", AccountType::Current, 0);
    pay(&mut conn, account, 100, "2026-02-01", "Invoice 1");

    assert!(matches!(
        add(&mut conn, account, TransactionType::Payment, 100, "2026-02-01", "Invoice 1"),
        Err(AppError::Duplicate(_))
    ));
    assert!(matches!(
        add(&mut conn, account, TransactionType::Payment, 100, "2026-02-01", "INVOICE 1"),
        Err(AppError::Duplicate(_))
    ));
    // Different amount or date is not a duplicate.
    pay(&mut conn, account, 101, "2026-02-01", "Invoice 1");
    pay(&mut conn, account, 100, "2026-02-02", "Invoice 1");

    // After confirmation it is accepted.
    let confirmed = entry(&conn, account, TransactionType::Payment, 100, "2026-02-01", "Invoice 1", true);
    transactions::add_transaction(&mut conn, &confirmed).unwrap();
    assert_eq!(accounts::get_account(&conn, account).unwrap().transaction_count, 4);
}

#[test]
fn editing_transactions_recalculates_balances() {
    let mut conn = setup();
    let account = new_account(&mut conn, "Main", AccountType::Current, 0);
    let income = pay(&mut conn, account, 100_000, "2026-02-01", "Invoice");
    let cost = spend(&mut conn, account, 50_000, "2026-02-02", "Supplies");
    let rent = category_id(&conn, "Rent");
    let sales = category_id(&conn, "Sales");

    // Raising the expense above the available money is refused and nothing changes.
    assert!(matches!(
        transactions::update_transaction(&mut conn, cost, &edit_input(100_001, "2026-02-02", "Supplies", Some(rent))),
        Err(AppError::Rule(_))
    ));
    assert_eq!(balance(&conn, account), 50_000);

    transactions::update_transaction(&mut conn, cost, &edit_input(100_000, "2026-02-02", "Supplies", Some(rent))).unwrap();
    assert_eq!(balance(&conn, account), 0);

    // Lowering the payment below the expense would leave a negative balance.
    assert!(matches!(
        transactions::update_transaction(&mut conn, income, &edit_input(90_000, "2026-02-01", "Invoice", Some(sales))),
        Err(AppError::Rule(_))
    ));
    // A missing category, an unknown id and a date before opening are refused.
    assert!(matches!(
        transactions::update_transaction(&mut conn, income, &edit_input(100_000, "2026-02-01", "Invoice", None)),
        Err(AppError::Validation(_))
    ));
    assert!(matches!(
        transactions::update_transaction(&mut conn, 9_999, &edit_input(1, "2026-02-01", "x", Some(sales))),
        Err(AppError::NotFound(_))
    ));
    assert!(matches!(
        transactions::update_transaction(&mut conn, income, &edit_input(100_000, "2025-01-01", "Invoice", Some(sales))),
        Err(AppError::Rule(_))
    ));

    // A valid edit of the description works.
    let edited = transactions::update_transaction(&mut conn, income, &edit_input(100_000, "2026-02-01", "Invoice (corrected)", Some(sales))).unwrap();
    assert_eq!(edited.description, "Invoice (corrected)");
    assert_clean(&conn);
}

#[test]
fn deleting_transactions_recalculates_balances() {
    let mut conn = setup();
    let account = new_account(&mut conn, "Main", AccountType::Current, 0);
    let income = pay(&mut conn, account, 100_000, "2026-02-01", "Invoice");
    let cost = spend(&mut conn, account, 80_000, "2026-02-02", "Supplies");

    // Removing the payment that funds the expense would make the balance negative.
    assert!(matches!(transactions::delete_transaction(&mut conn, income), Err(AppError::Rule(_))));
    assert_eq!(balance(&conn, account), 20_000);
    assert!(transactions::get_transaction(&conn, income).is_ok());

    assert_eq!(transactions::delete_transaction(&mut conn, cost).unwrap(), 1);
    assert_eq!(balance(&conn, account), 100_000);
    assert_eq!(transactions::delete_transaction(&mut conn, income).unwrap(), 1);
    assert_eq!(balance(&conn, account), 0);
    assert!(matches!(transactions::delete_transaction(&mut conn, income), Err(AppError::NotFound(_))));
    assert_clean(&conn);
}

// ------------------------------------------------------------------ transfers

#[test]
fn transfers_move_money_without_touching_income_or_expense() {
    let mut conn = setup();
    let a = new_account(&mut conn, "A", AccountType::Current, 100_000);
    let b = new_account(&mut conn, "B", AccountType::Savings, 0);

    let result = transfer(&mut conn, a, b, 25_000, "2026-02-01").unwrap();
    assert_eq!(balance(&conn, a), 75_000);
    assert_eq!(balance(&conn, b), 25_000);

    let out = transactions::get_transaction(&conn, result.out_id).unwrap();
    let inn = transactions::get_transaction(&conn, result.in_id).unwrap();
    assert_eq!(out.kind, TransactionType::TransferOut);
    assert_eq!(inn.kind, TransactionType::TransferIn);
    assert_eq!(out.account_id, a);
    assert_eq!(inn.account_id, b);
    assert_eq!(out.linked_transfer_id, Some(result.in_id));
    assert_eq!(inn.linked_transfer_id, Some(result.out_id));
    assert_eq!(out.counterpart_account_id, Some(b));
    assert!(out.category_id.is_none());

    let summary = summary::get_summary(&conn, &SummaryRequest::default()).unwrap();
    assert_eq!(summary.total_income_minor, 0);
    assert_eq!(summary.total_expenses_minor, 0);
    assert_eq!(summary.combined_balance_minor, 100_000);

    let view_a = accounts::get_account(&conn, a).unwrap();
    assert_eq!(view_a.transfers_out_minor, 25_000);
    assert_eq!(view_a.total_debits_minor, 25_000);
    assert_eq!(view_a.total_expenses_minor, 0);
    assert_eq!(view_a.total_payments_minor, 0);

    // A real payment still counts as income.
    pay(&mut conn, a, 10_000, "2026-02-02", "Invoice");
    let summary = summary::get_summary(&conn, &SummaryRequest::default()).unwrap();
    assert_eq!(summary.total_income_minor, 10_000);
    assert_clean(&conn);
}

#[test]
fn invalid_transfers_change_nothing() {
    let mut conn = setup();
    let a = new_account(&mut conn, "A", AccountType::Current, 100_000);
    let b = new_account(&mut conn, "B", AccountType::Savings, 0);

    assert!(matches!(transfer(&mut conn, a, a, 100, "2026-02-01"), Err(AppError::Validation(_))));
    assert!(matches!(transfer(&mut conn, a, b, 0, "2026-02-01"), Err(AppError::Validation(_))));
    assert!(matches!(transfer(&mut conn, a, b, 100, "2026-13-01"), Err(AppError::Validation(_))));
    assert!(matches!(transfer(&mut conn, a, 999, 100, "2026-02-01"), Err(AppError::NotFound(_))));
    assert!(matches!(transfer(&mut conn, a, b, 100, "2025-01-01"), Err(AppError::Rule(_))));
    // More than the source holds.
    assert!(matches!(transfer(&mut conn, a, b, 100_001, "2026-02-01"), Err(AppError::Rule(_))));

    assert_eq!(balance(&conn, a), 100_000);
    assert_eq!(balance(&conn, b), 0);
    assert_eq!(db::stats(&conn).unwrap().transaction_count, 0);

    // An archived account cannot take part in a transfer.
    accounts::set_account_archived(&conn, b, true).unwrap();
    assert!(matches!(transfer(&mut conn, a, b, 100, "2026-02-01"), Err(AppError::Rule(_))));

    // Repeating an identical transfer needs confirmation.
    accounts::set_account_archived(&conn, b, false).unwrap();
    transfer(&mut conn, a, b, 100, "2026-02-01").unwrap();
    assert!(matches!(transfer(&mut conn, a, b, 100, "2026-02-01"), Err(AppError::Duplicate(_))));
    assert_clean(&conn);
}

#[test]
fn editing_and_deleting_a_transfer_affects_both_sides() {
    let mut conn = setup();
    let a = new_account(&mut conn, "A", AccountType::Current, 100_000);
    let b = new_account(&mut conn, "B", AccountType::Current, 0);
    let result = transfer(&mut conn, a, b, 25_000, "2026-02-01").unwrap();
    let sales = category_id(&conn, "Sales");

    let mut update = edit_input(30_000, "2026-02-02", "Adjusted", None);
    update.reference = Some("REF1".to_string());
    transactions::update_transaction(&mut conn, result.out_id, &update).unwrap();
    assert_eq!(balance(&conn, a), 70_000);
    assert_eq!(balance(&conn, b), 30_000);

    let other = transactions::get_transaction(&conn, result.in_id).unwrap();
    assert_eq!(other.amount_minor, 30_000);
    assert_eq!(other.transaction_date, "2026-02-02");
    assert_eq!(other.description, "Adjusted");
    assert_eq!(other.reference, "REF1");

    // Transfers have no category, and the edit may not overdraw the source.
    assert!(matches!(
        transactions::update_transaction(&mut conn, result.out_id, &edit_input(30_000, "2026-02-02", "Adjusted", Some(sales))),
        Err(AppError::Validation(_))
    ));
    assert!(matches!(
        transactions::update_transaction(&mut conn, result.in_id, &edit_input(100_001, "2026-02-02", "Too big", None)),
        Err(AppError::Rule(_))
    ));
    assert_eq!(balance(&conn, a), 70_000);
    assert_clean(&conn);

    // Deleting either side removes both.
    assert_eq!(transactions::delete_transaction(&mut conn, result.in_id).unwrap(), 2);
    assert_eq!(balance(&conn, a), 100_000);
    assert_eq!(balance(&conn, b), 0);
    assert!(matches!(transactions::get_transaction(&conn, result.out_id), Err(AppError::NotFound(_))));
    assert_eq!(db::stats(&conn).unwrap().transaction_count, 0);
    assert_clean(&conn);
}

#[test]
fn deleting_a_transfer_that_funds_spending_is_refused() {
    let mut conn = setup();
    let a = new_account(&mut conn, "A", AccountType::Current, 100_000);
    let b = new_account(&mut conn, "B", AccountType::Current, 0);
    let result = transfer(&mut conn, a, b, 50_000, "2026-02-01").unwrap();
    spend(&mut conn, b, 40_000, "2026-02-02", "Spend what arrived");

    assert!(matches!(
        transactions::delete_transaction(&mut conn, result.out_id),
        Err(AppError::Rule(_))
    ));
    assert_eq!(balance(&conn, a), 50_000);
    assert_eq!(balance(&conn, b), 10_000);
    assert_clean(&conn);
}

// ------------------------------------------------------------------ summaries, search, categories

#[test]
fn summaries_respect_date_ranges_and_archived_accounts() {
    let mut conn = setup();
    let a = new_account(&mut conn, "A", AccountType::Current, 100_000);
    let b = new_account(&mut conn, "B", AccountType::Savings, 50_000);
    pay(&mut conn, a, 30_000, "2026-01-10", "Jan sale");
    pay(&mut conn, a, 40_000, "2026-02-10", "Feb sale");
    spend(&mut conn, a, 10_000, "2026-02-15", "Feb rent");
    pay(&mut conn, b, 20_000, "2026-02-12", "B sale");
    accounts::set_account_archived(&conn, b, true).unwrap();

    // Active accounts only.
    let active = summary::get_summary(&conn, &SummaryRequest::default()).unwrap();
    assert_eq!(active.combined_balance_minor, 160_000);
    assert_eq!(active.total_income_minor, 70_000);
    assert_eq!(active.total_expenses_minor, 10_000);
    assert_eq!(active.net_minor, 60_000);
    assert_eq!(active.account_count, 1);

    // Including the archived account.
    let everything = summary::get_summary(&conn, &SummaryRequest { include_archived: true, ..Default::default() }).unwrap();
    assert_eq!(everything.combined_balance_minor, 230_000);
    assert_eq!(everything.total_income_minor, 90_000);
    assert_eq!(everything.account_count, 2);

    // February only: income and expenses are limited, the combined balance is not.
    let february = summary::get_summary(
        &conn,
        &SummaryRequest {
            from: Some("2026-02-01".to_string()),
            to: Some("2026-02-28".to_string()),
            include_archived: false,
        },
    )
    .unwrap();
    assert_eq!(february.total_income_minor, 40_000);
    assert_eq!(february.total_expenses_minor, 10_000);
    assert_eq!(february.net_minor, 30_000);
    assert_eq!(february.combined_balance_minor, 160_000);
    assert_eq!(february.by_category.len(), 2);
    let sales = february.by_category.iter().find(|c| c.category_name == "Sales").unwrap();
    assert_eq!(sales.total_minor, 40_000);
    assert_eq!(sales.kind, TransactionType::Payment);

    // Bad ranges are refused.
    let reversed = SummaryRequest { from: Some("2026-03-01".to_string()), to: Some("2026-02-01".to_string()), include_archived: false };
    assert!(matches!(summary::get_summary(&conn, &reversed), Err(AppError::Validation(_))));
    let garbage = SummaryRequest { from: Some("soon".to_string()), to: None, include_archived: false };
    assert!(matches!(summary::get_summary(&conn, &garbage), Err(AppError::Validation(_))));
}

#[test]
fn searching_and_filtering_history() {
    let mut conn = setup();
    let a = new_account(&mut conn, "A", AccountType::Current, 1_000_000);
    let other = new_account(&mut conn, "B", AccountType::Current, 1_000_000);
    pay(&mut conn, a, 10_000, "2026-01-05", "Invoice 101");
    pay(&mut conn, a, 20_000, "2026-01-20", "Invoice 102 - 50% advance");
    pay(&mut conn, a, 30_000, "2026-02-03", "Invoice 103 - 500 units");
    spend(&mut conn, a, 5_000, "2026-02-10", "Office rent");
    pay(&mut conn, other, 1_000, "2026-02-11", "Elsewhere");

    let for_a = |f: TransactionFilter| {
        transactions::list_transactions(&conn, &TransactionFilter { account_id: Some(a), ..f }).unwrap()
    };

    assert_eq!(for_a(TransactionFilter::default()).total, 4);
    assert_eq!(for_a(TransactionFilter { search: Some("invoice".to_string()), ..Default::default() }).total, 3);
    // A literal percent sign is searched literally, not as a wildcard.
    assert_eq!(for_a(TransactionFilter { search: Some("50%".to_string()), ..Default::default() }).total, 1);
    assert_eq!(for_a(TransactionFilter { search: Some("_".to_string()), ..Default::default() }).total, 0);
    // Category names are searchable, and a row is never listed twice.
    assert_eq!(for_a(TransactionFilter { search: Some("rent".to_string()), ..Default::default() }).total, 1);
    assert_eq!(for_a(TransactionFilter { kind: Some(TransactionType::Expense), ..Default::default() }).total, 1);
    let sales = category_id(&conn, "Sales");
    assert_eq!(for_a(TransactionFilter { category_id: Some(sales), ..Default::default() }).total, 3);
    let january = for_a(TransactionFilter {
        date_from: Some("2026-01-01".to_string()),
        date_to: Some("2026-01-31".to_string()),
        ..Default::default()
    });
    assert_eq!(january.total, 2);

    // Newest first, with paging.
    let page = for_a(TransactionFilter { limit: Some(2), offset: Some(1), ..Default::default() });
    assert_eq!(page.total, 4);
    assert_eq!(page.items.len(), 2);
    assert_eq!(page.items[0].description, "Invoice 103 - 500 units");
    assert_eq!(page.items[1].description, "Invoice 102 - 50% advance");

    // Invalid dates are refused.
    let bad = transactions::list_transactions(&conn, &TransactionFilter { date_from: Some("nope".to_string()), ..Default::default() });
    assert!(matches!(bad, Err(AppError::Validation(_))));
}

#[test]
fn category_management() {
    let mut conn = setup();
    let custom = categories::add_category(&conn, "Marketing", CategoryKind::Expense).unwrap();
    assert!(!custom.is_default);

    assert!(matches!(categories::add_category(&conn, "marketing", CategoryKind::Expense), Err(AppError::Validation(_))));
    assert!(matches!(categories::add_category(&conn, "   ", CategoryKind::Expense), Err(AppError::Validation(_))));

    let renamed = categories::rename_category(&conn, custom.id, "Advertising").unwrap();
    assert_eq!(renamed.name, "Advertising");

    let sales = category_id(&conn, "Sales");
    assert!(matches!(categories::rename_category(&conn, sales, "Revenue"), Err(AppError::Rule(_))));
    assert!(matches!(categories::delete_category(&conn, sales), Err(AppError::Rule(_))));

    // A category in use cannot be deleted.
    let account = new_account(&mut conn, "Main", AccountType::Current, 100_000);
    let mut spend_input = entry(&conn, account, TransactionType::Expense, 500, "2026-02-01", "Ad campaign", false);
    spend_input.category_id = custom.id;
    transactions::add_transaction(&mut conn, &spend_input).unwrap();
    assert_eq!(categories::get_category(&conn, custom.id).unwrap().usage_count, 1);
    assert!(matches!(categories::delete_category(&conn, custom.id), Err(AppError::Rule(_))));

    // An unused custom category can be deleted.
    let temp = categories::add_category(&conn, "Temp", CategoryKind::Both).unwrap();
    categories::delete_category(&conn, temp.id).unwrap();
    assert!(matches!(categories::get_category(&conn, temp.id), Err(AppError::NotFound(_))));
    assert_clean(&conn);
}

#[test]
fn text_is_stored_literally_and_never_executed() {
    let mut conn = setup();
    let account = new_account(&mut conn, "Bob's \"Main\"", AccountType::Current, 0);
    let nasty = "x'); DROP TABLE transactions; --";
    pay(&mut conn, account, 100, "2026-02-01", nasty);

    let page = transactions::list_transactions(
        &conn,
        &TransactionFilter { search: Some("DROP".to_string()), ..Default::default() },
    )
    .unwrap();
    assert_eq!(page.total, 1);
    assert_eq!(page.items[0].description, nasty);
    assert_eq!(accounts::get_account(&conn, account).unwrap().account_label, "Bob's \"Main\"");
    assert_clean(&conn);
}