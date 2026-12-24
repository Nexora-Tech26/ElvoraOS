#include <QApplication>
#include <QPushButton>
#include <QStyle>
#include <QPixmap>
#include <QTimer>
#include <QSaveFile>
#include <QFile>
int main(int argc, char **argv) {
    QApplication app(argc, argv);
    QPushButton button("Elvora");
    if (app.style()->objectName().toLower() != "elvora" ||
        app.palette().color(QPalette::Highlight) != QColor(argv[1]) ||
        button.grab().isNull()) return 1;
    QFile source(argv[2]);
    QSaveFile target(argv[3]);
    if (!source.open(QIODevice::ReadOnly) || !target.open(QIODevice::WriteOnly) ||
        target.write(source.readAll()) < 0 || !target.commit()) return 2;
    QTimer poll;
    QObject::connect(&poll, &QTimer::timeout, [&] {
        if (button.palette().color(QPalette::Highlight) == QColor(argv[4])) app.exit(0);
    });
    poll.start(25);
    QTimer::singleShot(3000, [&] { app.exit(3); });
    return app.exec();
}
