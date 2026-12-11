use crate::windows::{Geometry, Windows};
use std::collections::BTreeSet;

#[derive(Default)]
pub struct Input {
    pub pointer: (i32, i32),
    pub focus: Option<u64>,
    pub hover: Option<u64>,
    keys: BTreeSet<u32>,
    buttons: BTreeSet<u32>,
}
impl Input {
    pub fn motion(&mut self, windows: &Windows, x: i32, y: i32) {
        self.pointer = (x,y);
        self.hover = windows.hit(x,y);
    }
    pub fn relative(&mut self, windows: &Windows, dx: i32, dy: i32) {
        self.motion(windows,self.pointer.0.saturating_add(dx),self.pointer.1.saturating_add(dy));
    }
    pub fn button(&mut self, windows: &mut Windows, code: u32, pressed: bool) {
        if pressed {
            if self.buttons.insert(code) && code == 272 {
                self.focus = windows.hit(self.pointer.0,self.pointer.1);
                if let Some(id) = self.focus { windows.raise(id); }
            }
        } else { self.buttons.remove(&code); }
    }
    pub fn key(&mut self, code: u32, pressed: bool) -> bool {
        if pressed { self.keys.insert(code) } else { self.keys.remove(&code) }
    }
    pub fn forget_window(&mut self, id: u64) {
        if self.focus == Some(id) { self.focus = None; }
        if self.hover == Some(id) { self.hover = None; }
    }
    pub fn reset(&mut self) { self.keys.clear(); self.buttons.clear(); self.focus = None; self.hover = None; }
}
pub fn demo() {
    let mut windows = Windows::default();
    let a = windows.create(Geometry{x:0,y:0,width:100,height:100}).unwrap();
    let b = windows.create(Geometry{x:50,y:0,width:100,height:100}).unwrap();
    windows.map(a,true); windows.map(b,true);
    let mut input = Input::default();
    input.motion(&windows,75,25);
    assert_eq!(input.hover,Some(b));
    input.relative(&windows,-60,0);
    input.button(&mut windows,272,true);
    assert_eq!(input.focus,Some(a));
    assert_eq!(windows.hit(75,25),Some(a));
    assert!(input.key(30,true)); assert!(!input.key(30,true)); assert!(input.key(30,false));
    input.button(&mut windows,272,false);
    windows.remove(a); input.forget_window(a);
    assert_eq!(input.focus,None);
    input.reset();
    println!("Elvora input model: OK");
}
#[cfg(test)]
mod tests {
    #[test] fn focus_and_key_lifecycle() { super::demo(); }
    #[test] fn relative_motion_saturates() {
        let w = super::Windows::default();
        let mut i = super::Input::default();
        i.motion(&w,i32::MAX,0); i.relative(&w,1,-1);
        assert_eq!(i.pointer,(i32::MAX,-1));
    }
}
