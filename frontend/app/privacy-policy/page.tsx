import type { Metadata } from "next";
import LegalPage from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How LiveLearn collects, uses, shares, and protects personal data.",
};

const updated = "9 December 2026";

export default function PrivacyPolicyPage() {
  return (
    <LegalPage title="Privacy Policy" updated={updated}>
      <p>
        This policy explains how Orion13 Technologies handles information in LiveLearn,
        including the website at learn.orion13.us and the Android app.
      </p>

      <h2>1. Who we are</h2>
      <p>
        Orion13 Technologies operates LiveLearn. For privacy, account, or data requests,
        contact <a href="mailto:contact@orion13.us">contact@orion13.us</a>.
      </p>

      <h2>2. Information we collect</h2>
      <ul>
        <li><strong>Account:</strong> email, phone number, password credentials, and profile name.</li>
        <li><strong>Learning:</strong> lessons, subjects, attendance, classroom messages, and participation.</li>
        <li><strong>Live classes:</strong> audio, video, and screen sharing when enabled and permitted. Lessons are recorded, with a notice shown before joining.</li>
        <li><strong>Subscriptions:</strong> plan, payment amount, payment phone number or confirmation, status, and transaction reference. LiveLearn does not collect card numbers in the app.</li>
        <li><strong>Support and safety:</strong> information you send to support and records needed to protect accounts, investigate misuse, or comply with law.</li>
        <li><strong>Technical logs:</strong> service requests and basic browser, app, network, and device details used to operate and secure LiveLearn.</li>
      </ul>

      <h2>3. Permissions</h2>
      <p>
        The app may request microphone, camera, or screen-capture access for a live class.
        You control these permissions through Android or your browser. Students can use
        microphone or screen sharing only when the teacher enables it. LiveLearn does not
        access these features in the background for advertising.
      </p>

      <h2>4. How we use information</h2>
      <ul>
        <li>Create and protect accounts.</li>
        <li>Deliver lessons, classroom features, recordings, and subscriptions.</li>
        <li>Respond to support and account requests.</li>
        <li>Prevent fraud, abuse, and security incidents.</li>
        <li>Meet legal and record-keeping duties.</li>
      </ul>

      <h2>5. Recording and classroom access</h2>
      <p>
        Live lessons may be recorded and stored in the lesson library. A recording can
        contain participant audio, video, shared screens, and classroom activity. Access
        follows the lesson’s visibility and subscription settings. Do not share private
        class content outside its intended audience.
      </p>

      <h2>6. Service providers</h2>
      <p>We use service providers to run LiveLearn:</p>
      <ul>
        <li><strong>Render:</strong> application hosting and database infrastructure.</li>
        <li><strong>LiveKit:</strong> live classroom audio, video, and connection services.</li>
        <li><strong>Cloudflare R2:</strong> lesson recording storage.</li>
        <li><strong>Google Fonts:</strong> website typography.</li>
        <li><strong>MarzPay:</strong> payment processing if that payment option is enabled and used.</li>
      </ul>
      <p>
        Providers process information only as needed for their services and under their
        own privacy terms. We do not sell personal information or use it for targeted ads.
      </p>

      <h2>7. Learners under 18</h2>
      <p>
        LiveLearn is an education service used by school-age learners, including people
        under 18. Parents, guardians, and schools should guide a learner’s use where
        required. We use learner information to provide education and safety features,
        not to target advertising. A parent or guardian can contact us about a learner’s
        information or account.
      </p>

      <h2>8. Security</h2>
      <p>
        We use encrypted connections, access controls, and protected credentials to
        safeguard information. No online service can guarantee absolute security.
      </p>

      <h2>9. Retention and deletion</h2>
      <p>
        We keep information while it is needed to provide LiveLearn, support learning,
        maintain security, or meet legal duties. You can request account deletion at
        <a href="/delete-account"> learn.orion13.us/delete-account</a>. After verifying
        a request, we erase or anonymize personal account and classroom data. Because a
        class recording may include several people, removing a recording associated with
        a learner may remove the whole recording.
      </p>
      <p>
        We may preserve limited information when required by law, a valid legal request,
        an active dispute, or a specific safety, fraud, or abuse investigation. We
        restrict its use and delete it when that need ends. Payment records kept for
        lawful accounting are stripped of direct contact details where possible.
        Technical logs and backups may remain until their normal retention cycles end.
      </p>

      <h2>10. Your choices</h2>
      <p>
        You may ask us to access, correct, or delete your information, or raise a privacy
        concern. Email <a href="mailto:contact@orion13.us">contact@orion13.us</a> from
        your registered address where possible. Do not send your password.
      </p>

      <h2>11. Changes</h2>
      <p>
        We may update this policy when the service or legal requirements change. The
        latest version will appear on this page with its updated date.
      </p>
    </LegalPage>
  );
}
