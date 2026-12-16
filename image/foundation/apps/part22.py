import os, platform, pathlib, subprocess
import gi
gi.require_version("Gtk","4.0")
from gi.repository import Gtk, Gio, GLib

def label(text):
    w=Gtk.Label(label=text, xalign=0, wrap=True, selectable=True)
    return w

def scroll(widget):
    s=Gtk.ScrolledWindow(vexpand=True, hexpand=True); s.set_child(widget); return s

def explorer(box):
    path=Gtk.Entry(text=str(pathlib.Path.home())); box.append(path)
    rows=Gtk.ListBox(); box.append(scroll(rows))
    def refresh(*args):
        while rows.get_first_child(): rows.remove(rows.get_first_child())
        try:
            p=pathlib.Path(path.get_text()).expanduser()
            for item in sorted(p.iterdir(),key=lambda x:(not x.is_dir(),x.name.lower())):
                b=Gtk.Button(label=item.name)
                def open_item(_,i=item):
                    if i.is_dir(): path.set_text(str(i)); refresh()
                    else: Gio.AppInfo.launch_default_for_uri(i.as_uri(),None)
                b.connect("clicked",open_item); rows.append(b)
        except OSError as e: rows.append(label(str(e)))
    path.connect("activate",refresh); refresh()

def about(box):
    box.append(label("Elvora OS\n"+platform.platform()+"\nCPU: "+platform.machine()+"\nLogical CPUs: "+str(os.cpu_count())))
    box.append(label(pathlib.Path("/proc/meminfo").read_text().splitlines()[0]))

def monitor(box):
    out=label(""); box.append(out)
    def refresh():
        out.set_text("Load: "+str(os.getloadavg())+"\n"+pathlib.Path("/proc/meminfo").read_text().splitlines()[0]+"\n"+subprocess.check_output(["ps","-eo","pid,comm,%cpu,%mem","--sort=-%cpu"],text=True).splitlines()[0]+"\n"+"\n".join(subprocess.check_output(["ps","-eo","pid,comm,%cpu,%mem","--sort=-%cpu"],text=True).splitlines()[1:16])); return True
    refresh(); GLib.timeout_add_seconds(3,refresh)

def disks(box):
    box.append(scroll(label(subprocess.check_output(["lsblk","-o","NAME,SIZE,FSTYPE,MOUNTPOINTS"],text=True))))

APPS={"explorer":("Explorer",explorer),"about":("About PC",about),"monitor":("System Monitor",monitor),"disks":("Disks",disks)}
