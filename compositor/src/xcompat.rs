use std::{io, process::Command};
pub fn probe() -> io::Result<()> {
    let status = Command::new("Xwayland").arg("-version").status()?;
    if !status.success() { return Err(io::Error::other("Xwayland version check failed")); }
    for key in ["WAYLAND_DISPLAY", "DISPLAY", "XDG_SESSION_TYPE"] {
        println!("{key}={}", std::env::var(key).unwrap_or_else(|_| "unset".into()));
    }
    Ok(())
}
pub fn preview() -> io::Result<()> {
    use std::os::unix::process::CommandExt;
    Err(Command::new("weston").args(["--socket=elvora-preview", "--xwayland"]).exec())
}
