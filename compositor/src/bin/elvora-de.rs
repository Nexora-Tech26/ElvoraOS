//! Part 152: isolated, headless Wayland protocol backend for Elvora DE.
use std::{
    env, fs, io,
    os::unix::fs::PermissionsExt,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};
use wayland_server::{
    protocol::{wl_callback, wl_compositor, wl_region, wl_surface},
    Client, DataInit, Dispatch, Display, DisplayHandle, GlobalDispatch, ListeningSocket, New,
    Resource,
};

struct Desktop {
    epoch: Instant,
}

#[derive(Default)]
struct Surface {
    pending: Mutex<Vec<wl_callback::WlCallback>>,
}

impl GlobalDispatch<wl_compositor::WlCompositor, ()> for Desktop {
    fn bind(_: &mut Self, _: &DisplayHandle, _: &Client,
            resource: New<wl_compositor::WlCompositor>, _: &(), init: &mut DataInit<'_, Self>) {
        init.init(resource, ());
    }
}

impl Dispatch<wl_compositor::WlCompositor, ()> for Desktop {
    fn request(_: &mut Self, _: &Client, _: &wl_compositor::WlCompositor,
               request: wl_compositor::Request, _: &(), _: &DisplayHandle,
               init: &mut DataInit<'_, Self>) {
        match request {
            wl_compositor::Request::CreateSurface { id } => { init.init(id, Surface::default()); }
            wl_compositor::Request::CreateRegion { id } => { init.init(id, ()); }
            _ => {}
        }
    }
}

impl Dispatch<wl_surface::WlSurface, Surface> for Desktop {
    fn request(state: &mut Self, _: &Client, surface: &wl_surface::WlSurface,
               request: wl_surface::Request, data: &Surface, _: &DisplayHandle,
               init: &mut DataInit<'_, Self>) {
        match request {
            wl_surface::Request::Frame { callback } => {
                let callback = init.init(callback, ());
                let mut queue = data.pending.lock().unwrap();
                if queue.len() >= 256 {
                    surface.post_error(0u32, "Too many pending frame requests".to_string());
                    return;
                }
                queue.push(callback);
            }
            wl_surface::Request::Commit => {
                // A headless tick acknowledges only callbacks on this surface.
                // No GPU presentation or output timing is claimed.
                let now = state.epoch.elapsed().as_millis() as u32;
                for callback in data.pending.lock().unwrap().drain(..) {
                    callback.done(now);
                }
            }
            // No buffer factory, output or input seat is exposed yet.
            _ => {}
        }
    }
}

impl Dispatch<wl_callback::WlCallback, ()> for Desktop {
    fn request(_: &mut Self, _: &Client, _: &wl_callback::WlCallback,
               _: wl_callback::Request, _: &(), _: &DisplayHandle, _: &mut DataInit<'_, Self>) {}
}

impl Dispatch<wl_region::WlRegion, ()> for Desktop {
    fn request(_: &mut Self, _: &Client, _: &wl_region::WlRegion,
               _: wl_region::Request, _: &(), _: &DisplayHandle, _: &mut DataInit<'_, Self>) {
        // Regions cannot affect hit-testing or occlusion on a headless output.
    }
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    match env::args().skip(1).collect::<Vec<_>>().as_slice() {
        [flag] if flag == "--version" => { println!("Elvora DE Foundation 152"); return Ok(()); }
        [flag] if flag == "--headless" => {}
        _ => return Err("Usage: elvora-de --headless | --version".into()),
    }
    let dir = PathBuf::from(env::var_os("XDG_RUNTIME_DIR").ok_or("Missing XDG_RUNTIME_DIR")?);
    let meta = fs::symlink_metadata(&dir)?;
    if !dir.is_absolute() || !meta.is_dir() || meta.permissions().mode() & 0o077 != 0 {
        return Err("A private absolute runtime directory is required".into());
    }
    let mut display = Display::<Desktop>::new()?;
    let mut handle = display.handle();
    handle.create_global::<Desktop, wl_compositor::WlCompositor, _>(1, ());
    let socket = ListeningSocket::bind("elvora-de-0")?;
    let mut state = Desktop { epoch: Instant::now() };
    println!("ELVORA_DE_READY elvora-de-0");
    loop {
        if let Some(stream) = socket.accept()? {
            handle.insert_client(stream, Arc::new(()))?;
        }
        match display.dispatch_clients(&mut state) {
            Err(e) if e.kind() == io::ErrorKind::Interrupted => continue,
            result => { result?; }
        }
        display.flush_clients()?;
        std::thread::sleep(Duration::from_millis(8));
    }
}
