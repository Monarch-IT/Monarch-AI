use std::process::Command as StdCommand;
use std::os::windows::process::CommandExt;

pub struct InputSimulator;

impl InputSimulator {
    pub fn type_text(text: &str) {
        let escaped = text.replace("{", "{{").replace("}", "}}").replace("'", "''");
        let script = format!(
            "$wshell = New-Object -ComObject wscript.shell; $wshell.SendKeys('{}')",
            escaped
        );
        let _ = StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .spawn();
    }

    pub fn press_enter() {
        let script = "$wshell = New-Object -ComObject wscript.shell; $wshell.SendKeys('{ENTER}')";
        let _ = StdCommand::new("powershell")
            .args(&["-Command", script])
            .creation_flags(0x08000000)
            .spawn();
    }

    pub fn press_key(key: &str) {
        let script = format!(
            "$wshell = New-Object -ComObject wscript.shell; $wshell.SendKeys('{{{}}}')",
            key.to_uppercase()
        );
        let _ = StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .spawn();
    }

    pub fn click_at(x: i32, y: i32) {
        let script = format!(
            "[System.Windows.Forms.Cursor]::Position = New-Object System.Drawing.Point({}, {}); \
             $code = '[DllImport(\"user32.dll\")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint cButtons, uint dwExtraInfo);'; \
             $type = Add-Type -MemberDefinition $code -Name 'Win32' -Namespace 'External' -PassThru; \
             $type::mouse_event(0x0002, 0, 0, 0, 0); \
             $type::mouse_event(0x0004, 0, 0, 0, 0);",
            x, y
        );
        let _ = StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .spawn();
    }
}
