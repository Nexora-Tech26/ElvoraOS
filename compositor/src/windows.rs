#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Geometry { pub x: i32, pub y: i32, pub width: u32, pub height: u32 }
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Window { pub id: u64, pub geometry: Geometry, pub mapped: bool }
#[derive(Default)]
pub struct Windows { entries: Vec<Window>, next: u64 }
impl Windows {
    pub fn create(&mut self, geometry: Geometry) -> Option<u64> {
        if geometry.width == 0 || geometry.height == 0 { return None; }
        self.next = self.next.checked_add(1)?;
        self.entries.push(Window { id: self.next, geometry, mapped: false });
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
    pub fn hit(&self, x: i32, y: i32) -> Option<u64> {
        self.entries.iter().rev().find(|w| {
            let g = w.geometry;
            let dx = i64::from(x) - i64::from(g.x);
            let dy = i64::from(y) - i64::from(g.y);
            w.mapped && dx >= 0 && dy >= 0 && dx < i64::from(g.width) && dy < i64::from(g.height)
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
