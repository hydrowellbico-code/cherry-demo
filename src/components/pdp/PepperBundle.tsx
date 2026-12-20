import { withBase } from "@/lib/base";
import type { bundleModel } from "@/lib/pepper-pdp";
import { formatPrice } from "@/lib/products";
import { Check, StarDefs, Stars } from "./icons";
import { Gallery, SizePills } from "./PepperPdp";

type Model = ReturnType<typeof bundleModel>;

/**
 * "Customize This Bundle" page, modelled on Pepper's bundle builder (`<starter-kit>`): 1. pick the size
 * (band + cup, Next), 2. pick a colour for each bra of the bundle, then "Add Bundle To Cart" adds one line
 * per bra through /cart/add.js — Cherry's Buy 1, Get 1 FREE discount makes the cheaper one free.
 */
export function PepperBundle({ m }: { m: Model }) {
  const data = { lines: m.lines.map((l) => ({ title: l.title, colors: l.colors })) };
  const saving = m.compareAt - m.price;
  return (
    <div className="pdp-p pp-kit-page" data-pp-root>
      <StarDefs />
      <div className="pp-kit-page-grid">
        <div className="pp-kit-hero">
          <Gallery images={m.images} alt={m.title} thumbs={false} fav={false} />
          <span className="pp-kit-save">
            Save
            <br />
            {m.save}%
          </span>
        </div>
        <div className="pp-kit-right">
          <div className="pp-kit-intro">
            <h1>{m.title}</h1>
            <p>Two Lift Up Bras, one price: pick your colours, the second one is on us.</p>
          </div>

          <div className="pp-kit" data-pp-kit data-selected="false">
            <div className="pp-kit-container">
              <div className="pp-kit-step0">
                <div className="pp-kit-headline">
                  Customize Your Bundle
                  <span className="pp-kit-price">
                    <s>{formatPrice(m.compareAt)}</s>
                    {formatPrice(m.price)}
                    <small>/ {formatPrice(saving)} savings</small>
                  </span>
                </div>
                <div className="pp-kit-details">
                  <p>
                    <strong>{m.lines[0].title}.</strong> {m.lines[0].description}
                  </p>
                  <p>
                    BUY 1 GET 1 FREE! Add at least 2 items to your cart and the discount will be applied automatically, you can mix &amp; match products.
                  </p>
                </div>
              </div>

              <form className="pp-kit-step pp-kit-size-step" data-pp-kit-size>
                <div className="pp-kit-step-head">
                  <div>1. What&apos;s my size?</div>
                  <button type="button" className="pp-kit-edit" data-pp-kit-edit>
                    Edit
                  </button>
                </div>
                <div className="pp-kit-sizes">
                  <fieldset>
                    <legend>Band Size</legend>
                    <SizePills name="pp-kit-band" values={m.bands} selected={null} />
                  </fieldset>
                  <fieldset>
                    <legend>Cup Size</legend>
                    <SizePills name="pp-kit-cup" values={m.cups} selected={null} />
                  </fieldset>
                </div>
                <div className="pp-kit-controls">
                  <button type="submit" className="pp-btn pp-btn-lg" disabled data-pp-kit-next>
                    Next
                  </button>
                </div>
              </form>

              <form className="pp-kit-step pp-kit-color-step" data-pp-kit-color>
                <div className="pp-kit-step-head">2. Pick my colors</div>
                <div className="pp-kit-bottom">
                  <div className="pp-kit-products">
                    {m.lines.map((l, i) => (
                      <div className="pp-kit-card" key={l.title} data-pp-kit-card={i} data-available="true">
                        <Gallery images={l.colors[0].images} alt={l.title} thumbs={false} fav={false} />
                        <h3>{l.title}</h3>
                        <div className="pp-kit-rating">
                          <Stars rating={l.rating.value} />
                          <span>
                            {l.rating.value.toFixed(2)} ({l.rating.count})
                          </span>
                        </div>
                        <p className="pp-kit-desc">{l.subtitle}</p>
                        <span className="pp-label">
                          Color: <span className="pp-val" data-pp-kit-colorname>Select colors</span>
                          <span className="pp-check" hidden data-pp-kit-check>
                            <Check />
                          </span>
                        </span>
                        <div className="pp-swatches">
                          {l.colors.map((c, ci) => (
                            <button type="button" key={c.handle} className="pp-swatch" title={c.name} aria-label={c.name} data-pp-kit-swatch={ci}>
                              <span style={{ background: c.color }} />
                            </button>
                          ))}
                        </div>
                        <p className="pp-kit-na">Not available in this size, please pick another size.</p>
                      </div>
                    ))}
                  </div>
                  <div className="pp-kit-controls">
                    <button type="submit" className="pp-btn pp-btn-lg pp-kit-atc" disabled data-pp-kit-atc>
                      Add Bundle To Cart&nbsp;-
                      <s>{formatPrice(m.compareAt)}</s>
                      {formatPrice(m.price)}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>

      <div className="pp-kit-included">
        <h2 className="pp-serif-title">Included in Your Custom Bundle</h2>
      </div>

      <script type="application/json" id="pp-kit-data" dangerouslySetInnerHTML={{ __html: withBase(JSON.stringify(data)).replace(/</g, "\\u003c") }} />
    </div>
  );
}
