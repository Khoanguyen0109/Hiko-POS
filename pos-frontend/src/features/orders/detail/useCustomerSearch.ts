import { useEffect, useState } from "react";
import { useSearchCustomersQuery } from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import type { Customer } from "@/types/customer";

export const MIN_SEARCH_LENGTH = 2;
const SEARCH_DELAY_MS = 300;

interface CustomerSearch {
  customers: Customer[];
  isSearching: boolean;
}

/** Searches customers by a part of their phone number or name, shortly after the last change of it. */
export const useCustomerSearch = (text: string): CustomerSearch => {
  const [searchedText, setSearchedText] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchedText(text.length >= MIN_SEARCH_LENGTH ? text : "");
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const { data, isFetching } = useSearchCustomersQuery(searchedText, { skip: !searchedText }) as {
    data?: unknown;
    isFetching: boolean;
  };
  return { customers: unwrapList(data) as Customer[], isSearching: isFetching };
};
