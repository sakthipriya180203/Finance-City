use serde::Serialize;
use std::fmt;

/// Every error the backend can return. It reaches the frontend as
/// `{ "code": "validation", "message": "..." }`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "code", content = "message", rename_all = "camelCase")]
pub enum AppError {
    /// The input is not acceptable (empty field, bad date, bad amount...).
    Validation(String),
    /// The requested record does not exist.
    NotFound(String),
    /// The same entry already exists (can be confirmed and repeated).
    Duplicate(String),
    /// A bookkeeping rule blocks the change (negative balance, archived account...).
    Rule(String),
    /// A database failure.
    Database(String),
    /// A file system failure.
    Io(String),
    /// A schema migration problem.
    Migration(String),
}

impl AppError {
    pub fn validation(message: impl Into<String>) -> Self {
        AppError::Validation(message.into())
    }
    pub fn not_found(message: impl Into<String>) -> Self {
        AppError::NotFound(message.into())
    }
    pub fn duplicate(message: impl Into<String>) -> Self {
        AppError::Duplicate(message.into())
    }
    pub fn rule(message: impl Into<String>) -> Self {
        AppError::Rule(message.into())
    }
    pub fn database(message: impl Into<String>) -> Self {
        AppError::Database(message.into())
    }

    pub fn message(&self) -> &str {
        match self {
            AppError::Validation(m)
            | AppError::NotFound(m)
            | AppError::Duplicate(m)
            | AppError::Rule(m)
            | AppError::Database(m)
            | AppError::Io(m)
            | AppError::Migration(m) => m,
        }
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.message())
    }
}

impl std::error::Error for AppError {}

impl From<rusqlite::Error> for AppError {
    fn from(error: rusqlite::Error) -> Self {
        AppError::Database(error.to_string())
    }
}

impl From<std::io::Error> for AppError {
    fn from(error: std::io::Error) -> Self {
        AppError::Io(error.to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;