#include <QApplication>
#include <QFont>
#include <QFontInfo>
#include <QDir>
#include <QFile>
#include <QFileSystemWatcher>
#include <QJsonDocument>
#include <QJsonObject>
#include <QPainter>
#include <QProxyStyle>
#include <QStyleOption>
#include <QStylePlugin>
#include <QRegularExpression>

class ElvoraStyle final : public QProxyStyle {
    QFileSystemWatcher watcher;
    QString folder;
    QPalette theme;

    bool readPalette(const QString &path) {
        QFile file(path);
        if (!file.open(QIODevice::ReadOnly) || file.size() > 65536) return false;
        const auto colors = QJsonDocument::fromJson(file.readAll()).object()["active"].toObject();
        const QRegularExpression hex("^#[a-fA-F0-9]{6}$");
        auto next = baseStyle()->standardPalette();
        const auto bind = [&](QPalette::ColorRole role, const char *name) {
            const QString value = colors.value(QLatin1String(name)).toString();
            if (!hex.match(value).hasMatch()) return false;
            next.setColor(role, QColor(value));
            return true;
        };
        using P = QPalette;
        if (!bind(P::Window,"background") || !bind(P::WindowText,"text") ||
            !bind(P::Base,"surface") || !bind(P::AlternateBase,"frame") ||
            !bind(P::Button,"surface") || !bind(P::ButtonText,"text") ||
            !bind(P::ToolTipBase,"frame") || !bind(P::ToolTipText,"text") ||
            !bind(P::Text,"text") || !bind(P::PlaceholderText,"muted") ||
            !bind(P::Highlight,"primary") || !bind(P::HighlightedText,"onPrimary") ||
            !bind(P::Link,"primary") || !bind(P::LinkVisited,"secondary") ||
            !bind(P::Mid,"outline")) return false;
        for (auto role : {P::Text, P::WindowText, P::ButtonText})
            next.setColor(P::Disabled, role, next.color(P::PlaceholderText));
        theme = next;
        return true;
    }

public:
    ElvoraStyle() : QProxyStyle(QStringLiteral("Fusion")) {
        QString state = qEnvironmentVariable("XDG_STATE_HOME");
        if (!QDir::isAbsolutePath(state)) state = QDir::homePath() + "/.local/state";
        folder = state + "/elvora/material-expressive";
        theme = baseStyle()->standardPalette();
        if (!readPalette(folder + "/palette.json"))
            readPalette("/usr/share/elvora/material-expressive/qt-default.json");
        // Watch the directory because the publisher atomically replaces palette.json.
        if (QDir().mkpath(folder)) watcher.addPath(folder);
        connect(&watcher, &QFileSystemWatcher::directoryChanged, this, [this] {
            const auto previous = theme;
            if (readPalette(folder + "/palette.json") && previous != theme &&
                qApp && qApp->style() == this) QApplication::setPalette(theme);
        });
    }
    QPalette standardPalette() const override { return theme; }
    void polish(QApplication *app) override {
        QProxyStyle::polish(app);
        auto font = app->font();
        font.setFamily(QStringLiteral("Elvora Pixel"));
        if (QFontInfo(font).family() == font.family()) QApplication::setFont(font);
    }
    void polish(QPalette &p) override { p = theme; }
    void drawPrimitive(PrimitiveElement element, const QStyleOption *opt, QPainter *p,
                       const QWidget *widget = nullptr) const override {
        if (element != PE_PanelButtonCommand || !opt) {
            QProxyStyle::drawPrimitive(element, opt, p, widget);
            return;
        }
        const auto &pal = opt->palette;
        const bool pressed = opt->state & (State_On | State_Sunken);
        const bool hover = opt->state & State_MouseOver;
        QColor fill = pal.color(QPalette::Button);
        if (pressed || hover) {
            QColor tint = pal.color(QPalette::Highlight);
            tint.setAlpha(pressed ? 65 : 32);
            fill = fill.toRgb();
            const auto channel = [&](int a, int b) { return a + (b-a)*tint.alpha()/255; };
            fill = QColor(channel(fill.red(), tint.red()), channel(fill.green(), tint.green()),
                          channel(fill.blue(), tint.blue()));
        }
        const QRectF box = QRectF(opt->rect).adjusted(1,1,-1,-1);
        p->save();
        p->setRenderHint(QPainter::Antialiasing);
        p->setPen(QPen(pal.color(opt->state & State_HasFocus ? QPalette::Highlight : QPalette::Mid),
                       opt->state & State_HasFocus ? 2 : 1));
        p->setBrush(fill);
        const qreal radius = pressed ? 8 : qMin<qreal>(18, box.height()/2);
        p->drawRoundedRect(box, radius, radius);
        p->restore();
    }
};

class ElvoraPlugin final : public QStylePlugin {
    Q_OBJECT
    Q_PLUGIN_METADATA(IID "org.qt-project.Qt.QStyleFactoryInterface" FILE "elvora.json")
public:
    QStyle *create(const QString &key) override {
        return key.compare("Elvora", Qt::CaseInsensitive) == 0 ? new ElvoraStyle : nullptr;
    }
};
#include "style.moc"
