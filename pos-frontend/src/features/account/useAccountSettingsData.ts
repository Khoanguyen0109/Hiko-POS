import { useCallback, useEffect, useState } from "react";
import type { AxiosResponse } from "axios";
import { useGetOwnProfileQuery } from "@/redux/api/endpoints";
import { getMonthlySalary } from "@/https/salaryApi";
import { getMyTickets } from "@/https/ticketApi";
import { useNotify } from "@/shared/hooks/useNotify";
import { getVietnamToday } from "@/shared/lib/date";
import type { ApiResponse } from "@/types/api";
import type { MonthlySalary } from "@/types/schedule";
import type { MyTicketsSummary } from "@/types/ticket";
import type { User } from "@/types/user";

interface OwnProfileQueryResult {
  data?: User;
  isLoading: boolean;
  error?: unknown;
}

export interface AccountSettingsData {
  profile?: User;
  profileLoading: boolean;
  currentYear: number;
  salaryMonth: number;
  setSalaryMonth: (month: number) => void;
  salaryYear: number;
  setSalaryYear: (year: number) => void;
  salaryData: MonthlySalary | null;
  salaryLoading: boolean;
  ticketMonth: number;
  setTicketMonth: (month: number) => void;
  ticketYear: number;
  setTicketYear: (year: number) => void;
  ticketData: MyTicketsSummary | null;
  ticketLoading: boolean;
}

/** State and requests behind the account settings page: the profile, the salary calculator and the member's own tickets. */
export const useAccountSettingsData = (): AccountSettingsData => {
  const notify = useNotify();
  const { data: profile, isLoading: profileLoading, error: profileError } = useGetOwnProfileQuery(undefined) as OwnProfileQueryResult;

  const [currentYear, currentMonth] = getVietnamToday().split("-").map(Number) as [number, number];

  const [salaryMonth, setSalaryMonth] = useState(currentMonth);
  const [salaryYear, setSalaryYear] = useState(currentYear);
  const [salaryData, setSalaryData] = useState<MonthlySalary | null>(null);
  const [salaryLoading, setSalaryLoading] = useState(false);

  const [ticketMonth, setTicketMonth] = useState(currentMonth);
  const [ticketYear, setTicketYear] = useState(currentYear);
  const [ticketData, setTicketData] = useState<MyTicketsSummary | null>(null);
  const [ticketLoading, setTicketLoading] = useState(false);

  useEffect(() => {
    document.title = "POS | Account Settings";
  }, []);

  const fetchSalaryData = useCallback(async (): Promise<void> => {
    try {
      setSalaryLoading(true);
      const response = (await getMonthlySalary(salaryYear, salaryMonth)) as AxiosResponse<ApiResponse<MonthlySalary | null>>;
      setSalaryData(response.data.data);
    } catch (error) {
      notify.error(error, "Failed to fetch salary data");
      setSalaryData(null);
    } finally {
      setSalaryLoading(false);
    }
  }, [salaryYear, salaryMonth, notify]);

  useEffect(() => {
    void fetchSalaryData();
  }, [fetchSalaryData]);

  const fetchTicketData = useCallback(async (): Promise<void> => {
    try {
      setTicketLoading(true);
      const res = (await getMyTickets({ month: ticketMonth, year: ticketYear })) as AxiosResponse<ApiResponse<MyTicketsSummary>>;
      setTicketData(res.data.data);
    } catch (error) {
      notify.error(error, "Failed to load tickets");
    } finally {
      setTicketLoading(false);
    }
  }, [notify, ticketMonth, ticketYear]);

  useEffect(() => {
    void fetchTicketData();
  }, [fetchTicketData]);

  useEffect(() => {
    if (profileError) {
      notify.error(profileError);
    }
  }, [notify, profileError]);

  return {
    profile,
    profileLoading,
    currentYear,
    salaryMonth,
    setSalaryMonth,
    salaryYear,
    setSalaryYear,
    salaryData,
    salaryLoading,
    ticketMonth,
    setTicketMonth,
    ticketYear,
    setTicketYear,
    ticketData,
    ticketLoading,
  };
};
