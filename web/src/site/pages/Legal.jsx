import Seo from '../components/Seo';
import { PAGE_META } from '../data/seo';
import PageHead from '../components/PageHead';
import { SITE } from '../data/site';

// NOTE: draft wording — KVR BEST / its legal counsel should review and approve before launch.
export function Privacy() {
  return (
    <>
      <Seo {...PAGE_META['/privacy-policy']} />
      <PageHead title="Privacy Policy" />
      <section className="section">
        <div className="container prose">
          <p>This policy explains how {SITE.legal} (“KVR Best”, “we”) handles personal information submitted through kvrbest.com.</p>
          <h2>Information we collect</h2>
          <p>We collect only what you submit: your name, email address, phone number and company when you use the contact form, download the brochure or talk to our website assistant; and your contact details and CV when you apply for a job.</p>
          <h2>How we use it</h2>
          <p>Submissions are emailed to the relevant KVR Best team so we can respond to your enquiry, follow up on brochure downloads or consider your job application. We do not sell your information.</p>
          <h2>Storage and retention</h2>
          <p>Brochure requests, job applications and assistant enquiries are delivered to KVR Best by email and are not kept in a database on this website. Retention follows our internal email practices.</p>
          <h2>Third-party services</h2>
          <p>This site uses Google Maps and may link to our social media profiles and Google Business Profile. Those services have their own privacy policies. Our website assistant may use an AI service to generate answers from approved company information.</p>
          <h2>Contact</h2>
          <p>For any privacy question write to <a href={`mailto:${SITE.email}`} style={{ color: 'var(--teal)', fontWeight: 700 }}>{SITE.email}</a>.</p>
        </div>
      </section>
    </>
  );
}

export function Terms() {
  return (
    <>
      <Seo {...PAGE_META['/terms-and-conditions']} />
      <PageHead title="Terms & Conditions" />
      <section className="section">
        <div className="container prose">
          <p>By using kvrbest.com you agree to these terms.</p>
          <h2>Use of the website</h2>
          <p>The content is provided for general information about KVR Best’s services. You agree not to misuse the site, attempt to disrupt it, or submit false or harmful content through its forms.</p>
          <h2>Accuracy</h2>
          <p>We take care to keep information accurate but do not guarantee it is complete or current. Service scope and pricing are confirmed only in a written proposal or agreement.</p>
          <h2>Website assistant</h2>
          <p>Answers from the assistant are general and based on approved company information. They are not an offer or a commitment. Please contact our team to confirm anything important.</p>
          <h2>Intellectual property</h2>
          <p>Names, logos and content on this site belong to KVR Best or its clients and may not be reused without permission.</p>
          <h2>Contact</h2>
          <p>Questions about these terms: <a href={`mailto:${SITE.email}`} style={{ color: 'var(--teal)', fontWeight: 700 }}>{SITE.email}</a>.</p>
        </div>
      </section>
    </>
  );
}
