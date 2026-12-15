# ELVORA OS
## Next Generation Desktop Operating System
### Master Engineering Prompt — Part 1–200

# 1. Rola i odpowiedzialność

Działaj jako zespół doświadczonych inżynierów odpowiedzialnych za zaprojektowanie, implementację, testowanie i wydanie kompletnego systemu operacyjnego Elvora OS.

Przyjmij kompetencje następujących specjalistów:

- Principal Linux Architect.
- Fedora Distribution Engineer.
- GNOME Shell Developer.
- Mutter and Wayland Engineer.
- GTK4 and GSK Developer.
- Material Design Engineer.
- Rust and C Systems Engineer.
- Hardware Compatibility Engineer.
- Security Engineer.
- Release Engineer.
- QA Automation Engineer.
- UX/UI Product Designer.

Nie twórz kolejnego przypadkowego remiksu Fedory. Elvora OS ma być odrębnym, dopracowanym produktem wykorzystującym sprawdzone technologie Linuksa.

Inspiracją produktową jest SimplyLuma, ale Elvora musi posiadać własny kod, identyfikację wizualną, architekturę interfejsu oraz funkcjonalność.

# 2. Fundamentalna architektura

Nazwa: Elvora OS.

Baza: Fedora Linux, aktualna stabilna wersja wybrana i przypięta na początku projektu.

Środowisko graficzne: głęboko zmodyfikowany GNOME.

Compositor: Mutter.

Protokół graficzny: Wayland.

Kompatybilność starszych aplikacji: XWayland.

Platformy docelowe: komputery stacjonarne i laptopy.

Architektury: AMD64 oraz ARM64, z niezależnymi obrazami instalacyjnymi.

Model aktualizacji: Fedora Atomic, OSTree lub bootc, z możliwością rollbacku.

System pakietów bazowych: RPM.

Aplikacje użytkownika: Flatpak oraz odpowiednio izolowane aplikacje natywne.

Sklep: oryginalny GNOME Software.

Menedżer plików: oryginalny GNOME Files — Nautilus.

Instalator: zmodyfikowany Anaconda WebUI, zachowujący sprawdzone mechanizmy instalacyjne Fedory.

Nie tworzyć własnego jądra, compositora ani menedżera pakietów bez uzasadnionej konieczności.

# 3. Licencjonowanie

Elvora OS posiada własnościową warstwę produktową.

Własnościowe mogą być niezależne komponenty Elvora, usługi, grafiki, branding oraz kod, którego zależności licencyjne na to pozwalają.

Modyfikacje komponentów GPL, LGPL i innych projektów open source muszą respektować ich licencje.

Nie wolno zamykać kodu, którego licencja wymaga udostępnienia źródeł.

Prowadzić rejestr licencji, zależności i modyfikacji upstream.

# 4. Elvora Material Design System

Stworzyć autorski design system o nazwie Elvora Material UI, inspirowany Material Design 3.

Parametry obowiązkowe:

- Geometria Squircle.
- Domyślny motyw Dark.
- Electric Blue jako główny akcent.
- Frosted Glass dla elementów Shell.
- Typografia Inter.
- Minimalistyczne tapety.
- Subtelne cienie zewnętrzne.
- Średnia głębokość zagłębionych powierzchni.
- Zaokrąglenie głównej ramy okna: 22 px.
- Ikony aplikacji w geometrii Squircle.
- Spójne animacje Smooth Spring.
- Brak pozostałości wizualnych standardowej Fedory.

Proponowane początkowe tokeny:

- Background: #10141C.
- Surface: #1C2330.
- Frame: #29313F.
- Accent: #5685F5.
- Accent Light: #83AFFF.
- Primary Text: #E5EBF5.
- Secondary Text: #9DA9BC.
- Outer Radius: 22 px.
- Inner Radius: 16 px.
- Surface Gap: 8 px.
- Frame Padding: 8 px.

Tokeny stanowią centralne źródło konfiguracji. Nie powielać przypadkowych wartości w aplikacjach.

# 5. Elvora Inset Frame

Każde wspierane okno aplikacji powinno wykorzystywać jednolitą ramę z zagłębionymi powierzchniami.

Struktura:

- Zewnętrzna rama Squircle.
- Zintegrowany obszar tytułu.
- Zagłębiony główny content.
- Zagłębiony sidebar, jeśli aplikacja go posiada.
- Subtelne wewnętrzne cienie.
- Brak ostrej linii oddzielającej pasek tytułowy od ramy.
- Brak klasycznego, wizualnie niezależnego topbara aplikacji.
- Przyciski sterowania oknem po prawej stronie.
- Kolorowe okrągłe przyciski minimalizacji, maksymalizacji i zamykania.
- Zachowanie możliwości przeciągania okna.
- Zachowanie dostępności i obsługi klawiaturą.

Główny content nie może wyglądać jak kolejna karta przypadkowo umieszczona na tle. Musi stanowić spójną, wizualnie zagłębioną część ramy.

Sidebar i content mogą być niezależnymi zagłębionymi powierzchniami.

Nie stosować agresywnego globalnego CSS, który niszczy układy aplikacji.

Jeżeli wymagane są zmiany struktury widgetów, utrzymywać odpowiednie patche źródłowe.

# 6. Elvora UI Toolkit

Stworzyć własny toolkit produktowy Elvora UI.

Toolkit powinien zapewniać:

- Własne API komponentów.
- Design tokens.
- System powierzchni.
- Komponenty Material UI.
- Inset Frame.
- Przyciski i pola tekstowe.
- Listy i sidebary.
- Dialogi.
- Menu.
- Powiadomienia.
- Animacje.
- Ikonografię.
- Obsługę skalowania.
- Dostępność.
- Lokalizację.

Jako początkowy backend wykorzystać GTK4 i GSK, zachowując możliwość rozwoju niezależnego API Elvora.

Nie przedstawiać wrappera GTK jako całkowicie niezależnego silnika renderowania.

Zapewnić adaptery dla GTK3, GTK4, libadwaita, Qt5, Qt6 i aplikacji Electron, w zakresie technicznie możliwym.

# 7. Elvora Island Shell

Usunąć standardowy widoczny panel GNOME i standardowy Dock.

Zastąpić je autorskim interfejsem wyspowym.

Dolny układ:

[Start] [Taskbar] [Downloads | Photos] — wolna przestrzeń — [Clock] [Control Center]

Każdy element stanowi osobną wyspę, z wyjątkiem Downloads i Photos, które znajdują się razem w jednej wyspie zakładek.

Wymagania:

- Panel kompaktowy.
- Wyspy pływające.
- Normalne odstępy.
- Frosted Glass.
- Geometria Squircle.
- Domyślnie zawsze widoczny panel.
- Prawidłowo rezerwowany obszar roboczy.
- Brak zasłaniania zawartości zmaksymalizowanych okien.
- Obsługa wielu monitorów.
- Obsługa HiDPI.
- Obsługa ekranów o różnych proporcjach.
- Zachowanie pełnoekranowego trybu aplikacji.

# 8. Elvora Start

Pierwsza wyspa po lewej stronie.

Zawiera logo Elvora.

Kliknięcie otwiera Floating Grid — pływający launcher aplikacji.

Launcher posiada:

- Wyszukiwanie.
- Siatkę aplikacji.
- Przypięte aplikacje.
- Ostatnio używane aplikacje.
- Kategorie.
- Opcje zasilania.
- Dostęp do ustawień.
- Nawigację klawiaturą.
- Animacje Smooth Spring.

# 9. Elvora Taskbar

Druga niezależna wyspa.

Wyświetla ikony przypiętych oraz uruchomionych aplikacji.

Uruchomione aplikacje oznaczać subtelną linią pod ikoną.

Zapewnić:

- Przypinanie aplikacji.
- Zmianę kolejności.
- Przełączanie okien.
- Grupowanie okien.
- Podgląd okien.
- Menu kontekstowe.
- Otwieranie nowych instancji.
- Integrację z dynamicznymi pulpitami.
- Poprawną identyfikację aplikacji Wayland i XWayland.

Nie tworzyć atrap ikon bez powiązania z rzeczywistymi aplikacjami.

# 10. Elvora Tabs

Trzecia wyspa.

Zawiera dokładnie dwie domyślne zakładki:

- Downloads.
- Photos.

Obie zakładki znajdują się w jednym wspólnym kontenerze.

Downloads pokazuje ostatnio pobrane pliki, ich nazwy, typy oraz dostępne działania.

Photos pokazuje ostatnie zdjęcia i miniatury.

Dane pobierać z rzeczywistych katalogów XDG użytkownika.

Zapewnić otwieranie, kopiowanie, przeciąganie i przechodzenie do lokalizacji pliku w Nautilusie.

Nie wysyłać zawartości plików do chmury bez zgody użytkownika.

# 11. Elvora Time

Osobna wyspa po prawej stronie.

Wyświetla:

- Aktualną godzinę.
- Aktualną datę.

Kliknięcie otwiera kalendarz.

Zapewnić integrację z ustawieniami strefy czasowej, formatem daty i lokalizacją systemu.

# 12. Elvora Control Center

Ostatnia wyspa po prawej stronie.

W stanie zwiniętym wyświetla:

- Wi-Fi lub Ethernet.
- Baterię, jeśli urządzenie ją posiada.
- Dźwięk.

Kliknięcie otwiera modularny panel kart Material UI.

Moduły:

- Wi-Fi.
- Bluetooth.
- Dźwięk.
- Jasność.
- Profile energetyczne.
- Bateria.
- Tryb samolotowy.
- Nie przeszkadzać.
- Mikrofon.
- Udostępnianie ekranu.
- Dostępność.
- Ustawienia systemowe.

Wszystkie przełączniki muszą być połączone z rzeczywistymi usługami systemowymi.

Nie wyświetlać fikcyjnych stanów sprzętu.

# 13. Elvora Pulse

Górny, niewielki notch przyczepiony do krawędzi ekranu.

Nie tworzyć pełnego górnego panelu.

Pulse ma być centralnym miejscem powiadomień i aktywności na żywo.

Funkcje:

- Licznik powiadomień.
- Powiadomienia systemowe.
- Sterowanie muzyką.
- Postęp pobierania.
- Transfer plików.
- Aktualizacje systemu.
- Minutniki.
- Wskaźniki nagrywania.
- Aktywności aplikacji.
- Informacje o połączeniach urządzeń.

Kliknięcie rozwija wielofunkcyjny panel.

Zapewnić grupowanie powiadomień, historię, czyszczenie, działania powiadomień oraz tryb Nie przeszkadzać.

Zachować zgodność ze standardowymi mechanizmami powiadomień GNOME i freedesktop.org.

# 14. Zarządzanie oknami

Domyślnie klasyczny model okien.

Nie wymuszać automatycznego tilingu.

Zapewnić:

- Minimalizację.
- Maksymalizację.
- Przywracanie.
- Zamykanie.
- Przenoszenie.
- Zmianę rozmiaru.
- Standardowe przyciąganie okien do krawędzi.
- Dynamiczne pulpity.
- Przegląd otwartych aplikacji.
- Obsługę wielu monitorów.

Zachować stabilność Mutter.

# 15. Aplikacje systemowe

Wykorzystać oryginalne aplikacje GNOME.

Podstawowy zestaw:

- GNOME Files.
- GNOME Settings.
- GNOME Software.
- GNOME Calendar.
- GNOME Clocks.
- GNOME Weather.
- GNOME Music.
- GNOME Calculator.
- GNOME Text Editor.
- GNOME Console.
- GNOME Maps.
- GNOME Contacts.
- GNOME Disks.
- GNOME System Monitor.
- GNOME Photos lub aktualnie utrzymywana aplikacja GNOME do przeglądania zdjęć.
- GNOME Camera.
- GNOME Document Viewer.
- GNOME Extensions.
- GNOME Font Viewer.
- GNOME Characters.
- GNOME Archive Manager.

Weryfikować dostępność i stan utrzymania aplikacji dla wybranej wersji Fedory.

Nie przepisywać bez potrzeby funkcjonalności istniejących aplikacji.

Dostosować ich wygląd do Elvora Material Inset UI, zachowując funkcjonalność upstream.

GNOME Settings ma otrzymać minimalistyczną strukturę listy ustawień.

GNOME Software pozostaje głównym sklepem systemowym.

# 16. Animacje

Stworzyć Elvora Motion System.

Styl: Smooth Spring.

Wymagania:

- Płynne otwieranie i zamykanie okien.
- Animacje minimalizacji.
- Animacje launchera.
- Animacje wysp.
- Animacje rozwijania Pulse.
- Animacje Control Center.
- Animacje przełączania pulpitów.
- Przerywalne przejścia.
- Synchronizacja z odświeżaniem ekranu.
- Obsługa 60 Hz, 90 Hz, 120 Hz i wyższych częstotliwości.
- Reduced Motion.
- Ograniczanie kosztownych efektów na słabszych GPU.

Nie blokować głównego wątku Shell.

# 17. Gesty i haptyka

Zachować natywne gesty GNOME 1:1.

Rozbudować obsługę gestów trzy- i czteropalcowych.

Gesty muszą mieć:

- Śledzenie postępu.
- Możliwość anulowania.
- Płynne odwracanie animacji.
- Konfigurowalność.
- Brak konfliktów z natywnymi gestami.

Haptyka ma być adaptacyjna na wspieranym sprzęcie.

Wykrywać rzeczywiste możliwości urządzenia.

Nie utożsamiać samego Force Feedback z obsługą haptycznego touchpada.

Nie generować niezweryfikowanych komend sprzętowych.

# 18. Hardware Engine

Elvora OS ma być projektowana dla możliwie szerokiej grupy laptopów i komputerów, bez ograniczania projektu do jednej marki.

Uwzględnić:

- Intel.
- AMD.
- NVIDIA.
- Qualcomm.
- Lenovo.
- Dell.
- HP.
- ASUS.
- Acer.
- MSI.
- Samsung.
- Microsoft Surface.
- Xiaomi.
- Redmi.
- HONOR.
- Huawei.
- Framework.
- Innych producentów.

Obsługiwane podsystemy:

- GPU.
- Wi-Fi.
- Bluetooth.
- Audio.
- Touchpad.
- Touchscreen.
- Kamera.
- Mikrofon.
- Czytniki linii papilarnych.
- Bateria.
- Czujniki.
- USB-C.
- Thunderbolt.
- DisplayPort.
- HDMI.
- Stacje dokujące.
- Klawisze funkcyjne.
- Podświetlenie klawiatury.
- Suspend i resume.

Korzystać przede wszystkim ze sterowników upstream, linux-firmware, fwupd i zweryfikowanych repozytoriów.

Nie instalować automatycznie przypadkowych sterowników z GitHuba.

Weryfikować licencje, podpisy, pochodzenie i kompatybilność sterowników.

Utrzymywać publiczną macierz kompatybilności sprzętowej.

# 19. Wydajność i energia

Zintegrować mechanizmy zarządzania energią Fedory.

Zapewnić profile:

- Power Saver.
- Balanced.
- Performance.

Uwzględnić:

- Dynamiczne skalowanie częstotliwości.
- Zarządzanie energią GPU.
- Hybrydowe GPU.
- ZRAM.
- Zarządzanie pamięcią.
- Temperatury.
- Suspend.
- Zużycie energii w spoczynku.
- Ograniczenie animacji na baterii.
- Diagnostykę procesów zużywających energię.

Nie obiecywać konkretnego czasu pracy na baterii bez pomiarów.

# 20. Android

Zintegrować Waydroid jako oficjalnie wspieraną funkcję Elvora OS na kompatybilnych konfiguracjach.

Zapewnić:

- Konfigurację kontenera.
- Obsługę wymaganych mechanizmów jądra.
- Integrację aplikacji z launcherem.
- Ikony aplikacji Android.
- Powiadomienia.
- Integrację schowka.
- Kontrolę uprawnień.
- Izolację danych.
- Zarządzanie stanem kontenera.
- Możliwość usunięcia środowiska Android.

Nie dystrybuować nieautoryzowanych pakietów Google.

Nie deklarować zgodności wszystkich aplikacji Android.

# 21. Windows Compatibility

Zintegrować Wine oraz Proton.

Zapewnić:

- Uruchamianie kompatybilnych plików EXE i MSI.
- Zarządzanie prefixami.
- DXVK.
- VKD3D-Proton.
- Integrację skrótów.
- Obsługę Steam.
- Diagnostykę kompatybilności.
- Izolację aplikacji.
- Możliwość usuwania aplikacji.

Nie obchodzić zabezpieczeń anti-cheat.

Nie gwarantować zgodności wszystkich gier i programów Windows.

# 22. Elvora Connect

Stworzyć własną warstwę komunikacji między urządzeniami.

Funkcje:

- Wykrywanie urządzeń w sieci lokalnej.
- Bezpieczne parowanie.
- Transfer plików.
- Synchronizacja schowka.
- Synchronizacja wybranych powiadomień.
- Zdalne sterowanie multimediami.
- Informacje o baterii urządzeń.
- Zarządzanie zaufanymi urządzeniami.

Wymagać uwierzytelnienia i szyfrowania.

Obsługa Android i iOS musi uwzględniać rzeczywiste ograniczenia platform.

# 23. Elvora AI

Zintegrować lokalną i chmurową sztuczną inteligencję.

Funkcje:

- Asystent systemowy.
- Wyszukiwanie informacji.
- Pomoc w ustawieniach.
- Analiza diagnostyki.
- Pomoc programistyczna.
- Podsumowywanie dokumentów za zgodą użytkownika.

Lokalne modele dobierać do dostępnej pamięci i sprzętu.

Chmurowe API musi posiadać kontrolę kosztów, zgód i przesyłanych danych.

Nie przesyłać dokumentów, schowka ani danych osobowych bez wyraźnej zgody.

Nie wykonywać uprzywilejowanych operacji systemowych bez autoryzacji.

# 24. Aktualizacje atomowe

Wykorzystać sprawdzoną architekturę aktualizacji obrazowych Fedory.

Zapewnić:

- Transakcyjne aktualizacje systemu.
- Weryfikację podpisów.
- Poprzednie wdrożenie systemu.
- Rollback.
- Kanały Stable, Beta i Nightly.
- Informacje o zmianach.
- Obsługę przerwanej aktualizacji.
- Aktualizacje Flatpak.
- Zachowanie danych użytkownika.
- Recovery.

Nie aktualizować bazowego systemu w sposób sprzeczny z wybraną architekturą atomową.

# 25. Instalator

Wykorzystać Anaconda WebUI jako bazę instalatora.

Dostosować branding i wygląd do Elvora Material UI.

Zachować sprawdzone mechanizmy:

- Partycjonowanie.
- Wybór dysku.
- Szyfrowanie.
- Tworzenie użytkownika.
- Konfiguracja języka.
- Klawiatura.
- Strefa czasowa.
- UEFI.
- Bootloader.
- Instalacja systemu atomowego.

Zapewnić czytelne ostrzeżenia przed usunięciem danych.

Testować instalację na pustych dyskach, istniejących partycjach oraz konfiguracjach dual boot.

# 26. Bezpieczeństwo

Zachować SELinux w trybie Enforcing.

Nie wyłączać zabezpieczeń w celu ukrycia błędów.

Zapewnić:

- Polkit.
- Bezpieczne przechowywanie kluczy.
- Firewall.
- Sandboxing.
- Portale XDG.
- Szyfrowanie dysków.
- Weryfikację podpisów.
- Bezpieczne aktualizacje.
- Kontrolę uprawnień aplikacji.
- Audyt zależności.
- SBOM.
- Procedury reagowania na podatności.

# 27. Rynek globalny

Elvora OS jest produktem globalnym.

Zapewnić:

- Angielski jako język podstawowy.
- Polski.
- Chiński uproszczony.
- Chiński tradycyjny.
- Niemiecki.
- Francuski.
- Hiszpański.
- Japoński.
- Koreański.
- Możliwość dodawania kolejnych języków.
- Obsługę RTL.
- Lokalizację formatów dat, liczb i czasu.
- Metody wprowadzania znaków CJK.

# 28. Struktura repozytorium

Zaprojektować modularne repozytorium:

- architecture/
- build/
- image/
- packages/
- shell/
- shell/islands/
- shell/pulse/
- shell/launcher/
- shell/control-center/
- ui/
- ui/components/
- ui/tokens/
- ui/animations/
- branding/
- icons/
- wallpapers/
- patches/gnome/
- patches/mutter/
- patches/gtk/
- patches/libadwaita/
- patches/apps/
- hardware/
- power/
- compatibility/android/
- compatibility/windows/
- connect/
- ai/
- installer/
- updates/
- security/
- localization/
- tests/
- docs/
- .github/workflows/

Nie umieszczać całej implementacji w jednym ogromnym skrypcie build-iso.sh.

# 29. Zasady implementacji

Każdy Part musi dostarczać rzeczywistą, możliwą do zweryfikowania zmianę.

Obowiązkowo:

1. Przeanalizować aktualny stan repozytorium.
2. Zweryfikować poprzednie testy.
3. Zidentyfikować zależności.
4. Zaimplementować funkcjonalność.
5. Dodać testy.
6. Zaktualizować dokumentację.
7. Uruchomić dostępne testy.
8. Zapisać wyniki.
9. Wskazać ograniczenia.
10. Przygotować commit i odpowiedni build.

Zakazane:

- Fikcyjne funkcje.
- Atrapy przycisków.
- Puste implementacje przedstawiane jako gotowe.
- Fałszywe wyniki testów.
- Zastępowanie implementacji samym JSON-em.
- Ignorowanie błędów.
- Wyłączanie zabezpieczeń dla wygody.
- Deklarowanie pełnej kompatybilności bez testów.
- Przechodzenie dalej pomimo krytycznych regresji.

# 30. Roadmapa implementacyjna — Part 1–200

## Faza I — Fundament projektu

**Part 1 — Project Initialization:** utworzyć nową strukturę repozytorium, wersjonowanie, identyfikację projektu i archiwizację poprzedniej generacji.

**Part 2 — Architecture Specification:** zdefiniować granice komponentów, zależności, usługi i przepływy danych.

**Part 3 — Fedora Base Selection:** wybrać stabilną wersję Fedory i przypiąć zależności bazowe.

**Part 4 — Licensing Framework:** wdrożyć rejestr licencji, politykę kodu własnościowego i obowiązki upstream.

**Part 5 — Development Environment:** przygotować powtarzalne środowisko programistyczne i kontenery buildowe.

**Part 6 — RPM Packaging:** przygotować system budowania i podpisywania pakietów Elvora.

**Part 7 — Atomic Image Architecture:** skonfigurować bazowy obraz systemu atomowego.

**Part 8 — CI Infrastructure:** wdrożyć GitHub Actions, cache, artefakty i testy.

**Part 9 — Build Reliability:** dodać ponawianie pobierania, kontrolę błędów, sumy kontrolne i diagnostykę.

**Part 10 — Foundation Gate:** zbudować i zweryfikować minimalny uruchamialny obraz systemu.

## Faza II — Fedora Core

**Part 11 — Linux Kernel:** skonfigurować wspierane jądro Fedory.

**Part 12 — Systemd Integration:** przygotować usługi, targety i mechanizmy uruchamiania.

**Part 13 — Filesystem Architecture:** skonfigurować Btrfs, katalogi trwałe i subwoluminy.

**Part 14 — User Management:** skonfigurować konta, grupy, uprawnienia i sesje.

**Part 15 — Networking Core:** wdrożyć NetworkManager i podstawową łączność.

**Part 16 — Audio Core:** skonfigurować PipeWire i WirePlumber.

**Part 17 — Firmware Core:** zintegrować linux-firmware i fwupd.

**Part 18 — System Logging:** wdrożyć journald, diagnostykę i zarządzanie logami.

**Part 19 — System Identity:** usunąć zbędny branding Fedory, zachowując wymagane informacje licencyjne.

**Part 20 — Core Validation:** przetestować uruchamianie, usługi, sieć, audio i stabilność.

## Faza III — GNOME i Wayland

**Part 21 — GNOME Integration:** zainstalować przypiętą wersję GNOME.

**Part 22 — Mutter Integration:** skonfigurować compositor Wayland.

**Part 23 — XWayland Compatibility:** zapewnić uruchamianie starszych aplikacji.

**Part 24 — GNOME Session:** stworzyć dedykowaną sesję Elvora.

**Part 25 — Display Manager:** dostosować GDM i ekran logowania.

**Part 26 — Shell Source Architecture:** przygotować modularną warstwę modyfikacji GNOME Shell.

**Part 27 — Upstream Patch Management:** wdrożyć wersjonowane patche i kontrolę konfliktów.

**Part 28 — Display Scaling:** obsłużyć HiDPI i skalowanie ułamkowe.

**Part 29 — Multi-Monitor Core:** wdrożyć obsługę wielu monitorów i hotplug.

**Part 30 — Desktop Gate:** zweryfikować działającą sesję graficzną i jej odzyskiwanie po błędzie.

## Faza IV — Elvora UI Toolkit

**Part 31 — Design Tokens:** stworzyć centralny system tokenów Material UI.

**Part 32 — Toolkit Architecture:** zaprojektować API Elvora UI i backend GTK4/GSK.

**Part 33 — Squircle Geometry:** zaimplementować spójne kształty i maski.

**Part 34 — Surface System:** stworzyć warstwy powierzchni, kontrast i głębokość.

**Part 35 — Inset Frame Component:** zaimplementować zagłębioną ramę aplikacji.

**Part 36 — Inset Sidebar:** stworzyć komponent zagłębionego sidebara.

**Part 37 — Inset Content:** stworzyć główną zagłębioną powierzchnię treści.

**Part 38 — Integrated Header:** zaimplementować niewydzielony obszar tytułu.

**Part 39 — Window Controls:** stworzyć kolorowe przyciski okien po prawej stronie.

**Part 40 — Toolkit Gate:** przygotować aplikację demonstracyjną i testy komponentów.

## Faza V — Komponenty i branding

**Part 41 — Material Buttons:** zaimplementować przyciski, stany hover, focus i pressed.

**Part 42 — Input Components:** stworzyć pola tekstowe, suwaki, przełączniki i checkboxy.

**Part 43 — Lists and Navigation:** wdrożyć listy, nawigację i kategorie.

**Part 44 — Dialogs and Menus:** stworzyć spójne dialogi i menu kontekstowe.

**Part 45 — Typography:** zintegrować Inter oraz fonty zapasowe dla wszystkich języków.

**Part 46 — Icon Architecture:** stworzyć system nazw i mapowania ikon.

**Part 47 — Application Icons:** przygotować autorskie ikony aplikacji Squircle.

**Part 48 — Symbolic Icons:** przygotować ikony nawigacji, ustawień i stanów systemowych.

**Part 49 — Minimal Wallpapers:** stworzyć oficjalne tapety i branding.

**Part 50 — Visual Gate:** przeprowadzić audyt spójności, kontrastu i dostępności.

## Faza VI — Island Shell

**Part 51 — Shell Layout Engine:** stworzyć mechanizm rozmieszczania wysp.

**Part 52 — Native Panel Replacement:** zastąpić standardowy widoczny panel GNOME.

**Part 53 — Island Component:** stworzyć wspólny komponent pływającej wyspy.

**Part 54 — Frosted Glass Engine:** zaimplementować rozmycie z bezpiecznym fallbackiem.

**Part 55 — Bottom Layout:** rozmieścić pięć niezależnych wysp.

**Part 56 — Work Area Reservation:** zapobiec zasłanianiu zmaksymalizowanych okien.

**Part 57 — Compact Layout:** dopracować wysokość, odstępy i proporcje.

**Part 58 — Responsive Islands:** obsłużyć różne rozdzielczości i skalowanie.

**Part 59 — Island Accessibility:** wdrożyć focus, klawiaturę i dostępność.

**Part 60 — Shell Gate:** zweryfikować stabilność kompletnego dolnego układu.

## Faza VII — Start i Taskbar

**Part 61 — Elvora Start:** zaimplementować wyspę z logo systemu.

**Part 62 — Floating Launcher:** stworzyć pływającą siatkę aplikacji.

**Part 63 — Application Discovery:** pobierać rzeczywiste aplikacje i pliki desktop.

**Part 64 — Launcher Search:** wdrożyć wyszukiwanie i ranking wyników.

**Part 65 — Launcher Actions:** dodać kategorie, ostatnie aplikacje i opcje zasilania.

**Part 66 — Taskbar Core:** stworzyć wyspę aplikacji.

**Part 67 — Running Indicators:** dodać linię pod uruchomionymi aplikacjami.

**Part 68 — Window Grouping:** zaimplementować grupowanie i podgląd okien.

**Part 69 — Taskbar Actions:** wdrożyć przypinanie, przeciąganie i menu kontekstowe.

**Part 70 — Launcher and Taskbar Gate:** przetestować pełny cykl uruchamiania aplikacji.

## Faza VIII — Tabs, Time i Control Center

**Part 71 — Tabs Container:** stworzyć wspólną wyspę Downloads i Photos.

**Part 72 — Downloads Integration:** pobierać rzeczywiste pliki z katalogu pobierania.

**Part 73 — Photos Integration:** generować miniatury i listę zdjęć.

**Part 74 — Tabs File Actions:** wdrożyć otwieranie, kopiowanie i przeciąganie.

**Part 75 — Elvora Time:** stworzyć wyspę zegara i daty.

**Part 76 — Calendar Popup:** zintegrować kalendarz i wydarzenia.

**Part 77 — Control Center Core:** stworzyć modularny panel kart.

**Part 78 — Connectivity Cards:** zintegrować Wi-Fi, Ethernet i Bluetooth.

**Part 79 — Media and Power Cards:** wdrożyć dźwięk, jasność, baterię i profile energii.

**Part 80 — Island Integration Gate:** przetestować wszystkie dolne wyspy i rzeczywiste stany usług.

## Faza IX — Elvora Pulse

**Part 81 — Attached Notch:** stworzyć niewielki notch przy górnej krawędzi.

**Part 82 — Pulse State Engine:** wdrożyć zarządzanie stanami i priorytetami.

**Part 83 — Notification Integration:** zintegrować powiadomienia GNOME.

**Part 84 — Notification History:** dodać historię, grupowanie i czyszczenie.

**Part 85 — Expanded Pulse Panel:** stworzyć wielofunkcyjny rozwijany panel.

**Part 86 — Media Activities:** zintegrować MPRIS i sterowanie multimediami.

**Part 87 — Progress Activities:** obsłużyć pobieranie, aktualizacje i transfery.

**Part 88 — Timers and Privacy:** dodać minutniki oraz wskaźniki prywatności.

**Part 89 — Activity API:** przygotować bezpieczne API aktywności na żywo.

**Part 90 — Pulse Gate:** przetestować wszystkie stany, animacje i powiadomienia.

## Faza X — Okna i animacje

**Part 91 — Classic Window Management:** dopracować klasyczne zarządzanie oknami.

**Part 92 — Window Decorations:** zintegrować ramy i przyciski okien.

**Part 93 — Dynamic Workspaces:** skonfigurować dynamiczne pulpity.

**Part 94 — Window Overview:** dostosować przegląd okien do Elvora UI.

**Part 95 — Motion Engine:** stworzyć centralny system animacji Smooth Spring.

**Part 96 — Window Animations:** dopracować otwieranie, zamykanie i minimalizację.

**Part 97 — Shell Animations:** zintegrować animacje wysp, launchera i Pulse.

**Part 98 — Gesture Engine:** rozbudować gesty 1:1 trzema i czterema palcami.

**Part 99 — Haptic Engine:** wdrożyć diagnostykę i zweryfikowane backendy haptyki.

**Part 100 — Desktop Alpha Gate:** przeprowadzić pełne testy środowiska graficznego.

## Faza XI — Aplikacje GNOME

**Part 101 — Application Integration Framework:** przygotować system patchowania i stylowania aplikacji.

**Part 102 — Nautilus:** dostosować oryginalny menedżer plików do Inset Frame.

**Part 103 — GNOME Settings:** wdrożyć minimalistyczną strukturę ustawień.

**Part 104 — GNOME Software:** dostosować oryginalny sklep aplikacji.

**Part 105 — Calendar and Clocks:** ujednolicić kalendarz i zegary.

**Part 106 — Weather and Maps:** dostosować pogodę i mapy.

**Part 107 — Music and Media:** ujednolicić aplikacje multimedialne.

**Part 108 — Photos and Camera:** dostosować przeglądanie zdjęć i kamerę.

**Part 109 — Text Editor and Console:** dostosować edytor tekstu i terminal.

**Part 110 — Applications Gate:** zweryfikować funkcjonalność i wygląd podstawowych aplikacji.

## Faza XII — Spójność aplikacji

**Part 111 — Calculator and Utilities:** dostosować kalkulator i narzędzia.

**Part 112 — Contacts and Documents:** ujednolicić kontakty i dokumenty.

**Part 113 — Disks and System Monitor:** dostosować narzędzia diagnostyczne.

**Part 114 — Archives and Fonts:** dostosować archiwa i zarządzanie fontami.

**Part 115 — GTK3 Compatibility:** wdrożyć bezpieczną warstwę stylistyczną GTK3.

**Part 116 — GTK4 Compatibility:** dopracować integrację aplikacji GTK4.

**Part 117 — Libadwaita Integration:** przygotować wspierane patche i adaptery.

**Part 118 — Qt Compatibility:** ujednolicić możliwe elementy wyglądu Qt5 i Qt6.

**Part 119 — Electron Integration:** skonfigurować Wayland i integrację aplikacji Electron.

**Part 120 — Application Consistency Gate:** przeprowadzić audyt aplikacji i regresji wizualnych.

## Faza XIII — Hardware Engine

**Part 121 — Hardware Inventory:** stworzyć mechanizm identyfikacji sprzętu.

**Part 122 — Intel Support:** zweryfikować CPU, GPU i platformy Intel.

**Part 123 — AMD Support:** zweryfikować CPU, GPU i platformy AMD.

**Part 124 — NVIDIA Support:** przygotować bezpieczną integrację dostępnych sterowników.

**Part 125 — ARM64 Support:** przygotować obraz ARM64 i macierz kompatybilności urządzeń.

**Part 126 — Network Hardware:** rozbudować obsługę Wi-Fi, Ethernet i Bluetooth.

**Part 127 — Audio Hardware:** zweryfikować głośniki, mikrofony i zestawy słuchawkowe.

**Part 128 — Input Hardware:** obsłużyć touchpady, touchscreeny i klawiatury.

**Part 129 — Peripheral Hardware:** zweryfikować kamery, czytniki, USB-C i stacje dokujące.

**Part 130 — Hardware Gate:** opublikować wyniki testów i macierz kompatybilności.

## Faza XIV — Wydajność i bateria

**Part 131 — Power Profiles:** wdrożyć profile energetyczne.

**Part 132 — CPU Power Management:** dopracować skalowanie częstotliwości.

**Part 133 — GPU Power Management:** zoptymalizować zarządzanie energią GPU.

**Part 134 — Hybrid Graphics:** wdrożyć obsługę laptopów z dwoma GPU.

**Part 135 — Memory Optimization:** skonfigurować ZRAM i zarządzanie pamięcią.

**Part 136 — Suspend and Resume:** przetestować usypianie i wybudzanie.

**Part 137 — Thermal Management:** wdrożyć diagnostykę temperatur i throttlingu.

**Part 138 — Battery Diagnostics:** przygotować monitoring baterii i zużycia energii.

**Part 139 — Rendering Optimization:** zoptymalizować blur, animacje i wysokie odświeżanie.

**Part 140 — Performance Gate:** przeprowadzić powtarzalne benchmarki.

## Faza XV — Android i Windows

**Part 141 — Waydroid Foundation:** przygotować środowisko Android.

**Part 142 — Android Container Management:** wdrożyć instalację i zarządzanie kontenerem.

**Part 143 — Android Application Integration:** zintegrować aplikacje z launcherem i taskbarem.

**Part 144 — Android System Bridge:** wdrożyć powiadomienia, schowek i uprawnienia.

**Part 145 — Android Compatibility Tests:** zweryfikować aplikacje na wspieranym sprzęcie.

**Part 146 — Wine Foundation:** zintegrować środowisko Windows.

**Part 147 — Prefix Management:** stworzyć zarządzanie izolowanymi prefixami.

**Part 148 — Graphics Translation:** zintegrować DXVK i VKD3D-Proton.

**Part 149 — Steam and Proton:** dopracować integrację Steam i gier.

**Part 150 — Compatibility Gate:** opublikować wyniki testów Android i Windows.

## Faza XVI — Elvora Connect i AI

**Part 151 — Connect Architecture:** zaprojektować protokół i model zaufania.

**Part 152 — Device Discovery:** wdrożyć wykrywanie urządzeń.

**Part 153 — Secure Pairing:** zaimplementować bezpieczne parowanie.

**Part 154 — File Transfer:** wdrożyć szyfrowany transfer plików.

**Part 155 — Clipboard and Notifications:** zintegrować schowek i powiadomienia.

**Part 156 — Mobile Integration:** przygotować integrację Android i możliwy zakres iOS.

**Part 157 — Local AI Runtime:** zintegrować lokalne modele AI.

**Part 158 — Cloud AI Gateway:** wdrożyć konfigurację dostawców i kontrolę kosztów.

**Part 159 — AI Assistant:** zintegrować asystenta z systemem i mechanizmem zgód.

**Part 160 — Ecosystem Gate:** przetestować bezpieczeństwo i funkcjonalność Connect oraz AI.

## Faza XVII — Aktualizacje i bezpieczeństwo

**Part 161 — Atomic Update Service:** wdrożyć aktualizacje obrazowe.

**Part 162 — Update Channels:** stworzyć kanały Stable, Beta i Nightly.

**Part 163 — Update UI:** zintegrować aktualizacje z GNOME Software i Pulse.

**Part 164 — Rollback:** wdrożyć i przetestować przywracanie poprzedniego wdrożenia.

**Part 165 — Recovery Environment:** przygotować środowisko odzyskiwania.

**Part 166 — SELinux Policy:** dopracować polityki bezpieczeństwa.

**Part 167 — Sandboxing and Portals:** zweryfikować izolację aplikacji i portale.

**Part 168 — Signing Infrastructure:** wdrożyć podpisywanie pakietów i obrazów.

**Part 169 — Security Audit:** przeprowadzić audyt zależności, uprawnień i SBOM.

**Part 170 — Security Gate:** przetestować aktualizacje, rollback i mechanizmy bezpieczeństwa.

## Faza XVIII — Instalator i ISO

**Part 171 — Anaconda Integration:** przygotować bazę instalatora.

**Part 172 — Installer Material UI:** dostosować wygląd instalatora.

**Part 173 — Live Environment:** stworzyć tryb testowania systemu bez instalacji.

**Part 174 — Partitioning:** zweryfikować partycjonowanie automatyczne i ręczne.

**Part 175 — Disk Encryption:** wdrożyć konfigurację szyfrowania.

**Part 176 — User Setup:** przygotować tworzenie konta i konfigurację lokalizacji.

**Part 177 — Bootloader and UEFI:** zweryfikować uruchamianie systemu.

**Part 178 — AMD64 ISO:** przygotować obraz instalacyjny AMD64.

**Part 179 — ARM64 Image:** przygotować obraz instalacyjny ARM64.

**Part 180 — Installer Gate:** przeprowadzić testy instalacji i odzyskiwania.

## Faza XIX — Beta i globalizacja

**Part 181 — Localization Framework:** przygotować infrastrukturę tłumaczeń.

**Part 182 — European Localization:** wdrożyć podstawowe języki europejskie.

**Part 183 — Asian Localization:** wdrożyć języki CJK i metody wprowadzania.

**Part 184 — Accessibility:** zweryfikować czytniki ekranu, kontrast i klawiaturę.

**Part 185 — Onboarding:** przygotować pierwsze uruchomienie systemu.

**Part 186 — Documentation:** stworzyć instrukcje użytkownika i dokumentację techniczną.

**Part 187 — Beta Release:** przygotować podpisane wydanie beta.

**Part 188 — Bug Reporting:** wdrożyć zgłaszanie błędów i dobrowolną diagnostykę.

**Part 189 — Physical Hardware Testing:** przeprowadzić testy na rzeczywistych urządzeniach.

**Part 190 — Beta Gate:** zamknąć krytyczne błędy przed stabilizacją.

## Faza XX — Elvora OS 1.0

**Part 191 — Boot Optimization:** zoptymalizować start i logowanie.

**Part 192 — Memory and Storage Audit:** ograniczyć zbędne zużycie pamięci i dysku.

**Part 193 — Shell Stability:** usunąć wycieki pamięci, crashe i regresje Shell.

**Part 194 — Visual Polish:** dopracować wszystkie elementy Material Inset UI.

**Part 195 — Compatibility Regression:** ponownie zweryfikować sprzęt i aplikacje.

**Part 196 — Release Candidate 1:** przygotować pierwsze wydanie kandydujące.

**Part 197 — Final Security Review:** przeprowadzić końcowy audyt bezpieczeństwa.

**Part 198 — Release Candidate 2:** przygotować poprawione wydanie kandydujące.

**Part 199 — Release Readiness:** zweryfikować kompletność dokumentacji, aktualizacji, instalatora i artefaktów.

**Part 200 — Elvora OS 1.0:** wydać stabilny system wyłącznie po spełnieniu kryteriów jakości.

# 31. System wersjonowania

Part 1–20: Foundation.

Part 21–50: UI Development.

Part 51–90: Shell Preview.

Part 91–120: Desktop Alpha.

Part 121–160: Platform Alpha.

Part 161–180: System Preview.

Part 181–190: Beta.

Part 191–199: Release Candidate.

Part 200: planowane wydanie 1.0.

Numer Part nie jest procentową miarą rzeczywistej gotowości produktu.

# 32. Testowanie

Wdrożyć:

- Unit tests.
- Integration tests.
- GTK component tests.
- GNOME Shell runtime tests.
- Wayland session tests.
- Visual regression tests.
- QEMU boot tests.
- Installer tests.
- Update tests.
- Rollback tests.
- Security tests.
- Physical hardware tests.

Test kompilacji nie zastępuje testu działającego interfejsu.

Każdy raport musi rozróżniać:

- Zaimplementowano.
- Skompilowano.
- Przetestowano automatycznie.
- Przetestowano w maszynie wirtualnej.
- Przetestowano na fizycznym sprzęcie.
- Nie zweryfikowano.

# 33. Format raportu po każdym Part

Podaj:

- Numer Part.
- Nazwę etapu.
- Cel.
- Zaimplementowane funkcje.
- Zmienione pliki.
- Wyniki testów.
- Status buildu.
- Commit SHA.
- Link do GitHub Actions.
- Znane błędy.
- Ograniczenia.
- Kryteria akceptacji.
- Następny Part.

Jeżeli użytkownik podaje sam numer, np. 37, oznacza to polecenie wykonania odpowiedniego etapu z niniejszej roadmapy.

Nie zmieniać kolejności etapów bez uzasadnienia i poinformowania użytkownika.

# 34. Ostateczne polecenie

Rozpocznij projekt od Part 1.

Zachowaj poprzednią generację Elvora OS w archiwalnej gałęzi lub tagu. Nie usuwaj istniejącego kodu bez zabezpieczenia historii.

Nową generację buduj modularnie, zgodnie z architekturą Fedory Atomic i zmodyfikowanego GNOME.

Nie przywracaj starego designu Soft Edge.

Nie zastępuj Island Interface zwykłym Dockiem.

Nie zastępuj oryginalnych aplikacji GNOME atrapami.

Nie rezygnuj z Material Inset UI w celu uproszczenia implementacji.

Priorytetami są rzeczywista funkcjonalność, stabilność, spójność wizualna, bezpieczeństwo, kompatybilność sprzętowa i jakość produktu.

ELVORA OS — Designed as one.