import ast, operator, datetime, pathlib, shutil, subprocess
import gi
gi.require_version("Gtk","4.0")
gi.require_version("Adw","1")
from gi.repository import Gtk, GLib, Gdk, Gio, Adw

def label(s):
    return Gtk.Label(label=s,wrap=True,xalign=0,selectable=True)

def clock(box):
    l=label(""); box.append(l)
    def tick():
        l.set_text(datetime.datetime.now().strftime("%H:%M:%S\n%A, %d %B %Y")); return True
    tick(); GLib.timeout_add_seconds(1,tick)

def calendar(box):
    split=Gtk.Paned(orientation=Gtk.Orientation.HORIZONTAL,vexpand=True)
    box.append(split)
    sidebar=Gtk.Box(orientation=Gtk.Orientation.VERTICAL,spacing=12,width_request=220)
    cal=Gtk.Calendar(); sidebar.append(cal); split.set_start_child(sidebar)
    main=Gtk.Box(orientation=Gtk.Orientation.VERTICAL,spacing=12,hexpand=True)
    split.set_end_child(main)
    heading=Gtk.Label(xalign=0); heading.add_css_class("title-1"); main.append(heading)
    grid=Gtk.Grid(column_homogeneous=True,row_homogeneous=True,vexpand=True,column_spacing=4,row_spacing=4); main.append(grid)
    import calendar as monthcal
    def refresh(*_):
        while grid.get_first_child(): grid.remove(grid.get_first_child())
        date=cal.get_date(); y,m=date.get_year(),date.get_month()
        heading.set_text(datetime.date(y,m,1).strftime("%B %Y"))
        for i,name in enumerate(["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]): grid.attach(Gtk.Label(label=name),i,0,1,1)
        for row,week in enumerate(monthcal.monthcalendar(y,m),1):
            for col,day in enumerate(week):
                if day:
                    b=Gtk.Button(label=str(day))
                    if day==date.get_day_of_month(): b.add_css_class("suggested-action")
                    b.connect("clicked",lambda _,d=day:cal.select_day(GLib.DateTime.new_local(y,m,d,12,0,0)))
                    grid.attach(b,col,row,1,1)
    cal.connect("day-selected",refresh); refresh()

def calculator(box):
    entry=Gtk.Entry(placeholder_text="Expression"); result=label(""); box.append(entry); box.append(result)
    ops={ast.Add:operator.add,ast.Sub:operator.sub,ast.Mult:operator.mul,ast.Div:operator.truediv,ast.Mod:operator.mod}
    def evaluate(n):
        if isinstance(n,ast.Constant) and type(n.value) in (int,float): return n.value
        if isinstance(n,ast.UnaryOp) and isinstance(n.op,(ast.USub,ast.UAdd)): return (-1 if isinstance(n.op,ast.USub) else 1)*evaluate(n.operand)
        if isinstance(n,ast.BinOp) and type(n.op) in ops: return ops[type(n.op)](evaluate(n.left),evaluate(n.right))
        raise ValueError("Unsupported expression")
    def run(*_):
        try:
            s=entry.get_text()
            if len(s)>256: raise ValueError("Expression too long")
            result.set_text(str(evaluate(ast.parse(s,mode="eval").body)))
        except Exception as e: result.set_text(str(e))
    entry.connect("activate",run)
    result.add_css_class("title-1")
    entry.add_css_class("title-2")
    grid=Gtk.Grid(column_homogeneous=True,row_homogeneous=True,vexpand=True,column_spacing=8,row_spacing=8); box.append(grid)
    keys=["AC","⌫","%","÷","7","8","9","×","4","5","6","−","1","2","3","+","0",".","(",")","="]
    def press(_,k):
        if k=="AC": entry.set_text(""); result.set_text("")
        elif k=="⌫": entry.set_text(entry.get_text()[:-1])
        elif k=="=": run()
        else: entry.set_text(entry.get_text()+{"÷":"/","×":"*","−":"-"}.get(k,k))
    for i,k in enumerate(keys):
        b=Gtk.Button(label=k); b.add_css_class("title-2")
        if k=="=": b.add_css_class("suggested-action")
        b.connect("clicked",press,k); grid.attach(b,i%4,i//4,4 if k=="=" else 1,1)

def notepad(box):
    path=Gtk.Entry(placeholder_text="File path"); box.append(path)
    view=Gtk.TextView(monospace=True); scroll=Gtk.ScrolledWindow(vexpand=True); scroll.set_child(view); box.append(scroll)
    status=label(""); box.append(status)
    def action(save):
        try:
            p=pathlib.Path(path.get_text()).expanduser()
            buf=view.get_buffer()
            if save: p.write_text(buf.get_text(*buf.get_bounds(),True),encoding="utf-8")
            else: buf.set_text(p.read_text(encoding="utf-8"))
            status.set_text("Saved" if save else "Opened")
        except Exception as e: status.set_text(str(e))
    for title,save in [("Open",False),("Save",True)]:
        b=Gtk.Button(label=title); b.connect("clicked",lambda _,s=save:action(s)); box.append(b)

def emoji(box):
    flow=Gtk.FlowBox(); box.append(flow)
    for e in ["😀","😂","🙂","😍","😎","👍","❤️","🎉","🔥","✨","🚀","💻","🐸","🌈","⭐","✅"]:
        b=Gtk.Button(label=e); b.connect("clicked",lambda _,v=e:Gdk.Display.get_default().get_clipboard().set(v)); flow.insert(b,-1)

def screenshot(box):
    status=label("Open GNOME screenshot interface"); box.append(status)
    b=Gtk.Button(label="Capture"); box.append(b)
    def capture(*_):
        try: subprocess.Popen(["gnome-screenshot","-i"])
        except OSError as e: status.set_text(str(e))
    b.connect("clicked",capture)

def backup(box):
    src=Gtk.Entry(placeholder_text="Source directory"); dst=Gtk.Entry(placeholder_text="New backup directory"); status=label("")
    for w in (src,dst,status): box.append(w)
    b=Gtk.Button(label="Create backup"); box.append(b)
    def run(*_):
        try:
            s=pathlib.Path(src.get_text()).expanduser().resolve(); d=pathlib.Path(dst.get_text()).expanduser().resolve()
            if not src.get_text() or not dst.get_text() or d==s or s in d.parents: raise ValueError("Choose a separate destination")
            shutil.copytree(s,d,symlinks=True); status.set_text("Backup created")
        except Exception as e: status.set_text(str(e))
    b.connect("clicked",run)

APPS={"clock":("Clock",clock),"calendar":("Calendar",calendar),"calculator":("Calculator",calculator),"notepad":("Notepad",notepad),"emoji":("Emoji",emoji),"screenshot":("Screenshot",screenshot),"backup":("Backup",backup)}
