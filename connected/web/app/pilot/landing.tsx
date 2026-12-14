import { Car, HeartHandshake, KeyRound, Stethoscope } from "lucide-react";
import zone from "./zone.json";
import services from "./services.json";

const serviceIcons = [HeartHandshake, Stethoscope, Car, KeyRound];

function CoverageMap({ pa }: { pa: boolean }) {
  const latitudeScale = 111195;
  const longitudeScale =
    latitudeScale * Math.cos((zone.center.latitude * Math.PI) / 180);
  const title = pa
    ? "ਕੇਂਦਰੀ ਪੰਜਾਬ ਦਾ ਪ੍ਰਸਤਾਵਿਤ ਸੇਵਾ ਖੇਤਰ"
    : "Proposed Central Punjab service zone";
  return (
    <figure className="pilot-map">
      <div className="pilot-map-plan" role="img" aria-label={title}>
        <div className="pilot-map-circle" />
        {zone.localities.map((town) => {
          const east =
            (town.longitude - zone.center.longitude) * longitudeScale;
          const north = (town.latitude - zone.center.latitude) * latitudeScale;
          return (
            <div
              key={town.id}
              className="pilot-map-town"
              style={{
                left: `${50 + (40 * east) / zone.radiusMetres}%`,
                top: `${50 - (40 * north) / zone.radiusMetres}%`,
              }}
            >
              <span /> {pa ? town.pa : town.name}
            </div>
          );
        })}
      </div>
      <figcaption>
        {pa
          ? "ਸਮਰਾਲਾ, ਖੰਨਾ, ਪਾਇਲ ਅਤੇ ਦੋਰਾਹਾ। ੧੫ ਕਿ.ਮੀ. ਦਾ ਪ੍ਰਸਤਾਵਿਤ ਘੇਰਾ। ਇਹ ਪ੍ਰਸ਼ਾਸਕੀ ਨਕਸ਼ਾ ਨਹੀਂ ਹੈ।"
          : "Samrala, Khanna, Payal and Doraha. Proposed 15 km radius. Schematic map."}
      </figcaption>
    </figure>
  );
}

export function PilotLanding({
  pa,
  openAuth,
}: {
  pa: boolean;
  openAuth: (service?: string, provider?: boolean) => void;
}) {
  const t = (en: string, punjabi: string) => (pa ? punjabi : en);
  return (
    <div className="pilot-landing">
      <nav aria-label={t("Public navigation", "ਮੁੱਖ ਮੀਨੂ")}>
        <a href="#pilot-home">{t("Home", "ਮੁੱਖ ਪੰਨਾ")}</a>
        <a href="#pilot-services">{t("Services", "ਸੇਵਾਵਾਂ")}</a>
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
        <div>
          <h1 id="pilot-title">
            {t("Care. Comfort. Convenience.", "ਦੇਖਭਾਲ। ਆਰਾਮ। ਸਹੂਲਤ।")}
          </h1>
          <p>
            {t(
              "Find support for everyday care and local journeys in the proposed Central Punjab pilot area.",
              "ਕੇਂਦਰੀ ਪੰਜਾਬ ਦੇ ਪ੍ਰਸਤਾਵਿਤ ਸੇਵਾ ਖੇਤਰ ਵਿੱਚ ਰੋਜ਼ਾਨਾ ਦੇਖਭਾਲ ਅਤੇ ਸਥਾਨਕ ਸਫ਼ਰ ਲਈ ਸਹਾਇਤਾ ਲੱਭੋ।",
            )}
          </p>
          <div className="row">
            <a className="pilot-cta" href="#pilot-services">
              {t("Find a service", "ਸੇਵਾ ਲੱਭੋ")}
            </a>
            <button className="light" onClick={() => openAuth(undefined, true)}>
              {t("Work with LongLiv", "ਲੌਂਗਲਿਵ ਨਾਲ ਕੰਮ ਕਰੋ")}
            </button>
          </div>
        </div>
        <CoverageMap pa={pa} />
      </section>
      <section id="pilot-services" aria-labelledby="pilot-services-title">
        <h2 id="pilot-services-title">{t("Services", "ਸੇਵਾਵਾਂ")}</h2>
        <div className="pilot-services">
          {services.map((service, index) => {
            const Icon = serviceIcons[index];
            return (
              <article key={service.name}>
                <Icon aria-hidden="true" />
                <h3>{pa ? service.pa : service.name}</h3>
                <p>{pa ? service.descriptionPa : service.description}</p>
                <button
                  className="light"
                  onClick={() => openAuth(service.name)}
                >
                  {t("Request service", "ਸੇਵਾ ਲਈ ਬੇਨਤੀ ਕਰੋ")}
                </button>
              </article>
            );
          })}
        </div>
      </section>
      <section id="pilot-liva" aria-labelledby="pilot-liva-title">
        <article>
          <h2 id="pilot-liva-title">
            {t("LIVA and support", "ਲੀਵਾ ਅਤੇ ਸਹਾਇਤਾ")}
          </h2>
          <details>
            <summary>
              {t("How do I request a service?", "ਸੇਵਾ ਲਈ ਬੇਨਤੀ ਕਿਵੇਂ ਕਰਾਂ?")}
            </summary>
            <p>
              {t(
                "Choose a service and sign in to see eligible options. Review the price and confirm before booking.",
                "ਸੇਵਾ ਚੁਣੋ ਅਤੇ ਉਪਲਬਧ ਵਿਕਲਪ ਵੇਖਣ ਲਈ ਸਾਈਨ ਇਨ ਕਰੋ। ਬੁਕਿੰਗ ਤੋਂ ਪਹਿਲਾਂ ਕੀਮਤ ਵੇਖ ਕੇ ਪੁਸ਼ਟੀ ਕਰੋ।",
              )}
            </p>
          </details>
          <details>
            <summary>
              {t("How is pricing calculated?", "ਕੀਮਤ ਕਿਵੇਂ ਤੈਅ ਹੁੰਦੀ ਹੈ?")}
            </summary>
            <p>
              {t(
                "The service fee plus a 20% company charge makes up the customer total. The prototype uses simulated payments.",
                "ਸੇਵਾ ਫ਼ੀਸ ਵਿੱਚ ਕੰਪਨੀ ਦਾ ੨੦ ਫ਼ੀਸਦੀ ਚਾਰਜ ਜੋੜ ਕੇ ਕੁੱਲ ਕੀਮਤ ਬਣਦੀ ਹੈ। ਨਮੂਨੇ ਵਿੱਚ ਭੁਗਤਾਨ ਸਿਰਫ਼ ਪਰਖ ਲਈ ਹਨ।",
              )}
            </p>
          </details>
          <details>
            <summary>{t("Where can I get help?", "ਮਦਦ ਕਿੱਥੋਂ ਮਿਲੇਗੀ?")}</summary>
            <p>
              {t(
                "Sign in to use LongLiv support. In an emergency, call local emergency services directly.",
                "ਲੌਂਗਲਿਵ ਸਹਾਇਤਾ ਲਈ ਸਾਈਨ ਇਨ ਕਰੋ। ਸੰਕਟ ਵੇਲੇ ਸਥਾਨਕ ਐਮਰਜੈਂਸੀ ਸੇਵਾ ਨੂੰ ਸਿੱਧਾ ਫ਼ੋਨ ਕਰੋ।",
              )}
            </p>
          </details>
        </article>
      </section>
    </div>
  );
}
