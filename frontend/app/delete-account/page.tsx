import type { Metadata } from "next";
import LegalPage from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Delete Account",
  description: "Request deletion of your LiveLearn account and associated personal data.",
};

export default function DeleteAccountPage() {
  const subject = encodeURIComponent("LiveLearn account deletion request");
  const body = encodeURIComponent(
    "Please delete my LiveLearn account and associated personal data.\n\nRegistered email: \nI confirm I am the account holder or the learner's parent/guardian.\n\nI have not included my password."
  );
  return (
    <LegalPage title="Delete account" updated="9 December 2026">
      <p>
        Request deletion of your LiveLearn account and associated personal data. This
        applies to the website and Android app.
      </p>

      <h2>Request deletion</h2>
      <p>
        Email us from your registered address, or identify the account email in your
        request. A parent or guardian may request deletion for a learner.
      </p>
      <p>
        <a className="legal-action" href={`mailto:contact@orion13.us?subject=${subject}&body=${body}`}>
          Email contact@orion13.us
        </a>
      </p>

      <h2>What happens next</h2>
      <p>
        We verify the request, then erase or anonymize profile, classroom, and recording
        data associated with the account. Some class recordings contain several people;
        the full recording may be removed to erase your participation.
      </p>
      <p>
        We may preserve only information required by law, a valid legal request, an
        active dispute, or a specific safety, fraud, or abuse investigation. We restrict
        that information and remove it when the reason ends. Lawful accounting records
        may remain with direct contact details removed where possible. A legal hold may
        delay deletion of the affected records; we will notify you when the law allows.
      </p>
      <p>
        We will confirm the request and let you know when processing is complete. Never
        include your password in an email.
      </p>
      <p><a href="/privacy-policy">Read the Privacy Policy</a></p>
    </LegalPage>
  );
}
