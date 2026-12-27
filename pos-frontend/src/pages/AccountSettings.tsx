import type { ReactElement } from "react";
import { MdLock, MdPerson } from "react-icons/md";
import { AccountInfoSection } from "@/components/account/AccountInfoSection";
import { MyTicketsSection } from "@/components/account/MyTicketsSection";
import { PasswordForm } from "@/components/account/PasswordForm";
import { ProfileForm } from "@/components/account/ProfileForm";
import { SalaryCalculatorSection } from "@/components/account/SalaryCalculatorSection";
import { useAccountSettingsData } from "@/components/account/useAccountSettingsData";
import BackButton from "@/components/shared/BackButton";
import FullScreenLoader from "@/components/shared/FullScreenLoader";

const AccountSettings = (): ReactElement => {
  const data = useAccountSettingsData();

  if (data.profileLoading) {
    return <FullScreenLoader />;
  }

  return (
    <div className="min-h-screen bg-[#0f0f0f] p-3 sm:p-6 pb-20">
      <div className="flex items-center gap-2 sm:gap-4 mb-4 sm:mb-8">
        <BackButton />
        <div>
          <h1 className="text-content text-lg sm:text-2xl font-bold">Account Settings</h1>
          <p className="text-content-muted text-xs sm:text-sm">Manage your account information and security</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto space-y-4 sm:space-y-8">
        <SalaryCalculatorSection
          month={data.salaryMonth}
          year={data.salaryYear}
          currentYear={data.currentYear}
          onMonthChange={data.setSalaryMonth}
          onYearChange={data.setSalaryYear}
          salaryData={data.salaryData}
          loading={data.salaryLoading}
        />

        <div className="bg-surface-raised rounded-lg border border-line">
          <div className="p-4 sm:p-6 border-b border-line">
            <h2 className="text-content text-lg sm:text-xl font-semibold flex items-center gap-2">
              <MdPerson size={18} className="sm:w-5 sm:h-5" />
              Profile Information
            </h2>
            <p className="text-content-muted text-xs sm:text-sm mt-1">Update your personal information and contact details</p>
          </div>

          <ProfileForm profile={data.profile} />
        </div>

        <MyTicketsSection
          month={data.ticketMonth}
          year={data.ticketYear}
          currentYear={data.currentYear}
          onMonthChange={data.setTicketMonth}
          onYearChange={data.setTicketYear}
          ticketData={data.ticketData}
          loading={data.ticketLoading}
        />

        <div className="bg-surface-raised rounded-lg border border-line">
          <div className="p-4 sm:p-6 border-b border-line">
            <h2 className="text-content text-lg sm:text-xl font-semibold flex items-center gap-2">
              <MdLock size={18} className="sm:w-5 sm:h-5" />
              Change Password
            </h2>
            <p className="text-content-muted text-xs sm:text-sm mt-1">Update your password to keep your account secure</p>
          </div>

          <PasswordForm />
        </div>

        <AccountInfoSection profile={data.profile} />
      </div>
    </div>
  );
};

export default AccountSettings;
