use smithay::backend::{
    renderer::{Color32F, Frame, Renderer},
    winit::{self, WinitEvent},
};
use smithay::utils::Transform;

pub fn run() -> Result<(), Box<dyn std::error::Error>> {
    let (mut backend, mut events) = winit::init::<smithay::backend::renderer::gles::GlesRenderer>()?;
    let mut running = true;
    while running {
        events.dispatch_new_events(|event| {
            if matches!(event, WinitEvent::CloseRequested) {
                running = false;
            }
        });
        if !running { break; }
        let size = backend.window_size();
        if size.w == 0 || size.h == 0 { continue; }
        let damage = [smithay::utils::Rectangle::from_size(size)];
        {
            let (renderer, mut framebuffer) = backend.bind()?;
            let mut frame = renderer.render(&mut framebuffer, size, Transform::Normal)?;
            frame.clear(Color32F::new(0.035, 0.045, 0.065, 1.0), &damage)?;
            let _ = frame.finish()?;
        }
        backend.submit(Some(&damage))?;
        std::thread::sleep(std::time::Duration::from_millis(16));
    }
    Ok(())
}
