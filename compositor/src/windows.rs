#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Geometry { pub x: i32, pub y: i32, pub width: u32, pub height: u32 }
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Window { pub id: u64, pub geometry: Geometry, pub mapped: bool, pub workspace: u32 }
#[derive(Default)]
pub struct Windows { entries: Vec<Window>, next: u64, active: u32 }
impl Windows {
    pub fn create(&mut self, geometry: Geometry) -> Option<u64> {
        if geometry.width == 0 || geometry.height == 0 { return None; }
        self.next = self.next.checked_add(1)?;
        self.entries.push(Window { id: self.next, geometry, mapped: false, workspace: self.active });
        Some(self.next)
    }
    pub fn map(&mut self, id: u64, mapped: bool) -> bool {
        if let Some(w) = self.entries.iter_mut().find(|w| w.id == id) { w.mapped = mapped; true } else { false }
    }
    pub fn configure(&mut self, id: u64, geometry: Geometry) -> bool {
        if geometry.width == 0 || geometry.height == 0 { return false; }
        if let Some(w) = self.entries.iter_mut().find(|w| w.id == id) { w.geometry = geometry; true } else { false }
    }
    pub fn raise(&mut self, id: u64) -> bool {
        if let Some(i) = self.entries.iter().position(|w| w.id == id) {
            let w = self.entries.remove(i); self.entries.push(w); true
        } else { false }
    }
    pub fn remove(&mut self, id: u64) { self.entries.retain(|w| w.id != id); }
    pub fn switch_workspace(&mut self, workspace: u32) -> bool {
        if workspace >= 16 { return false; }
        self.active = workspace; true
    }
    pub fn move_to_workspace(&mut self, id: u64, workspace: u32) -> bool {
        if workspace >= 16 { return false; }
        if let Some(w) = self.entries.iter_mut().find(|w| w.id == id) {
            w.workspace = workspace; true
        } else { false }
    }
    pub fn hit(&self, x: i32, y: i32) -> Option<u64> {
        self.entries.iter().rev().find(|w| {
            let g = w.geometry;
            let dx = i64::from(x) - i64::from(g.x);
            let dy = i64::from(y) - i64::from(g.y);
            w.workspace == self.active && w.mapped && dx >= 0 && dy >= 0 && dx < i64::from(g.width) && dy < i64::from(g.height)
        }).map(|w| w.id)
    }
}
pub fn demo() {
    let mut windows = Windows::default();
    let g = Geometry { x: 0, y: 0, width: 640, height: 480 };
    let a = windows.create(g).unwrap();
    let b = windows.create(g).unwrap();
    windows.map(a, true); windows.map(b, true);
    assert_eq!(windows.hit(10, 10), Some(b));
    windows.raise(a);
    assert_eq!(windows.hit(10, 10), Some(a));
    windows.configure(a, Geometry { x: 800, ..g });
    assert_eq!(windows.hit(10, 10), Some(b));
    windows.remove(b);
    assert_eq!(windows.hit(10, 10), None);
    println!("Elvora window model: OK");
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn lifecycle_and_stacking() { demo(); }
    #[test] fn invalid_geometry_and_unmapped() {
        let mut w = Windows::default();
        assert_eq!(w.create(Geometry { x: 0, y: 0, width: 0, height: 1 }), None);
        let id = w.create(Geometry { x: -10, y: -10, width: 10, height: 10 }).unwrap();
        assert_eq!(w.hit(-1,-1), None);
        w.map(id,true);
        assert_eq!(w.hit(-1,-1), Some(id));
        assert_eq!(w.hit(0,0), None);
    }
}

pub fn workspace_demo() {
    let mut w = Windows::default();
    let id = w.create(Geometry { x: 0, y: 0, width: 100, height: 100 }).unwrap();
    assert!(w.map(id, true));
    assert!(w.switch_workspace(1));
    assert_eq!(w.hit(5,5), None);
    assert!(w.move_to_workspace(id, 1));
    assert_eq!(w.hit(5,5), Some(id));
    assert!(!w.switch_workspace(16));
    println!("Elvora workspace model: OK");
}
#[cfg(test)]
#[test]
fn workspace_isolation() { workspace_demo(); }
