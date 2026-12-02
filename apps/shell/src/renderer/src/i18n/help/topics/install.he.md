# התקנת Onyou Office

כל גרסה מתפרסמת ב[עמוד ההפצות](https://github.com/onyouoffice/onyouoffice/releases/latest). כולן מגיעות מ-`main`; הגרסאות הראשונות עדיין אינן חתומות דיגיטלית ל-macOS ול-Windows, ולכן תאשרו את ההפעלה הראשונה פעם אחת (ראו בהמשך).

## בחירת הקובץ למחשב שלך

| פלטפורמה                             | דרישות                                                | קובץ               |
| ------------------------------------ | ----------------------------------------------------- | ------------------ |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)     |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)       |
| **Windows** — רוב ה-PC               | Windows 10+, Intel/AMD                                | מתקין `-x64.exe`   |
| **Windows** על Arm                   | Windows 11 על Arm (Snapdragon X ודומה)                | מתקין `-arm64.exe` |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 או חדש יותר)        | `.deb`             |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`             |
| **Linux** — כל דבר אחר               | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`        |

גרסאות ישנות יותר נשארות בעמוד ההפצות.

## ב-macOS

פתחו את ה-`.dmg` וגררו את **Onyou Office** אל Applications. האפליקציה עדיין לא עברה אישור (notarization) של Apple, ולכן macOS חוסם את ההפעלה הראשונה: לחצו לחיצה ימנית על האפליקציה ב-Applications ▸ פתח, או פתחו את הגדרות המערכת ▸ פרטיות ואבטחה ובחרו „פתח בכל זאת”. צריך לעשות זאת פעם אחת בלבד.

## ב-Windows

הפעילו את מתקין ה-`.exe`. הוא מוסיף את Onyou Office לתפריט ההתחלה ורושם `.docx`, `.xlsx`, `.pptx`, `.pdf` ודומים, כך שלחיצה כפולה על קובץ פותחת אותו. המתקין עדיין לא חתום דיגיטלית, ולכן Microsoft Defender SmartScreen עשוי להציג „Windows הגן על המחשב שלך”: בחרו **מידע נוסף** ▸ **הפעל בכל זאת**.

## ב-Linux

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — רץ מהמקום שבו הוא נמצא, בלי שום שלב התקנה:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

הוא זקוק לסביבת הריצה FUSE 2. אם אתם מעדיפים לא להתקין אותה, הפעילו אותו עם `--appimage-extract-and-run`, ואז החולקה המבודדת עובדת מהתיקייה שחולצה.

## הגרסה שאתם מריצים

**הגדרות ▸ אודות** הוא המקום שבו האפליקציה מדווחת על הגרסה שיש לכם, על הערוץ שאליו היא עוברת ועל מקום מושבו של הפרויקט. כשמתפרסמת באותו ערוץ גרסה חדשה יותר, אותה חלונית מציעה את העדכון; התקנה של Docker אינה מציעה אותו, משום שהיא מוחלפת בכלי שהביא אותה לשם.

![הגדרות ▸ אודות, עם הגרסה המותקנת, ערוץ העדכון שהאפליקציה עוברת אחריו וקישור ה-GitHub של הפרויקט](img/install.png)

## דרך נוספת

דרך זו עוטפת את הקבצים שפורסמו במקום לבנות מחדש את האפליקציה, ולכן היא עוקבת אחרי הקבצים הרשמיים.

- **Docker** — דימות המרה אצווהית ללא ממשק משתמש (`packaging/docker`). היא ממירה עץ שלם של מסמכי Office, Markdown ו-HTML ל-PDF דרך שרשרת הייצוא של האפליקציה עצמה, ולכן הפלט זהה לזה ש-File ▸ ייצוא היה מפיק. זהו כלי CLI, לא שרת.

## שורת הפקודה מגיעה עמה

כל התקנה כוללת פקודת `onyouoffice` שמדברת עם אותם מנועים שהחלון משתמש בהם, ולכן השניים לעולם אינם חלוקים לגבי קובץ. ב-macOS וב-Windows היא נמצאת בתוך חבילת האפליקציה; ו-`onyouoffice install-cli` מציבה אותה ב-`PATH` שלכם. ראו **שורת פקודה וסוכנים** למה שהיא יודעת לעשות.
