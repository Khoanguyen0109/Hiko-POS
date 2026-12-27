import type { ReactElement } from "react";
import { formatInstant } from "@/shared/lib/date";
import type { User } from "@/types/user";

interface AccountInfoSectionProps {
  profile?: User;
}

/** The static part of account settings: account id and the profile's created/updated dates. */
export const AccountInfoSection = ({ profile }: AccountInfoSectionProps): ReactElement => (
  <div className="bg-surface-raised rounded-lg border border-line">
    <div className="p-4 sm:p-6 border-b border-line">
      <h2 className="text-content text-lg sm:text-xl font-semibold">Account Information</h2>
      <p className="text-content-muted text-xs sm:text-sm mt-1">Your account details and activity</p>
    </div>
    <div className="p-4 sm:p-6 space-y-3 sm:space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        <div>
          <p className="text-content-muted text-sm">Account ID</p>
          <p className="text-content font-mono text-sm">{profile?._id || "N/A"}</p>
        </div>
        <div>
          <p className="text-content-muted text-sm">Member Since</p>
          <p className="text-content text-sm">{profile?.createdAt ? formatInstant(profile.createdAt, "longDate") : "N/A"}</p>
        </div>
        <div>
          <p className="text-content-muted text-sm">Last Updated</p>
          <p className="text-content text-sm">{profile?.updatedAt ? formatInstant(profile.updatedAt, "longDate") : "N/A"}</p>
        </div>
      </div>
    </div>
  </div>
);
