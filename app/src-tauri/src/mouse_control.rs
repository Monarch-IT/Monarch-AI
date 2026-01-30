use enigo::{Enigo, MouseControllable, MouseButton, KeyboardControllable, Key};
use std::sync::Mutex;
use lazy_static::lazy_static;

lazy_static! {
    static ref ENIGO: Mutex<Enigo> = Mutex::new(Enigo::new());
}

#[tauri::command]
pub async fn mouse_move(x: i32, y: i32) -> Result<(), String> {
    let mut enigo = ENIGO.lock().map_err(|e| e.to_string())?;
    enigo.mouse_move_to(x, y);
    Ok(())
}

#[tauri::command]
pub async fn mouse_click(button: String) -> Result<(), String> {
    let mut enigo = ENIGO.lock().map_err(|e| e.to_string())?;
    let btn = match button.as_str() {
        "left" => MouseButton::Left,
        "right" => MouseButton::Right,
        "middle" => MouseButton::Middle,
        _ => MouseButton::Left,
    };
    enigo.mouse_click(btn);
    Ok(())
}

#[tauri::command]
pub async fn mouse_down(button: String) -> Result<(), String> {
    let mut enigo = ENIGO.lock().map_err(|e| e.to_string())?;
    let btn = match button.as_str() {
        "left" => MouseButton::Left,
        "right" => MouseButton::Right,
        "middle" => MouseButton::Middle,
        _ => MouseButton::Left,
    };
    enigo.mouse_down(btn);
    Ok(())
}

#[tauri::command]
pub async fn mouse_up(button: String) -> Result<(), String> {
    let mut enigo = ENIGO.lock().map_err(|e| e.to_string())?;
    let btn = match button.as_str() {
        "left" => MouseButton::Left,
        "right" => MouseButton::Right,
        "middle" => MouseButton::Middle,
        _ => MouseButton::Left,
    };
    enigo.mouse_up(btn);
    Ok(())
}

#[tauri::command]
pub async fn window_switch() -> Result<(), String> {
    let mut enigo = ENIGO.lock().map_err(|e| e.to_string())?;
    // Alt + Tab
    enigo.key_down(Key::Alt);
    enigo.key_click(Key::Tab);
    enigo.key_up(Key::Alt);
    Ok(())
}
#[tauri::command]
pub async fn mouse_scroll(delta: i32) -> Result<(), String> {
    let mut enigo = ENIGO.lock().map_err(|e| e.to_string())?;
    enigo.mouse_scroll_y(delta);
    Ok(())
}
