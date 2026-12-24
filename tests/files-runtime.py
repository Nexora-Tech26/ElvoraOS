"""Run only in the image builder's isolated D-Bus session and Xvfb."""
import os
from pathlib import Path
import subprocess
import tempfile
import time
import dbus

def run(home):
    src = home/'Source'
    dest = home/'Copy'
    moved = home/'Moved'
    for folder in (src, dest, moved):
        folder.mkdir()
    original = src/'Elvora test ą.txt'
    data = b'Elvora Files regression\x00\xff'
    original.write_bytes(data)
    bus = dbus.SessionBus()
    name = 'org.gnome.Nautilus'
    if bus.name_has_owner(name):
        raise RuntimeError('Expected a private session')
    app = subprocess.Popen(['nautilus', '--new-window', str(src)], env=dict(
        os.environ, HOME=str(home), XDG_CONFIG_HOME=str(home/'.config'),
        XDG_CACHE_HOME=str(home/'.cache'), XDG_DATA_HOME=str(home/'.local/share')))

    def wait(check, operation):
        end = time.monotonic() + 12
        while time.monotonic() < end:
            if app.poll() is not None:
                raise RuntimeError(f'Nautilus exited during {operation}: {app.returncode}')
            if check():
                return
            time.sleep(.1)
        raise TimeoutError(operation)

    try:
        wait(lambda: bus.name_has_owner(name), 'startup')
        props = dbus.Interface(bus.get_object(name, '/org/freedesktop/FileManager1'),
                               'org.freedesktop.DBus.Properties')
        def opened(folder):
            return folder.as_uri() in props.Get('org.freedesktop.FileManager1', 'OpenLocations')
        wait(lambda: opened(src), 'open folder')
        def windows():
            return props.Get('org.freedesktop.FileManager1', 'OpenWindowsWithLocations')
        window = next(path for path, locations in windows().items() if src.as_uri() in locations)
        actions = dbus.Interface(bus.get_object(name, str(window)), 'org.gtk.Actions')
        options = dbus.Dictionary({}, signature='sv')
        args = dbus.Array([], signature='v')
        actions.Activate('new-tab', args, options)
        wait(lambda: len(windows().get(window, ())) == 2, 'new tab')
        actions.Activate('close-current-view', args, options)
        wait(lambda: list(windows().get(window, ())) == [src.as_uri()], 'close tab')
        ops = dbus.Interface(bus.get_object(name, '/org/gnome/Nautilus/FileOperations2'),
                             'org.gnome.Nautilus.FileOperations2')
        copied = dest/original.name
        ops.CopyURIs([original.as_uri()], dest.as_uri(), options)
        wait(lambda: copied.is_file() and copied.read_bytes() == data, 'copy')
        renamed = dest/'Renamed.txt'
        ops.RenameURI(copied.as_uri(), renamed.name, options)
        wait(lambda: renamed.is_file() and not copied.exists(), 'rename')
        ops.MoveURIs([renamed.as_uri()], moved.as_uri(), options)
        target = moved/renamed.name
        wait(lambda: target.is_file() and not renamed.exists(), 'move')
        assert target.read_bytes() == original.read_bytes() == data
        manager = dbus.Interface(bus.get_object(name, '/org/freedesktop/FileManager1'),
                                 'org.freedesktop.FileManager1')
        manager.ShowFolders([moved.as_uri()], '')
        wait(lambda: opened(moved), 'show moved folder')
        print('ELVORA_FILES_RUNTIME_OK')
    finally:
        if app.poll() is None:
            app.terminate()
            app.wait(timeout=5)

with tempfile.TemporaryDirectory() as tmp:
    run(Path(tmp))
