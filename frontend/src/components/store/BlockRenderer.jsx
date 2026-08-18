import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { api, mediaUrl } from "@/lib/api";
import ProductGridBlock from "@/components/store/ProductGridBlock";

function youtubeEmbed(url) {
  const m = (url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : url;
}

function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await api.post("/newsletter", { email });
    } catch {}
    setDone(true);
    setBusy(false);
  };

  if (done) {
    return <p className="text-sm font-medium" data-testid="newsletter-success">Tak! Du er nu tilmeldt nyhedsbrevet.</p>;
  }

  return (
    <form onSubmit={submit} className="flex max-w-md mx-auto" data-testid="newsletter-form">
      <input type="email" required placeholder="Din e-mail" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="newsletter-email" className="flex-1 px-4 py-3.5 border border-border border-r-0 text-sm outline-none bg-white" />
      <button type="submit" disabled={busy} data-testid="newsletter-submit" className="bg-primary text-primary-foreground px-6 py-3.5 text-sm tracking-wide">{busy ? "…" : "Tilmeld"}</button>
    </form>
  );
}

function SocialEmbed({ snippet }) {
  const ref = useRef(null);
  const [allowed, setAllowed] = useState(() => {
    try {
      return !!JSON.parse(localStorage.getItem("dm_cookie_consent") || "null")?.marketing;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onChange = () => {
      try {
        setAllowed(!!JSON.parse(localStorage.getItem("dm_cookie_consent") || "null")?.marketing);
      } catch {}
    };
    window.addEventListener("dm-consent-changed", onChange);
    return () => window.removeEventListener("dm-consent-changed", onChange);
  }, []);

  useEffect(() => {
    if (!allowed || !ref.current) return;
    ref.current.innerHTML = "";
    const parsed = new DOMParser().parseFromString(snippet, "text/html");
    [...parsed.body.childNodes].forEach((node) => {
      if (node.nodeName === "SCRIPT") {
        const el = document.createElement("script");
        [...node.attributes].forEach((a) => el.setAttribute(a.name, a.value));
        el.textContent = node.textContent;
        ref.current.appendChild(el);
      } else {
        ref.current.appendChild(node.cloneNode(true));
      }
    });
  }, [allowed, snippet]);

  if (!allowed) {
    return (
      <p className="text-sm text-muted-foreground text-center" data-testid="social-embed-consent">
        Feedet vises, når du har accepteret cookies.
      </p>
    );
  }
  return <div ref={ref} data-testid="social-embed" />;
}

export default function BlockRenderer({ blocks }) {
  return (
    <>
      {(blocks || []).map((b, i) => (
        <Block key={b.id || i} block={b} />
      ))}
    </>
  );
}

function Block({ block }) {
  const d = block.data || {};
  switch (block.type) {
    case "hero":
      return (
        <section data-testid="block-hero" className="relative min-h-[70vh] flex items-end overflow-hidden">
          {d.image && <img src={mediaUrl(d.image)} alt="" className="absolute inset-0 w-full h-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
          <div className="relative max-w-7xl mx-auto px-6 lg:px-12 pb-16 md:pb-24 w-full">
            {d.overline && <p className="text-xs tracking-[0.2em] uppercase font-semibold text-white/90 mb-4">{d.overline}</p>}
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl tracking-tighter font-light text-white max-w-2xl leading-[1.05]">{d.heading}</h1>
            {d.button_text && (
              <Link to={d.button_url || "/shop"} className="inline-block mt-8 bg-white text-foreground px-8 py-3.5 text-sm tracking-wide hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
                {d.button_text}
              </Link>
            )}
          </div>
        </section>
      );
    case "heading_text":
      return (
        <section data-testid="block-heading-text" className={`max-w-[760px] mx-auto px-6 py-16 md:py-20 ${d.align === "center" ? "text-center" : ""}`}>
          {d.overline && <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-3">{d.overline}</p>}
          {d.heading && <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl tracking-tight mb-5">{d.heading}</h2>}
          {d.text && <p className="text-muted-foreground leading-relaxed whitespace-pre-line">{d.text}</p>}
        </section>
      );
    case "image_text":
      return (
        <section data-testid="block-image-text" className="max-w-[1100px] mx-auto px-6 py-16 md:py-20 grid md:grid-cols-2 gap-10 lg:gap-16 items-center">
          <div className={d.reverse ? "md:order-2" : ""}>
            {d.image && <img src={mediaUrl(d.image)} alt="" className="w-full object-cover" />}
          </div>
          <div className={d.reverse ? "md:order-1" : ""}>
            {d.overline && <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-3">{d.overline}</p>}
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl tracking-tight mb-5">{d.heading}</h2>
            {d.text && <p className="text-muted-foreground leading-relaxed whitespace-pre-line mb-6">{d.text}</p>}
            {d.button_text && (
              <Link to={d.button_url || "/"} className="inline-block bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
                {d.button_text}
              </Link>
            )}
          </div>
        </section>
      );
    case "features":
      return (
        <section data-testid="block-features" className="max-w-[1100px] mx-auto px-6 py-16 md:py-20">
          {d.heading && <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl tracking-tight text-center mb-12">{d.heading}</h2>}
          <div className="grid sm:grid-cols-3 gap-10">
            {(d.items || []).map((it, i) => (
              <div key={i} className="text-center">
                <div className="w-14 h-14 border border-foreground rounded-full mx-auto mb-5 flex items-center justify-center font-serif text-2xl">{i + 1}</div>
                <h3 className="font-serif text-xl mb-2">{it.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{it.text}</p>
              </div>
            ))}
          </div>
        </section>
      );
    case "gallery":
      return (
        <section data-testid="block-gallery" className="max-w-[1100px] mx-auto px-6 py-16">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {(d.images || []).map((src, i) => (
              <img key={i} src={mediaUrl(src)} alt="" className="w-full aspect-square object-cover" />
            ))}
          </div>
        </section>
      );
    case "cta":
      return (
        <section data-testid="block-cta" className={`py-16 md:py-20 px-6 text-center ${d.dark ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
          <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl tracking-tight mb-4">{d.heading}</h2>
          {d.text && <p className={`mb-8 max-w-xl mx-auto leading-relaxed ${d.dark ? "text-white/70" : "text-muted-foreground"}`}>{d.text}</p>}
          {d.button_text && (
            <Link to={d.button_url || "/shop"} className={`inline-block px-8 py-3.5 text-sm tracking-wide hover:-translate-y-0.5 hover:shadow-md transition-all duration-300 ${d.dark ? "bg-white text-foreground" : "bg-primary text-primary-foreground"}`}>
              {d.button_text}
            </Link>
          )}
        </section>
      );
    case "quote":
      return (
        <section data-testid="block-quote" className="max-w-[760px] mx-auto px-6 py-16 text-center">
          <p className="font-serif text-2xl italic leading-relaxed mb-4">"{d.text}"</p>
          {d.author && <p className="text-xs tracking-[0.2em] uppercase text-muted-foreground">— {d.author}</p>}
        </section>
      );
    case "faq":
      return (
        <section data-testid="block-faq" className="max-w-[760px] mx-auto px-6 py-16">
          {d.heading && <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl tracking-tight text-center mb-10">{d.heading}</h2>}
          {(d.items || []).map((it, i) => (
            <details key={i} className="border-b border-border py-5">
              <summary className="font-semibold cursor-pointer text-sm">{it.q}</summary>
              <p className="text-sm text-muted-foreground leading-relaxed mt-3 whitespace-pre-line">{it.a}</p>
            </details>
          ))}
        </section>
      );
    case "social_feed": {
      const feedItems = d.items || [];
      return (
        <section key={block.id} className="max-w-7xl mx-auto px-6 lg:px-12 py-14" data-testid="block-social-feed">
          {d.heading && <h2 className="font-serif text-3xl tracking-tighter font-light text-center mb-2">{d.heading}</h2>}
          {d.text && <p className="text-muted-foreground text-center text-sm mb-8">{d.text}</p>}
          {d.embed_snippet ? (
            <SocialEmbed snippet={d.embed_snippet} />
          ) : feedItems.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {feedItems.map((item, i) => {
                const img = <img src={mediaUrl(item.image)} alt="" className="w-full aspect-square object-cover hover:opacity-90 transition-opacity" />;
                return item.link ? (
                  <a key={i} href={item.link} target="_blank" rel="noopener noreferrer" data-testid={`social-feed-item-${i}`}>{img}</a>
                ) : (
                  <div key={i} data-testid={`social-feed-item-${i}`}>{img}</div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center">Tilføj opslag eller en embed-kode i side-editoren.</p>
          )}
        </section>
      );
    }
    case "newsletter":
      return (
        <section data-testid="block-newsletter" className="bg-muted py-16 md:py-20 px-6 text-center">
          <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl tracking-tight mb-4">{d.heading}</h2>
          {d.text && <p className="text-muted-foreground mb-8">{d.text}</p>}
          <NewsletterForm />
        </section>
      );
    case "video":
      if (!d.url) return null;
      return (
        <section data-testid="block-video" className="max-w-[900px] mx-auto px-6 py-16">
          <div className="relative pb-[56.25%] h-0 overflow-hidden">
            <iframe src={youtubeEmbed(d.url)} title="Video" className="absolute inset-0 w-full h-full border-0" allowFullScreen />
          </div>
        </section>
      );
    case "button":
      return (
        <div data-testid="block-button" className="text-center py-8 px-6">
          <Link to={d.url || "/"} className="inline-block bg-primary text-primary-foreground px-8 py-3.5 text-sm tracking-wide hover:-translate-y-0.5 hover:shadow-md transition-all duration-300">
            {d.text}
          </Link>
        </div>
      );
    case "spacer":
      return <div style={{ height: d.height || 80 }} />;
    case "contact_info":
      return (
        <section data-testid="block-contact-info" className="max-w-[1100px] mx-auto px-6 py-16 grid sm:grid-cols-3 gap-10 text-center">
          {[["E-mail", d.email], ["Telefon", d.phone], ["Adresse", d.address]].map(([label, val]) => (
            <div key={label}>
              <p className="text-xs tracking-[0.2em] uppercase font-semibold mb-2">{label}</p>
              <p className="text-muted-foreground">{val || "—"}</p>
            </div>
          ))}
        </section>
      );
    case "product_grid":
      return (
        <section data-testid="block-product-grid" className="py-10">
          {d.heading && <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl tracking-tight max-w-7xl mx-auto px-6 lg:px-12 mb-8">{d.heading}</h2>}
          <ProductGridBlock category={d.category || "all"} limit={parseInt(d.limit) || 6} columns={String(d.columns || "3")} />
        </section>
      );
    case "categories":
      return <CategoriesBlock heading={d.heading} />;
    default:
      return null;
  }
}

function CategoriesBlock({ heading }) {
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    api.get("/categories").then((r) => setCategories(r.data)).catch(() => {});
  }, []);
  if (categories.length === 0) return null;
  return (
    <section data-testid="block-categories" className="max-w-7xl mx-auto px-6 lg:px-12 py-16">
      {heading && <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl tracking-tight mb-12">{heading}</h2>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {categories.map((c) => (
          <Link key={c.id} to={`/shop?kategori=${c.slug}`} className="block border border-border p-10 hover:-translate-y-1 hover:shadow-md transition-all duration-300 bg-card">
            <p className="font-serif text-2xl">{c.name}</p>
            <p className="text-sm text-muted-foreground mt-2 flex items-center gap-1">Se produkter <ArrowRight weight="light" className="w-4 h-4" /></p>
          </Link>
        ))}
      </div>
    </section>
  );
}
