import type { ReactElement, Ref } from "react";
import { useController, useFormContext, useWatch } from "react-hook-form";
import { MdDelete } from "react-icons/md";
import { CAMPAIGN_REWARD_TYPE, CAMPAIGN_REWARD_TYPE_LABEL } from "@/constants/campaign";
import { toOptions } from "@/shared/lib/options";
import { FieldFrame, NumberField, SelectField, TextField } from "@/shared/ui/form";
import type { FreeDish } from "@/types/campaign";
import { getTotalWeight } from "./campaignSchema";
import type { CampaignFormInput } from "./campaignSchema";

const REWARD_TYPE_OPTIONS = toOptions(CAMPAIGN_REWARD_TYPE_LABEL);
const EMPTY_COLOR = "#5d6b63";

interface SlotProps {
  index: number;
}

/** The color, number and chance of a slot, which follow what is typed. */
const SlotTitle = ({ index }: SlotProps): ReactElement => {
  const { control } = useFormContext<CampaignFormInput>();
  const slots = useWatch({ control, name: "wheelSlots" });
  const slot = slots.at(index);
  const totalWeight = getTotalWeight(slots);
  const weight = slot ? getTotalWeight([slot]) : 0;
  const chance = totalWeight > 0 ? `${((weight / totalWeight) * 100).toFixed(1)}%` : "0%";
  return (
    <div className="flex items-center gap-2 min-w-0">
      <span
        className="w-4 h-4 rounded-full shrink-0 border border-line"
        style={{ backgroundColor: slot?.color || EMPTY_COLOR }}
      />
      <span className="text-sm font-medium text-content">Slot {index + 1}</span>
      <span className="text-xs text-brand">{chance} chance</span>
    </div>
  );
};

const ColorField = ({ index }: SlotProps): ReactElement => {
  const name = `wheelSlots.${index}.color` as const;
  const { control } = useFormContext<CampaignFormInput>();
  const { field } = useController({ control, name });
  return (
    <FieldFrame<CampaignFormInput> name={name} label="Color" required styles={{ control: "w-auto flex-1 font-mono" }}>
      {(controlProps) => (
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label="Pick a color"
            value={field.value || EMPTY_COLOR}
            onChange={field.onChange}
            className="w-10 h-10 rounded border border-line bg-transparent cursor-pointer"
          />
          <input {...controlProps} {...field} type="text" placeholder="#b9d77a" />
        </div>
      )}
    </FieldFrame>
  );
};

interface WheelSlotFieldsProps extends SlotProps {
  dishes: FreeDish[];
  canRemove: boolean;
  onRemove: () => void;
  removeButtonRef: Ref<HTMLButtonElement>;
}

const WheelSlotFields = ({ index, dishes, canRemove, onRemove, removeButtonRef }: WheelSlotFieldsProps): ReactElement => {
  const { control } = useFormContext<CampaignFormInput>();
  const rewardType = useWatch({ control, name: `wheelSlots.${index}.rewardType` });
  return (
    <div className="p-4 bg-surface-input border border-line rounded-lg space-y-3">
      <div className="flex items-center justify-between gap-2">
        <SlotTitle index={index} />
        <button
          ref={removeButtonRef}
          type="button"
          onClick={onRemove}
          disabled={!canRemove}
          className="p-1.5 text-red-400 hover:bg-red-400/10 rounded disabled:opacity-30 disabled:cursor-not-allowed"
          title="Remove slot"
        >
          <MdDelete size={18} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <TextField<CampaignFormInput>
          name={`wheelSlots.${index}.label`}
          label="Label"
          required
          placeholder="e.g. 10% Off"
          maxLength={100}
        />
        <SelectField<CampaignFormInput>
          name={`wheelSlots.${index}.rewardType`}
          label="Reward type"
          options={REWARD_TYPE_OPTIONS}
        />
        {rewardType === CAMPAIGN_REWARD_TYPE.PERCENTAGE_DISCOUNT ? (
          <NumberField<CampaignFormInput>
            name={`wheelSlots.${index}.discountPercent`}
            label="Discount %"
            required
            inputMode="numeric"
            min="1"
            max="100"
            placeholder="10"
          />
        ) : null}
        {rewardType === CAMPAIGN_REWARD_TYPE.FREE_PRODUCT ? (
          <SelectField<CampaignFormInput>
            name={`wheelSlots.${index}.freeDish`}
            label="Free dish"
            required
            placeholder="Select dish"
            options={dishes.map(({ _id, name }) => ({ value: _id, label: name }))}
          />
        ) : null}
        <NumberField<CampaignFormInput>
          name={`wheelSlots.${index}.weight`}
          label="Weight"
          required
          inputMode="numeric"
          min="1"
        />
        <ColorField index={index} />
      </div>
    </div>
  );
};

export default WheelSlotFields;
