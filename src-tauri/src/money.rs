use crate::error::{AppError, AppResult};

/// Largest single amount or opening balance: 10^13 paise (Rs 100 billion).
/// Keeps every total far inside JavaScript's safe integer range.
pub const MAX_AMOUNT_MINOR: i64 = 10_000_000_000_000;

fn too_large() -> AppError {
    AppError::validation("The amount is too large.")
}

/// Parses text such as "1,234.50", "₹12,34,567" or "-250.75" into paise.
/// No floating point is ever used. More than two decimal places is rejected, not rounded.
pub fn parse_amount_to_minor(input: &str) -> AppResult<i64> {
    let cleaned: String = input
        .chars()
        .filter(|c| !c.is_whitespace() && *c != ',')
        .collect();
    let (negative, unsigned) = match cleaned.strip_prefix('-') {
        Some(rest) => (true, rest),
        None => (false, cleaned.as_str()),
    };
    let body = unsigned.strip_prefix('₹').unwrap_or(unsigned);
    if body.is_empty() {
        return Err(AppError::validation("Enter an amount."));
    }

    let (whole_text, fraction_text, has_point) = match body.split_once('.') {
        Some((whole, fraction)) => (whole, fraction, true),
        None => (body, "", false),
    };
    if has_point && fraction_text.is_empty() {
        return Err(AppError::validation("Enter digits after the decimal point."));
    }
    let digits_only = |text: &str| text.chars().all(|c| c.is_ascii_digit());
    if !digits_only(whole_text) || !digits_only(fraction_text) {
        return Err(AppError::validation(
            "An amount may contain only digits and one decimal point.",
        ));
    }
    if fraction_text.len() > 2 {
        return Err(AppError::validation(
            "Amounts can have at most 2 decimal places (paise).",
        ));
    }

    let whole: i64 = if whole_text.is_empty() {
        0
    } else {
        whole_text.parse().map_err(|_| too_large())?
    };
    let fraction: i64 = match fraction_text.len() {
        0 => 0,
        1 => fraction_text.parse::<i64>().unwrap_or(0) * 10,
        _ => fraction_text.parse::<i64>().unwrap_or(0),
    };
    let minor = whole
        .checked_mul(100)
        .and_then(|v| v.checked_add(fraction))
        .ok_or_else(too_large)?;
    if minor > MAX_AMOUNT_MINOR {
        return Err(too_large());
    }
    Ok(if negative { -minor } else { minor })
}

/// Plain decimal text with no symbols or grouping, e.g. 123456 -> "1234.56". Used for CSV.
pub fn format_plain(minor: i64) -> String {
    let sign = if minor < 0 { "-" } else { "" };
    let abs = minor.unsigned_abs();
    format!("{}{}.{:02}", sign, abs / 100, abs % 100)
}

/// Indian digit grouping: 1234567 -> "12,34,567".
pub fn group_indian(digits: &str) -> String {
    if digits.len() <= 3 {
        return digits.to_string();
    }
    let split = digits.len() - 3;
    let last_three = &digits[split..];
    let mut rest = digits[..split].to_string();
    let mut parts: Vec<String> = Vec::new();
    while rest.len() > 2 {
        let cut = rest.len() - 2;
        parts.push(rest[cut..].to_string());
        rest.truncate(cut);
    }
    if !rest.is_empty() {
        parts.push(rest);
    }
    parts.reverse();
    parts.push(last_three.to_string());
    parts.join(",")
}

/// Western grouping: 1234567 -> "1,234,567".
pub fn group_western(digits: &str) -> String {
    let mut out = String::new();
    for (i, ch) in digits.chars().rev().enumerate() {
        if i > 0 && i % 3 == 0 {
            out.push(',');
        }
        out.push(ch);
    }
    out.chars().rev().collect()
}

/// Rupee formatting with Indian grouping: 123456700 -> "₹12,34,567.00".
pub fn format_inr(minor: i64) -> String {
    let sign = if minor < 0 { "-" } else { "" };
    let abs = minor.unsigned_abs();
    let whole = (abs / 100).to_string();
    format!("{}₹{}.{:02}", sign, group_indian(&whole), abs % 100)
}

/// Formats an amount for the given currency code. INR gets the rupee sign and Indian grouping.
pub fn format_money(minor: i64, currency_code: &str) -> String {
    if currency_code == "INR" {
        return format_inr(minor);
    }
    let sign = if minor < 0 { "-" } else { "" };
    let abs = minor.unsigned_abs();
    let whole = (abs / 100).to_string();
    format!("{}{} {}.{:02}", sign, currency_code, group_western(&whole), abs % 100)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_valid_amounts() {
        let cases = [
            ("100", 10_000),
            ("0.5", 50),
            (".5", 50),
            ("10.05", 1_005),
            ("1,234.56", 123_456),
            ("₹12,34,567.00", 123_456_700),
            ("  7.1 ", 710),
            ("-250.75", -25_075),
            ("-₹5", -500),
            ("0", 0),
            ("100000000000.00", MAX_AMOUNT_MINOR),
        ];
        for (text, expected) in cases {
            assert_eq!(parse_amount_to_minor(text).unwrap(), expected, "parsing {:?}", text);
        }
    }

    #[test]
    fn rejects_invalid_amounts() {
        for text in [
            "", " ", "abc", "1.234", "1.", "1.2.3", "1e5", "--5", "5-", "₹", "-",
            "99999999999999999999", "100000000000.01",
        ] {
            assert!(parse_amount_to_minor(text).is_err(), "{:?} should be rejected", text);
        }
    }

    #[test]
    fn integer_paise_have_no_floating_point_drift() {
        let a = parse_amount_to_minor("0.10").unwrap();
        let b = parse_amount_to_minor("0.20").unwrap();
        assert_eq!(a + b, parse_amount_to_minor("0.30").unwrap());
    }

    #[test]
    fn formats_indian_grouping() {
        assert_eq!(format_inr(123_456_700), "₹12,34,567.00");
        assert_eq!(format_inr(5), "₹0.05");
        assert_eq!(format_inr(0), "₹0.00");
        assert_eq!(format_inr(99_900), "₹999.00");
        assert_eq!(format_inr(100_000), "₹1,000.00");
        assert_eq!(format_inr(10_000_000), "₹1,00,000.00");
        assert_eq!(format_inr(100_000_000), "₹10,00,000.00");
        assert_eq!(format_inr(-150_000), "-₹1,500.00");
    }

    #[test]
    fn formats_plain_and_other_currencies() {
        assert_eq!(format_plain(123_456), "1234.56");
        assert_eq!(format_plain(-5), "-0.05");
        assert_eq!(format_money(123_456_789, "USD"), "USD 1,234,567.89");
        assert_eq!(format_money(123_456_789, "INR"), "₹12,34,567.89");
    }
}