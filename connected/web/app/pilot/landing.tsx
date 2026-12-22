import { ArrowRight, MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import zone from "./zone.json";
import services from "./services.json";

export function CoverageMap({
  pa,
  locations = [],
}: {
  pa: boolean;
  locations?: { lat: number; lon: number; code: string; stale: boolean }[];
}) {
  const [mapUnavailable, setMapUnavailable] = useState(false);
  const [focus, setFocus] = useState("");
  const [zoom, setZoom] = useState(1);
  const degrees = Math.PI / 180;
  const radius = zone.radiusMetres;
  // Project all markers and the basemap in Web Mercator. Only town-centred
  // tiles are requested. User coordinates never enter a third-party URL.
  const scale = 6371008.8 * Math.cos(zone.center.latitude * degrees);
  const mercator = (latitude: number) =>
    Math.asinh(Math.tan(latitude * degrees));
  const tileCount = 2 ** 11;
  const tileWidth = (2 * Math.PI * scale * 39) / (tileCount * radius);
  const originX = (zone.center.longitude / 360 + 0.5) * tileCount;
  const originY =
    (0.5 - mercator(zone.center.latitude) / (2 * Math.PI)) * tileCount;
  const project = (lat: number, lon: number) => ({
    x: 50 + (39 * (lon - zone.center.longitude) * degrees * scale) / radius,
    y:
      50 -
      (39 * (mercator(lat) - mercator(zone.center.latitude)) * scale) / radius,
  });
  const tiles = [];
  for (
    let x = Math.floor(originX - 50 / tileWidth);
    x < originX + 50 / tileWidth;
    x++
  ) {
    for (
      let y = Math.floor(originY - 50 / tileWidth);
      y < originY + 50 / tileWidth;
      y++
    ) {
      tiles.push({
        x,
        y,
        left: 50 + (x - originX) * tileWidth,
        top: 50 + (y - originY) * tileWidth,
      });
    }
  }

  const town = zone.localities.find((item) => item.id === focus);
  const center = town
    ? project(town.latitude, town.longitude)
    : { x: 50, y: 50 };
  return (
    <figure className="pilot-map">
      <div className="map-tools">
        <select
          aria-label={pa ? "ਕਸਬਾ ਚੁਣੋ" : "Focus on a town"}
          value={focus}
          onChange={(event) => {
            setFocus(event.target.value);
            setZoom(event.target.value ? 1.6 : 1);
          }}
        >
          <option value="">{pa ? "ਪੂਰਾ ਖੇਤਰ" : "Whole pilot area"}</option>
          {zone.localities.map((item) => (
            <option key={item.id} value={item.id}>
              {pa ? item.pa : item.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label={pa ? "ਛੋਟਾ ਕਰੋ" : "Zoom out"}
          disabled={zoom <= 1}
          onClick={() => setZoom(Math.max(1, zoom - 0.3))}
        >
          −
        </button>
        <button
          type="button"
          aria-label={pa ? "ਵੱਡਾ ਕਰੋ" : "Zoom in"}
          disabled={zoom >= 2.5}
          onClick={() => setZoom(Math.min(2.5, zoom + 0.3))}
        >
          +
        </button>
      </div>
      <div className="map-viewport">
        <div
          className="pilot-map-plan"
          style={{
            transform: `translate(${(50 - center.x) * zoom}% ,${(50 - center.y) * zoom}%) scale(${zoom})`,
          }}
          aria-label={pa ? "ਪਾਇਲਟ ਸੇਵਾ ਖੇਤਰ" : "Pilot service area"}
        >
          {!mapUnavailable &&
            tiles.map(({ x, y, left, top }) => (
              <img
                key={x + "-" + y}
                alt=""
                className="map-tile"
                loading="lazy"
                referrerPolicy="strict-origin"
                src={`https://tile.openstreetmap.org/11/${x}/${y}.png`}
                onError={() => setMapUnavailable(true)}
                style={{
                  left: left + "%",
                  top: top + "%",
                  width: tileWidth + "%",
                  height: tileWidth + "%",
                }}
              />
            ))}
          <div className="pilot-map-circle" />
          {zone.localities.map((town) => {
            const { x, y } = project(town.latitude, town.longitude);
            return (
              <div
                key={town.id}
                className="pilot-map-town"
                style={{ left: x + "%", top: y + "%" }}
              >
                <span />
                {pa ? town.pa : town.name}
              </div>
            );
          })}
          {locations.map((location) => {
            const { x, y } = project(location.lat, location.lon);
            if (x < 2 || x > 98 || y < 2 || y > 98) return null;
            return (
              <div
                key={location.code}
                className="pilot-map-position"
                role="img"
                data-stale={location.stale}
                aria-label={
                  location.code +
                  (location.stale ? (pa ? " · ਪੁਰਾਣਾ ਟਿਕਾਣਾ" : " · stale") : "")
                }
                title={location.code}
                style={{ left: x + "%", top: y + "%" }}
              />
            );
          })}
        </div>
      </div>
      <figcaption>
        {pa ? "੧੫ ਕਿ.ਮੀ. ਦਾ ਪਾਇਲਟ ਘੇਰਾ।" : "15 km pilot radius."}{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap contributors
        </a>
        {mapUnavailable && (
          <p>
            {pa
              ? "ਸੜਕਾਂ ਦਾ ਨਕਸ਼ਾ ਨਹੀਂ ਮਿਲਿਆ। ਪਾਇਲਟ ਘੇਰਾ ਅਤੇ ਕਸਬੇ ਦਿਖਾਏ ਹਨ।"
              : "Street map unavailable. Showing the pilot circle and town reference points."}
          </p>
        )}
      </figcaption>
    </figure>
  );
}

export function CoverageReference({
  pa,
  collapsible = false,
}: {
  pa: boolean;
  collapsible?: boolean;
}) {
  return collapsible ? (
    <details>
      <summary>{pa ? "ਪਾਇਲਟ ਖੇਤਰ" : "Pilot area"}</summary>
      <CoverageMap pa={pa} />
    </details>
  ) : (
    <CoverageMap pa={pa} />
  );
}

export function PilotLanding({
  pa,
  openAuth,
}: {
  pa: boolean;
  openAuth: (service?: string, provider?: boolean) => void;
}) {
  const [ask, setAsk] = useState("");
  const query = ask.trim().toLowerCase();
  const matches = services.filter(
    (item) =>
      item.phrases.some((word) => query.includes(word.trim())) ||
      query.includes(item.name.toLowerCase()) ||
      query.includes(item.pa),
  );
  const town = zone.localities.find(
    (item) =>
      query.includes(item.name.toLowerCase()) || query.includes(item.pa),
  );
  const [gallery, setGallery] = useState(false);
  useEffect(() => {
    setGallery(
      new URLSearchParams(window.location.search).get("cards") === "gallery",
    );
  }, []);
  const t = (en: string, punjabi: string) => (pa ? punjabi : en);
  return (
    <div className="pilot-landing">
      <nav aria-label={t("Public navigation", "ਮੁੱਖ ਮੀਨੂ")}>
        <a href="#pilot-home">{t("Home", "ਮੁੱਖ ਪੰਨਾ")}</a>
        <a href="#pilot-services">{t("Services", "ਸੇਵਾਵਾਂ")}</a>
        <a href="#pilot-coverage">{t("Coverage", "ਸੇਵਾ ਖੇਤਰ")}</a>
        <a href="#pilot-liva">LIVA</a>
        <button type="button" onClick={() => openAuth()}>
          {t("Sign in", "ਸਾਈਨ ਇਨ")}
        </button>
      </nav>
      <section
        id="pilot-home"
        className="pilot-hero"
        aria-labelledby="pilot-title"
      >
        <div className="pilot-hero-copy">
          <p className="pilot-region">
            <MapPin size={17} aria-hidden="true" />
            {t("Central Punjab pilot", "ਕੇਂਦਰੀ ਪੰਜਾਬ ਪਾਇਲਟ")}
          </p>
          <h1 id="pilot-title">
            {t("Care. Comfort. Convenience.", "ਦੇਖਭਾਲ। ਆਰਾਮ। ਸਹੂਲਤ।")}
          </h1>
          <label className="compass">
            {t("Ask LIVA what you need", "ਲੀਵਾ ਨੂੰ ਆਪਣੀ ਲੋੜ ਦੱਸੋ")}
            <input
              type="search"
              maxLength={160}
              value={ask}
              onChange={(e) => setAsk(e.target.value)}
              placeholder={t("A taxi in Khanna", "ਖੰਨਾ ਵਿੱਚ ਟੈਕਸੀ")}
            />
          </label>
          <div role="status">
            {query &&
              (matches.length ? (
                <>
                  <p>
                    {town ? (pa ? town.pa : town.name) + " · " : ""}
                    {t(
                      "Confirm your address and time after sign-in. No booking made.",
                      "ਸਾਈਨ ਇਨ ਪਿੱਛੋਂ ਪਤਾ ਤੇ ਸਮਾਂ ਚੁਣੋ। ਬੁਕਿੰਗ ਨਹੀਂ ਹੋਈ।",
                    )}
                  </p>
                  {matches.map((item) =>
                    item.art === "sample" ? (
                      <p key={item.art}>
                        {t(
                          "Sample collection is a preview only.",
                          "ਨਮੂਨਾ ਸੇਵਾ ਸਿਰਫ਼ ਝਲਕ ਹੈ।",
                        )}
                      </p>
                    ) : (
                      <button
                        key={item.art}
                        onClick={() => openAuth(item.name)}
                      >
                        {pa ? item.pa : item.name} →
                      </button>
                    ),
                  )}
                </>
              ) : (
                <p>
                  {t(
                    "Try home help, physiotherapy, taxi, driver only or blood sample.",
                    "ਦੇਖਭਾਲ, ਫ਼ਿਜ਼ੀਓਥੈਰੇਪੀ, ਟੈਕਸੀ, ਸਿਰਫ਼ ਡਰਾਈਵਰ ਜਾਂ ਨਮੂਨਾ ਲਿਖੋ।",
                  )}
                </p>
              ))}
          </div>
          <div className="row">
            <a className="pilot-cta" href="#pilot-services">
              {t("Find a service", "ਸੇਵਾ ਲੱਭੋ")}
              <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="text-action" href="#pilot-provider">
              {t("Work with LongLiv", "ਲੌਂਗਲਿਵ ਨਾਲ ਕੰਮ ਕਰੋ")}
            </a>
          </div>
        </div>
        <CoverageMap pa={pa} />
      </section>
      <section
        id="pilot-services"
        className="pilot-section"
        aria-labelledby="pilot-services-title"
      >
        <div className="pilot-section-intro">
          <h2 id="pilot-services-title">{t("Choose a service", "ਸੇਵਾ ਚੁਣੋ")}</h2>
          <p>
            {t(
              "Review the service fee and company charge together before confirming a booking.",
              "ਬੁਕਿੰਗ ਪੱਕੀ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਸੇਵਾ ਫ਼ੀਸ ਅਤੇ ਕੰਪਨੀ ਦਾ ਚਾਰਜ ਇਕੱਠੇ ਵੇਖੋ।",
            )}
          </p>
        </div>
        <div className="pilot-services" data-gallery={gallery}>
          {services.map((service) => {
            const preview =
              service.art === "sample" &&
              process.env.NEXT_PUBLIC_PILOT13_READY !== "1";
            return (
              <article key={service.art}>
                <img
                  src={"/services/" + service.art + ".webp"}
                  width={480}
                  height={384}
                  alt=""
                />
                <div>
                  <h3>{pa ? service.pa : service.name}</h3>
                  <p>
                    {gallery
                      ? pa
                        ? service.descriptionPa
                        : service.description
                      : pa
                        ? service.shortPa
                        : service.short}
                  </p>
                  {preview ? (
                    <span>{t("Preview only", "ਸਿਰਫ਼ ਝਲਕ")}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openAuth(service.name)}
                      aria-label={t(
                        "Request " + service.name,
                        service.pa + " ਲਈ ਬੇਨਤੀ ਕਰੋ",
                      )}
                    >
                      {t("Request service", "ਸੇਵਾ ਲਈ ਬੇਨਤੀ ਕਰੋ")}
                      <ArrowRight size={17} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
      <section
        id="pilot-coverage"
        className="pilot-section pilot-split"
        aria-labelledby="coverage-title"
      >
        <div>
          <h2 id="coverage-title">{t("Where we operate", "ਸਾਡਾ ਸੇਵਾ ਖੇਤਰ")}</h2>
          <p>
            {t(
              "Samrala, Khanna, Payal and Doraha are the approved pilot towns. We check the specific address before a booking can be made.",
              "ਸਮਰਾਲਾ, ਖੰਨਾ, ਪਾਇਲ ਅਤੇ ਦੋਰਾਹਾ ਪਾਇਲਟ ਵਿੱਚ ਮਨਜ਼ੂਰ ਕਸਬੇ ਹਨ। ਬੁਕਿੰਗ ਤੋਂ ਪਹਿਲਾਂ ਅਸੀਂ ਪੂਰੇ ਪਤੇ ਦੀ ਜਾਂਚ ਕਰਦੇ ਹਾਂ।",
            )}
          </p>
          <p>
            {t(
              "For driver services, both the pickup and destination are checked.",
              "ਡਰਾਈਵਰ ਸੇਵਾਵਾਂ ਲਈ ਚੜ੍ਹਨ ਵਾਲੀ ਥਾਂ ਅਤੇ ਮੰਜ਼ਿਲ ਦੋਵਾਂ ਦੀ ਜਾਂਚ ਹੁੰਦੀ ਹੈ।",
            )}
          </p>
        </div>
        <a className="text-action" href="#pilot-home">
          {t("Explore the map", "ਨਕਸ਼ਾ ਵੇਖੋ")} ↑
        </a>
      </section>
      <section
        id="pilot-provider"
        className="pilot-section pilot-split pilot-provider"
        aria-labelledby="provider-title"
      >
        <div>
          <h2 id="provider-title">
            {t("Work with LongLiv", "ਲੌਂਗਲਿਵ ਨਾਲ ਕੰਮ ਕਰੋ")}
          </h2>
          <p>
            {t(
              "Choose your service, set your fee and complete the agreement, verification and payout setup before accepting assignments.",
              "ਸੇਵਾ ਚੁਣੋ ਅਤੇ ਆਪਣੀ ਫ਼ੀਸ ਤੈਅ ਕਰੋ। ਕੰਮ ਸਵੀਕਾਰ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਸਮਝੌਤਾ, ਤਸਦੀਕ ਅਤੇ ਅਦਾਇਗੀ ਦੀ ਜਾਣਕਾਰੀ ਪੂਰੀ ਕਰੋ।",
            )}
          </p>
        </div>
        <div>
          <a className="text-action" href="#pilot-coverage">
            {t("Check the pilot coverage area", "ਪਾਇਲਟ ਸੇਵਾ ਖੇਤਰ ਵੇਖੋ")}
          </a>
          <button
            className="pilot-cta"
            onClick={() => openAuth(undefined, true)}
          >
            {t("Provider sign in", "ਪ੍ਰਦਾਤਾ ਸਾਈਨ ਇਨ")}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </section>
      <section
        id="pilot-liva"
        className="pilot-section pilot-split"
        aria-labelledby="pilot-liva-title"
      >
        <div>
          <h2 id="pilot-liva-title">
            {t("LIVA and support", "ਲੀਵਾ ਅਤੇ ਸਹਾਇਤਾ")}
          </h2>
          <p>
            {t(
              "Browse common questions here. Sign in for help with your own bookings or provider account.",
              "ਇੱਥੇ ਆਮ ਸਵਾਲਾਂ ਦੇ ਜਵਾਬ ਵੇਖੋ। ਆਪਣੀ ਬੁਕਿੰਗ ਜਾਂ ਪ੍ਰਦਾਤਾ ਖਾਤੇ ਲਈ ਮਦਦ ਵਾਸਤੇ ਸਾਈਨ ਇਨ ਕਰੋ।",
            )}
          </p>
        </div>
        <div>
          <details>
            <summary>{t("How does booking work?", "ਬੁਕਿੰਗ ਕਿਵੇਂ ਹੁੰਦੀ ਹੈ?")}</summary>
            <p>
              {t(
                "Choose a service and sign in. Confirm your location, find an eligible provider and review the total before sending your request.",
                "ਸੇਵਾ ਚੁਣ ਕੇ ਸਾਈਨ ਇਨ ਕਰੋ। ਪਤਾ ਪੱਕਾ ਕਰੋ, ਯੋਗ ਪ੍ਰਦਾਤਾ ਲੱਭੋ ਅਤੇ ਬੇਨਤੀ ਭੇਜਣ ਤੋਂ ਪਹਿਲਾਂ ਕੁੱਲ ਰਕਮ ਵੇਖੋ।",
              )}
            </p>
          </details>
          <details>
            <summary>
              {t("How is pricing calculated?", "ਕੀਮਤ ਕਿਵੇਂ ਤੈਅ ਹੁੰਦੀ ਹੈ?")}
            </summary>
            <p>
              {t(
                "The provider sets the service fee. LongLiv adds a 20% company charge. A ₹1,000 fee comes to ₹1,200. Pilot payments are simulated.",
                "ਪ੍ਰਦਾਤਾ ਸੇਵਾ ਫ਼ੀਸ ਤੈਅ ਕਰਦਾ ਹੈ। ਲੌਂਗਲਿਵ ਕੰਪਨੀ ਦਾ ੨੦ ਫ਼ੀਸਦੀ ਚਾਰਜ ਜੋੜਦਾ ਹੈ। ₹੧,੦੦੦ ਦੀ ਫ਼ੀਸ ਲਈ ਕੁੱਲ ₹੧,੨੦੦ ਹਨ। ਪਾਇਲਟ ਵਿੱਚ ਸਿਰਫ਼ ਪਰਖ ਲਈ ਭੁਗਤਾਨ ਹੁੰਦੇ ਹਨ।",
              )}
            </p>
          </details>
          <details>
            <summary>{t("Where can I get help?", "ਮਦਦ ਕਿੱਥੋਂ ਮਿਲੇਗੀ?")}</summary>
            <p>
              {t(
                "Sign in to contact LongLiv support. In an emergency, contact local emergency services directly.",
                "ਲੌਂਗਲਿਵ ਸਹਾਇਤਾ ਲਈ ਸਾਈਨ ਇਨ ਕਰੋ। ਸੰਕਟ ਵੇਲੇ ਸਥਾਨਕ ਐਮਰਜੈਂਸੀ ਸੇਵਾਵਾਂ ਨਾਲ ਸਿੱਧਾ ਸੰਪਰਕ ਕਰੋ।",
              )}
            </p>
          </details>
          <details>
            <summary>
              {t("Pilot privacy and terms", "ਪਾਇਲਟ ਦੀ ਨਿੱਜਤਾ ਅਤੇ ਸ਼ਰਤਾਂ")}
            </summary>
            <p>
              {t(
                "Use test information when trying the pilot. Contact numbers stay private. Providers can withdraw permission to share their shift location at any time. Use in-app messaging and the approved checkout.",
                "ਪਾਇਲਟ ਦੀ ਪਰਖ ਲਈ ਸਿਰਫ਼ ਟੈਸਟ ਜਾਣਕਾਰੀ ਵਰਤੋ। ਫ਼ੋਨ ਨੰਬਰ ਨਿੱਜੀ ਰਹਿੰਦੇ ਹਨ। ਪ੍ਰਦਾਤਾ ਸ਼ਿਫ਼ਟ ਦਾ ਟਿਕਾਣਾ ਸਾਂਝਾ ਕਰਨ ਦੀ ਮਨਜ਼ੂਰੀ ਕਿਸੇ ਵੀ ਵੇਲੇ ਵਾਪਸ ਲੈ ਸਕਦੇ ਹਨ। ਐਪ ਦੇ ਸੁਨੇਹੇ ਅਤੇ ਮਨਜ਼ੂਰ ਭੁਗਤਾਨ ਵਿਕਲਪ ਵਰਤੋ।",
              )}
            </p>
          </details>
        </div>
      </section>
    </div>
  );
}
