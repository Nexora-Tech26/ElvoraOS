import pathlib, gi
gi.require_version("Adw","1")
from gi.repository import Adw, Gtk, Gio
def media(box,kind):
    bar=Gtk.Box(spacing=8); box.append(bar)
    title=Gtk.Label(label=kind,xalign=0,hexpand=True); title.add_css_class("title-1"); bar.append(title)
    b=Gtk.Button(icon_name="document-open-symbolic",tooltip_text="Open file"); bar.append(b)
    if kind=="Gallery":
        view=Gtk.Picture(can_shrink=True,vexpand=True); box.append(view)
    else:
        view=Gtk.Video(vexpand=True); box.append(view)
    def opened(dialog,result):
        try: view.set_file(dialog.open_finish(result))
        except Exception: pass
    def choose(_):
        d=Gtk.FileDialog(title="Open "+kind); d.open(box.get_root(),None,opened)
    b.connect("clicked",choose)
def paint(box):
    bar=Gtk.Box(spacing=8); box.append(bar)
    clear=Gtk.Button(icon_name="edit-clear-all-symbolic",tooltip_text="Clear canvas"); bar.append(clear)
    area=Gtk.DrawingArea(vexpand=True,hexpand=True); box.append(area)
    strokes=[]
    def draw(a,cr,w,h):
        cr.set_source_rgb(1,1,1); cr.paint(); cr.set_source_rgb(.1,.1,.1); cr.set_line_width(3)
        for stroke in strokes:
            if not stroke: continue
            cr.move_to(*stroke[0])
            for point in stroke[1:]: cr.line_to(*point)
            cr.stroke()
    area.set_draw_func(draw)
    drag=Gtk.GestureDrag(); area.add_controller(drag)
    def begin(g,x,y): strokes.append([(x,y)])
    def move(g,x,y):
        if strokes:
            a,b=strokes[-1][0]; strokes[-1].append((a+x,b+y)); area.queue_draw()
    drag.connect("drag-begin",begin); drag.connect("drag-update",move)
    clear.connect("clicked",lambda _: (strokes.clear(),area.queue_draw()))
APPS={"gallery":("Gallery",lambda b:media(b,"Gallery")),"music":("Music",lambda b:media(b,"Music")),"player":("Player",lambda b:media(b,"Player")),"paint":("Paint",paint)}
