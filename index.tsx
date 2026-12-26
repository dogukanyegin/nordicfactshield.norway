import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { LANGUAGES, indexPosts, filterAndSort, formatDate, previewText, validatePosts, type Post, type SortOrder } from "./archive";
import React, { useMemo, useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { ChevronLeft, ChevronRight, Paperclip, ShieldCheck, Database, Search, ArrowUpRight, X } from "lucide-react";

import { loadArchive } from "./static-archive";

/**
 * =========================
 * TYPES & HELPERS
 * =========================
 */


function excerpt(text: string, max = 420) {
  const s = (text ?? "").trim();
  if (s.length <= max) return s;
  return s.slice(0, max).trimEnd() + "…";
}

/**
 * =========================
 * SEO: Dynamic meta per view (Home / Post detail)
 * NO / SE / DK / EU / TR odaklı
 * =========================
 */

function setMetaTag(attr: "name" | "property", key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function useSEO(title: string, description: string) {
  useEffect(() => {
    document.title = title;
    setMetaTag("name", "description", description);
    setMetaTag("property", "og:title", title);
    setMetaTag("property", "og:description", description);
    setMetaTag("name", "twitter:title", title);
    setMetaTag("name", "twitter:description", description);
  }, [title, description]);
}

const PAGE_SIZE = 12;
const App = () => {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("all");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [page, setPage] = useState(1);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const lastOpened = useRef<number | null>(null);
  const listScroll = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 45000);
    let cancelled = false;
    const load = async () => {
      setLoading(true); setLoadError(false);
      try {
        const validated = validatePosts(await loadArchive(controller.signal));
        if (!cancelled) setPosts(validated);
      } catch { if (!cancelled) setLoadError(true); }
      finally { window.clearTimeout(timeout); if (!cancelled) setLoading(false); }
    };
    void load();
    return () => { cancelled = true; window.clearTimeout(timeout); controller.abort(); };
  }, [attempt]);

  const indexed = useMemo(() => indexPosts(posts), [posts]);
  const results = useMemo(() => filterAndSort(indexed, query, language, sort), [indexed, query, language, sort]);
  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = results.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const active = indexed.find(item => item.post.id === activeId);
  const counts = useMemo(() => new Map(LANGUAGES.map(lang => [lang.code, indexed.filter(p => p.language === lang.code).length])), [indexed]);
  const languageName = (code: string) => LANGUAGES.find(lang => lang.code === code)?.label ?? code;

  useEffect(() => {
    if (activeId !== null) { window.scrollTo(0, 0); detailHeading.current?.focus({ preventScroll: true }); }
    else if (lastOpened.current !== null) {
      document.getElementById(`open-${lastOpened.current}`)?.focus({ preventScroll: true });
      window.scrollTo(0, listScroll.current);
    }
  }, [activeId]);

  const openPost = (id: number) => { listScroll.current = window.scrollY; lastOpened.current = id; setActiveId(id); };
  const resetFilters = () => { setQuery(""); setLanguage("all"); setSort("newest"); setPage(1); };
  const goPage = (next: number) => { setPage(next); resultHeading.current?.scrollIntoView({ block: "start" }); resultHeading.current?.focus({ preventScroll: true }); };
  useSEO(active ? `${active.post.title} | Nordic FactShield` : "Nordic FactShield Norway | Independent OSINT Archive",
    active ? excerpt(active.post.content, 160) : "Independent open-source intelligence and document analysis archive for Nordic countries, Europe, Türkiye, Russia and international readers.");

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="site-header">
      <div className="site-width masthead">
        <button className="brand" onClick={() => setActiveId(null)} aria-label="Nordic FactShield home">
          <span className="brand-symbol"><ShieldCheck size={25} aria-hidden="true" /></span>
          <span>NordicFact<span className="brand-accent">Shield</span><small>NORWAY · INDEPENDENT OSINT</small></span>
        </button>
        <nav aria-label="Main navigation" className="site-nav">
          <button aria-current={!active ? "page" : undefined} onClick={() => setActiveId(null)}>Archive</button>
          <a href="./uskyld-analyse.html">Uskyld Analyse <ArrowUpRight size={14} aria-hidden="true" /></a><a href="./sitemap.html">Site map</a>
        </nav>
      </div>
      <div className="site-width header-intro">
        <span className="eyebrow">OPEN SOURCES. TRANSPARENT METHODS.</span>
        <h1>Global Intelligence Archive<span className="heading-dot">.</span></h1>
        <details className="about-archive"><summary>About Nordic FactShield</summary><p>Nordic FactShield is an independent, non-partisan OSINT and digital investigation initiative.

We are not affiliated with any government, intelligence agency, political organization, or media institution.

Our work is based on open-source intelligence, data analysis, and transparent methodologies.We analyze high-profile cases, including the Epstein network, using verifiable data and open-source intelligence. 

Being mentioned in investigative documents does not equate to criminal involvement. Our work focuses on separating verified facts from speculation, misinformation, and narrative distortion.</p></details>
      </div>
    </header>

    <main id="main-content" className="site-width archive-main">
      {active ? <section className="record-detail" aria-labelledby="record-title" lang={active.language === "unknown" ? undefined : active.language}>
        <button className="back-button" onClick={() => setActiveId(null)}><ChevronLeft size={17} aria-hidden="true" /> Back to archive</button>
        <div className="detail-sheet">
          <div className="record-topline"><span className="record-id">RECORD #{active.post.id}</span><span className="language-badge" title="Language estimated from the text">{languageName(active.language)}</span></div>
          <h2 id="record-title" className="record-title" ref={detailHeading} tabIndex={-1}>{active.post.title}</h2>
          <dl className="record-meta"><div><dt>Date</dt><dd>{formatDate(active.post.date)}</dd></div><div><dt>Author</dt><dd>{active.post.author}</dd></div></dl>
          <div className="report-content"><Markdown remarkPlugins={[remarkGfm]} components={{
            a: ({ children, href }) => href ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <span>{children}</span>,
            img: ({ alt, src }) => <span className="image-reference">{alt || "Image"}{src ? <> — <a href={src} target="_blank" rel="noopener noreferrer">View source</a></> : null}</span>,
          }}>{active.post.content}</Markdown></div>
          {active.post.files.length > 0 && <section className="evidence-files"><h3><Paperclip size={17} aria-hidden="true" /> Evidence files <span>{active.post.files.length}</span></h3><ul>{active.post.files.map((file, index) => <li key={index}>{file}</li>)}</ul></section>}
        </div>
      </section> : <>
        <section className="archive-tools" aria-label="Search and filter archive">
          <div className="tools-heading"><h2><Database size={18} aria-hidden="true" /> Browse the archive</h2><span>{loading ? "Loading records…" : loadError ? "Connection unavailable" : `${posts.length} records`}</span></div>
          <div className="filter-grid">
            <div className="search-field"><label htmlFor="archive-search">Search</label><div className="search-input"><Search size={18} aria-hidden="true" /><input id="archive-search" type="search" autoComplete="off" maxLength={300} placeholder="Title, text, analyst or record number…" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} /></div></div>
            <div><label htmlFor="archive-language">Language</label><select id="archive-language" value={language} onChange={e => { setLanguage(e.target.value); setPage(1); }}><option value="all">All languages</option>{LANGUAGES.filter(lang => (counts.get(lang.code) ?? 0) > 0).map(lang => <option key={lang.code} value={lang.code}>{lang.label} ({counts.get(lang.code)})</option>)}</select></div>
            <div><label htmlFor="archive-sort">Sort by</label><select id="archive-sort" value={sort} onChange={e => { setSort(e.target.value as SortOrder); setPage(1); }}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="az">Alphabetical A–Z</option><option value="za">Alphabetical Z–A</option><option value="language">Language, then title</option></select></div>
          </div>
          <p className="filter-note">Search covers the full record text. Language labels are estimated automatically.</p>
        </section>
        <div className="results-bar"><h2 ref={resultHeading} tabIndex={-1} id="results-heading" aria-live="polite">{loading ? "Loading archive…" : loadError ? "Archive unavailable" : `${results.length} ${results.length === 1 ? "record" : "records"}${query || language !== "all" ? " found" : " in the archive"}`}</h2>{(query || language !== "all" || sort !== "newest") && <button className="reset-button" onClick={resetFilters}><X size={14} aria-hidden="true" /> Reset filters</button>}</div>
        {loadError ? <div className="empty-state" role="alert"><h3>We couldn’t load the archive.</h3><p>Check your connection and try again.</p><button className="primary-button" onClick={() => setAttempt(value => value + 1)}>Try again</button></div>
        : loading ? <div className="loading-grid" aria-label="Loading records" aria-busy="true">{[0,1,2,3].map(i => <div key={i} className="skeleton-card" />)}</div>
        : !results.length ? <div className="empty-state"><Search size={28} aria-hidden="true" /><h3>{posts.length ? "No matching records" : "The archive is currently empty"}</h3><p>{posts.length ? "Try a different search or choose another language." : "Published records will appear here."}</p>{posts.length > 0 && <button className="primary-button" onClick={resetFilters}>Clear filters</button>}</div>
        : <><div className="records-grid" aria-labelledby="results-heading">{visible.map(({ post, language: postLanguage }) => <article className="archive-card" key={post.id} lang={postLanguage === "unknown" ? undefined : postLanguage}>
          <div className="record-topline"><span className="record-id">RECORD #{post.id}</span><span className="language-badge" title="Language estimated from the text">{languageName(postLanguage)}</span></div>
          <h3><a id={`open-${post.id}`} className="card-title" href={`./records/${post.id}/`} onClick={e => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0) { e.preventDefault(); openPost(post.id); } }} title={post.title}>{post.title}</a></h3>
          <dl className="card-meta"><div><dt>Date</dt><dd>{formatDate(post.date)}</dd></div><div><dt>Author</dt><dd>{post.author}</dd></div></dl>
          <p className="card-preview">{previewText(post.content)}</p>
          <div className="card-bottom"><a className="read-record" aria-label={`Read record #${post.id}`} href={`./records/${post.id}/`}>Read full analysis <ArrowUpRight size={17} aria-hidden="true" /></a><span>{post.files.length > 0 ? <><Paperclip size={13} aria-hidden="true" /> {post.files.length}</> : null}</span></div>
        </article>)}</div>
        <nav className="archive-pagination" aria-label="Archive pages"><button disabled={currentPage === 1} onClick={() => goPage(currentPage - 1)}><ChevronLeft size={17} aria-hidden="true" /> Previous</button><span>Page <strong>{currentPage}</strong> of {totalPages}<small>{(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, results.length)} of {results.length}</small></span><button disabled={currentPage === totalPages} onClick={() => goPage(currentPage + 1)}>Next <ChevronRight size={17} aria-hidden="true" /></button></nav></>}
      </>}
    </main>
    <footer className="site-footer"><div className="site-width"><span><ShieldCheck size={17} aria-hidden="true" /> Nordic FactShield · Norway</span><span>© 2026 FactShield.no | Sealed Intelligence</span><nav aria-label="International editions" className="locale-links">{[["nb","Norsk"],["sv","Svenska"],["da","Dansk"],["en-gb","English (UK)"],["tr","Türkçe"],["ru","Русский"],["nl","Nederlands"],["fr","Français"],["de","Deutsch"],["es","Español"]].map(([code,label]) => <a key={code} href={`./languages/${code}/`}>{label}</a>)}<a href="/about.html">About &amp; public sources</a><a href="https://houseofyegin.se/publications.html">Author publications</a></nav></div></footer>
  </div>;
};

const root = createRoot(document.getElementById("root")!);
root.render(<App />);
