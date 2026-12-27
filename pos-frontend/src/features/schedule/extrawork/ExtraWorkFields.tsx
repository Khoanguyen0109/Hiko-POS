import { useRef } from "react";
import type { ReactElement } from "react";
import { useController, useFormContext, useWatch } from "react-hook-form";
import { MdAccessTime, MdAttachMoney } from "react-icons/md";
import Autocomplete from "@/components/shared/Autocomplete";
import type { Option } from "@/shared/lib/options";
import { FieldFrame } from "@/shared/ui/form";
import type { Member } from "@/types/member";
import { buildMemberOptions, filterMemberOption, renderMemberOption } from "@/features/schedule/memberAutocompleteUtils";
import { toRate } from "./extraWorkSchema";
import type { ExtraWorkFormInput } from "./extraWorkSchema";

interface MemberFieldProps {
  members: readonly Member[];
  disabled: boolean;
}

export const MemberField = ({ members, disabled }: MemberFieldProps): ReactElement => {
  const { control, getValues, setValue } = useFormContext<ExtraWorkFormInput>();
  const { field } = useController({ control, name: "memberId" });
  // The rate that came from the last chosen member, not from the user.
  const filledRateRef = useRef("");

  const handleChange = (memberId: string): void => {
    field.onChange(memberId);
    if (!memberId) return;
    const rate = toRate(members.find(({ _id }) => _id === memberId));
    // Without a salary, a typed rate stays, but that of the last member must not.
    if (!rate && getValues("hourlyRate") !== filledRateRef.current) return;
    filledRateRef.current = rate;
    setValue("hourlyRate", rate, { shouldDirty: true });
  };

  return (
    <FieldFrame<ExtraWorkFormInput> name="memberId" label="Member" required>
      {(controlProps) => (
        <Autocomplete
          value={field.value}
          onChange={(event: { target: { value: string } }) => handleChange(event.target.value)}
          options={buildMemberOptions(members, { showHourlyRate: true }) as Option<string>[]}
          placeholder="Search member by name..."
          filterOption={filterMemberOption}
          renderOption={renderMemberOption}
          disabled={disabled}
          noOptionsText="No members found"
          inputProps={{ ...controlProps, onBlur: field.onBlur }}
          inputRef={field.ref}
        />
      )}
    </FieldFrame>
  );
};

const Deduction = (): ReactElement => <span className="ml-2 text-xs text-red-400">(deduction)</span>;

/** What the entry adds to the hours and the pay of the member. */
export const PaymentPreview = (): ReactElement => {
  const { control } = useFormContext<ExtraWorkFormInput>();
  const [durationHours, hourlyRate] = useWatch({ control, name: ["durationHours", "hourlyRate"] });
  const duration = Number(durationHours) || 0;
  const payment = duration * (Number(hourlyRate) || 0);

  return (
    <>
      <div className="grid grid-cols-2 gap-4 p-4 bg-[#1e1e1e] rounded-lg border border-line-strong">
        <div className="flex items-center gap-2">
          <MdAccessTime className="text-accent" size={20} />
          <div className="flex-1">
            <div className="text-xs text-content-muted">Duration</div>
            <div className={`font-semibold ${duration < 0 ? "text-red-400" : "text-content"}`}>
              {duration.toFixed(2)} hours
              {duration < 0 ? <Deduction /> : null}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <MdAttachMoney className="text-brand" size={20} />
          <div>
            <div className="text-xs text-content-muted">Payment</div>
            <div className={`font-semibold ${payment < 0 ? "text-red-400" : "text-content"}`}>
              ${payment.toFixed(2)}
              {payment < 0 ? <Deduction /> : null}
            </div>
          </div>
        </div>
      </div>

      {duration < 0 ? (
        <div className="p-3 bg-yellow-900/20 border border-yellow-700/50 rounded-lg">
          <p className="text-xs text-yellow-400">
            ℹ️ Negative duration indicates a time deduction or correction. This will reduce the total hours/payment for
            this member.
          </p>
        </div>
      ) : null}
    </>
  );
};
