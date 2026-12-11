use std::fs;
use tauri::Manager;

#[tauri::command]
fn write_autosave(app: tauri::AppHandle, content: String) -> Result<String, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Unable to resolve app_data_dir: {e}"))?
        .join("autosave");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed creating autosave dir: {e}"))?;
    let target = dir.join("recovery.drypen");
    fs::write(&target, content).map_err(|e| format!("Failed writing autosave: {e}"))?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
fn read_autosave(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let target = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Unable to resolve app_data_dir: {e}"))?
        .join("autosave")
        .join("recovery.drypen");
    if !target.exists() {
        return Ok(None);
    }
    let data = fs::read_to_string(&target).map_err(|e| format!("Failed reading autosave: {e}"))?;
    Ok(Some(data))
}

#[tauri::command]
fn set_window_fullscreen(window: tauri::WebviewWindow, fullscreen: bool) -> Result<(), String> {
    window
        .set_fullscreen(fullscreen)
        .map_err(|e| format!("Failed setting fullscreen: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            write_autosave,
            read_autosave,
            set_window_fullscreen
        ])
        .run(tauri::generate_context!())
        .expect("error while running Dry-Pen Tauri application");
}
