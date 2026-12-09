import type { Metadata } from "next";
import LegalPage from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms for using LiveLearn lessons, classrooms, and account features.",
};

const updated = "9 December 2026";

export default function TermsOfServicePage() {
  return (
    <LegalPage title="Terms of Service" updated={updated}>
      <p>
        These terms govern your use of LiveLearn, operated by Orion13 Technologies at
        learn.orion13.us and through the Android app. By creating an account or using
        LiveLearn, you agree to these terms.
      </p>

      <h2>1. Learning accounts</h2>
      <p>
        Keep your account information accurate and protect your sign-in details. Accounts
        are personal. Teacher and administrator access is assigned by LiveLearn; public
        registration does not grant those roles.
      </p>
      <p>
        LiveLearn is used by school-age learners, including people under 18. A parent,
        guardian, or school should guide a learner’s use where required by law.
      </p>

      <h2>2. Classroom conduct</h2>
      <p>When using a live lesson, you agree to:</p>
      <ul>
        <li>Respect teachers and other learners.</li>
        <li>Use chat, audio, video, and screen sharing for the lesson.</li>
        <li>Follow teacher and school instructions.</li>
        <li>Not disrupt classes, harass others, share harmful material, or bypass access controls.</li>
        <li>Not copy or share recordings or class materials without permission.</li>
      </ul>

      <h2>3. Lessons and recordings</h2>
      <p>
        Lessons may be recorded and made available to eligible participants. The app
        displays a recording notice before class. Do not join or share content you are
        not authorized to use. Removing account data may require removing a full class
        recording that contains your participation.
      </p>

      <h2>4. Content</h2>
      <p>
        You keep rights to materials you create. You allow LiveLearn to host and display
        material you submit only as needed to provide lessons, classroom features, and
        recordings. You must have permission to share content you upload or present.
      </p>
      <p>
        LiveLearn names, software, and visual design belong to Orion13 Technologies or
        its licensors. Do not copy, misuse, or claim ownership of them.
      </p>

      <h2>5. Plans and payments</h2>
      <p>
        Any plan, price, access period, and payment instructions will be shown before
        you subscribe. Access may depend on payment confirmation or administrator
        approval. Contact <a href="mailto:contact@orion13.us">contact@orion13.us</a>
        about a billing issue. Refunds and cancellations are handled under the terms
        shown for the plan and applicable law.
      </p>

      <h2>6. Access and availability</h2>
      <p>
        We may suspend access to protect users, investigate misuse, comply with law, or
        maintain the service. LiveLearn may be unavailable during maintenance or because
        of network or provider issues. We may change or discontinue features, subject
        to applicable law and any active plan terms.
      </p>

      <h2>7. Account deletion</h2>
      <p>
        You may request account and associated personal data deletion at
        <a href="/delete-account"> /delete-account</a>. Some information may be retained
        when the law or a valid legal, safety, fraud, or abuse hold requires it. See our
        <a href="/privacy-policy"> Privacy Policy</a> for details.
      </p>

      <h2>8. Disclaimers</h2>
      <p>
        LiveLearn supports education but does not guarantee uninterrupted access or a
        particular learning outcome. Nothing in these terms limits a right or remedy
        that cannot be limited under applicable law.
      </p>

      <h2>9. Contact and updates</h2>
      <p>
        Questions about these terms: <a href="mailto:contact@orion13.us">contact@orion13.us</a>.
        We may update these terms; the current version and date will be posted here.
      </p>
    </LegalPage>
  );
}
