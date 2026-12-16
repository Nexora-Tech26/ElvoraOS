import ast, operator, datetime, pathlib, shutil, subprocess
import gi
gi.require_version("Gtk","4.0")
from gi.repository import Gtk, GLib, Gdk, Gio

def label(s):
    return Gtk.Label(label=s,wrap=True,xalign=0,selectable=True)

def clock(box):
    l=label(""); box.append(l)
    def tick():
        l.set_text(datetime.datetime.now().strftime("%H:%M:%S\n%A, %d %B %Y")); return True
    tick(); GLib.timeout_add_seconds(1,tick)

def calendar(box):
    box.append(Gtk.Calendar())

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
    entry.connect("activate",run); b=Gtk.Button(label="Calculate"); b.connect("clicked",run); box.append(b)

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
