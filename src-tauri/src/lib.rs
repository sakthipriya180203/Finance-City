use serde::Serialize;
use std::path::Path;
use tauri::Manager;

/// Basic facts about the running app, shown on the Stage 1 check screen.
#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    pub app_name: String,
    pub version: String,
    pub data_dir: String,
    pub network_policy: String,
}

/// Pure function (easy to unit test) that assembles the AppInfo.
pub fn build_app_info(version: &str, data_dir: &Path) -> AppInfo {
    AppInfo {
        app_name: "Finance City".to_string(),
        version: version.to_string(),
        data_dir: data_dir.to_string_lossy().to_string(),
        network_policy: "No network access required or used".to_string(),
    }
}

/// Tauri command callable from the frontend: invoke("get_app_info").
#[tauri::command]
fn get_app_info(app: tauri::AppHandle) -> Result<AppInfo, String> {
    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let version = app.package_info().version.to_string();
    Ok(build_app_info(&version, &data_dir))
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![get_app_info])
        .run(tauri::generate_context!())
        .expect("error while running Finance City");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn app_info_contains_expected_values() {
        let info = build_app_info("1.2.3", Path::new("C:\\Data\\FinanceCity"));
        assert_eq!(info.app_name, "Finance City");
        assert_eq!(info.version, "1.2.3");
        assert_eq!(info.data_dir, "C:\\Data\\FinanceCity");
        assert!(info.network_policy.contains("No network"));
    }
}