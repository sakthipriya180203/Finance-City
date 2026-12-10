use crate::error::{AppError, AppResult};
use crate::models::BusinessProfile;
use rusqlite::{params, Connection};

pub fn get_business(conn: &Connection) -> AppResult<BusinessProfile> {
    conn.query_row(
        "SELECT id, business_name, currency_code, created_at FROM business_profile WHERE id = 1",
        [],
        |r| {
            Ok(BusinessProfile {
                id: r.get(0)?,
                business_name: r.get(1)?,
                currency_code: r.get(2)?,
                created_at: r.get(3)?,
            })
        },
    )
    .map_err(AppError::from)
}

pub fn update_business(
    conn: &Connection,
    business_name: &str,
    currency_code: &str,
) -> AppResult<BusinessProfile> {
    let name = business_name.trim();
    if name.is_empty() {
        return Err(AppError::validation("Business name is required."));
    }
    if name.chars().count() > 100 {
        return Err(AppError::validation("Business name must be at most 100 characters."));
    }
    let code = currency_code.trim();
    if code.len() != 3 || !code.chars().all(|c| c.is_ascii_uppercase()) {
        return Err(AppError::validation(
            "Currency code must be three capital letters, for example INR.",
        ));
    }
    conn.execute(
        "UPDATE business_profile SET business_name = ?1, currency_code = ?2 WHERE id = 1",
        params![name, code],
    )?;
    get_business(conn)
}