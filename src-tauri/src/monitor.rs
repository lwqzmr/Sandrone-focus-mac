use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivitySample {
    pub process: String,
    pub bundle_id: String,
    pub title: String,
    pub domain: String,
    pub idle_seconds: u64,
    pub platform: String,
    pub permission_hint: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PermissionStatus {
    pub platform: String,
    pub accessibility_ok: bool,
    pub browser_automation_hint: String,
}

#[cfg(target_os = "macos")]
fn run_cmd(program: &str, args: &[&str]) -> Option<String> {
    use std::process::Command;
    let out = Command::new(program).args(args).output().ok()?;
    if !out.status.success() {
        return None;
    }
    Some(String::from_utf8_lossy(&out.stdout).trim().to_string())
}

#[cfg(target_os = "macos")]
fn query_idle_seconds_macos() -> u64 {
    if let Some(output) = run_cmd("ioreg", &["-c", "IOHIDSystem"]) {
        for line in output.lines() {
            let trimmed = line.trim_start_matches(|c: char| c == '|' || c.is_whitespace());
            if trimmed.starts_with("\"HIDIdleTime\" =") {
                if let Some(val_str) = trimmed.split('=').nth(1) {
                    let v = val_str.trim();
                    let ns = if let Some(hex) = v.strip_prefix("0x") {
                        u64::from_str_radix(hex, 16).ok()
                    } else {
                        v.parse::<u64>().ok()
                    };
                    if let Some(ns) = ns {
                        return ns / 1_000_000_000;
                    }
                }
            }
        }
    }
    0
}

#[cfg(target_os = "macos")]
fn extract_host(raw_url: &str) -> String {
    let trimmed = raw_url.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let without_scheme = trimmed
        .strip_prefix("https://")
        .or_else(|| trimmed.strip_prefix("http://"))
        .unwrap_or(trimmed);
    let authority = without_scheme
        .split(|c| c == '/' || c == '?' || c == '#')
        .next()
        .unwrap_or("");
    let host = authority.split(':').next().unwrap_or("");
    host.trim_end_matches('.').to_lowercase()
}

#[cfg(target_os = "macos")]
fn query_browser_url_macos(app_name: &str) -> String {
    let script = match app_name {
        "Safari" => {
            "try\ntell application \"Safari\" to if (count of windows) > 0 then return (URL of current tab of front window) as text\nend try\nreturn \"\""
        }
        "Safari Technology Preview" => {
            "try\ntell application \"Safari Technology Preview\" to if (count of windows) > 0 then return (URL of current tab of front window) as text\nend try\nreturn \"\""
        }
        "Google Chrome" => {
            "try\ntell application \"Google Chrome\" to if (count of windows) > 0 then return (URL of active tab of front window) as text\nend try\nreturn \"\""
        }
        "Microsoft Edge" => {
            "try\ntell application \"Microsoft Edge\" to if (count of windows) > 0 then return (URL of active tab of front window) as text\nend try\nreturn \"\""
        }
        "Arc" => {
            "try\ntell application \"Arc\" to if (count of windows) > 0 then return (URL of active tab of front window) as text\nend try\nreturn \"\""
        }
        "Brave Browser" => {
            "try\ntell application \"Brave Browser\" to if (count of windows) > 0 then return (URL of active tab of front window) as text\nend try\nreturn \"\""
        }
        "Vivaldi" => {
            "try\ntell application \"Vivaldi\" to if (count of windows) > 0 then return (URL of active tab of front window) as text\nend try\nreturn \"\""
        }
        "Opera" => {
            "try\ntell application \"Opera\" to if (count of windows) > 0 then return (URL of active tab of front window) as text\nend try\nreturn \"\""
        }
        _ => return String::new(),
    };
    if let Some(url) = run_cmd("osascript", &["-e", script]) {
        return extract_host(&url);
    }
    String::new()
}

#[cfg(target_os = "macos")]
pub fn sample_activity_native(read_browser_domain: bool) -> ActivitySample {
    let idle_seconds = query_idle_seconds_macos();

    let script = r#"
tell application "System Events"
    set frontApp to first application process whose frontmost is true
    set appName to (name of frontApp) as text
    set bId to ""
    try
        set rawId to bundle identifier of frontApp
        if rawId is not missing value then set bId to rawId as text
    end try
    set winTitle to ""
    set axFlag to "1"
    try
        if (UI elements enabled) is false then
            set axFlag to "0"
        else if (count of windows of frontApp) > 0 then
            set rawTitle to name of front window of frontApp
            if rawTitle is not missing value then set winTitle to rawTitle as text
        end if
    on error
        set axFlag to "0"
    end try
    return appName & "|||" & bId & "|||" & winTitle & "|||" & axFlag
end tell
"#;

    let mut process = String::new();
    let mut bundle_id = String::new();
    let mut title = String::new();
    let mut permission_hint = String::new();

    if let Some(raw) = run_cmd("osascript", &["-e", script]) {
        let parts: Vec<&str> = raw.split("|||").collect();
        if !parts.is_empty() {
            process = parts[0].trim().to_string();
        }
        if parts.len() > 1 {
            bundle_id = parts[1].trim().to_string();
        }
        if parts.len() > 2 {
            title = parts[2].trim().to_string();
        }
        if parts.len() > 3 && parts[3].trim() == "0" {
            permission_hint =
                "请在「系统设置 → 隐私与安全性 → 辅助功能」勾选本应用以读取窗口标题".to_string();
        }
    } else {
        if let Some(front_asn) = run_cmd("lsappinfo", &["front"]) {
            if let Some(info) = run_cmd("lsappinfo", &["info", "-only", "name", &front_asn]) {
                if let Some(val) = info.split('=').nth(1) {
                    process = val.trim().trim_matches('"').to_string();
                }
            }
        }
        permission_hint =
            "请在「系统设置 → 隐私与安全性 → 自动化 / 辅助功能」授权本应用".to_string();
    }

    let domain = if read_browser_domain && !process.is_empty() {
        query_browser_url_macos(&process)
    } else {
        String::new()
    };

    ActivitySample {
        process,
        bundle_id,
        title,
        domain,
        idle_seconds,
        platform: "macos".to_string(),
        permission_hint,
    }
}

#[cfg(not(target_os = "macos"))]
pub fn sample_activity_native(_read_browser_domain: bool) -> ActivitySample {
    ActivitySample {
        process: "SandroneFocus".to_string(),
        bundle_id: "com.sandrone.focus.mac".to_string(),
        title: "桑多涅 · 工坊自习室".to_string(),
        domain: String::new(),
        idle_seconds: 0,
        platform: std::env::consts::OS.to_string(),
        permission_hint: "当前非 macOS 桌面环境，可使用内建「模拟前台切换」测试分心提醒"
            .to_string(),
    }
}

#[cfg(target_os = "macos")]
pub fn check_permissions_native() -> PermissionStatus {
    let check_script = r#"tell application "System Events" to return (UI elements enabled) as text"#;
    let accessibility_ok = run_cmd("osascript", &["-e", check_script])
        .map(|s| s.eq_ignore_ascii_case("true"))
        .unwrap_or(false);
    PermissionStatus {
        platform: "macos".to_string(),
        accessibility_ok,
        browser_automation_hint: "首次在自习期间切到 Safari / Chrome / Arc 时，macOS 会弹出自动化授权框，点「好」即可识别网站域名。".to_string(),
    }
}

#[cfg(not(target_os = "macos"))]
pub fn check_permissions_native() -> PermissionStatus {
    PermissionStatus {
        platform: std::env::consts::OS.to_string(),
        accessibility_ok: true,
        browser_automation_hint: "非 macOS 预览模式：前台检测已切换为本地模拟模式。".to_string(),
    }
}

#[cfg(target_os = "macos")]
pub fn open_privacy_pane_native(pane: &str) -> Result<(), String> {
    let url = match pane {
        "accessibility" => {
            "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"
        }
        "automation" => "x-apple.systempreferences:com.apple.preference.security?Privacy_Automation",
        "screen" => "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture",
        _ => "x-apple.systempreferences:com.apple.preference.security?Privacy",
    };
    std::process::Command::new("open")
        .arg(url)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg(not(target_os = "macos"))]
pub fn open_privacy_pane_native(_pane: &str) -> Result<(), String> {
    Ok(())
}
