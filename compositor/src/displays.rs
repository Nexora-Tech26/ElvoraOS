#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Rotation { Normal, Left, Right, Inverted }
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Mode { pub width: u32, pub height: u32, pub refresh_mhz: u32 }
#[derive(Clone, Debug)]
pub struct Output { pub name: String, pub mode: Mode, pub scale_120: u32, pub rotation: Rotation, pub x: i32, pub y: i32 }
impl Output {
    pub fn logical_size(&self) -> Option<(u32,u32)> {
        if self.scale_120 < 60 || self.scale_120 > 480 || self.mode.width == 0 || self.mode.height == 0 || self.mode.refresh_mhz == 0 { return None; }
        let (w,h) = match self.rotation { Rotation::Left | Rotation::Right => (self.mode.height,self.mode.width), _ => (self.mode.width,self.mode.height) };
        let scale = u64::from(self.scale_120);
        let convert = |n:u32| u32::try_from((u64::from(n)*120+scale-1)/scale).ok();
        Some((convert(w)?,convert(h)?))
    }
    pub fn contains(&self,x:i32,y:i32)->bool {
        self.logical_size().is_some_and(|(w,h)| {
            let dx=i64::from(x)-i64::from(self.x);
            let dy=i64::from(y)-i64::from(self.y);
            dx>=0 && dy>=0 && dx<i64::from(w) && dy<i64::from(h)
        })
    }
}
#[derive(Default)]
pub struct Displays { outputs: Vec<Output> }
impl Displays {
    pub fn upsert(&mut self, output:Output)->bool {
        if output.name.is_empty() || output.logical_size().is_none() { return false; }
        self.remove(&output.name); self.outputs.push(output); true
    }
    pub fn remove(&mut self,name:&str) { self.outputs.retain(|o|o.name!=name); }
    pub fn at(&self,x:i32,y:i32)->Option<&Output> { self.outputs.iter().rev().find(|o|o.contains(x,y)) }
}
pub fn demo() {
    let mut d=Displays::default();
    let mut o=Output{name:"eDP-1".into(),mode:Mode{width:2880,height:1920,refresh_mhz:120000},scale_120:180,rotation:Rotation::Normal,x:0,y:0};
    assert_eq!(o.logical_size(),Some((1920,1280)));
    assert!(d.upsert(o.clone()));
    o.name="DP-1".into(); o.x=1920; o.rotation=Rotation::Left;
    assert_eq!(o.logical_size(),Some((1280,1920)));
    assert!(d.upsert(o.clone()));
    assert_eq!(d.at(1920,0).unwrap().name,"DP-1");
    d.remove("DP-1"); assert!(d.at(1920,0).is_none());
    o.scale_120=0; assert!(!d.upsert(o));
    println!("Elvora display model: OK");
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn layout_and_hotplug_model(){demo();}
    #[test] fn rotation_and_fractional_scale(){
        let mut o=Output{name:"test".into(),mode:Mode{width:2560,height:1440,refresh_mhz:240000},scale_120:150,rotation:Rotation::Right,x:-100,y:0};
        assert_eq!(o.logical_size(),Some((1152,2048)));
        o.rotation=Rotation::Inverted; assert_eq!(o.logical_size(),Some((2048,1152)));
        assert!(o.contains(-100,0)); assert!(!o.contains(-101,0));
    }
}
