<div align="center">

<p align="center"><a href="../../README.md">English</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.de.md">Deutsch</a></p>
<p align="center"><sub><a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.pl.md">Polski</a> · <a href="README.ru.md">Русский</a> · <a href="README.cs.md">Čeština</a> · <a href="README.hu.md">Magyar</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ar.md">العربية</a> · <a href="README.he.md">עברית</a> · <b>हिन्दी</b> · <a href="README.th.md">ไทย</a> · <a href="README.id.md">Bahasa Indonesia</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.vi.md">Tiếng Việt</a> · <a href="README.zh-TW.md">繁體中文</a></sub></p>

<sub>यह एक अनुवाद है। अगर यह अंग्रेज़ी README से अलग हो, तो अंग्रेज़ी संस्करण ही मान्य होगा।</sub>

<img src="../../apps/shell/src/renderer/src/assets/app-icon.png" alt="Onyou Office का आइकन" width="96" height="96">

# Onyou Office

**Your office. Agents on it.**

कल्पना कीजिए। आपके एजेंट उसे बना देंगे।

![संस्करण 0.9.5 बीटा](https://img.shields.io/badge/version-0.9.5%20beta-2A7F62)
![लाइसेंस AGPL-3.0 या व्यावसायिक](https://img.shields.io/badge/license-AGPL--3.0%20%7C%20commercial-1F2A44)
![प्लेटफ़ॉर्म macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-5B6577)

[डाउनलोड](#डाउनलोड) · [CLI](#कमांड-लाइन-और-mcp) · [MCP](#कमांड-लाइन-और-mcp) · [वेबसाइट](https://onyouoffice.com) · [गोपनीयता](../../PRIVACY.md)

</div>

<p align="center">
  <img src="../assets/readme/hero-chat.webp" alt="एक चैट जिसमें Q3 Vendor Review.docx और FY27 Operations Budget.xlsx दोनों में Summit Freight के नवीनीकरण लक्ष्य को 5% दर कटौती पर अपडेट करने को कहा गया है, और जवाब में $90,750 की अनुमानित सालाना बचत बताई गई है, साथ में Docs में संशोधित वेंडर समीक्षा" width="900">
</p>

Onyou Office macOS, Windows और Linux के लिए एक मुफ़्त, ओपन-सोर्स डेस्कटॉप ऑफ़िस सूट है। यह असली `.docx`, `.xlsx` और `.pptx` फ़ाइलें खोलता और सहेजता है, PDF, Markdown और HTML संपादित करता है, और आपको एक ही चैट देता है जो आपके खुले सभी दस्तावेज़ों पर काम करती है।

## Onyou Office क्यों

**हर दस्तावेज़ के लिए एक चैट।** चैट होम पर रहती है और आप जिस पर भी काम कर रहे हों, उसके बगल में खुलती है (टैब पट्टी में **Show the chat**)। यह आपके खुले दस्तावेज़ पढ़ती है, उन्हें वहीं संपादित करती है और नए दस्तावेज़ बनाती है। **Track changes** चालू होने पर Docs के संपादन Word जैसे संशोधनों के रूप में आते हैं; Sheets में चिपकाए गए आंकड़े नहीं, बल्कि लाइव फ़ॉर्मूले आते हैं; स्लाइड पूरी तरह संपादन योग्य रहती हैं।

**वही एजेंट लाएँ जो आप पहले से इस्तेमाल करते हैं।** Claude Code, Codex, Cursor और अन्य एजेंट `onyouoffice` कमांड लाइन और MCP सर्वर के ज़रिए जुड़कर आपकी मशीन पर असली Office फ़ाइलें बनाते और संपादित करते हैं। ऐप के अंदर चैट Claude मॉडलों पर चलती है, आपकी अपनी Anthropic API कुंजी के साथ या Onyou AI (जल्द आ रहा है) के ज़रिए; आपके कंप्यूटर पर पहले से मौजूद Codex पर, आपके ChatGPT प्लान के साथ; या OpenAI, Gemini और कई अन्य के लिए आपकी अपनी कुंजी पर, जिनमें लोकल मॉडल सर्वर भी शामिल हैं।

**असली Office फ़ाइलें, लोकल फ़र्स्ट।** फ़ाइलें आपकी मशीन पर ही खुलती, संपादित होतीं, सहेजी जातीं और कन्वर्ट होती हैं, किसी अकाउंट के बिना। सहेजना बाइट-संरक्षित है: केवल वही दोबारा लिखा जाता है जो आपने बदला है, इसलिए दस्तावेज़ Word, Excel और PowerPoint में काम करते रहते हैं।

## क़रीब से एक नज़र

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/docs.webp" alt="Docs में खुली Q3 वेंडर समीक्षा, जिसमें हेडर और वेंडर स्कोरकार्ड तालिका है, और Track Changes बंद है">
      <p><b>Docs.</b> Word लेआउट, टिप्पणियाँ और ट्रैक किए गए बदलाव, खोलने और सहेजने पर बिना बदले सुरक्षित। चैट से कोई संपादन माँगें और उसे संशोधनों के रूप में देखें।</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/sheets.webp" alt="Sheets में फ़ॉर्मूलों और एक चार्ट वाली बजट वर्कबुक">
      <p><b>Sheets.</b> असली <code>.xlsx</code> में लाइव फ़ॉर्मूले, पिवट टेबल और चार्ट, जिनके पीछे एक नेटिव Rust इंजन है।</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="../assets/readme/slides.webp" alt="Slides में संपादित हो रहा एक प्लानिंग डेक">
      <p><b>Slides.</b> कैनवास पर असली <code>.pptx</code> के रूप में बने डेक, मास्टर, लेआउट और स्मार्ट गाइड के साथ।</p>
    </td>
    <td width="50%" valign="top">
      <img src="../assets/readme/home.webp" alt="होम, जिसमें प्रॉम्प्ट बॉक्स, क्विक-स्टार्ट सुझाव और साइडबार में Q4-Planning फ़ोल्डर है">
      <p><b>होम।</b> बताएँ कि आपको क्या चाहिए, या कोई वर्क फ़ोल्डर खोलें। फ़ाइल खोज दस्तावेज़ों को उनकी सामग्री के आधार पर ढूँढती है।</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="../assets/readme/dark-mode.webp" alt="डार्क मोड में Markdown एडिटर में खुले मीटिंग नोट्स">
      <p><b>लाइट, डार्क या सिस्टम।</b> थीम ऐप को बदलती हैं, आपके दस्तावेज़ को कभी नहीं: एक्सपोर्ट और प्रिंट फ़ाइल के अपने रंग बनाए रखते हैं।</p>
    </td>
  </tr>
</table>

इसके अलावा शामिल हैं: **PDF** (पेज में ही टेक्स्ट संपादित करें, PDF को डिवाइस पर ही Word, Excel या PowerPoint में बदलें), **Markdown** (सादे `.md` पर एक ब्लॉक एडिटर, विकी लिंक और ग्राफ़ व्यू के साथ) और **HTML** (विवरण से बनाए गए पेज, जिन्हें PDF या Word में एक्सपोर्ट किया जा सकता है)।

<details>
<summary><b>समर्थित फ़ॉर्मेट</b></summary>

| फ़ॉर्मेट                                       | समर्थन                                                                  |
| ---------------------------------------------- | ----------------------------------------------------------------------- |
| `.docx`, `.xlsx`, `.pptx`                      | नेटिव रूप से खोलें, संपादित करें और सहेजें, बाइट-संरक्षित               |
| PDF                                            | पेज में टेक्स्ट और इमेज संपादित करें; Word, Excel, PowerPoint में बदलें |
| Markdown (`.md`), HTML                         | संपादित करें; Word और PDF में एक्सपोर्ट करें                            |
| `.csv`                                         | Sheets में खोलें; सहेजने पर मान वापस `.csv` में लिखे जाते हैं           |
| `.doc`/`.dot`, `.xls`, `.ppt`, `.tsv`          | कन्वर्ट की गई `.docx`/`.xlsx`/`.pptx` कॉपी के रूप में खोलें             |
| `.odt`, `.ods`, `.odp`, `.ott`, `.ots`, `.otp` | कन्वर्ट की गई `.docx`/`.xlsx`/`.pptx` कॉपी के रूप में खोलें             |
| `.hwp`, `.hwpx`                                | कन्वर्ट की गई `.docx` कॉपी के रूप में खोलें                             |

कन्वर्ट की गई कॉपियाँ आपकी मशीन पर बनती हैं; मूल फ़ाइल कभी नहीं बदलती। कन्वर्ज़न एकतरफ़ा है और उन सुविधाओं को छोड़ सकता है जो स्रोत फ़ॉर्मेट में हैं पर OOXML में नहीं; ज़्यादातर फ़ॉर्मेट पहले पुष्टि माँगते हैं।

</details>

## डाउनलोड

| प्लेटफ़ॉर्म                    | आवश्यकताएँ                                            | डाउनलोड                                                                              |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **macOS** (Apple Silicon)      | macOS 12+                                             | [नवीनतम `.dmg`](https://github.com/onyouoffice/onyouoffice/releases/latest)          |
| **Windows** (x64)              | Windows 10+                                           | [नवीनतम `.exe` इंस्टॉलर](https://github.com/onyouoffice/onyouoffice/releases/latest) |
| **Linux** (deb, rpm, AppImage) | x86_64, glibc 2.34+ (Ubuntu 22.04, Fedora 35, RHEL 9) | [नवीनतम पैकेज](https://github.com/onyouoffice/onyouoffice/releases/latest)           |

शुरुआती रिलीज़ अभी कोड-साइन नहीं हैं। macOS पर, ऐप को एक बार खोलें, फिर **System Settings → Privacy & Security** में जाएँ और **Open Anyway** चुनें (macOS 14 और उससे पहले के संस्करणों में, ऐप पर राइट-क्लिक करके **Open** चुनना भी काम करता है)। Windows पर, SmartScreen दिखने पर **More info → Run anyway** चुनें। हर रिलीज़ में आपके डाउनलोड की जाँच के लिए एक `SHA256SUMS` फ़ाइल होती है।

<details>
<summary><b>Linux पर इंस्टॉल करना</b></summary>

```bash
sudo apt install ./onyouoffice_<version>_amd64.deb      # Debian / Ubuntu
sudo dnf install ./onyouoffice-<version>.x86_64.rpm     # Fedora / RHEL family
sudo zypper install ./onyouoffice-<version>.x86_64.rpm  # openSUSE
chmod +x OnyouOffice-<version>.AppImage && ./OnyouOffice-<version>.AppImage   # needs FUSE 2 (libfuse2)
```

Chromebook पर, यही पैकेज Linux एनवायरनमेंट के अंदर चलते हैं; देखें [docs/platforms/chromeos.md](../platforms/chromeos.md)।

</details>

## कमांड लाइन और MCP

Onyou Office एक `onyouoffice` कमांड लाइन इंस्टॉल करता है जो बिना कोई विंडो खोले वही इंजन चलाती है जो ऐप्स चलाते हैं। कोडिंग एजेंट इसे एक बंडल की गई स्किल के ज़रिए या MCP सर्वर के रूप में इस्तेमाल करते हैं।

```bash
onyouoffice convert report.md --to pdf                              # convert on your machine
npx skills add onyouoffice/onyouoffice                              # install the agent skill
claude mcp add --transport stdio onyouoffice -- onyouoffice mcp     # or connect over MCP
```

**Settings → Integrations** आपके कंप्यूटर पर मिले एजेंटों की सूची दिखाता है, एक क्लिक में स्किल इंस्टॉल करता है और हर क्लाइंट के लिए MCP सेटअप दिखाता है।

<details>
<summary><b>और कमांड</b></summary>

```bash
onyouoffice info report.docx --json                  # headings and blocks; or sheets, slides, pages
onyouoffice create --type xlsx --from table.json --out sales.xlsx   # "=SUM(B2:B9)" cells stay live formulas
onyouoffice docs read report.docx --range 0-9 --json # then `docs apply --ops edits.json` edits in place
onyouoffice docs compare original.docx revised.docx --out redline.docx   # differences as tracked revisions
onyouoffice render report.docx --out shots/          # one PNG per page
onyouoffice open sales.xlsx                          # hand the result to the editor
```

हर कमांड एक पंक्ति का सारांश प्रिंट करता है, या `--json` के साथ एक JSON ऑब्जेक्ट। संपादन एटॉमिक होते हैं: अस्वीकृत ऑपरेशन फ़ाइल को अछूता छोड़ देता है। `onyouoffice` के अंदर कोई मॉडल कॉल नहीं होती; केवल `search`, `image` और `media` ऐप में कॉन्फ़िगर किए गए प्रोवाइडर का उपयोग करते हैं। पूरा संदर्भ [packages/cli/README.md](../../packages/cli/README.md) में है।

**MCP.** `onyouoffice mcp` एक stdio सर्वर है जिसे कोई भी MCP क्लाइंट शुरू कर सकता है (Claude Code, Claude Desktop, Cursor और अन्य), और इसमें हर कमांड के लिए एक टूल है। ऐप के अंदर एक लोकल HTTP सर्वर (`http://127.0.0.1:3093/mcp`, डिफ़ॉल्ट रूप से बंद) किसी एजेंट को दिखाई देने वाले एडिटर टैब में Word दस्तावेज़ बनाने देता है। `onyouoffice mcp --http` टूल्स को दूसरी मशीनों के लिए उपलब्ध कराता है; loopback के बाहर बाइंड करने के लिए `--token` ज़रूरी है, और `GENOFFICE_ALLOWED_ROOTS` उन फ़ोल्डरों को सीमित करता है जिनका टूल उपयोग कर सकते हैं।

</details>

## गोपनीयता

कोई Onyou Office अकाउंट नहीं है और कोई उपयोग एनालिटिक्स नहीं। डेटा आपके कंप्यूटर से केवल उन्हीं सुविधाओं के ज़रिए बाहर जाता है जिनका आप उपयोग करते हैं:

- **चैट** आपके चुने हुए AI प्रोवाइडर को जाती है। **वेब सर्च** सेटिंग्स में चुनी गई सर्च सेवा को जाती है; सर्च कुंजी न होने पर यह Parallel की मुफ़्त सेवा और फिर DuckDuckGo का उपयोग करती है।
- **सर्च रीरैंकिंग** डिफ़ॉल्ट रूप से बंद है। चालू होने पर क्वेरी, फ़ाइल और फ़ोल्डर के नाम और अधिकतम 20 छोटे अंश आपकी चुनी हुई रीरैंकिंग सेवा को भेजे जाते हैं (डिफ़ॉल्ट रूप से TypeSafe Jev)।
- **Hide the selection from AI** गोपनीयता की गारंटी नहीं है: चैट, डिस्क से पढ़ी गई फ़ाइलें, CLI और MCP टूल अब भी छिपा हुआ टेक्स्ट देख सकते हैं।
- **अपडेट जाँच** GitHub को जाती है। **क्रैश रिपोर्ट** तब तक बंद रहती हैं जब तक आप उन्हें चालू न करें। **Feedback** लिंक ऐप संस्करण, OS संस्करण और आर्किटेक्चर पहले से भरकर एक GitHub issue या ईमेल ड्राफ़्ट खोलते हैं।

पूरी सूची [PRIVACY.md](../../PRIVACY.md) में है।

<details>
<summary><b>अक्सर पूछे जाने वाले सवाल</b></summary>

**क्या Onyou Office मुफ़्त है?** हाँ। यह AGPL-3.0 के तहत ओपन सोर्स है, और व्यक्तियों व टीमों के लिए मुफ़्त है।

**क्या यह ऑफ़लाइन काम करता है?** दस्तावेज़ खोलना, संपादित करना, सहेजना और कन्वर्ट करना पूरी तरह लोकल है। चैट, वेब सर्च और इमेज टूल को आपके कॉन्फ़िगर किए गए प्रोवाइडर से नेटवर्क कनेक्शन चाहिए।

**क्या मैं इसे AI के बिना इस्तेमाल कर सकता हूँ?** हाँ। हर एडिटर AI प्रोवाइडर के बिना काम करता है, और चैट संदेश केवल उसी प्रोवाइडर को जाते हैं जिसे आपने सेट किया है।

**कौन-से AI प्रोवाइडर काम करते हैं?** ऐप में: आपकी अपनी Anthropic API कुंजी के साथ या Onyou AI (जल्द आ रहा है) के ज़रिए Claude मॉडल, ChatGPT प्लान के साथ Codex, Ollama या LM Studio के ज़रिए लोकल मॉडल, या OpenAI, Gemini, DeepSeek, Kimi, GLM, Qwen, Doubao, MiniMax, Grok, Mistral, OpenRouter और अन्य के लिए आपकी अपनी कुंजी, साथ ही कोई भी OpenAI-संगत एंडपॉइंट। Claude Code उल्टी दिशा से, MCP के ज़रिए जुड़ता है (`claude mcp add --transport stdio onyouoffice -- onyouoffice mcp`)।

**क्या मेरी फ़ाइलें Microsoft Office में भी काम करती रहेंगी?** हाँ। सहेजने पर केवल वही दोबारा लिखा जाता है जो आपने बदला है; फ़ाइल का बाकी हर हिस्सा बाइट-दर-बाइट कॉपी होता है।

**क्या मैं PDF को Word में बदल सकता हूँ?** हाँ, आपकी मशीन पर ही, और macOS व Windows पर स्कैन किए गए पेजों के लिए सिस्टम OCR के साथ।

</details>

<details>
<summary><b>डेवलपमेंट</b></summary>

```bash
npm install
npm test             # engine and app unit tests
npm run typecheck    # tsc --noEmit across every workspace
npm run dev          # all editors and the shell against Vite dev servers
npm run dist:mac     # package a macOS dmg (also dist:win, dist:linux)
```

Sheets को अपने `.xlsx` साइडकार के लिए Rust टूलचेन (PATH पर `cargo`) चाहिए। सात Electron ऐप TypeScript पैकेजों की एक साझा इंजन परत इस्तेमाल करते हैं; संपादन मूल फ़ाइल पर सीमित पैच के रूप में लागू होते हैं। पैकेजों के परिचय और हर बदलाव को पास करनी ज़रूरी जाँचों के लिए [CONTRIBUTING.md](../../CONTRIBUTING.md) देखें, और सुरक्षा मॉडल के लिए [SECURITY.md](../../SECURITY.md)।

</details>

## समुदाय

Onyou Office बीटा में है और आपका फ़ीडबैक इसे आकार देता है। ऐप में **Feedback** बटन का उपयोग करें, [GitHub issue](https://github.com/onyouoffice/onyouoffice/issues) खोलें या [support@onyouoffice.com](mailto:support@onyouoffice.com) पर लिखें। फ़िलहाल पुल रिक्वेस्ट स्वीकार नहीं किए जाते; issues का स्वागत है।

## लाइसेंस

Onyou Office [GNU Affero General Public License v3.0 only](../../LICENSE) (`AGPL-3.0-only`) के तहत ओपन सोर्स है। आप इसे मुफ़्त में इस्तेमाल कर सकते हैं, काम पर भी, और AGPL-3.0 के तहत इसमें बदलाव करके इसे साझा कर सकते हैं। क्लोज़्ड-सोर्स वितरण, किसी क्लोज़्ड प्रोडक्ट में एम्बेड करने, और ऐसी होस्टेड सेवाओं के लिए जो अपना संशोधित सोर्स प्रकाशित नहीं करतीं, लिखित व्यावसायिक लाइसेंस चाहिए; [LICENSING.md](../../LICENSING.md) बताता है कि क्या मुफ़्त है और किसके लिए लाइसेंस चाहिए।

Onyou Office का नाम और लोगो सॉफ़्टवेयर लाइसेंसों के दायरे में नहीं आते; देखें [TRADEMARK.md](../../TRADEMARK.md)। फ़ोर्क को अपना नाम और लोगो इस्तेमाल करना होगा।

## आभार

GenOffice (Apache-2.0) पर आधारित, जिसका कोड अपनी [Apache License 2.0](../../LICENSE-APACHE) शर्तों के अधीन रहता है; देखें [NOTICE](../../NOTICE), और हमारे द्वारा बदली गई फ़ाइलों के लिए [CHANGES.md](../../CHANGES.md)।

<details>
<summary><b>ओपन-सोर्स प्रोजेक्ट जिन पर हम आधारित हैं</b></summary>

Electron, Univer (Apache-2.0), PDFium (BSD-3-Clause, @embedpdf/pdfium के ज़रिए), pdf.js (Apache-2.0), pdf-lib (MIT), Tiptap और ProseMirror, CodeMirror (MIT), Konva, HarfBuzz, calamine और IronCalc, libeot (MPL-2.0), rhwp (MIT), React (MIT), Mermaid (MIT), KaTeX (MIT), opentype.js (MIT), JSZip (MIT), fast-xml-parser (MIT), Fluent UI System Icons (MIT), electron-updater (MIT), और Liberation, Carlito, Caladea और Noto CJK फ़ॉन्ट (OFL/Apache-2.0)। बंडल किए गए थर्ड-पार्टी नोटिस हर घटक को उसके लाइसेंस के साथ सूचीबद्ध करते हैं (`npm run notices`)। "한글", "한컴", "HWP" और "HWPX" Hancom Inc. के पंजीकृत ट्रेडमार्क हैं; Onyou Office का Hancom से कोई संबंध नहीं है।

</details>
