#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Gesture { Workspace(i8), Overview, Dismiss, Cancel }
#[derive(Default)]
pub struct Swipe { fingers: u8, dx: f64, dy: f64, active: bool }
impl Swipe {
    pub fn begin(&mut self, fingers: u8) {
        *self = Self { fingers, dx: 0.0, dy: 0.0, active: fingers == 3 || fingers == 4 };
    }
    pub fn update(&mut self, dx: f64, dy: f64) -> (f64,f64) {
        if self.active && dx.is_finite() && dy.is_finite() {
            self.dx = (self.dx + dx).clamp(-10000.0,10000.0);
            self.dy = (self.dy + dy).clamp(-10000.0,10000.0);
        }
        (self.dx,self.dy)
    }
    pub fn end(&mut self, cancelled: bool) -> Gesture {
        let result = if cancelled || !self.active { Gesture::Cancel }
        else if self.dx.abs() >= 120.0 && self.dx.abs() > self.dy.abs()*1.3 {
            Gesture::Workspace(if self.dx > 0.0 { 1 } else { -1 })
        } else if self.fingers == 3 && self.dy.abs() >= 120.0 && self.dy.abs() > self.dx.abs()*1.3 {
            if self.dy < 0.0 { Gesture::Overview } else { Gesture::Dismiss }
        } else { Gesture::Cancel };
        *self = Self::default(); result
    }
}
pub fn ease(t:f64)->f64 { let t=if t.is_finite(){t.clamp(0.0,1.0)}else{0.0}; t*t*(3.0-2.0*t) }
pub fn frame_interval_ns(refresh_mhz:u32)->Option<u64> {
    if refresh_mhz==0 {None} else {Some(1_000_000_000_000/u64::from(refresh_mhz))}
}
pub fn demo() {
    let mut s=Swipe::default(); s.begin(3);
    assert_eq!(s.update(80.0,0.0),(80.0,0.0));
    s.update(60.0,0.0); assert_eq!(s.end(false),Gesture::Workspace(1));
    s.begin(3); s.update(0.0,-150.0); assert_eq!(s.end(false),Gesture::Overview);
    s.begin(4); s.update(-150.0,0.0); assert_eq!(s.end(true),Gesture::Cancel);
    assert_eq!(ease(0.5),0.5); assert_eq!(frame_interval_ns(120000),Some(8333333));
    println!("Elvora gesture and animation model: OK");
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn gestures(){demo();}
    #[test] fn invalid_and_diagonal(){
        let mut s=Swipe::default(); s.begin(2); s.update(500.0,0.0); assert_eq!(s.end(false),Gesture::Cancel);
        s.begin(3); s.update(f64::NAN,0.0); s.update(150.0,150.0); assert_eq!(s.end(false),Gesture::Cancel);
        assert_eq!(frame_interval_ns(0),None); assert_eq!(ease(2.0),1.0);
    }
}
