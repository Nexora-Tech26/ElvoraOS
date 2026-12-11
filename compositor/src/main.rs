use std::{io, os::unix::process::CommandExt, process::Command, thread, time::Duration};
use wayland_server::{Display, ListeningSocket};
fn server() -> Result<(), Box<dyn std::error::Error>> {
    let mut display = Display::<()>::new()?;
    let socket = ListeningSocket::bind_auto("elvora", 0..32)?;
    println!("Elvora experimental Wayland socket: {:?}", socket.socket_name());
    loop {
        if let Some(stream) = socket.accept()? {
            display.handle().insert_client(stream, std::sync::Arc::new(()))?;
        }
        display.dispatch_clients(&mut ())?;
        display.flush_clients()?;
        thread::sleep(Duration::from_millis(10));
    }
}
mod render;
mod windows;
mod input;
mod displays;
mod gpu;
mod gestures;
mod xcompat;
fn main() -> Result<(), Box<dyn std::error::Error>> {
    match std::env::args().nth(1).as_deref() {
        Some("--version") => { println!("Elvora compositor 0.0.19-dev"); Ok(()) }
        Some("--preview") => Err(Command::new("weston").arg("--socket=elvora-preview").exec().into()),
        Some("--server") => server(),
        Some("--xwayland-probe") => Ok(xcompat::probe()?),
        Some("--xwayland-preview") => Ok(xcompat::preview()?),
        Some("--render-test") => render::run(),
        Some("--window-test") => { windows::demo(); Ok(()) },
        Some("--input-test") => { input::demo(); Ok(()) },
        Some("--display-test") => { displays::demo(); Ok(()) },
        Some("--gesture-test") => { gestures::demo(); Ok(()) },
        Some("--gpu-test") => { gpu::demo(); Ok(()) },
        Some("--gpu-probe") => Ok(gpu::probe()?),
        _ => Err(io::Error::new(io::ErrorKind::InvalidInput, "Use --server (protocol prototype), --preview (Weston), --render-test, --window-test, --input-test, --display-test, --gpu-test, --gpu-probe, --gesture-test, --xwayland-probe, --xwayland-preview, or --version").into()),
    }
}
