import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Globe,
  Mail,
  MapPin,
  MessagesSquare,
  MousePointer2,
  Phone,
  Search,
  Share2,
  Workflow,
} from "lucide-react";

const email = "nedjeljkomiloslavic@gmail.com";
const facebookUrl = "https://www.facebook.com/profile.php?id=61590641814952";

const services = [
  {
    title: "Izrada web-stranica",
    description: "Moderne, brze i responzivne web-stranice prilagođene vašem poslovanju.",
    icon: Globe,
  },
  {
    title: "SEO optimizacija",
    description: "Poboljšanje vidljivosti vašeg poslovanja na internetskim tražilicama.",
    icon: Search,
  },
  {
    title: "Automatizacija poslovanja",
    description: "Razvoj rješenja za automatizaciju ponavljajućih poslovnih procesa.",
    icon: Workflow,
  },
  {
    title: "Digitalna komunikacija",
    description: "Razvoj rješenja za jednostavniju i učinkovitiju komunikaciju s klijentima.",
    icon: MessagesSquare,
  },
];

const contacts = [
  { label: "E-mail", value: email, href: `mailto:${email}`, icon: Mail },
  { label: "Telefon", value: "+385 99 843 9311", href: "tel:+385998439311", icon: Phone },
  {
    label: "Facebook",
    value: "Otvori profil",
    href: facebookUrl,
    icon: Share2,
    external: true,
  },
];

function BrandLink() {
  return (
    <a className="brand" href="#pocetna" aria-label="Klik do weba, početna">
      <span className="brand-icon" aria-hidden="true">
        <MousePointer2 size={21} strokeWidth={2.25} />
      </span>
      <span>Klik do weba</span>
    </a>
  );
}

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#sadrzaj">Preskoči na sadržaj</a>

      <header className="site-header">
        <div className="site-width header-layout">
          <BrandLink />
          <nav aria-label="Glavna navigacija">
            <ul className="nav-links">
              <li><a href="#pocetna">Početna</a></li>
              <li><a href="#usluge">Usluge</a></li>
              <li><a href="#o-nama">O nama</a></li>
              <li className="nav-contact">
                <a href="#kontakt">
                  Kontakt <ArrowUpRight aria-hidden="true" size={17} />
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <main id="sadrzaj" tabIndex={-1}>
        <section className="hero" aria-labelledby="hero-title">
          <div className="site-width hero-layout">
            <div className="hero-copy">
              <p className="eyebrow">Za male i srednje poduzetnike</p>
              <h1 id="hero-title">
                Digitalna <br className="hidden lg:block" />
                rješenja za vaše <span className="hero-accent">poslovanje</span>
              </h1>
              <p className="hero-description">
                Izrada modernih web-stranica i digitalnih rješenja prilagođenih potrebama vašeg poslovanja.
              </p>
              <div className="hero-actions flex flex-wrap items-center">
                <a className="button-primary" href="#kontakt">
                  Kontaktirajte nas <ArrowRight aria-hidden="true" size={19} />
                </a>
                <a className="link-secondary" href="#usluge">
                  Pogledajte usluge <ArrowDown aria-hidden="true" size={17} />
                </a>
              </div>
            </div>

            <figure className="hero-visual">
              <img
                src="/primjer-web-stranice.webp"
                srcSet="/primjer-web-stranice-mali.webp 680w, /primjer-web-stranice.webp 1360w"
                sizes="(min-width: 1280px) 605px, (min-width: 1024px) 49vw, (min-width: 760px) 680px, calc(100vw - 40px)"
                width={1360}
                height={1088}
                alt="Prijenosno računalo s prikazom web-stranice inspirirane jadranskom obalom"
                fetchPriority="high"
              />
              <figcaption>Ilustracija dizajna web-stranice</figcaption>
            </figure>
          </div>
        </section>

        <section id="usluge" className="site-width services" aria-labelledby="services-title">
          <h2 id="services-title">Usluge</h2>
          <ul className="service-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {services.map(({ title, description, icon: Icon }) => (
              <li className="service-card" key={title}>
                <span className="service-icon" aria-hidden="true"><Icon size={24} strokeWidth={1.8} /></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="o-nama" className="about" aria-labelledby="about-title">
          <div className="site-width about-layout">
            <div>
              <p className="eyebrow">O nama</p>
              <h2 id="about-title">Samostalni projekt<br className="hidden sm:block" /> iz Dubrovnika</h2>
            </div>
            <p className="about-description">
              Klik do weba je samostalni projekt <strong>Nedjeljka Miloslavića</strong>,
              usmjeren na razvoj web-stranica, softverskih rješenja i digitalnih alata
              za male i srednje poduzetnike.
            </p>
          </div>
        </section>

        <section id="kontakt" className="site-width contact-section" aria-labelledby="contact-title">
          <div className="contact-panel">
            <div>
              <p className="eyebrow">Kontakt</p>
              <h2 id="contact-title">Razgovarajmo o vašem projektu</h2>
              <address className="contact-address not-italic">
                <span><strong>Klik do weba</strong> <span aria-hidden="true">·</span> Nedjeljko Miloslavić</span>
                <span><MapPin size={17} aria-hidden="true" /> Dubrovnik, Hrvatska</span>
              </address>
            </div>

            <ul className="contact-links">
              {contacts.map(({ label, value, href, icon: Icon, external }) => (
                <li key={label}>
                  <a
                    href={href}
                    target={external ? "_blank" : undefined}
                    rel={external ? "noopener noreferrer" : undefined}
                  >
                    <span className="contact-icon" aria-hidden="true"><Icon size={21} strokeWidth={1.8} /></span>
                    <span className="contact-text">
                      <span className="contact-label">{label}</span>
                      <span className="contact-value">{value}</span>
                      {external && <span className="sr-only"> (otvara se u novoj kartici)</span>}
                    </span>
                    {external ? (
                      <ArrowUpRight className="contact-arrow" aria-hidden="true" size={19} />
                    ) : (
                      <ArrowRight className="contact-arrow" aria-hidden="true" size={19} />
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-width">
          <div className="footer-bar">
            <BrandLink />
            <div className="footer-links flex flex-wrap items-center">
              <a href="#privatnost">Politika privatnosti</a>
              <a href="#pocetna">Na vrh <ArrowUp aria-hidden="true" size={16} /></a>
            </div>
          </div>

          <section id="privatnost" className="privacy" aria-labelledby="privacy-title">
            <h2 id="privacy-title">Politika privatnosti</h2>
            <div className="privacy-copy">
              <p>
                Stranica ne koristi analitiku, kolačiće za oglašavanje, sustave za praćenje ni obrasce za
                prikupljanje podataka. Pri posjetu stranici pružatelj usluge smještaja može obraditi
                tehničke podatke poput IP adrese radi isporuke i sigurnosti stranice.
              </p>
              <p>
                Podatke koje pošaljete e-poštom ili podijelite telefonom Nedjeljko Miloslavić koristi
                za odgovor na upit i povezanu komunikaciju. Pri otvaranju Facebook poveznice
                primjenjuje se Metina politika privatnosti.
              </p>
              <p>
                Ako se javite putem WhatsAppa, broj pošiljatelja i poruke pohranjuju se u Supabase radi vođenja
                razgovora. Sadržaj do deset posljednjih poruka može se poslati OpenAI-ju za izradu automatskog
                odgovora, koji se isporučuje putem Meta WhatsApp Cloud API-ja ili Telnyxa. Upstash zakazuje provjeru
                razgovora pomoću identifikatora zapisa i vremena poruke.
              </p>
              <p>Za pitanja o privatnosti pišite na <a href={`mailto:${email}`}>{email}</a>.</p>
            </div>
          </section>
        </div>
      </footer>
    </>
  );
}
