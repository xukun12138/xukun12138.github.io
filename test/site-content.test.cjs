const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const data = require(path.join(root, "assets/js/data.js"));
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const app = fs.readFileSync(path.join(root, "assets/js/app.js"), "utf8");
const styles = fs.readFileSync(path.join(root, "assets/css/styles.css"), "utf8");

test("the profile shows the current NCHU affiliation without removing the NUAA doctorate", () => {
  assert.equal(data.profile.role, "Ph.D. in Cyberspace Security");
  assert.equal(data.profile.affiliation, "Nanchang Hangkong University");
  assert.equal(data.profile.department, "Department of Artificial Intelligence");
  assert.equal(data.profile.location, "Nanchang, China");
  assert.match(html, /hero\.fact1\.label">Nanchang[\s\S]*?<strong>NUAA<\/strong>[\s\S]*?hero\.fact3\.label">Focus/);
  assert.equal(data.translations.en["hero.fact2"], "Ph.D. in Cyberspace Security");
  assert.equal(data.translations.zh["hero.fact3"], "多模态视觉感知与安全");
  assert.equal(data.education[0].title.en, "Ph.D., Cyberspace Security");
  assert.equal(data.education[0].title.zh, "网络空间安全博士");
});

test("employment, the team link, and multimodal research are reflected in both languages", () => {
  const { en, zh } = data.translations;
  const teamUrl = "https://cgxy.nchu.edu.cn/rcpy/dsjs/bssds/content_182956";
  for (const key of ["about.p1.teamLead", "about.link.team"]) {
    const link = html.match(new RegExp(`<a\\b[^>]*data-i18n="${key.replaceAll(".", "\\.")}"[^>]*>`));
    assert.ok(link?.[0].includes(`href="${teamUrl}" target="_blank"`));
  }
  assert.ok(html.indexOf('data-i18n="about.link.team"') < html.indexOf('data-i18n="about.link.advisor"'));
  assert.match(en["about.p1.currentPrefix"], /Department of Artificial Intelligence at Nanchang Hangkong University/);
  assert.match(en["about.p1.currentPrefix"], /image detection and intelligent recognition team led by/);
  assert.match(zh["about.p1.currentPrefix"], /南昌航空大学.*人工智能系/);
  assert.equal(zh["about.p1.teamLead"], "张聪炫教授");
  assert.equal(zh["about.p1.currentSuffix"], "领导的图像检测与智能识别团队开展研究工作。");
  assert.match(en["about.p3"], /has been published in venues including IEEE TDSC and ACM MM/);
  assert.match(zh["about.p3"], /相关成果已发表于 IEEE TDSC、ACM MM 等期刊和会议。$/);
  assert.match(html, /data-i18n="about\.p3">\s*([^<]+)<\/p>/);
  assert.equal(html.match(/data-i18n="about\.p3">\s*([^<]+)<\/p>/)[1].trim(), en["about.p3"]);
  for (const key of ["hero.subtitle", "about.p3", "contact.subtitle"]) {
    assert.match(en[key], /multimodal visual perception/i);
    assert.match(zh[key], /多模态视觉感知/);
  }
  assert.doesNotMatch(html + JSON.stringify(data), /postdoc|faculty (?:positions|opportunities)|博士后|教职|Based at NUAA|目前在中国南京|availability-banner/i);
});

test("research presents five peer themes with bilingual content and no featured panel", () => {
  assert.equal(data.researchThemes.length, 5);
  const theme = data.researchThemes[0];
  assert.equal(theme.title.en, "Multimodal Visual Perception");
  assert.equal(theme.title.zh, "多模态视觉感知");
  assert.doesNotMatch(theme.summary.en, /team's work|doctoral research/i);
  assert.doesNotMatch(theme.summary.zh, /团队|博士阶段/);
  for (const { title, summary, keywords } of data.researchThemes) {
    assert.ok(title.en && title.zh && summary.en && summary.zh);
    assert.ok(keywords.every(({ en, zh }) => en && zh));
  }
  assert.doesNotMatch(app + styles, /theme-card-featured/);
  assert.match(app, /escapeHtml\(textFor\(keyword\)\)/);
});

test("the restored master's and bachelor's education entries are bilingual", () => {
  assert.equal(data.education.length, 3);
  assert.deepEqual(data.education.slice(1).map(({ title }) => title.zh), [
    "计算机科学与技术硕士",
    "计算机科学与技术学士"
  ]);
  for (const record of data.education.slice(1)) {
    assert.equal(record.institution.en, "Anhui University of Science and Technology");
    assert.equal(record.institution.zh, "安徽理工大学");
    for (const field of ["title", "period", "location"]) assert.ok(record[field].en && record[field].zh);
  }
});

test("the removed academic statistics band is absent", () => {
  assert.equal(data.stats, undefined);
  assert.doesNotMatch(html, /data-stats|stats-band/);
});

test("news defaults to five items and exposes a bilingual folding control", () => {
  assert.match(app, /newsItems\.slice\(0, 5\)/);
  assert.match(app, /data-news-toggle/);
  assert.equal(data.translations.en["news.showMore"], "Show all updates");
  assert.equal(data.translations.zh["news.showMore"], "展开全部消息");
  const appointment = data.news.find(({ type }) => type.en === "Appointment");
  assert.equal(appointment.pinned, true);
  assert.match(appointment.title.en, /joined the Department of Artificial Intelligence at Nanchang Hangkong University/);
  assert.match(appointment.title.zh, /入职南昌航空大学.*人工智能系/);
  const survey = data.news.find(({ title }) => title.en.includes("survey manuscript on toxic generated content detection"));
  assert.match(survey.title.zh, /毒性生成内容检测的综述论文/);
  assert.deepEqual(survey.links[0], {
    label: { en: "Website", zh: "项目网站" },
    url: "https://xukun12138.github.io/toxicity-evidence/"
  });
});

test("the latest Fujian conference entry includes the bilingual talk, recap, and photo", () => {
  const event = data.news[0];
  assert.equal(event.pinned, true);
  assert.deepEqual(event.date, { en: "Dec 12-13, 2026", zh: "2026 年 12 月 12 日至 13 日" });
  assert.match(event.title.en, /Fujian Cyberspace Security Society.*gave a talk.*Digital and Intelligent Security/);
  assert.match(event.title.zh, /福建省网络空间安全学会第一届第三次会员代表大会.*数智安全前沿技术论坛.*作了报告/);
  assert.deepEqual(event.links, [
    { label: { en: "Conference Recap", zh: "年会推文" }, url: "https://mp.weixin.qq.com/s/2AF8dbNj_Ybn5KNXuOhafw" },
    { label: { en: "Event Photo", zh: "现场照片" }, url: "assets/images/Xiamen.jpg" }
  ]);
  assert.ok(fs.statSync(path.join(root, event.links[1].url)).isFile());
});

test("the academic timeline lists the Fujian talk with the same date and links as News", () => {
  const [talk] = data.academicTalks;
  const news = data.news.find((item) => item.title.zh.includes(talk.title.zh));
  assert.ok(news);
  assert.deepEqual(talk.date, news.date);
  assert.deepEqual(talk.links, news.links);
  assert.equal(talk.title.en, "Forum on Frontiers in Digital and Intelligent Security");
  assert.match(talk.organization.en, /Annual Academic Conference of the Fujian Cyberspace Security Society/);
  assert.match(talk.organization.zh, /福建省网络空间安全学会.*2026年学术年会/);
  assert.equal(data.translations.en["cv.talks"], "Academic Talks");
  assert.equal(data.translations.zh["cv.talks"], "学术报告");
  assert.match(html, /id="cv-talks-title" data-i18n="cv\.talks">Academic Talks<\/h3>/);
  assert.match(html, /<div data-academic-talks><\/div>/);
  assert.match(app, /renderTimelineBlock\(data\.academicTalks\)/);
  assert.match(app, /item\.links\?\.length \? linkList\(item\.links, "mini-links"\)/);
});

test("the bilingual identity and About mentor links are current", () => {
  assert.match(html, /class="brand-text">Kun Xu <span class="brand-name-chinese">\(许锟\)<\/span>/);
  assert.match(html, /class="hero-name-chinese">\(许锟\)<\/span>/);
  assert.doesNotMatch(html, /openreview\.net|semanticscholar\.org/);
  assert.match(html, /data-i18n="about\.link\.visitingSupervisorElena">Prof\. Elena Ferrari/);
  assert.match(html, /data-i18n="about\.link\.visitingSupervisorBarbara">Prof\. Barbara Carminati/);
  assert.equal(data.translations.zh["about.link.visitingSupervisorElena"], "Elena Ferrari 教授");
  assert.equal(data.translations.zh["about.link.visitingSupervisorBarbara"], "Barbara Carminati 教授");
});

test("the hero email picker exposes three bilingual email actions", () => {
  assert.match(html, /data-email-trigger/);
  assert.match(html, /data-email-popover/);
  assert.match(html, /data-email-options/);
  assert.deepEqual(data.profile.emails.map((email) => email.address), [
    "xukun930@nuaa.edu.cn",
    "xukun930@gmail.com",
    "xukun12138@outlook.com"
  ]);
  assert.equal(data.profile.emails[0].primary, true);
  assert.equal(data.translations.en["email.primary"], "Primary email");
  assert.equal(data.translations.zh["email.primary"], "主要邮箱");
  assert.match(app, /data-copy-email/);
  assert.match(app, /data-email-open/);
});

test("Contact uses a compact bilingual directory with the existing email and profile links", () => {
  for (const lang of ["en", "zh"]) {
    assert.doesNotMatch(data.translations[lang]["contact.title"], /[.。]$/);
    assert.ok(data.translations[lang]["contact.kicker"]);
  }
  assert.match(html, />Research collaboration<\/h2>/);
  assert.match(html, /<ul class="contact-emails" data-emails><\/ul>/);
  assert.match(html, /<ul class="contact-links" data-contact-links><\/ul>/);
  assert.doesNotMatch(html, /contact-topics|contact-summary/);
  assert.match(app, /contact-email-primary/);
  assert.match(app, /linkTargetAttributes\(link.url\)/);
});

test("the static footer date matches the localized date source", () => {
  assert.match(html, new RegExp(`data-last-updated datetime="${data.site.lastUpdated}"`));
});

test("publications and research highlights default to two items with bilingual controls", () => {
  assert.match(app, /publications\.slice\(0, 2\)/);
  assert.match(app, /data-publications-toggle/);
  assert.match(app, /data\.projects\.slice\(0, 2\)/);
  assert.match(app, /data-projects-toggle/);
  assert.equal(data.translations.en["publications.showMore"], "Show all publications");
  assert.equal(data.translations.zh["publications.showMore"], "展开全部论文");
  assert.equal(data.translations.en["projects.showMore"], "Show all research highlights");
  assert.equal(data.translations.zh["projects.showMore"], "展开全部研究亮点");
});

test("publication localization is limited to venues and summaries", () => {
  assert.equal(data.translations.en["publications.title"], data.translations.zh["publications.title"]);
  data.publications.forEach((publication) => {
    assert.equal(typeof publication.title, "string");
    assert.equal(typeof publication.type, "string");
    assert.equal(typeof publication.venue, "object");
    assert.equal(typeof publication.summary, "object");
    assert.ok(publication.venue.en && publication.venue.zh);
    assert.ok(publication.summary.en && publication.summary.zh);
  });
});

test("ACM TOMM is the first journal-review entry", () => {
  const journalReview = data.services.find((group) => group.category === "Journal Reviewer");
  assert.deepEqual(journalReview.items[0], {
    label: "ACM TOMM",
    url: "https://dl.acm.org/journal/tomm"
  });
});

test("new Academic Service records are rendered from valid service data", () => {
  const journalReview = data.services.find((group) => group.category === "Journal Reviewer");
  const conferenceReview = data.services.find((group) => group.category === "Conference Reviewer");
  const membership = data.services.find((group) => group.category === "Membership");

  assert.deepEqual(journalReview.items.find((item) => item.label === "ASOC"), {
    label: "ASOC",
    url: "https://www.sciencedirect.com/journal/applied-soft-computing"
  });
  assert.deepEqual(conferenceReview.items.find((item) => item.label === "CVPR"), {
    label: "CVPR",
    url: "https://cvpr.thecvf.com/Conferences/2027"
  });
  assert.deepEqual(membership.items.find((item) => item.label === "China Cyber Security Society"), {
    label: "China Cyber Security Society",
    url: "https://www.ccss.org.cn/"
  });
});

test("section subtitles below Research through CV are removed", () => {
  ["research", "news", "publications", "projects", "cv"].forEach((section) => {
    assert.doesNotMatch(html, new RegExp(`data-i18n="${section}\\.subtitle"`));
  });
  assert.match(html, /data-i18n="contact\.subtitle"/);
});
