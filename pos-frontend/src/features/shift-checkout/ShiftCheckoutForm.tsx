import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { FormProvider, useWatch } from "react-hook-form";
import { MdLogin, MdWarning } from "react-icons/md";
import FullScreenLoader from "@/shared/ui/FullScreenLoader";
import { useSubmitShiftCheckoutMutation, useUpdateShiftCheckoutMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { formatVND } from "@/shared/lib/money";
import { FieldStylesContext, NumberField, TextareaField, useSubmitOnce, useZodForm } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import type { ShiftCheckIn, ShiftCheckout, ShiftTotals } from "@/types/shiftCheckout";
import { CASH_STEP } from "./cashAmount";
import { compareCount, getTotalBill } from "./checkoutTotals";
import { SectionTitle } from "./SectionTitle";
import { CheckoutFullDetail, DiffPill } from "./ShiftCheckoutUi";
import { createShiftCheckoutSchema, toFormValues, toPayload } from "./shiftCheckoutSchema";
import type { ShiftCheckoutFormInput, ShiftCheckoutFormValues } from "./shiftCheckoutSchema";

const FIELD_STYLES: FieldStyles = {
  label: "mb-1",
  requiredMark: "hidden",
  control: "bg-[#141414] px-3 py-2.5",
  hint: "text-content-subtle",
};
const SECTION_LABEL: FieldStyles = {
  label: "mb-2 text-xs font-semibold uppercase tracking-wide text-content-subtle",
};
const AMOUNT_PROPS = { inputMode: "numeric", min: "0", step: CASH_STEP, required: true } as const;

/** What was typed so far; an empty amount counts as 0. */
const toAmount = (text: string): number => parseFloat(text) || 0;
const isTyped = (text: string): boolean => !Number.isNaN(parseFloat(text));

interface ShiftCheckoutFormProps {
  scheduleId?: string | null;
  /** Checks out someone else; the signed-in user without it. */
  memberId?: string | null;
  /** The checkout to edit, or null for a new one. */
  checkout: ShiftCheckout | null;
  checkIn: ShiftCheckIn | null;
  expected: ShiftTotals;
  onCancel: () => void;
  /** Called after every save, also when the form is gone by then. */
  onSaved: () => Promise<void>;
  /** Called after `onSaved` if the form is still there. */
  onDone: () => Promise<void>;
}

/**
 * The count at the end of a shift. New props replace only what the user has not changed, so render it
 * anew for another shift.
 */
export const ShiftCheckoutForm = ({
  scheduleId,
  memberId,
  checkout,
  checkIn,
  expected,
  onCancel,
  onSaved,
  onDone,
}: ShiftCheckoutFormProps): ReactElement => {
  const notify = useNotify();
  const [submitCheckout] = useSubmitShiftCheckoutMutation();
  const [updateCheckout] = useUpdateShiftCheckoutMutation();
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const isEditing = checkout !== null;
  const isOpeningEditable = isEditing && checkIn !== null;
  const savedOpeningCash = checkIn?.openingCash ?? 0;
  const { expectedCash, expectedBanking } = expected;

  const form = useZodForm(createShiftCheckoutSchema(expected, isOpeningEditable ? null : savedOpeningCash), {
    values: toFormValues(checkout, checkIn),
    // The totals and the check-in can change while the form is open.
    resetOptions: { keepDirtyValues: true, keepErrors: true, keepIsSubmitted: true },
  });
  const { control, trigger } = form;
  const { isSubmitted } = form.formState;
  const [openingText, cashText, bankingText] = useWatch({
    control,
    name: ["openingCash", "countedCash", "countedBanking"],
  });
  const hasCount = isTyped(cashText) || isTyped(bankingText);
  const countedCash = toAmount(cashText);
  const openingCash = isOpeningEditable && isTyped(openingText) ? toAmount(openingText) : savedOpeningCash;
  const { shiftCollectedCash, cashDifference, bankingDifference, isMatch } = compareCount(
    { countedCash, countedBanking: toAmount(bankingText), openingCash },
    expected
  );
  const hasMismatch = hasCount && !isMatch;
  const drawerText = checkIn ? ` (drawer ${formatVND(countedCash)} − opening ${formatVND(openingCash)})` : "";

  // Whether notes are needed depends on the amounts.
  const checkNotes = (): void => {
    if (isSubmitted) void trigger("notes");
  };
  useEffect(() => {
    if (isSubmitted) void trigger();
  }, [expectedCash, expectedBanking, savedOpeningCash, isSubmitted, trigger]);

  const save = async (values: ShiftCheckoutFormValues): Promise<void> => {
    const payload = toPayload(values, isOpeningEditable);
    let result: Partial<ShiftCheckout> | undefined;
    try {
      const request = checkout
        ? updateCheckout({ id: checkout._id, ...payload })
        : submitCheckout({ scheduleId, memberId: memberId || undefined, ...payload });
      result = (await request.unwrap()) as Partial<ShiftCheckout> | undefined;
    } catch (error) {
      notify.error(error, "Failed to save checkout");
      return;
    }

    if (result?.status === "balanced") {
      notify.success("Shift checkout submitted — totals match");
    } else {
      notify.warning(
        result?.status === "mismatch" ? "Shift checkout submitted — totals do not match" : "Checkout saved"
      );
    }
    await onSaved();
    if (isMountedRef.current) await onDone();
  };

  const { handleSubmit, isSaving } = useSubmitOnce(form, save);

  return (
    <FormProvider {...form}>
      <FieldStylesContext.Provider value={FIELD_STYLES}>
        {isSaving ? <FullScreenLoader /> : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <CheckoutFullDetail
            checkout={checkout}
            checkIn={checkIn}
            expectedCash={expectedCash}
            expectedBanking={expectedBanking}
            totalBill={getTotalBill(expected)}
            orderCount={expected.orderCount}
          />

          {isOpeningEditable ? (
            <NumberField<ShiftCheckoutFormInput>
              {...AMOUNT_PROPS}
              name="openingCash"
              label="Opening cash (admin edit)"
              hint="Cash in drawer at shift start (check-in)"
              onChange={checkNotes}
              styles={SECTION_LABEL}
            />
          ) : null}
          {checkIn && !isEditing ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-800/40 bg-emerald-900/15 px-3 py-2.5 text-sm text-emerald-300">
              <MdLogin size={18} className="shrink-0" />
              <span>
                Opening cash: <strong>{formatVND(checkIn.openingCash)}</strong>
              </span>
            </div>
          ) : null}

          <div>
            <SectionTitle>{isEditing ? "Update counted amounts" : "Your count"}</SectionTitle>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <NumberField<ShiftCheckoutFormInput>
                {...AMOUNT_PROPS}
                name="countedCash"
                label="Total cash in drawer"
                hint={isTyped(cashText) ? `Shift collected: ${formatVND(shiftCollectedCash)}${drawerText}` : undefined}
                placeholder="Opening + shift sales"
                onChange={checkNotes}
              />
              <NumberField<ShiftCheckoutFormInput>
                {...AMOUNT_PROPS}
                name="countedBanking"
                label="Counted banking"
                hint="Running total for the day so far, including this shift"
                onChange={checkNotes}
              />
            </div>
          </div>

          {hasCount ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <DiffPill label="Cash diff" value={cashDifference} />
              <DiffPill label="Banking diff" value={bankingDifference} />
            </div>
          ) : null}

          {hasMismatch ? (
            <div className="flex items-start gap-2 rounded-lg border border-amber-700/40 bg-amber-900/20 p-3 text-sm text-amber-300">
              <MdWarning size={18} className="mt-0.5 shrink-0" />
              <span>Totals do not match. Add notes before submitting.</span>
            </div>
          ) : null}

          <TextareaField<ShiftCheckoutFormInput>
            name="notes"
            label={`Notes${hasMismatch ? " (required)" : ""}`}
            placeholder="Optional notes for this shift..."
            rows={3}
            styles={{ control: "resize-none" }}
          />

          <div className="flex gap-2 pb-1">
            {isEditing ? (
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 rounded-lg bg-line py-3 font-semibold text-content transition-colors hover:bg-[#454545]"
              >
                Cancel
              </button>
            ) : null}
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 rounded-lg bg-brand py-3 font-semibold text-content transition-colors hover:bg-brand-hover disabled:opacity-50"
            >
              {isEditing ? "Save changes" : "Submit checkout"}
            </button>
          </div>
        </form>
      </FieldStylesContext.Provider>
    </FormProvider>
  );
};
