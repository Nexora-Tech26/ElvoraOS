"""Allowlisted application catalog; no arbitrary commands or package names."""
APPS = {
    "vscode": ("Visual Studio Code", "Code editor · Flathub", "flatpak", "com.visualstudio.code"),
    "blender": ("Blender", "3D creation", "apt", "blender"),
    "vlc": ("VLC", "Media player", "apt", "vlc"),
    "kdenlive": ("Kdenlive", "Video editor · alternative to CapCut", "apt", "kdenlive"),
    "gimp": ("GIMP", "Image editing", "apt", "gimp"),
    "inkscape": ("Inkscape", "Vector illustrations", "apt", "inkscape"),
    "audacity": ("Audacity", "Audio editing", "apt", "audacity"),
    "krita": ("Krita", "Digital painting", "apt", "krita"),
    "obs": ("OBS Studio", "Recording and streaming", "apt", "obs-studio"),
    "filezilla": ("FileZilla", "File transfers", "apt", "filezilla"),
    "transmission": ("Transmission", "Download client", "apt", "transmission-gtk"),
    "keepassxc": ("KeePassXC", "Password manager", "apt", "keepassxc"),
    "shotcut": ("Shotcut", "Video editing", "apt", "shotcut"),
    "handbrake": ("HandBrake", "Video conversion", "apt", "handbrake"),
    "geany": ("Geany", "Lightweight IDE", "apt", "geany"),
}
def validate(value):
    if not isinstance(value,list) or len(value)>len(APPS) or any(type(x) is not str or x not in APPS for x in value) or len(set(value))!=len(value):
        raise ValueError("Invalid app selection")
    return value
