import gi, pathlib, json, subprocess
gi.require_version("Adw","1")
from gi.repository import Adw, Gtk, Gio
def group(box,title):
    g=Adw.PreferencesGroup(title=title); box.append(g); return g
def action(g,title,subtitle,fn):
    r=Adw.ActionRow(title=title,subtitle=subtitle); b=Gtk.Button(label="Open",valign=Gtk.Align.CENTER); b.connect("clicked",lambda _:fn()); r.add_suffix(b); g.add(r)
def uri(u): Gio.AppInfo.launch_default_for_uri(u,None)
def store(box):
    g=group(box,"Discover applications")
    action(g,"Flathub","Browse available applications",lambda:uri("https://flathub.org"))
def mail(box):
    g=group(box,"Compose")
    action(g,"New message","Open configured mail client",lambda:uri("mailto:"))
def browser(box):
    g=group(box,"Web"); r=Adw.EntryRow(title="HTTPS address"); g.add(r)
    action(g,"Visit","Open in default browser",lambda:uri(r.get_text() if r.get_text().startswith("https://") else "https://"+r.get_text()))
def maps(box):
    g=group(box,"Maps"); action(g,"OpenStreetMap","Online map",lambda:uri("https://www.openstreetmap.org"))
def records(box,key,title):
    g=group(box,title); p=pathlib.Path.home()/".local/share/elvora"/(key+".json")
    r=Adw.EntryRow(title="New entry"); g.add(r)
    rows=Adw.PreferencesGroup(title="Saved entries"); box.append(rows)
    def load():
        return json.loads(p.read_text()) if p.exists() else []
    def add_row(s):
        row=Adw.ActionRow(title=s); rows.add(row)
    for s in load(): add_row(s)
    def save():
        s=r.get_text().strip()
        if not s:return
        p.parent.mkdir(parents=True,exist_ok=True)
        data=load()+[s]; tmp=p.with_suffix(".tmp"); tmp.write_text(json.dumps(data)); tmp.replace(p); add_row(s); r.set_text("")
    action(g,"Save entry","Stored locally",save)
def updater(box):
    g=group(box,"Updates"); action(g,"Package updates","Open system update manager",lambda:subprocess.Popen(["update-manager"]))
APPS={"store":("Store",store),"mail":("Mail",mail),"browser":("Browser",browser),"maps":("Maps",maps),"contacts":("Contacts",lambda b:records(b,"contacts","Contacts")),"tasks":("Tasks",lambda b:records(b,"tasks","Tasks")),"updater":("Updater",updater)}
