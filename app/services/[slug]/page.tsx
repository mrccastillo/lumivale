import styles from "@/components/public-service-detail.module.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { getDefaultServices, getPublishedServiceBySlugForSite, getPublishedServicesForSite } from "@/lib/services";

const getService = cache(getPublishedServiceBySlugForSite);

export async function generateStaticParams() {
  return getDefaultServices().map((service) => ({ slug: service.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = await getService(slug);

  if (!service) notFound();

  return {
    title: `${service.title} | Lumivale`,
    description: service.summary || service.description,
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [service, services] = await Promise.all([getService(slug), getPublishedServicesForSite()]);

  if (!service) {
    notFound();
  }

  return (
    <div className={styles.page} data-nav-surface="light">
      <section className={styles.hero} data-nav-surface="dark">
        <div className={styles.wrap}>
          <nav aria-label="Lumivale Services" className={styles.serviceNav}>
            {services.map((item) => <Link key={item.slug} href={`/services/${item.slug}`} aria-current={item.slug === service.slug ? "page" : undefined}>{item.title}</Link>)}
          </nav>
          <Link href="/#services" scroll={false} className={styles.back}>&larr; All services</Link>
          <div className={styles.heroCopy}>
            <h1>{service.title}</h1>
            <p className={styles.description}>{service.description}</p>
          </div>
        </div>
      </section>
      {service.slug === "ugc-content-creation" && (
        <section aria-labelledby="ugc-deliverables-title" className={styles.section}>
          <div className={`${styles.wrap} ${styles.faqLayout}`}>
            <h2 id="ugc-deliverables-title">What you get with UGC content creation</h2>
            <div className={styles.empty}>
              <p>
                Lumivale helps early-stage teams show how their product fits into real life through short-form video.
                We publish 30 to 60 videos a month on TikTok and YouTube Shorts using accounts set up for your brand.
              </p>
              <p>
                For Eztrackr, we built a new account around one creator documenting her job search and used comment
                replies to share the sign-up link. The campaign brought in more than 1,000 sign-ups.
              </p>
              <Link href="/case-studies/1-000-sign-ups" className={styles.textLink}>
                Read the Eztrackr case study <span aria-hidden="true">&#8599;</span>
              </Link>
            </div>
          </div>
        </section>
      )}
      <section aria-labelledby="service-faqs-title" className={styles.section}>
        <div className={`${styles.wrap} ${styles.faqLayout}`}>
          <div><p className={styles.eyebrow}>A little more clarity</p><h2 id="service-faqs-title">Your questions,<br />answered.</h2><p className={styles.muted}>More about how {service.title.toLowerCase()} works.</p></div>
          <div className={styles.faqs}>
            {service.faqs?.length ? service.faqs.map((faq) => <details key={faq.id} name="service-faq">
              <summary><span>{faq.question}</span><span aria-hidden="true">+</span></summary>
              <p className="whitespace-pre-line">{faq.answer}</p>
            </details>) : <div className={styles.empty}><h3>Have a question?</h3><p>Let?s talk through what this service could look like for your team.</p><Link href="/#faqs" scroll={false} className={styles.textLink}>Explore our general FAQ <span aria-hidden="true">&#8599;</span></Link></div>}
          </div>
        </div>
      </section>
    </div>
  );
}
