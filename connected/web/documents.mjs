import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
for (const lang of ["EN", "PA"]) {
  const page = await browser.newPage();
  const body = readFileSync("../agreements/" + lang + ".md", "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const tag = line.startsWith("##")
        ? "h2"
        : line.startsWith("#")
          ? "h1"
          : "p";
      return (
        "<" + tag + ">" + line.replace(/^#+ |\*\*/g, "") + "</" + tag + ">"
      );
    })
    .join("");
  await page.setContent(
    `<meta charset=utf-8><style>@page{size:A4;margin:19mm}body{font:11pt/1.57 Arial,"Noto Sans Gurmukhi";color:#183C35}h1{font-size:22pt;color:#06483e;border-bottom:3px solid #d9a441;padding-bottom:14px}h2{font-size:14pt;color:#087f68;break-after:avoid}p{break-inside:avoid}</style><b>LONG​LIV ASSIST　 /　 1.0 　 • 　 ${lang}</b>${body}`,
  );
  await page.pdf({
    path: "public/" + lang + ".pdf",
    preferCSSPageSize: true,
    printBackground: true,
  });
}
await browser.close();
