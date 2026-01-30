use windows::Win32::UI::WindowsAndMessaging::{
    LoadCursorFromFileW, SetSystemCursor, SYSTEM_CURSOR_ID, SPI_SETCURSORS, SystemParametersInfoA, SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS
};
use windows::core::PCWSTR;
use std::ffi::OsStr;
use std::os::windows::ffi::OsStrExt;

#[tauri::command]
pub async fn set_system_cursor(path: String) -> Result<(), String> {
    // Deprecated single file loader - redirect to theme logic or keep as normal
    // We will upgrade this to load the "theme" if 'path' is a directory or just load normal.
    // For now, let's keep it simple: load normal from 'path' (which is normal.cur)
    // AND try to load hand.cur / beam.cur if they exist in the same folder.
    
    unsafe {
        let folder = std::path::Path::new(&path).parent().ok_or("Invalid path")?;
        
        // Helper to load and set
        let load_and_set = |filename: &str, id: u32| -> Result<(), String> {
            let file_path = folder.join(filename);
            if file_path.exists() {
                let wide_path: Vec<u16> = OsStr::new(file_path.as_os_str()).encode_wide().chain(std::iter::once(0)).collect();
                let pcwstr = PCWSTR(wide_path.as_ptr());
                let h_cursor = LoadCursorFromFileW(pcwstr).map_err(|e| format!("Failed to load {}: {}", filename, e))?;
                SetSystemCursor(h_cursor, SYSTEM_CURSOR_ID(id)).map_err(|e| e.to_string())?;
            }
            Ok(())
        };

        // 1. Normal (OCR_NORMAL = 32512)
        // path argument is '.../normal.cur' presumably
        load_and_set("normal.cur", 32512)?;

        // 2. Hand (OCR_HAND = 32649)
        load_and_set("hand.cur", 32649)?;

        // 3. Beam (OCR_IBEAM = 32513)
        // If beam.cur doesn't exist, ignore
        load_and_set("beam.cur", 32513)?;
        
        // 4. Busy (OCR_WAIT = 32514)
        load_and_set("busy.cur", 32514)?;

        Ok(())
    }
}

#[tauri::command]
pub async fn reset_system_cursor() -> Result<(), String> {
    unsafe {
        // SPI_SETCURSORS retrieves the system cursor settings from the registry
        // and resets them.
        SystemParametersInfoA(
            SPI_SETCURSORS, 
            0, 
            None, 
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0)
        ).map_err(|e| e.to_string())?;
        Ok(())
    }
}
