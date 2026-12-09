# LiveLearn account deletion operations

Use this procedure for requests received at `contact@orion13.us` or through the
in-app **Profile → Delete account** link.

1. Verify the requester is the account holder or the learner's parent/guardian.
2. Check for an active legal preservation request, dispute, or specific safety,
   fraud, or abuse investigation. Preserve only information relevant to a valid
   hold, restrict access, and record the reason in the support case.
3. When no hold prevents erasure, find the account UUID in Django admin and run:

   ```sh
   python manage.py erase_account_data --user-id <account-uuid> --legal-hold-cleared
   ```

   The command requires an interactive `DELETE` confirmation. Do not run it while
   a preservation hold is active.
4. Confirm completion with the requester. If a legal hold delays deletion, explain
   what can be disclosed and review the hold when it ends.

The command removes profile, classroom-message, attendance, enrolment, waiting-room,
teacher-application, and verification-document data. It removes lesson recordings
for classes the account hosted or attended, since participant media cannot be
reliably separated from a shared recording. A teacher's scheduled lessons are
cancelled and detached from the deleted profile. If payment records exist, the
account is irreversibly anonymized and a minimal transaction ledger remains; phone
numbers, provider payloads, and provider transaction IDs are removed. A retained
anonymized account cannot sign in.

If an external storage or classroom provider cannot complete a deletion, the command
fails and can be retried after service is restored. Report completion only after the
command succeeds.
