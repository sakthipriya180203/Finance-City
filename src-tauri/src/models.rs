use rusqlite::types::{FromSql, FromSqlError, FromSqlResult, ToSql, ToSqlOutput, ValueRef};
use serde::{Deserialize, Serialize};

/// Lets an enum with `as_str()` and `parse()` be read from and written to SQLite text columns.
macro_rules! db_string_enum {
    ($ty:ident) => {
        impl FromSql for $ty {
            fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
                let text = value.as_str()?;
                $ty::parse(text).ok_or_else(|| {
                    FromSqlError::Other(
                        format!("unknown {} value '{}'", stringify!($ty), text).into(),
                    )
                })
            }
        }
        impl ToSql for $ty {
            fn to_sql(&self) -> rusqlite::Result<ToSqlOutput<'_>> {
                Ok(ToSqlOutput::from(self.as_str()))
            }
        }
    };
}

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AccountType {
    Current,
    Savings,
    Overdraft,
    Cash,
}

impl AccountType {
    pub fn as_str(&self) -> &'static str {
        match self {
            AccountType::Current => "current",
            AccountType::Savings => "savings",
            AccountType::Overdraft => "overdraft",
            AccountType::Cash => "cash",
        }
    }
    pub fn parse(text: &str) -> Option<Self> {
        match text {
            "current" => Some(AccountType::Current),
            "savings" => Some(AccountType::Savings),
            "overdraft" => Some(AccountType::Overdraft),
            "cash" => Some(AccountType::Cash),
            _ => None,
        }
    }
    /// Only Overdraft / Cash Credit accounts may hold a negative balance.
    pub fn allows_negative(&self) -> bool {
        matches!(self, AccountType::Overdraft)
    }
}
db_string_enum!(AccountType);

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TransactionType {
    Payment,
    Expense,
    TransferIn,
    TransferOut,
}

impl TransactionType {
    pub fn as_str(&self) -> &'static str {
        match self {
            TransactionType::Payment => "payment",
            TransactionType::Expense => "expense",
            TransactionType::TransferIn => "transfer_in",
            TransactionType::TransferOut => "transfer_out",
        }
    }
    pub fn parse(text: &str) -> Option<Self> {
        match text {
            "payment" => Some(TransactionType::Payment),
            "expense" => Some(TransactionType::Expense),
            "transfer_in" => Some(TransactionType::TransferIn),
            "transfer_out" => Some(TransactionType::TransferOut),
            _ => None,
        }
    }
    pub fn is_transfer(&self) -> bool {
        matches!(self, TransactionType::TransferIn | TransactionType::TransferOut)
    }
}
db_string_enum!(TransactionType);

#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum CategoryKind {
    Income,
    Expense,
    Both,
}

impl CategoryKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            CategoryKind::Income => "income",
            CategoryKind::Expense => "expense",
            CategoryKind::Both => "both",
        }
    }
    pub fn parse(text: &str) -> Option<Self> {
        match text {
            "income" => Some(CategoryKind::Income),
            "expense" => Some(CategoryKind::Expense),
            "both" => Some(CategoryKind::Both),
            _ => None,
        }
    }
}
db_string_enum!(CategoryKind);

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BusinessProfile {
    pub id: i64,
    pub business_name: String,
    pub currency_code: String,
    pub created_at: String,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Category {
    pub id: i64,
    pub name: String,
    pub kind: CategoryKind,
    pub is_default: bool,
    /// How many transactions use this category.
    pub usage_count: i64,
}

/// An account together with its calculated figures.
#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AccountView {
    pub id: i64,
    pub bank_name: String,
    pub account_label: String,
    pub account_type: AccountType,
    pub opening_balance_minor: i64,
    pub opening_date: String,
    pub theme: i64,
    pub is_archived: bool,
    pub created_at: String,
    /// Payments received (excludes transfers).
    pub total_payments_minor: i64,
    /// Expenses paid (excludes transfers).
    pub total_expenses_minor: i64,
    pub transfers_in_minor: i64,
    pub transfers_out_minor: i64,
    /// Payments + transfers in.
    pub total_credits_minor: i64,
    /// Expenses + transfers out.
    pub total_debits_minor: i64,
    /// Opening balance + credits - debits.
    pub balance_minor: i64,
    pub transaction_count: i64,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TransactionRecord {
    pub id: i64,
    pub account_id: i64,
    pub account_label: String,
    #[serde(rename = "type")]
    pub kind: TransactionType,
    pub amount_minor: i64,
    pub transaction_date: String,
    pub description: String,
    pub category_id: Option<i64>,
    pub category_name: Option<String>,
    pub reference: String,
    pub linked_transfer_id: Option<i64>,
    pub counterpart_account_id: Option<i64>,
    pub counterpart_account_label: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TransactionPage {
    pub items: Vec<TransactionRecord>,
    /// Total matching rows (ignoring paging).
    pub total: i64,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TransferResult {
    pub out_id: i64,
    pub in_id: i64,
}