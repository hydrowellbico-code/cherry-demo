/* eslint-disable @next/next/no-html-link-for-pages, @next/next/no-img-element -- store pages are full document loads (the theme.js chrome boots on each one) and images are the local static copies of the Shopify CDN files */
import { BASE, withBase } from "@/lib/base";
import { optionKind, type PdpModel, type Card } from "@/lib/pepper-pdp";
import { formatPrice, products } from "@/lib/products";
import {
  Arrow,
  Check,
  Chevron,
  Filter,
  Heart,
  Minus,
  Plus,
  ReturnBox,
  ReturnIcon,
  Ruler,
  Search,
  ShipIcon,
  StarDefs,
  Stars,
} from "./icons";

/**
 * Cherry product page rebuilt with the layout of wearpepper.com product pages (server markup).
 * Behaviour (gallery swipe, Flickity-like carousels, sticky add to cart, variant switching, cart, accordions,
 * reviews, recently viewed) lives in /public/pdp/pepper-pdp.js, styles in pepper-pdp.css (scoped to .pdp-p).
 */

const REVIEWS_PER_PAGE = 5;

export function reviewDate(time: number) {
  const d = new Date(time);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCMonth() + 1)}/${p(d.getUTCDate())}/${String(d.getUTCFullYear()).slice(2)}`;
}

function valueAvailable(m: PdpModel, position: number, value: string) {
  // Shopify `product_option_value.available` given the options selected before it
  const sel = m.variant.options;
  return m.product.variants.some(
    (v) => v.available && v.options[position] === value && sel.slice(0, position).every((s, i) => v.options[i] === s),
  );
}

function Price({ price, compareAt }: { price: number; compareAt: number | null }) {
  const sale = compareAt && compareAt > price;
  return (
    <div className="pp-price" data-pp-price>
      <span className={sale ? "is-sale" : undefined}>{formatPrice(price)}</span>
      {sale ? <s>{formatPrice(compareAt)}</s> : null}
    </div>
  );
}

function Breadcrumbs({ m }: { m: PdpModel }) {
  return (
    <nav className="pp-crumbs" aria-label="Breadcrumb">
      {m.breadcrumb.map((c, i) => (
        <span key={c.href}>
          <a href={c.href}>{c.label}</a>
          {i < m.breadcrumb.length - 1 ? <span aria-hidden="true">/</span> : null}
        </span>
      ))}
    </nav>
  );
}

function TitleBlock({ m }: { m: PdpModel }) {
  return (
    <>
      <Breadcrumbs m={m} />
      <div className="pp-title">
        <h1>{m.product.title}</h1>
      </div>
      <div className="pp-price-row">
        <div className="pp-price-wrap">
          <Price price={m.variant.price} compareAt={m.variant.compareAtPrice} />
          <a className="pp-badge-stars" href="#pp-reviews">
            <Stars rating={m.rating.value} />
            <span>
              {m.rating.value.toFixed(2)} ({m.rating.count})
            </span>
          </a>
        </div>
      </div>
      <div className="pp-headline">
        <p>{m.subtitle}</p>
      </div>
    </>
  );
}

export function SizePills({
  name,
  values,
  selected,
  available,
  form,
}: {
  name: string;
  values: string[];
  selected: string | null;
  available?: (v: string) => boolean;
  form?: string;
}) {
  return (
    <div className="pp-pills">
      {values.map((v) => {
        const ok = available ? available(v) : true;
        const id = `pp-${name}-${v}`;
        return (
          <span key={v} className={`pp-pill${ok ? "" : " is-soldout"}${selected === v ? " is-checked" : ""}`}>
            <input type="radio" id={id} name={name} value={v} defaultChecked={selected === v} form={form} />
            <label htmlFor={id}>
              {v}
              {ok ? null : <span className="pp-sr-only">Variant sold out or unavailable</span>}
            </label>
          </span>
        );
      })}
    </div>
  );
}

function variantLabel(title: string) {
  return title.replace(" / ", " / ");
}

function GgwCard({ c }: { c: Card }) {
  return (
    <div className="pp-cell">
      <div className="pp-ggw-card" data-pp-card>
        <a className="pp-img" href={`${BASE}/products/${c.handle}`} draggable={false}>
          <img src={c.image} alt={c.title} loading="lazy" draggable={false} />
        </a>
        <div className="pp-cinfo">
          <a className="pp-ctitle" href={`${BASE}/products/${c.handle}`}>
            {c.title}
          </a>
          <div className="pp-cprice">
            {formatPrice(c.price)}
            {c.compareAt && c.compareAt > c.price ? <s>{formatPrice(c.compareAt)}</s> : null}
          </div>
        </div>
        <select className="pp-select" aria-label={`${c.title} size`} defaultValue={c.defaultVariant} data-pp-variant>
          {c.variants.map((v) => (
            <option key={v.id} value={v.id} disabled={!v.available}>
              {variantLabel(v.title)}
              {v.available ? "" : " - Sold out"}
            </option>
          ))}
        </select>
        <button type="button" className="pp-quick" data-pp-quick>
          <span>Quick Add</span>
        </button>
      </div>
    </div>
  );
}

function MtlCard({ c }: { c: Card }) {
  return (
    <div className="pp-cell">
      <div className="pp-mtl-card" data-pp-card>
        <a className="pp-img" href={`${BASE}/products/${c.handle}`} draggable={false}>
          <img src={c.image} alt={c.title} loading="lazy" draggable={false} />
        </a>
        <div className="pp-cinfo">
          <a className="pp-ctitle" href={`${BASE}/products/${c.handle}`}>
            {c.title}
          </a>
          <span className="pp-cprice">{formatPrice(c.price)}</span>
        </div>
        <select className="pp-select" aria-label={`${c.title} size`} defaultValue={c.defaultVariant} data-pp-variant>
          {c.variants.map((v) => (
            <option key={v.id} value={v.id} disabled={!v.available}>
              {variantLabel(v.title)}
            </option>
          ))}
        </select>
        <button type="button" className="pp-btn" data-pp-quick disabled={!c.available}>
          {c.available ? "Add to cart" : "Sold out"}
        </button>
      </div>
    </div>
  );
}

export function CarouselShell({
  children,
  options,
  className,
}: {
  children: React.ReactNode;
  options: Record<string, unknown>;
  className?: string;
}) {
  return (
    <div className={`pp-car ${className ?? ""}`} data-pp-carousel={JSON.stringify(options)}>
      <button type="button" className="pp-car-btn is-prev" aria-label="Previous" data-pp-prev>
        <Arrow dir="left" />
      </button>
      <div className="pp-car-vp">
        <div className="pp-car-slider">{children}</div>
      </div>
      <button type="button" className="pp-car-btn is-next" aria-label="Next" data-pp-next>
        <Arrow dir="right" />
      </button>
      <ol className="pp-car-dots" />
    </div>
  );
}

export function Gallery({ images, alt, thumbs = true, fav = true }: { images: string[]; alt: string; thumbs?: boolean; fav?: boolean }) {
  return (
    <div className="pp-gallery" data-pp-gallery>
      {thumbs ? (
        <div className="pp-thumbs">
          {images.map((src, i) => (
            <button key={src + i} type="button" className={i === 0 ? "is-active" : undefined} aria-label={`Go to item ${i + 1}`} data-pp-thumb={i}>
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      ) : null}
      <div className="pp-swiper">
        <div className="pp-track">
          {images.map((src, i) => (
            <div className="pp-slide" key={src + i}>
              {fav ? (
                <button type="button" className="pp-fav" aria-label="Add to wishlist" data-pp-fav>
                  <Heart />
                </button>
              ) : null}
              <img src={src} alt={alt} loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : undefined} draggable={false} />
            </div>
          ))}
        </div>
        <div className="pp-dots">
          {images.map((_, i) => (
            <button key={i} type="button" className={i === 0 ? "is-active" : undefined} aria-label={`Go to slide ${i + 1}`} />
          ))}
        </div>
        <div className="pp-arrows">
          <button type="button" aria-label="Previous slide" data-pp-gprev>
            <Arrow dir="left" />
          </button>
          <button type="button" aria-label="Next slide" data-pp-gnext>
            <Arrow dir="right" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ReviewItem({ r }: { r: PdpModel["reviews"]["reviews"][number] }) {
  return (
    <div className="pp-rev-item">
      <Stars rating={r.rating} />
      <div className="pp-rev-who">
        <div className="pp-rev-name">
          {r.name}
          {r.verified ? <span className="pp-rev-verified">Verified</span> : null}
        </div>
        <div className="pp-rev-date">{reviewDate(r.time)}</div>
      </div>
      <div className="pp-rev-body">{r.text}</div>
      {r.itemType ? <div className="pp-rev-variant">Size: {r.itemType}</div> : null}
      {r.image ? (
        <button type="button" className="pp-rev-img" data-pp-review-img={r.id}>
          <img src={r.image} alt={`Review photo by ${r.name}`} loading="lazy" />
        </button>
      ) : null}
    </div>
  );
}

/**
 * Pepper's variant-radios: "Size" summary of the final selection, then Color (round swatches), Band Size and Cup
 * Size pills, then any other option. Same markup as shopify-theme/sections/pepper-main-product.liquid; behaviour in
 * pepper-pdp.js (VariantPicker). Colours are sibling products here (swatch links, instant soft switch).
 */
function VariantOptions({ m }: { m: PdpModel }) {
  const { product, variant } = m;
  const kinds = product.options.map((o) => optionKind(o.name));
  const band = kinds.indexOf("band");
  const cup = kinds.indexOf("cup");
  const summary = band >= 0 && cup >= 0 ? variant.options[band] + variant.options[cup] : "";
  const sizeGroup = (pos: number, findSize: boolean) => {
    const name = product.options[pos].name;
    const id = `pp-lbl-opt${pos}`;
    return (
      <div className="pp-size" role="radiogroup" aria-labelledby={id} key={pos}>
        <div className="pp-label" id={id}>
          <span>
            {name}: <span className="pp-val" data-pp-groupval={kinds[pos] === "band" || kinds[pos] === "cup" ? kinds[pos] : String(pos)}>{variant.options[pos]}</span>
          </span>
          {findSize ? (
            <a className="pp-findsize" href={`${BASE}/pages/size-quiz`}>
              <Ruler />
              <span>Find My Size</span>
            </a>
          ) : null}
        </div>
        <SizePills name={`pp-opt${pos}`} values={product.options[pos].values} selected={variant.options[pos]} available={(v) => valueAvailable(m, pos, v)} />
      </div>
    );
  };
  const others = kinds.map((k, i) => (k === "band" || k === "cup" ? -1 : i)).filter((i) => i >= 0);
  return (
    <div className="pp-options" data-pp-options>
      {summary ? (
        <div className="pp-size-summary">
          <span className="pp-label">
            Size:<span className="pp-val" data-pp-summary>{summary}</span>
          </span>
        </div>
      ) : null}

      <div className="pp-style">
        <span className="pp-label">Style:</span>
        <div className="pp-style-options">
          {m.styles.map((s) => (
            <a key={s.label} href={s.href} className={s.active ? "is-active" : undefined} aria-current={s.active ? "true" : undefined}>
              {s.label}
            </a>
          ))}
        </div>
      </div>

      {m.swatches.length ? (
        <div className="pp-color">
          <span className="pp-label">
            Color:<span className="pp-val">{m.colorName}</span>
          </span>
          <div className="pp-swatches">
            {m.swatches.map((s) => (
              <a key={s.handle} href={`${BASE}/products/${s.handle}`} className={`pp-swatch${s.active ? " is-active" : ""}`} title={s.name} aria-label={s.name}>
                <span style={{ background: s.color }} />
              </a>
            ))}
          </div>
        </div>
      ) : null}

      {band >= 0 ? sizeGroup(band, true) : null}
      {cup >= 0 ? sizeGroup(cup, band < 0) : null}
      {others.map((i) => sizeGroup(i, false))}
    </div>
  );
}

export function PepperPdp({ m, stickyMessage }: { m: PdpModel; stickyMessage: string }) {
  const { product, variant } = m;
  const images = product.images.map((i) => i.src);
  const reviews = m.reviews.reviews;
  const withPhotos = reviews.filter((r) => r.image);
  const pages = Math.max(1, Math.ceil(reviews.length / REVIEWS_PER_PAGE));
  const data = {
    handle: product.handle,
    title: product.title,
    optionNames: product.options.map((o) => o.name),
    variants: product.variants.map((v) => ({ id: v.id, options: v.options, available: v.available, price: v.price, compareAt: v.compareAtPrice })),
    variant: variant.id,
    reviews: reviews.map((r) => ({ ...r, date: reviewDate(r.time) })),
    perPage: REVIEWS_PER_PAGE,
    catalog: products.map((p) => ({
      handle: p.handle,
      title: p.title,
      image: p.images[0]?.src ?? "",
      price: formatPrice(Math.min(...p.variants.map((v) => v.price))),
    })),
  };
  const available = variant.available;

  return (
    <div className="pdp-p" data-pp-root>
      <StarDefs />
      <section className="pp-main" id="pp-main">
        <div className="pp-product">
          <div className="pp-mobile-top">
            <TitleBlock m={m} />
          </div>

          <div className="pp-media">
            <Gallery images={images} alt={product.title} />
          </div>

          <div className="pp-info">
            <div className="pp-info-inner">
              <div className="pp-desktop-only">
                <TitleBlock m={m} />
              </div>

              <VariantOptions m={m} />

              <div className="pp-form-container">
                <div className="pp-fit" dangerouslySetInnerHTML={{ __html: m.fitNote }} />

                <form className="pp-form" data-pp-form action={`${BASE}/cart/add`} method="post">
                  <input type="hidden" name="id" value={variant.id} data-pp-id />
                  <div className="pp-icon-line">
                    <ReturnBox />
                    <p>
                      <a href={`${BASE}/pages/return-policy`}>Easy returns within 14 days.</a>
                    </p>
                  </div>
                  <div className="pp-form-gap" />
                  <button type="submit" className="pp-atc" data-pp-atc disabled={!available}>
                    <span data-pp-atc-label>{available ? "Add to cart" : "Sold out"}</span>
                    <span data-pp-atc-price>{available ? `- ${formatPrice(variant.price)}` : ""}</span>
                  </button>
                </form>

                <div className="pp-messages">
                  <div className={`pp-stock${available ? "" : " is-out"}`} data-pp-stock>
                    <i />
                    <span>{available ? "In stock, ready for shipping" : "Sold out"}</span>
                  </div>
                </div>

                <div className="pp-ggw">
                  <h4>Complete Your Collection</h4>
                  <CarouselShell options={{ cellAlign: "left", wrapAround: true, groupCells: true, mobileOnly: true, prevNextButtons: false }}>
                    {m.ggw.map((c) => (
                      <GgwCard key={c.handle} c={c} />
                    ))}
                  </CarouselShell>
                </div>

                <div className="pp-bundle" data-pp-bundle>
                  <div className="pp-bundle-head">
                    <h3 className="pp-bundle-title">
                      <a href={m.bundle.href}>{m.bundle.title}</a>
                    </h3>
                    <div className="pp-bundle-badge">Bundle &amp; Save {m.bundle.save}%</div>
                  </div>
                  <div className="pp-bundle-body">
                    <a className="pp-bundle-img" href={m.bundle.href} tabIndex={-1} aria-hidden="true">
                      <img src={m.bundle.image} alt="" loading="lazy" />
                    </a>
                    <div className="pp-bundle-main">
                      <div className="pp-bundle-price">
                        <span>{formatPrice(m.bundle.price)}</span>
                        <s>{formatPrice(m.bundle.compareAt)}</s>
                      </div>
                      <a className="pp-btn pp-btn-sm" href={m.bundle.href}>
                        Customize This Bundle
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pp-acc-wrap" data-pp-accordions>
                {m.whatIsIt.text ? (
                  <div className="pp-acc-item is-open">
                    <button type="button" className="pp-acc-head" aria-expanded="true">
                      What Is It?
                      <span className="pp-acc-chev">
                        <Chevron />
                      </span>
                    </button>
                    <div className="pp-acc-more" style={{ height: "auto" }}>
                      <div className="pp-acc-body">
                        <p className="pp-wii-desc">{m.whatIsIt.text}</p>
                        <div className="pp-tiles">
                          {m.whatIsIt.tiles.map((t) => (
                            <div className="pp-tile" key={t.label}>
                              <img src={t.icon} alt="" />
                              <span>{t.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
                {m.accordions.map((a) => (
                  <div className="pp-acc-item" key={a.title}>
                    <button type="button" className="pp-acc-head" aria-expanded="false">
                      {a.title}
                      <span className="pp-acc-chev">
                        <Chevron />
                      </span>
                    </button>
                    <div className="pp-acc-more">
                      <div className="pp-acc-body" dangerouslySetInnerHTML={{ __html: a.html }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="pp-sticky is-hidden" data-pp-sticky>
          <div className="pp-sticky-inner">
            <div className="pp-sticky-details">
              <h2>{product.title}</h2>
              <Price price={variant.price} compareAt={null} />
            </div>
            <div className="pp-sticky-controls">
              <div className="pp-sticky-msg">
                <p>{stickyMessage}</p>
              </div>
              <a className="pp-btn" href="#pp-main" data-pp-sticky-atc>
                <span>Add to cart</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="pp-mtl">
        <div className="pp-page">
          <div className="pp-mtl-inner">
            <h2 className="pp-serif-title">Our Best Sellers</h2>
            <CarouselShell options={{ cellAlign: "left", wrapAround: true, groupCells: true }}>
              {m.moreToLove.map((c) => (
                <MtlCard key={c.handle} c={c} />
              ))}
            </CarouselShell>
          </div>
        </div>
      </section>

      <section className="pp-faq">
        <div className="pp-page">
          <div className="pp-faq-inner" data-pp-accordions>
            <h2 className="pp-serif-title">FAQ&apos;s</h2>
            {m.faq.map((f) => (
              <div className="pp-faq-item" key={f.q}>
                <button type="button" className="pp-faq-head" aria-expanded="false">
                  <span>{f.q}</span>
                  <span className="pp-faq-icon">
                    <span className="is-open">
                      <Plus />
                    </span>
                    <span className="is-close">
                      <Minus />
                    </span>
                  </span>
                </button>
                <div className="pp-acc-more">
                  <div dangerouslySetInnerHTML={{ __html: f.html }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="pp-sr">
        <div className="pp-sr-inner">
          <div className="pp-sr-card">
            <ShipIcon />
            <div>
              <h4>Free Shipping Over £80</h4>
              <p>
                <a href={`${BASE}/pages/shipping-policy`}>Learn more.</a>
              </p>
            </div>
          </div>
          <div className="pp-sr-card">
            <ReturnIcon />
            <div>
              <h4>Easy Returns</h4>
              <p>
                Within 14 days of delivery. <a href={`${BASE}/pages/return-policy`}>Learn more</a>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="pp-reviews" id="pp-reviews">
        <div className="pp-page">
          <div className="pp-rev" data-pp-reviews>
            <h2 className="pp-serif-title">Customer Reviews</h2>
            <div className="pp-rev-top">
              <div className="pp-rev-avg">
                <Stars rating={m.reviews.average} />
                <p className="pp-rev-count">Based on ({m.reviews.count} reviews)</p>
              </div>
              <button type="button" className="pp-rev-write" data-pp-write>
                Write a review
              </button>
            </div>
            {withPhotos.length ? (
              <div className="pp-rev-media">
                <div className="pp-rev-strip">
                  {withPhotos.map((r) => (
                    <button type="button" key={r.id} data-pp-review-img={r.id} aria-label={`Review photo by ${r.name}`}>
                      <img src={r.image!} alt="" loading="lazy" />
                    </button>
                  ))}
                </div>
                <button type="button" className="pp-rev-arrow is-prev" aria-label="Previous photos" data-pp-strip="-1" hidden>
                  <Arrow dir="left" />
                </button>
                <button type="button" className="pp-rev-arrow" aria-label="Next photos" data-pp-strip="1">
                  <Arrow dir="right" />
                </button>
              </div>
            ) : null}
            <div className="pp-rev-tools">
              <button type="button" className="pp-rev-tool" aria-label="Search reviews" data-pp-tool="search">
                <Search />
              </button>
              <button type="button" className="pp-rev-tool" aria-label="Filter reviews" data-pp-tool="filter">
                <Filter />
              </button>
              <select className="pp-select pp-rev-sort" aria-label="Sort reviews" data-pp-sort defaultValue="relevant">
                <option value="relevant">Most Relevant</option>
                <option value="recent">Most Recent</option>
                <option value="highest">Highest Rating</option>
                <option value="lowest">Lowest Rating</option>
                <option value="photos">Only Pictures</option>
              </select>
            </div>
            <div className="pp-rev-search" data-pp-panel="search">
              <input type="search" placeholder="Search reviews" aria-label="Search reviews" data-pp-search />
            </div>
            <div className="pp-rev-filter" data-pp-panel="filter">
              {[5, 4, 3, 2, 1].map((n) => (
                <button type="button" key={n} data-pp-rating={n}>
                  {n} ★
                </button>
              ))}
            </div>
            <div className="pp-rev-list" data-pp-list>
              {reviews.slice(0, REVIEWS_PER_PAGE).map((r) => (
                <ReviewItem key={r.id} r={r} />
              ))}
            </div>
            <nav className="pp-pager" aria-label="Reviews pages" data-pp-pager>
              <button type="button" className="is-nav" disabled aria-label="Previous page">
                ‹
              </button>
              {Array.from({ length: Math.min(pages, 4) }, (_, i) => (
                <button type="button" key={i} className={i === 0 ? "is-active" : undefined}>
                  {i + 1}
                </button>
              ))}
              <button type="button" className="is-nav" disabled={pages < 2} aria-label="Next page">
                ›
              </button>
            </nav>
          </div>
        </div>
      </section>

      <section className="pp-rv" data-pp-recent hidden>
        <h2 className="pp-serif-title">Recently Viewed</h2>
        <CarouselShell options={{ cellAlign: "left", wrapAround: true, groupCells: true }}>{null}</CarouselShell>
      </section>

      <script type="application/json" id="pp-data" dangerouslySetInnerHTML={{ __html: withBase(JSON.stringify(data)).replace(/</g, "\\u003c") }} />
      <span hidden data-pp-check-icon>
        <Check />
      </span>
    </div>
  );
}
