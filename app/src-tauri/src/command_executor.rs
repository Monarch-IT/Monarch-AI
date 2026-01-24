use crate::automation;
use crate::commands;
use crate::system_commands;

pub async fn execute(command: &str, target: &str) -> Result<String, String> {
    match command {
        "open_app" => {
            automation::Automation::open_app(target)
        }
        "open_url" => {
            commands::open_url(target);
            Ok(format!("Открываю URL: {}", target))
        }
        "terminal_command" => {
            system_commands::execute_powershell(target)
        }

        "system_control" => {
            match target {
                // Громкость
                "volume_up" => system_commands::volume_up(),
                "volume_down" => system_commands::volume_down(),
                "mute" => system_commands::mute_volume(),
                val if val.starts_with("volume_") => {
                    if let Ok(level) = val.replace("volume_", "").parse::<u32>() {
                        system_commands::set_volume(level)
                    } else {
                        Err(format!("Неверный уровень громкости: {}", val))
                    }
                }
                
                // Яркость
                val if val.starts_with("brightness_") => {
                    if let Ok(level) = val.replace("brightness_", "").parse::<u32>() {
                        system_commands::set_brightness(level)
                    } else {
                        Err(format!("Неверный уровень яркости: {}", val))
                    }
                }

                // Медиа
                "play_music" => system_commands::play_music(),
                "play_pause" => system_commands::media_play_pause(),
                "next" => system_commands::media_next(),
                "previous" => system_commands::media_previous(),
                
                // Система
                "shutdown" => system_commands::shutdown_system(),
                "restart" => system_commands::restart_system(),
                "sleep" => system_commands::sleep_system(),
                "lock" => system_commands::lock_screen(),
                "system_info" => system_commands::get_system_info(),
                
                // Время
                "time" => system_commands::get_current_time(),
                "date" => system_commands::get_current_date(),
                
                // IP
                "ip" => system_commands::get_ip_address(),
                
                // Focus Window (Added for Blind Strategy)
                val if val.starts_with("focus_window|") => {
                    let parts: Vec<&str> = val.split('|').collect();
                    if let Some(name) = parts.get(1) {
                         automation::Automation::focus_window(name)
                    } else {
                        Err("Не указано имя окна".to_string())
                    }
                }

                _ => {
                    commands::execute_system_command(target);
                    Ok(format!("Выполняю системную команду: {}", target))
                }
            }
        }
        "file_operation" => {
            // Формат: "create|path" или "delete|path" или "move|from|to"
            let parts: Vec<&str> = target.split('|').collect();
            match parts.get(0) {
                Some(&"create_file") => {
                    if let Some(path) = parts.get(1) {
                        system_commands::create_file(path)
                    } else {
                        Err("Не указан путь".to_string())
                    }
                }
                Some(&"create_folder") => {
                    if let Some(path) = parts.get(1) {
                        system_commands::create_folder(path)
                    } else {
                        Err("Не указан путь".to_string())
                    }
                }
                Some(&"delete") => {
                    if let Some(path) = parts.get(1) {
                        system_commands::delete_file(path)
                    } else {
                        Err("Не указан путь".to_string())
                    }
                }
                Some(&"move") => {
                    if let (Some(from), Some(to)) = (parts.get(1), parts.get(2)) {
                        system_commands::move_file(from, to)
                    } else {
                        Err("Не указаны пути".to_string())
                    }
                }
                Some(&"copy") => {
                    if let (Some(from), Some(to)) = (parts.get(1), parts.get(2)) {
                        system_commands::copy_file(from, to)
                    } else {
                        Err("Не указаны пути".to_string())
                    }
                }
                Some(&"rename") => {
                    if let (Some(from), Some(to)) = (parts.get(1), parts.get(2)) {
                        system_commands::rename_file(from, to)
                    } else {
                        Err("Не указаны пути".to_string())
                    }
                }
                Some(&"search") => {
                    if let (Some(dir), Some(pattern)) = (parts.get(1), parts.get(2)) {
                        match system_commands::search_files(dir, pattern) {
                            Ok(files) => Ok(format!("Найдено файлов: {}\n{}", files.len(), files.join("\n"))),
                            Err(e) => Err(e),
                        }
                    } else {
                        Err("Не указаны параметры поиска".to_string())
                    }
                }
                _ => Err(format!("Неизвестная файловая операция: {:?}", parts.get(0)))
            }
        }
        "window_control" => {
            let parts: Vec<&str> = target.split('|').collect();
            match parts.get(0) {
                Some(&"minimize") => {
                    if let Some(name) = parts.get(1) {
                        system_commands::minimize_window(name)
                    } else {
                        Err("Не указано имя окна".to_string())
                    }
                }
                Some(&"close") => {
                    if let Some(name) = parts.get(1) {
                        system_commands::close_window(name)
                    } else {
                        Err("Не указано имя окна".to_string())
                    }
                }
                _ => Err(format!("Неизвестная операция с окном: {:?}", parts.get(0)))
            }
        }
        "process_control" => {
            let parts: Vec<&str> = target.split('|').collect();
            match parts.get(0) {
                Some(&"kill") => {
                    if let Some(name) = parts.get(1) {
                        system_commands::kill_process_by_name(name)
                    } else {
                        Err("Не указано имя процесса".to_string())
                    }
                }
                Some(&"list") => {
                    match system_commands::list_processes() {
                        Ok(procs) => Ok(format!("Процессов: {}\n{}", procs.len(), procs.join("\n"))),
                        Err(e) => Err(e),
                    }
                }
                _ => Err(format!("Неизвестная операция с процессом: {:?}", parts.get(0)))
            }
        }
        "network" => {
            let parts: Vec<&str> = target.split('|').collect();
            match parts.get(0) {
                Some(&"ping") => {
                    if let Some(host) = parts.get(1) {
                        system_commands::ping_host(host)
                    } else {
                        Err("Не указан хост".to_string())
                    }
                }
                Some(&"ip") => system_commands::get_ip_address(),
                _ => Err(format!("Неизвестная сетевая команда: {:?}", parts.get(0)))
            }
        }
        "autonomous" => {
            let parts: Vec<&str> = target.split('|').collect();
            match parts.get(0) {
                Some(&"find_ides") => {
                    let ides = system_commands::find_ide_paths()?;
                    Ok(format!("Найдено IDE: {}", ides.join(", ")))
                }
                Some(&"find_lab_template") => {
                    if let Some(subject) = parts.get(1) {
                        system_commands::find_lab_template(subject)
                    } else {
                        Err("Не указан предмет для поиска".to_string())
                    }
                }
                _ => Err(format!("Неизвестная автономная операция: {:?}", parts.get(0)))
            }
        }
        "search" => {
            system_commands::search_web(target)
        }
        "telegram_send" => {
            let parts: Vec<&str> = target.split('|').collect();
            if parts.len() >= 2 {
                let contact = parts[0];
                let text = parts[1..].join("|");
                system_commands::telegram_send_message(contact, &text)
            } else {
                system_commands::telegram_send_message("Selected", target)
            }
        }
        "office" => {
            // Format: "word|name" or "excel|name" or "ppt|name"
            let parts: Vec<&str> = target.split('|').collect();
            match parts.get(0) {
                Some(&"word") => {
                    let name = parts.get(1).unwrap_or(&"Новый документ");
                    system_commands::create_word_document(name)
                }
                Some(&"excel") => {
                    let name = parts.get(1).unwrap_or(&"Новая таблица");
                    system_commands::create_excel_document(name)
                }
                Some(&"ppt") => {
                    let name = parts.get(1).unwrap_or(&"Новая презентация");
                    system_commands::create_powerpoint(name)
                }
                Some(&"open_word") => system_commands::open_word(),
                Some(&"open_excel") => system_commands::open_excel(),
                Some(&"open_ppt") => system_commands::open_powerpoint(),
                _ => Err(format!("Неизвестная Office команда: {:?}", parts.get(0)))
            }
        }
        _ => Err(format!("Неизвестная команда: {}", command)),
    }
}
