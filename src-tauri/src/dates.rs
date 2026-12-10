use crate::error::{AppError, AppResult};
use std::time::{SystemTime, UNIX_EPOCH};

pub const MIN_YEAR: i32 = 1990;
pub const MAX_YEAR: i32 = 2100;

pub fn is_leap_year(year: i32) -> bool {
    (year % 4 == 0 && year % 100 != 0) || year % 400 == 0
}

pub fn days_in_month(year: i32, month: u32) -> u32 {
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 => {
            if is_leap_year(year) {
                29
            } else {
                28
            }
        }
        _ => 0,
    }
}

/// Accepts only real calendar dates written as YYYY-MM-DD.
pub fn validate_date(input: &str) -> AppResult<()> {
    let bytes = input.as_bytes();
    let well_formed = bytes.len() == 10
        && bytes[4] == b'-'
        && bytes[7] == b'-'
        && bytes
            .iter()
            .enumerate()
            .all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit());
    if !well_formed {
        return Err(AppError::validation(format!(
            "\"{}\" is not a valid date. Use the format YYYY-MM-DD.",
            input
        )));
    }
    let year: i32 = input[0..4].parse().unwrap_or(0);
    let month: u32 = input[5..7].parse().unwrap_or(0);
    let day: u32 = input[8..10].parse().unwrap_or(0);

    if year < MIN_YEAR || year > MAX_YEAR {
        return Err(AppError::validation(format!(
            "The year must be between {} and {}.",
            MIN_YEAR, MAX_YEAR
        )));
    }
    if !(1..=12).contains(&month) || day < 1 || day > days_in_month(year, month) {
        return Err(AppError::validation(format!(
            "\"{}\" is not a real calendar date.",
            input
        )));
    }
    Ok(())
}

/// Converts days since 1970-01-01 into (year, month, day). Proleptic Gregorian calendar.
pub fn civil_from_days(days: i64) -> (i64, u32, u32) {
    let z = days + 719_468;
    let era = (if z >= 0 { z } else { z - 146_096 }) / 146_097;
    let day_of_era = (z - era * 146_097) as u64;
    let year_of_era =
        (day_of_era - day_of_era / 1_460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let year = year_of_era as i64 + era * 400;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let mp = (5 * day_of_year + 2) / 153;
    let day = (day_of_year - (153 * mp + 2) / 5 + 1) as u32;
    let month = (if mp < 10 { mp + 3 } else { mp - 9 }) as u32;
    (if month <= 2 { year + 1 } else { year }, month, day)
}

/// Formats Unix seconds as an ISO-8601 UTC timestamp, e.g. 2026-12-09T13:45:10Z.
pub fn format_unix_seconds(seconds: i64) -> String {
    let days = seconds.div_euclid(86_400);
    let rest = seconds.rem_euclid(86_400);
    let (year, month, day) = civil_from_days(days);
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}Z",
        year,
        month,
        day,
        rest / 3600,
        (rest % 3600) / 60,
        rest % 60
    )
}

/// The current UTC time as an ISO-8601 timestamp.
pub fn now_iso() -> String {
    let seconds = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    format_unix_seconds(seconds)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_real_dates() {
        for date in ["2026-01-01", "2024-02-29", "2000-02-29", "2026-12-31", "1990-01-01", "2100-12-31"] {
            assert!(validate_date(date).is_ok(), "{} should be valid", date);
        }
    }

    #[test]
    fn rejects_bad_dates() {
        for date in [
            "", "2023-02-29", "2100-02-29", "2024-13-01", "2024-00-10", "2024-04-31", "2024-01-00",
            "24-01-01", "2024/01/01", "01-01-2024", "2024-1-1", "1989-12-31", "2101-01-01", "abcd-ef-gh",
            "2024-01-011",
        ] {
            assert!(validate_date(date).is_err(), "{} should be invalid", date);
        }
    }

    #[test]
    fn converts_days_to_calendar_dates() {
        assert_eq!(civil_from_days(0), (1970, 1, 1));
        assert_eq!(civil_from_days(11_016), (2000, 2, 29));
        assert_eq!(civil_from_days(19_723), (2024, 1, 1));
        assert_eq!(civil_from_days(-1), (1969, 12, 31));
    }

    #[test]
    fn formats_timestamps() {
        assert_eq!(format_unix_seconds(0), "1970-01-01T00:00:00Z");
        assert_eq!(format_unix_seconds(86_400 * 19_723 + 3_661), "2024-01-01T01:01:01Z");
        assert_eq!(now_iso().len(), 20);
    }
}