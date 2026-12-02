# Onyou Office इंस्टॉल करना

हर बिल्ड [Releases पेज](https://github.com/onyouoffice/onyouoffice/releases/latest) पर प्रकाशित होता है। सभी `main` से बनी होती हैं; शुरुआती रिलीज़ अभी macOS और Windows के लिए कोड-साइन नहीं हैं, इसलिए पहली बार खोलते समय आपको एक बार पुष्टि करनी होगी (नीचे देखें)।

## अपने मशीन के लिए फ़ाइल चुनें

| प्लेटफ़ॉर्म                          | आवश्यकताएँ                                            | फ़ाइल                 |
| ------------------------------------ | ----------------------------------------------------- | --------------------- |
| **macOS** — Apple Silicon            | macOS 11+                                             | `.dmg` (arm64)        |
| **macOS** — Intel                    | macOS 11+                                             | `.dmg` (x64)          |
| **Windows** — अधिकतर PC              | Windows 10+, Intel/AMD                                | `-x64.exe` इंस्टॉलर   |
| **Windows** पर Arm                   | Arm पर Windows 11 (Snapdragon X और समान)              | `-arm64.exe` इंस्टॉलर |
| **Linux** — Debian / Ubuntu          | x86_64, glibc 2.34+ (Ubuntu 22.04 या नया)             | `.deb`                |
| **Linux** — Fedora / RHEL / openSUSE | x86_64, glibc 2.34+ (Fedora 35+, RHEL 9+, Leap 15.6+) | `.rpm`                |
| **Linux** — कोई भी अन्य              | x86_64, glibc 2.34+, FUSE 2                           | `.AppImage`           |

पुराने संस्करण Releases पेज पर ही बने रहते हैं।

## macOS पर

`.dmg` खोलें और **Onyou Office** को Applications में खींचें। ऐप अभी notarized नहीं है, इसलिए macOS पहली बार चलाने से रोकता है: Applications में ऐप पर राइट-क्लिक करें ▸ Open, या System Settings ▸ Privacy & Security खोलकर Open Anyway चुनें। यह सिर्फ़ एक बार करना होता है।

## Windows पर

`.exe` इंस्टॉलर चलाएँ। यह Onyou Office को Start मेन्यू में रखता है और `.docx`, `.xlsx`, `.pptx`, `.pdf` तथा इन्हीं जैसे प्रकार पंजीकृत कर देता है, ताकि किसी फ़ाइल पर डबल-क्लिक उसे खोल दे। इंस्टॉलर अभी कोड-साइन नहीं है, इसलिए Microsoft Defender SmartScreen "Windows protected your PC" दिखा सकता है: **More info** ▸ **Run anyway** चुनें।

## Linux पर

**Debian / Ubuntu**

```sh
sudo apt install ./onyouoffice_<version>_amd64.deb
```

**Fedora / RHEL / openSUSE**

```sh
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
```

**AppImage** — बिना किसी इंस्टॉल चरण के, जहाँ है वहीं चलता है:

```sh
chmod +x OnyouOffice-<version>.AppImage
./OnyouOffice-<version>.AppImage
```

इसे FUSE 2 रनटाइम चाहिए। यदि आप इसे इंस्टॉल नहीं करना चाहते, तो `--appimage-extract-and-run` के साथ चलाएँ, और सैंडबॉक्स निकाली गई निर्देशिका से ही काम करेगी।

## जिस बिल्ड को आप चला रहे हैं

**सेटिंग्स ▸ जानकारी** वही जगह है जहाँ ऐप बताता है कि आपके पास कौन-सा बिल्ड है, वह कौन-सा चैनल अपनाता है और प्रोजेक्ट कहाँ रहता है। जब उसी चैनल पर नया बिल्ड प्रकाशित होता है, वही पैनल अपडेट की पेशकश कर देता है; Docker इंस्टॉल में ऐसा नहीं होता, क्योंकि वहाँ की इंस्टॉल को वही औज़ार बदल देता है जिसने उसे वहाँ रखा था।

![सेटिंग्स ▸ जानकारी, जहाँ इंस्टॉल किया गया संस्करण, ऐप का अपडेट चैनल और प्रोजेक्ट का GitHub लिंक दिखता है](img/install.png)

## एक और रास्ता

यह ऐप को दोबारा बनाने के बजाय प्रकाशित आर्टिफ़ैक्ट को लपेटता है, इसलिए यह आधिकारिक बाइनरी के अनुसार चलता है।

- **Docker** — एक बिना इंटरफ़ेस वाला बैच-रूपांतरण इमेज (`packaging/docker`)। यह ऐप के अपने निर्यात पाइपलाइन से Office, Markdown और HTML दस्तावेज़ों के पूरे पेड़ को PDF में बदलता है, इसलिए निर्गत वही होता है जो File ▸ एक्सपोर्ट देता। यह एक CLI उपकरण है, सर्वर नहीं।

## कमांड लाइन भी साथ आती है

हर इंस्टॉल में `onyouoffice` कमांड रहती है जो उसी इंजनों से बात करती है जिन्हें विंडो इस्तेमाल करती है, इसलिए दोनों किसी फ़ाइल पर कभी असहमत नहीं होतीं। macOS और Windows पर यह ऐप बंडल के भीतर होती है; और `onyouoffice install-cli` इसे आपके `PATH` में रख देती है। यह क्या कर सकती है, इसके लिए **कमांड लाइन और एजेंट** देखें।
