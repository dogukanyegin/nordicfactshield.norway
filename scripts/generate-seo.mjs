import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { detectLanguage, previewText } from "../archive.ts";

const origin = "https://nordicfactshieldnorway.se";
const read = file => readFile(file, "utf8");
const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const json = value => JSON.stringify(value).replace(/</g,"\\u003c");
const manifest = JSON.parse(await read("public/data/manifest.json"));
const rows = [];
const seenParts = new Set();
for (const part of manifest.parts) {
  if (!/^data\/archive-\d{2,4}\.json$/.test(part.path) || seenParts.has(part.path)) throw Error("Invalid part");
  seenParts.add(part.path);
  const data = JSON.parse(await read("public/" + part.path));
  if (!Array.isArray(data) || data.length !== part.count) throw Error("Incomplete part");
  rows.push(...data);
}
const hash = createHash("sha256").update(JSON.stringify(rows)+"\n").digest("hex");
if (manifest.version !== 1 || manifest.count !== rows.length || hash !== manifest.sha256) throw Error("Archive integrity mismatch");
const ids = new Set();
for (const row of rows) {
  if (!Number.isSafeInteger(row.id) || row.id < 0 || ids.has(row.id) || typeof row.title !== "string" ||
    typeof row.content !== "string" || !(row.author===null || typeof row.author==="string") ||
    !(row.date===null || typeof row.date==="string") || !(row.files===null || (Array.isArray(row.files)&&row.files.every(f=>typeof f==="string")))) throw Error("Invalid record");
  ids.add(row.id);
}
const evidenceCount=rows.reduce((n,r)=>n+(r.files?.length??0),0);
console.log("Verified",rows.length,"records;",evidenceCount,"evidence references; SHA-256",hash);
const langs = [
 ["nb","nb","Norsk","Uavhengig OSINT-arkiv for Norge","Åpne kilder, kildekritikk og dokumentanalyse. Originale analyser for norske og internasjonale lesere."],
 ["sv","sv","Svenska","Oberoende OSINT-arkiv för Sverige","Öppna källor, källkritik och dokumentanalys. Rapporterna visas på originalspråket."],
 ["da","da","Dansk","Uafhængigt OSINT-arkiv for Danmark","Åbne kilder, kildekritik og dokumentanalyse. Rapporterne vises på originalsproget."],
 ["en-gb","en-GB","English (UK)","Independent OSINT archive for UK and international readers","Open sources, source evaluation and document analysis. Reports are available in their original languages."],
 ["tr","tr","Türkçe","Bağımsız OSINT ve belge analiz arşivi","Türkiye ve uluslararası okuyucular için açık kaynak istihbaratı, kaynak değerlendirmesi ve belge analizleri. Raporlar özgün dilindedir."],
 ["ru","ru","Русский","Независимый архив OSINT","Открытые источники, проверка источников и анализ документов. Материалы доступны на языке оригинала."],
 ["nl","nl","Nederlands","Onafhankelijk OSINT-archief","Open bronnen, bronbeoordeling en documentanalyse voor Nederland en België. Rapporten blijven in de oorspronkelijke taal."],
 ["fr","fr","Français","Archives OSINT indépendantes","Sources ouvertes et analyse documentaire pour la Belgique, le Luxembourg, Monaco et les lecteurs internationaux. Rapports en langue originale."],
 ["de","de","Deutsch","Unabhängiges OSINT-Archiv","Offene Quellen und Dokumentenanalyse für Liechtenstein, Luxemburg und internationale Leser. Berichte in der Originalsprache."],
 ["es","es","Español","Archivo OSINT independiente","Fuentes abiertas y análisis documental para España y lectores internacionales. Informes en su idioma original."]
];
const routes = [{loc:"/"},{loc:"/uskyld-analyse.html"},{loc:"/sitemap.html"}];
const alternate = '<link rel="alternate" hreflang="x-default" href="'+origin+'/">'+langs.map(([slug,lang])=>'<link rel="alternate" hreflang="'+lang+'" href="'+origin+'/languages/'+slug+'/">').join("");
const localeNav = '<nav class="locale-links" aria-label="Languages"><a href="/">Archive</a>'+langs.map(([slug,lang,label])=>'<a href="/languages/'+slug+'/" lang="'+lang+'" hreflang="'+lang+'">'+esc(label)+'</a>').join("")+'</nav>';
const sorted = [...rows].sort((a,b)=>b.id-a.id);
const linkList = records => '<ul class="archive-index">'+records.map(r=>'<li><a href="/records/'+r.id+'/" lang="'+(detectLanguage(r)==="unknown"?"und":detectLanguage(r))+'">'+esc(r.title)+'</a> <small>#'+r.id+'</small></li>').join("")+'</ul>';
const csp = "default-src 'none'; script-src 'self'; script-src-attr 'none'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'";
function page({lang,title,description,loc,body,alternates="",schema}) {
  return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+esc(csp)+'"><meta name="referrer" content="strict-origin-when-cross-origin"><title>'+esc(title)+'</title><meta name="description" content="'+esc(description)+'"><meta name="robots" content="index, follow"><link rel="canonical" href="'+origin+loc+'">'+alternates+'<meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+origin+loc+'"><meta property="og:type" content="'+(schema?.["@type"]==="Article"?"article":"website")+'"><meta name="twitter:card" content="summary"><link rel="stylesheet" href="/site-legacy.css"><link rel="stylesheet" href="/theme.css">'+(schema?'<script type="application/ld+json">'+json(schema)+'</script>':'')+'</head><body class="bg-osint-dark text-osint-text"><main class="site-width archive-main static-document"><a href="/">Nordic FactShield Norway · Archive</a>'+body+localeNav+'<p><a href="/sitemap.html">Site map</a> · <a href="/uskyld-analyse.html">Uskyld Analyse</a></p></main></body></html>';
}
const markdown = row => renderToStaticMarkup(React.createElement(Markdown,{remarkPlugins:[remarkGfm],components:{
  a:({children,href})=>href?React.createElement("a",{href,rel:"noopener noreferrer"},children):React.createElement("span",null,children),
  img:({alt,src})=>React.createElement("span",null,alt||"Image",src?React.createElement("a",{href:src,rel:"noopener noreferrer"}," — View source"):null)
}},row.content));
const docs = new Map();
for (const row of sorted) {
 const loc="/records/"+row.id+"/";
 const language=detectLanguage(row); const lang=language==="unknown"?"und":language;
 const description=previewText(row.content,160)||row.title;
 const schema={"@context":"https://schema.org","@type":"Article",headline:row.title,description,mainEntityOfPage:origin+loc,publisher:{"@type":"Organization",name:"Nordic FactShield"},...(language==="unknown"?{}:{inLanguage:lang}),...(row.author?{author:{"@type":"Person",name:row.author}}:{})};
 // A date without a timezone is preserved as supplied; no invented publication timezone.
 const body='<article class="detail-sheet record-detail"><div class="record-topline">RECORD #'+row.id+'</div><h1 class="record-title">'+esc(row.title)+'</h1><dl class="record-meta"><div><dt>Date</dt><dd>'+esc(row.date??"Date not provided")+'</dd></div><div><dt>Author</dt><dd>'+esc(row.author??"Author not provided")+'</dd></div></dl><div class="report-content">'+markdown(row)+'</div>'+(row.files?.length?'<section class="evidence-files"><h2>Evidence files</h2><ul>'+row.files.map(f=>'<li>'+esc(f)+'</li>').join("")+'</ul></section>':'')+'</article>';
 docs.set(loc,page({lang,title:row.title+" | Nordic FactShield",description,loc,body,schema}));routes.push({loc});
}
for(const [slug,lang,label,title,description] of langs) {
 const loc="/languages/"+slug+"/";const body='<h1>'+esc(title)+'</h1><p>'+esc(description)+'</p><p><a href="/">'+rows.length+' — Nordic FactShield archive</a></p>'+linkList(sorted);
 docs.set(loc,page({lang,title:title+" | Nordic FactShield",description,loc,body,alternates:alternate}));routes.push({loc});
}
docs.set("/sitemap.html",page({lang:"en",title:"Site map | Nordic FactShield",description:"Complete archive index of original reports.",loc:"/sitemap.html",body:"<h1>Complete archive index ("+rows.length+")</h1>"+linkList(sorted)}));
if(docs.size!==rows.length+langs.length+1 || routes.length!==rows.length+langs.length+3) throw Error("SEO coverage mismatch");
for(const [loc,html] of docs) if(!html.includes('href="'+origin+loc+'"')||!html.includes("<h1")) throw Error("Missing canonical or heading");
if(process.argv.includes("--check")) {console.log("Validated",docs.size,"static documents and",routes.length,"sitemap routes");}
else {
 for (const [loc,html] of docs) {const target=path.join("dist",loc.endsWith("/")?loc+"index.html":loc);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,html);}
 const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+routes.map(({loc})=>'<url><loc>'+esc(origin+loc)+'</loc></url>').join("\n")+"\n</urlset>\n";
 await writeFile("dist/sitemap.xml",xml);await writeFile("dist/sitemap.xml.gz",gzipSync(xml));await writeFile("dist/urllist.txt",routes.map(({loc})=>origin+loc).join("\n")+"\n");
 let home=await read("dist/index.html");
 home=home.replace(/<link rel="alternate"[^>]*hreflang="x-default"[^>]*>/,alternate);
 if(!home.includes("hreflang=\"nb\""))home=home.replace("</head>",alternate+"</head>");
 home=home.replace(/<div id="root"><\/div>/,'<div id="root"><main class="site-width archive-main"><h1>Nordic FactShield Norway — Independent OSINT Archive</h1><p>'+rows.length+' original archive records.</p>'+localeNav+'<p><a href="/sitemap.html">Complete archive index</a> · <a href="/uskyld-analyse.html">Uskyld Analyse</a></p>'+linkList(sorted.slice(0,12))+'</main></div>');
 await writeFile("dist/index.html",home);
 console.log("Generated",docs.size,"static documents and",routes.length,"sitemap routes");
}
