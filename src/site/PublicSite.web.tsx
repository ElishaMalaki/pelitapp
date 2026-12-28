import {
  FormEvent,
  MouseEvent,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { StatusBar } from "expo-status-bar";
import { SitePath, SiteRoute } from "./routes";
import type { PublicSiteProps } from "./PublicSite";
import { audiences, faq, features, metadata } from "./content";
import { publicContact } from "./config";
import { submitWebsiteForm } from "../lib/website";
import "./site.css";

type LinkProps = {
  to: SiteRoute;
  navigate: PublicSiteProps["navigate"];
  children: ReactNode;
  className?: string;
  onClick?: () => void;
};
function SiteLink({ to, navigate, children, className, onClick }: LinkProps) {
  function click(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    onClick?.();
    navigate(to);
  }
  return (
    <a href={to} className={className} onClick={click}>
      {children}
    </a>
  );
}

function PageIntro({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body?: string;
}) {
  return (
    <header className="page-intro wrap">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {body && <p className="intro-copy">{body}</p>}
    </header>
  );
}

function CallToAction({ navigate }: Pick<PublicSiteProps, "navigate">) {
  return (
    <section className="closing wrap">
      <div>
        <p className="eyebrow">THE NEXT SEASON STARTS WITH A CLEARER RECORD</p>
        <h2>
          Make room for
          <br />
          better farm records.
        </h2>
      </div>
      <div className="closing-action">
        <p>We’re preparing Pelit for early access, starting in Tanzania.</p>
        <SiteLink
          to="/coming-soon"
          navigate={navigate}
          className="button button-dark"
        >
          Get early access
        </SiteLink>
      </div>
    </section>
  );
}

function SubmissionForm({
  kind,
  navigate,
}: {
  kind: "early_access" | "contact";
  navigate: PublicSiteProps["navigate"];
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [values, setValues] = useState({
    name: "",
    email: "",
    farmType: "",
    message: "",
    consent: false,
    website: "",
  });
  const messageRef = useRef<HTMLDivElement>(null);
  const submitting = useRef(false);
  useEffect(() => {
    if (sent) messageRef.current?.focus();
  }, [sent]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await submitWebsiteForm({ ...values, kind });
      setSent(true);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit. Please try again.",
      );
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }
  if (sent)
    return (
      <div
        className="form-success"
        role="status"
        tabIndex={-1}
        ref={messageRef}
      >
        <p className="eyebrow">REQUEST RECEIVED</p>
        <h2>Thank you.</h2>
        <p>
          {kind === "early_access"
            ? "You’re on the list. We will contact you when early access opens."
            : "Your message has been received. Our team will reply using the email address you provided."}
        </p>
        <SiteLink to="/" navigate={navigate} className="text-link">
          Back to Pelit
        </SiteLink>
      </div>
    );
  return (
    <form className="site-form" onSubmit={submit} aria-busy={busy}>
      <h2>
        {kind === "early_access"
          ? "Be part of the first season."
          : "Send us a message."}
      </h2>
      <p className="muted">
        {kind === "early_access"
          ? "Leave your details for early-access and launch updates."
          : "Tell us a little about your farm or your question."}
      </p>
      <label htmlFor={`${kind}-name`}>Your name</label>
      <input
        id={`${kind}-name`}
        name="fullName"
        autoComplete="name"
        maxLength={120}
        required
        value={values.name}
        onChange={(e) => setValues({ ...values, name: e.target.value })}
      />
      <label htmlFor={`${kind}-email`}>Email address</label>
      <input
        id={`${kind}-email`}
        name="email"
        type="email"
        autoComplete="email"
        maxLength={254}
        required
        value={values.email}
        onChange={(e) => setValues({ ...values, email: e.target.value })}
      />
      <label htmlFor={`${kind}-farm`}>
        Your farm or organisation <span className="optional">(optional)</span>
      </label>
      <div className="select-wrap">
        <select
          id={`${kind}-farm`}
          name="farmType"
          value={values.farmType}
          onChange={(e) => setValues({ ...values, farmType: e.target.value })}
        >
          <option value="">Choose what fits</option>
          <option value="crop">Crop farm</option>
          <option value="livestock">Livestock farm</option>
          <option value="mixed">Mixed farm</option>
          <option value="organisation">Cooperative or institution</option>
          <option value="other">Other</option>
        </select>
      </div>
      {kind === "contact" && (
        <>
          <label htmlFor="contact-message">Message</label>
          <textarea
            id="contact-message"
            name="message"
            rows={5}
            minLength={10}
            maxLength={4000}
            required
            value={values.message}
            onChange={(e) => setValues({ ...values, message: e.target.value })}
          />
          <p className="field-help">
            Please leave passwords and sensitive farm information out of your
            message.
          </p>
        </>
      )}
      <div className="form-trap" aria-hidden="true">
        <label htmlFor={`${kind}-website`}>Leave this field empty</label>
        <input
          id={`${kind}-website`}
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={values.website}
          onChange={(e) => setValues({ ...values, website: e.target.value })}
        />
      </div>
      <label className="consent">
        <input
          type="checkbox"
          required
          checked={values.consent}
          onChange={(e) => setValues({ ...values, consent: e.target.checked })}
        />
        <span>
          I agree to be contacted{" "}
          {kind === "early_access"
            ? "about Pelit early access and launch updates"
            : "about this enquiry"}
          . Read the{" "}
          <SiteLink to="/privacy" navigate={navigate}>
            privacy information
          </SiteLink>
          .
        </span>
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button button-dark" disabled={busy} type="submit">
        {busy
          ? "Sending…"
          : kind === "early_access"
            ? "Join the early-access list"
            : "Send message"}
      </button>
      <p className="field-help">
        {kind === "early_access"
          ? "Joining the list does not create a paid subscription."
          : "You can also email us directly at pelitfarm@gmail.com."}
      </p>
    </form>
  );
}

function FeatureExplorer({ navigate }: Pick<PublicSiteProps, "navigate">) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const feature = features[active];
  function change(index: number, focus = false) {
    setActive(index);
    if (focus) refs.current[index]?.focus();
  }
  return (
    <section className="explorer wrap">
      <div className="section-heading">
        <p className="eyebrow">THE DAILY DETAILS, TOGETHER</p>
        <h2>
          One workspace.
          <br />
          The whole farm.
        </h2>
      </div>
      <div className="feature-layout">
        <div
          className="feature-tabs"
          role="tablist"
          aria-label="Explore Pelit features"
          aria-orientation="vertical"
        >
          {features.map((item, index) => (
            <button
              key={item.id}
              id={`tab-${item.id}`}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="tab"
              tabIndex={index === active ? 0 : -1}
              aria-selected={active === index}
              aria-controls={`panel-${item.id}`}
              className={index === active ? "active" : ""}
              onClick={() => change(index)}
              onKeyDown={(event) => {
                if (
                  ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
                ) {
                  event.preventDefault();
                  change(
                    event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? features.length - 1
                        : (active +
                            (event.key === "ArrowDown" ? 1 : -1) +
                            features.length) %
                          features.length,
                    true,
                  );
                }
              }}
            >
              {item.title}
            </button>
          ))}
        </div>
        <div
          id={`panel-${feature.id}`}
          aria-labelledby={`tab-${feature.id}`}
          role="tabpanel"
          tabIndex={0}
          className="feature-panel"
        >
          <p className="eyebrow">IN THE CURRENT BUILD</p>
          <h3>{feature.short}</h3>
          <p>{feature.body}</p>
          <ul>
            {feature.details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
          <SiteLink to="/features" navigate={navigate} className="text-link">
            Explore all features
          </SiteLink>
        </div>
      </div>
    </section>
  );
}

function Home({ navigate }: Pick<PublicSiteProps, "navigate">) {
  return (
    <>
      <section className="hero wrap">
        <div className="hero-copy">
          <p className="eyebrow">PELIT FARM · STARTING IN TANZANIA</p>
          <h1>
            Your whole farm,
            <br />
            in one reliable
            <br />
            <em>record.</em>
          </h1>
          <p className="hero-description">
            Keep crops, livestock, supplies, tasks and farm finances together.
            From a phone or a computer.
          </p>
          <div className="button-row">
            <SiteLink
              to="/app/register"
              navigate={navigate}
              className="button button-dark"
            >
              Create your account
            </SiteLink>
            <SiteLink
              to="/features"
              navigate={navigate}
              className="button button-outline"
            >
              See features
            </SiteLink>
          </div>
          <p className="hero-note">
            Currently in development.{" "}
            <SiteLink to="/coming-soon" navigate={navigate}>
              Join early access for launch updates.
            </SiteLink>
          </p>
        </div>
        <div
          className="farm-index"
          aria-label="Pelit brings crops, livestock, inventory, tasks and finances into one place"
        >
          <div className="index-top">
            <span>PELIT</span>
            <span>THE FARM RECORD</span>
          </div>
          <p className="index-title">
            Every part.
            <br />
            One place.
          </p>
          <div className="index-lines">
            {[
              "Crops & harvests",
              "Livestock & health",
              "Inventory & inputs",
              "Tasks & people",
              "Income & expenses",
            ].map((label) => (
              <div key={label}>
                <span>{label}</span>
                <span className="index-mark" aria-hidden="true" />
              </div>
            ))}
          </div>
          <p className="index-foot">A clearer picture of the work you do.</p>
        </div>
      </section>
      <section className="principles">
        <div className="wrap principles-inner">
          <h2>
            Built for
            <br />
            real farm work.
          </h2>
          <div>
            <h3>Keep the detail.</h3>
            <p>
              Record activities, harvests and stock movements while the work is
              fresh.
            </p>
          </div>
          <div>
            <h3>See what’s next.</h3>
            <p>
              Keep tasks, priorities and due dates in view, alongside your farm
              records.
            </p>
          </div>
          <div>
            <h3>Understand the business.</h3>
            <p>Bring income and expenses together in a simple farm cashbook.</p>
          </div>
        </div>
      </section>
      <FeatureExplorer navigate={navigate} />
      <section className="audience-band">
        <div className="wrap audience-inner">
          <p className="eyebrow">DIFFERENT FARMS. SHARED NEEDS.</p>
          <h2>
            From a family plot
            <br />
            to a commercial estate.
          </h2>
          <p>
            Whether you grow crops, keep livestock or do both, good records make
            the work easier to follow. Pelit starts there.
          </p>
          <div className="farm-types">
            <span>Crop farms</span>
            <span>Livestock farms</span>
            <span>Mixed farms</span>
          </div>
          <SiteLink
            to="/who-it-is-for"
            navigate={navigate}
            className="text-link"
          >
            Find your farm in Pelit
          </SiteLink>
        </div>
      </section>
      <section className="language-section wrap">
        <div>
          <p className="eyebrow">CLOSER TO THE WAY YOU WORK</p>
          <h2>
            English.
            <br />
            <em>Kiswahili.</em>
          </h2>
        </div>
        <div>
          <p>
            Use the app in the language you and your team understand best. We’re
            building from the needs of farms in Tanzania, with room to grow.
          </p>
          <p className="muted">
            Translations are being completed. Offline mobile records and later
            sync are planned.
          </p>
          <SiteLink
            to="/offline-and-languages"
            navigate={navigate}
            className="text-link"
          >
            Languages and offline plans
          </SiteLink>
        </div>
      </section>
      <CallToAction navigate={navigate} />
    </>
  );
}

function About({ navigate }: Pick<PublicSiteProps, "navigate">) {
  return (
    <>
      <PageIntro
        eyebrow="ABOUT PELIT"
        title="Good work deserves a clear record."
        body="Pelit is an agricultural business platform being built for farmers and agricultural businesses, starting in Tanzania."
      />
      <section className="story wrap">
        <div>
          <h2>
            The work is connected.
            <br />
            The records should be, too.
          </h2>
        </div>
        <div>
          <p>
            Many farms rely on paper notes, message threads and separate
            spreadsheets. Important details get lost, and decisions become
            harder.
          </p>
          <p>
            Pelit brings these records together: what was planted, what came
            into the store, what needs doing and what the farm earned or spent.
          </p>
          <h3>Our vision</h3>
          <p>
            To make agricultural operations easier to manage by giving farmers
            and agricultural businesses one reliable place to organise their
            work.
          </p>
        </div>
      </section>
      <section className="values wrap">
        <h2>What we value.</h2>
        {[
          {
            title: "Simplicity",
            body: "Farm software should be easy to learn and quick to use.",
          },
          {
            title: "Reliability",
            body: "Records should stay accurate, with clear quantities, dates and references.",
          },
          {
            title: "Control",
            body: "Farm owners need clear choices about their information. More detailed access tools are part of our development work.",
          },
          {
            title: "Local relevance",
            body: "We start with the needs of farms in Tanzania and design for growth beyond it.",
          },
        ].map((value) => (
          <article key={value.title}>
            <h3>{value.title}</h3>
            <p>{value.body}</p>
          </article>
        ))}
      </section>
      <CallToAction navigate={navigate} />
    </>
  );
}

function Features({ navigate }: Pick<PublicSiteProps, "navigate">) {
  return (
    <>
      <PageIntro
        eyebrow="PELIT FEATURES"
        title="The daily work. All connected."
        body="Start with the essential records behind your farm. These are the foundations in the current development build, with planned additions clearly marked."
      />
      <section className="feature-list wrap">
        {features.map((feature) => (
          <article key={feature.id} id={feature.id}>
            <div>
              <p className="eyebrow">{feature.title}</p>
              <h2>{feature.short}</h2>
            </div>
            <div>
              <p>{feature.body}</p>
              <ul className="plain-list">
                {feature.details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
              <p className="planned">
                <span>Planned</span> {feature.planned}
              </p>
            </div>
          </article>
        ))}
      </section>
      <CallToAction navigate={navigate} />
    </>
  );
}

function Audience({ navigate }: Pick<PublicSiteProps, "navigate">) {
  return (
    <>
      <PageIntro
        eyebrow="WHO IT IS FOR"
        title="Different farms. A common need for clarity."
        body="Pelit starts with core records for crop, livestock and mixed farms. Our wider direction includes agricultural businesses, cooperatives and institutions."
      />
      <section className="audience-list wrap">
        {audiences.map((item) => (
          <article key={item.title}>
            <p className="eyebrow">{item.title}</p>
            <h2>{item.line}</h2>
            <p>{item.body}</p>
          </article>
        ))}
      </section>
      <section className="simple-cta wrap">
        <h2>Tell us how your farm works.</h2>
        <p>Help us understand the records and workflows that matter to you.</p>
        <SiteLink
          to="/contact"
          navigate={navigate}
          className="button button-dark"
        >
          Contact our team
        </SiteLink>
      </section>
    </>
  );
}

function Offline({ navigate }: Pick<PublicSiteProps, "navigate">) {
  return (
    <>
      <PageIntro
        eyebrow="OFFLINE AND LANGUAGES"
        title="Designed with field conditions in mind."
        body="A farm’s work does not wait for a stronger signal. Offline mobile records are part of our plans for Pelit."
      />
      <section className="reading wrap">
        <div className="availability-note">
          <strong>Current availability</strong>
          <p>
            The current build needs an internet connection to load and save farm
            records. Offline entry, recently synced records and automatic
            reconnection sync are not available yet.
          </p>
        </div>
        <h2>The offline experience we’re working towards.</h2>
        <p>
          In a future mobile release, you will be able to view recently synced
          records and capture core activities offline. Entries would stay on
          your device until you reconnect, with a clear view of what has synced
          and what needs attention.
        </p>
        <p>
          Some actions, such as changing user permissions, will still require an
          internet connection. We will publish the supported offline workflows
          as they become available.
        </p>
        <h2>English and Kiswahili.</h2>
        <p>
          Use Pelit in the language you and your team understand best. Both
          languages are included in the app’s design; translation coverage is
          still being completed. The public website is currently in English.
        </p>
        <SiteLink
          to="/coming-soon"
          navigate={navigate}
          className="button button-dark"
        >
          Hear about new releases
        </SiteLink>
      </section>
    </>
  );
}

function Security({ navigate }: Pick<PublicSiteProps, "navigate">) {
  return (
    <>
      <PageIntro
        eyebrow="SECURITY AND PRIVACY"
        title="Farm information deserves care."
        body="Clear access controls and dependable records are part of building a useful farm workspace."
      />
      <section className="reading wrap">
        <h2>Account-based access.</h2>
        <p>
          The current build uses Supabase for account sign-in and data storage.
          Farm records are associated with a farm workspace, and database
          policies check membership for access.
        </p>
        <h2>Controls still in development.</h2>
        <p>
          The member directory is in the current build. Invitations, detailed
          role management, financial-access separation and a full change history
          are still being developed. We are not presenting those controls as
          finished.
        </p>
        <h2>Use your account carefully.</h2>
        <p>
          Keep your password private and sign out on shared devices. Contact us
          if you have a concern about your account or farm records.
        </p>
        <h2>Understand the information you share.</h2>
        <p>
          Our pre-launch privacy information explains the account, farm and
          website submission details used in the current build.
        </p>
        <div className="button-row">
          <SiteLink
            to="/privacy"
            navigate={navigate}
            className="button button-outline"
          >
            Read privacy information
          </SiteLink>
          <SiteLink to="/contact" navigate={navigate} className="text-link">
            Contact Pelit
          </SiteLink>
        </div>
      </section>
    </>
  );
}

function Pricing({ navigate }: Pick<PublicSiteProps, "navigate">) {
  return (
    <>
      <PageIntro
        eyebrow="PRICING"
        title="A plan for your farm. In time."
        body="Pricing will be announced. We’re preparing plans for farms of different sizes and learning what each needs from Pelit."
      />
      <section className="pricing-panel wrap">
        <p className="eyebrow">EARLY ACCESS</p>
        <h2>Be the first to hear.</h2>
        <p>
          Join the list for updates on availability, plans and pricing. Joining
          does not commit you to a paid plan.
        </p>
        <SiteLink
          to="/coming-soon"
          navigate={navigate}
          className="button button-dark"
        >
          Join the list
        </SiteLink>
        <p className="pricing-foot">
          No prices, launch dates or subscription terms have been announced.
        </p>
      </section>
      <section className="story wrap">
        <h2>Have a larger organisation in mind?</h2>
        <div>
          <p>
            If you work with several farms, a cooperative or an agricultural
            programme, tell us what you need. We’ll use those conversations to
            shape our next steps.
          </p>
          <SiteLink to="/contact" navigate={navigate} className="text-link">
            Talk to our team
          </SiteLink>
        </div>
      </section>
    </>
  );
}

function Roadmap({ navigate }: Pick<PublicSiteProps, "navigate">) {
  const services = [
    {
      title: "Pelit Marketplace",
      body: "To connect buyers and sellers of agricultural products and services.",
    },
    {
      title: "Pelit Community",
      body: "A place to ask questions, share experience and learn.",
    },
    {
      title: "Pelit Veterinary",
      body: "To connect farmers with verified animal health professionals.",
    },
    {
      title: "Intelligence E",
      body: "To support deeper farm and agribusiness analysis.",
    },
  ];
  return (
    <>
      <PageIntro
        eyebrow="WHAT IS NEXT"
        title="Growing with our farmers."
        body="Pelit App is our first product. We’re focused on getting the essential farm records right before expanding into other services."
      />
      <section className="roadmap wrap">
        <div className="availability-note">
          <strong>Future direction</strong>
          <p>
            These services are not yet available. They describe our direction,
            with no release dates announced.
          </p>
        </div>
        {services.map((service) => (
          <article key={service.title}>
            <span className="tag">Planned</span>
            <h2>{service.title}</h2>
            <p>{service.body}</p>
          </article>
        ))}
      </section>
      <CallToAction navigate={navigate} />
    </>
  );
}

function FAQ({ navigate }: Pick<PublicSiteProps, "navigate">) {
  return (
    <>
      <PageIntro
        eyebrow="FREQUENTLY ASKED QUESTIONS"
        title="A few things worth knowing."
        body="Straight answers about Pelit and where the product stands today."
      />
      <section className="faq-list wrap">
        {faq.map((item) => (
          <details key={item.question}>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </section>
      <section className="simple-cta wrap">
        <h2>Something else on your mind?</h2>
        <SiteLink
          to="/contact"
          navigate={navigate}
          className="button button-outline"
        >
          Talk to us
        </SiteLink>
      </section>
    </>
  );
}

function Contact({ navigate }: Pick<PublicSiteProps, "navigate">) {
  return (
    <>
      <PageIntro
        eyebrow="CONTACT"
        title="Talk to us."
        body="Have a question, want to join early access or interested in working with us? We would be glad to hear from you."
      />
      <section className="contact-layout wrap">
        <div className="contact-details">
          <h2>Let’s start a conversation.</h2>
          <dl>
            {publicContact.email && (
              <>
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${publicContact.email}`}>
                    {publicContact.email}
                  </a>
                </dd>
              </>
            )}
            {publicContact.phone && (
              <>
                <dt>Phone</dt>
                <dd>
                  <a href={`tel:${publicContact.phone}`}>0715 770 497</a>
                </dd>
              </>
            )}
            {publicContact.office && (
              <>
                <dt>Location</dt>
                <dd>{publicContact.office}</dd>
              </>
            )}
          </dl>
          <p className="muted">
            For product updates, you can also{" "}
            <SiteLink to="/coming-soon" navigate={navigate}>
              join the early-access list
            </SiteLink>
            .
          </p>
        </div>
        <SubmissionForm kind="contact" navigate={navigate} />
      </section>
    </>
  );
}

function ComingSoon({ navigate }: Pick<PublicSiteProps, "navigate">) {
  return (
    <section className="coming-layout wrap">
      <div>
        <p className="eyebrow">PELIT IS COMING SOON</p>
        <h1>
          Farm management,
          <br />
          <em>made clearer.</em>
        </h1>
        <p className="intro-copy">
          For crop, livestock and mixed farms, starting in Tanzania. Keep
          activities, stock, team and money records in one place.
        </p>
        <p className="coming-note">
          English and Kiswahili in the app. A phone or a computer. One place to
          start keeping clearer records.
        </p>
        <SiteLink to="/features" navigate={navigate} className="text-link">
          Get to know Pelit
        </SiteLink>
      </div>
      <SubmissionForm kind="early_access" navigate={navigate} />
    </section>
  );
}

function Privacy() {
  return (
    <>
      <PageIntro
        eyebrow="PRIVACY INFORMATION"
        title="Know what you’re sharing."
        body="This pre-launch notice describes the information used by the current Pelit build and its website. It will be expanded as the launch details are finalised."
      />
      <section className="reading wrap">
        <h2>Website enquiries and early access.</h2>
        <p>
          When you submit a form, we collect your name, email address, optional
          farm type and, for enquiries, your message. We record your agreement
          to be contacted and when the request was received. We use these
          details to respond to your enquiry or send the early-access updates
          you requested.
        </p>
        <h2>Account and farm records.</h2>
        <p>
          The app uses account details such as your email address and name,
          together with the farm records you choose to enter. These may include
          crops, livestock, supplies, tasks and financial records. Account
          sessions use browser or device storage to keep you signed in.
        </p>
        <h2>Where this information goes.</h2>
        <p>
          The current build uses Supabase for authentication and database
          storage. Contact and early-access form submissions are saved to the
          project database for the Pelit team to review. Website visitors cannot
          browse the submissions.
        </p>
        <h2>Your choices.</h2>
        <p>
          You can choose not to submit an enquiry or join the list. To ask about
          your information or stop receiving early-access updates, contact{" "}
          <a href={`mailto:${publicContact.email}`}>{publicContact.email}</a>.
        </p>
        <h2>Before wider launch.</h2>
        <p>
          We still need to publish the complete privacy policy, including the
          operator’s legal details, retention periods, relevant service-provider
          arrangements and the process for data requests. This page does not
          claim those details have been finalised.
        </p>
        <p className="policy-note">
          Please avoid submitting sensitive personal information through the
          public contact form.
        </p>
      </section>
    </>
  );
}

function Terms() {
  return (
    <>
      <PageIntro
        eyebrow="TERMS AND AVAILABILITY"
        title="A clear starting point."
        body="Pelit is in development. This page explains the current product status; complete Terms of Use will be published before wider launch."
      />
      <section className="reading wrap">
        <h2>Availability.</h2>
        <p>
          Features may change as the product is developed and tested. Planned
          features, future services and mobile store releases should not be
          treated as available until announced.
        </p>
        <h2>Your account and records.</h2>
        <p>
          Use an account you are authorised to access and enter records you are
          entitled to manage. Keep your account credentials private. Check
          important entries and keep copies of information you rely on during
          development.
        </p>
        <h2>The farm cashbook.</h2>
        <p>
          The first version records income and expenses. Pelit does not hold
          funds or process payments. Its record summaries depend on the
          information entered by the farm.
        </p>
        <h2>Plans and pricing.</h2>
        <p>
          Pricing and subscription terms have not been announced. Joining the
          early-access list does not purchase a service or create a paid
          subscription.
        </p>
        <h2>Contact.</h2>
        <p>
          For product and early-access questions, email{" "}
          <a href={`mailto:${publicContact.email}`}>{publicContact.email}</a>.
          Legal operator details and the complete launch terms remain to be
          finalised.
        </p>
      </section>
    </>
  );
}

export function PublicSite({ route, navigate }: PublicSiteProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const resources = useRef<HTMLDivElement>(null);
  const lastRoute = useRef(route);
  useEffect(() => {
    setMenuOpen(false);
    setResourcesOpen(false);
    root.current?.scrollTo(0, 0);
    const info = metadata[route as SitePath];
    document.title = info?.title || "Page not found — Pelit";
    let description = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    if (!description) {
      description = document.createElement("meta");
      description.name = "description";
      document.head.appendChild(description);
    }
    description.content = info?.description || "Explore Pelit farm management.";
    if (lastRoute.current !== route)
      main.current?.focus({ preventScroll: true });
    lastRoute.current = route;
  }, [route]);
  useEffect(() => {
    function dismiss(event: globalThis.MouseEvent) {
      if (!resources.current?.contains(event.target as Node))
        setResourcesOpen(false);
    }
    document.addEventListener("click", dismiss);
    return () => document.removeEventListener("click", dismiss);
  }, []);
  const primaryLinks = [
    { to: "/features", title: "Features" },
    { to: "/who-it-is-for", title: "Who it’s for" },
    { to: "/about", title: "About" },
    { to: "/pricing", title: "Pricing" },
  ] as const;
  const resourceLinks = [
    { to: "/offline-and-languages", title: "Offline & languages" },
    { to: "/security", title: "Security & privacy" },
    { to: "/whats-next", title: "What’s next" },
    { to: "/faq", title: "FAQs" },
    { to: "/contact", title: "Contact" },
  ] as const;
  const pages: Partial<Record<SiteRoute, ReactNode>> = {
    "/": <Home navigate={navigate} />,
    "/about": <About navigate={navigate} />,
    "/features": <Features navigate={navigate} />,
    "/who-it-is-for": <Audience navigate={navigate} />,
    "/offline-and-languages": <Offline navigate={navigate} />,
    "/security": <Security navigate={navigate} />,
    "/pricing": <Pricing navigate={navigate} />,
    "/whats-next": <Roadmap navigate={navigate} />,
    "/faq": <FAQ navigate={navigate} />,
    "/contact": <Contact navigate={navigate} />,
    "/coming-soon": <ComingSoon navigate={navigate} />,
    "/privacy": <Privacy />,
    "/terms": <Terms />,
  };
  return (
    <div
      className="pelit-site"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setResourcesOpen(false);
          setMenuOpen(false);
        }
      }}
    >
      <StatusBar style="dark" />
      <a
        className="skip-link"
        href="#page-content"
        onClick={() => main.current?.focus()}
      >
        Skip to content
      </a>
      <header className="site-header">
        <div className="wrap header-inner">
          <SiteLink to="/" navigate={navigate} className="site-wordmark">
            pelit<span className="sr-only"> home</span>
          </SiteLink>
          <nav className="desktop-nav" aria-label="Main navigation">
            {primaryLinks.map((link) => (
              <SiteLink
                key={link.to}
                to={link.to}
                navigate={navigate}
                className={route === link.to ? "current" : ""}
              >
                {link.title}
              </SiteLink>
            ))}
            <div className="resources" ref={resources}>
              <button
                type="button"
                aria-expanded={resourcesOpen}
                aria-controls="resources-menu"
                onClick={() => setResourcesOpen(!resourcesOpen)}
              >
                More <span className="chevron" aria-hidden="true" />
              </button>
              {resourcesOpen && (
                <div id="resources-menu" className="resource-menu">
                  {resourceLinks.map((link) => (
                    <SiteLink key={link.to} to={link.to} navigate={navigate}>
                      {link.title}
                    </SiteLink>
                  ))}
                </div>
              )}
            </div>
          </nav>
          <div className="header-actions">
            <SiteLink to="/app" navigate={navigate} className="header-signin">
              Sign in
            </SiteLink>
            <SiteLink
              to="/coming-soon"
              navigate={navigate}
              className="button button-dark header-access"
            >
              Get early access
            </SiteLink>
            <button
              className="menu-toggle"
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? "Close" : "Menu"}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav
            id="mobile-navigation"
            className="mobile-navigation wrap"
            aria-label="Mobile navigation"
          >
            {[...primaryLinks, ...resourceLinks].map((link) => (
              <SiteLink key={link.to} to={link.to} navigate={navigate}>
                {link.title}
              </SiteLink>
            ))}
            <SiteLink
              to="/coming-soon"
              navigate={navigate}
              className="button button-dark"
            >
              Get early access
            </SiteLink>
          </nav>
        )}
      </header>
      <main id="page-content" tabIndex={-1} ref={main}>
        {pages[route] || (
          <>
            <PageIntro
              eyebrow="PAGE NOT FOUND"
              title="Let’s find your way back."
              body="This page isn’t available at that address."
            />
            <section className="wrap simple-cta">
              <SiteLink
                to="/"
                navigate={navigate}
                className="button button-dark"
              >
                Go to the home page
              </SiteLink>
            </section>
          </>
        )}
      </main>
      <footer className="site-footer">
        <div className="wrap footer-grid">
          <div className="footer-brand">
            <SiteLink to="/" navigate={navigate} className="site-wordmark">
              pelit
            </SiteLink>
            <p>
              Clear records for
              <br />
              better farm management.
            </p>
            <p className="footer-location">Starting in Tanzania.</p>
          </div>
          <nav aria-label="Product links">
            <h2>Product</h2>
            {[
              primaryLinks[0],
              primaryLinks[1],
              primaryLinks[3],
              { to: "/coming-soon", title: "Early access" },
              { to: "/app", title: "Open the app" },
            ].map((link) => (
              <SiteLink
                key={link.to}
                to={link.to as SiteRoute}
                navigate={navigate}
              >
                {link.title}
              </SiteLink>
            ))}
          </nav>
          <nav aria-label="Company links">
            <h2>Pelit</h2>
            {[
              { to: "/about", title: "About" },
              { to: "/whats-next", title: "What’s next" },
              { to: "/faq", title: "FAQs" },
              { to: "/contact", title: "Contact" },
            ].map((link) => (
              <SiteLink
                key={link.to}
                to={link.to as SiteRoute}
                navigate={navigate}
              >
                {link.title}
              </SiteLink>
            ))}
          </nav>
          <nav aria-label="Information links">
            <h2>Information</h2>
            {[
              { to: "/offline-and-languages", title: "Offline & languages" },
              { to: "/security", title: "Security & privacy" },
              { to: "/privacy", title: "Privacy information" },
              { to: "/terms", title: "Terms of use" },
            ].map((link) => (
              <SiteLink
                key={link.to}
                to={link.to as SiteRoute}
                navigate={navigate}
              >
                {link.title}
              </SiteLink>
            ))}
          </nav>
        </div>
        <div className="wrap footer-bottom">
          <p>© {new Date().getFullYear()} Pelit. All rights reserved.</p>
          <p>Early-access preparation. Features are still in development.</p>
        </div>
      </footer>
    </div>
  );
}
