use std::{fs, path::Path};
#[derive(Debug, PartialEq, Eq)]
enum Vendor { Intel, Amd, Nvidia, Other }
fn vendor(s: &str) -> Vendor {
    match s.trim() { "0x8086" => Vendor::Intel, "0x1002" => Vendor::Amd, "0x10de" => Vendor::Nvidia, _ => Vendor::Other }
}
fn node(s: &str, prefix: &str) -> bool {
    s.strip_prefix(prefix).is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit()))
}
pub fn probe() -> std::io::Result<()> {
    let mut count = 0;
    for entry in fs::read_dir("/sys/class/drm")? {
        let entry = entry?;
        let name = entry.file_name().to_string_lossy().into_owned();
        if !node(&name, "card") && !node(&name, "renderD") { continue; }
        let device = entry.path().join("device");
        let v = fs::read_to_string(device.join("vendor")).unwrap_or_default();
        let driver = fs::read_link(device.join("driver")).ok().and_then(|p| p.file_name().map(|n| n.to_string_lossy().into_owned())).unwrap_or_else(|| "unknown".into());
        let boot = fs::read_to_string(device.join("boot_vga")).unwrap_or_default();
        let path = Path::new("/dev/dri").join(&name);
        println!("{} vendor={:?} driver={} boot_vga={} present={}", path.display(), vendor(&v), driver, boot.trim(), path.exists());
        count += 1;
    }
    println!("DRM nodes: {count}");
    Ok(())
}
pub fn demo() {
    assert_eq!(vendor("0x8086\n"), Vendor::Intel);
    assert_eq!(vendor("0x1002"), Vendor::Amd);
    assert_eq!(vendor("0x10de"), Vendor::Nvidia);
    assert_eq!(vendor(""), Vendor::Other);
    assert!(node("card0","card"));
    assert!(node("renderD128","renderD"));
    assert!(!node("card0-HDMI-A-1","card"));
    assert!(!node("card","card"));
    println!("Elvora GPU detection model: OK");
}
#[cfg(test)]
mod tests { #[test] fn classification() { super::demo(); } }
