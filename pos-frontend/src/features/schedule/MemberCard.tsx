import { memo } from "react";
import type { ReactElement } from "react";
import { MdBlock, MdCheck, MdPerson, MdWarning } from "react-icons/md";
import type { Member } from "@/types/member";
import type { ShiftConflict } from "@/types/schedule";

interface MemberCardProps {
  member: Member;
  isSelected: boolean;
  /** A shift elsewhere at the same time, which blocks the member. */
  conflict?: ShiftConflict;
  shiftEnded: boolean;
  onToggle: (memberId: string) => void;
}

export const MemberCard = memo(function MemberCard({
  member,
  isSelected,
  conflict,
  shiftEnded,
  onToggle,
}: MemberCardProps): ReactElement {
  const hasConflict = Boolean(conflict);
  const isBlocked = hasConflict || shiftEnded;

  return (
    <button
      type="button"
      onClick={() => onToggle(member._id)}
      disabled={isBlocked}
      className={`relative flex w-full flex-row items-center gap-3 rounded-xl border-2 p-3 text-left transition-all sm:min-h-[116px] sm:flex-col sm:items-start sm:gap-2 ${
        hasConflict
          ? "cursor-not-allowed border-red-900/30 bg-red-900/10 opacity-60"
          : shiftEnded
          ? isSelected
            ? "cursor-not-allowed border-accent bg-accent/20 opacity-80"
            : "cursor-not-allowed border-line-strong bg-[#1e1e1e] opacity-80"
          : isSelected
          ? "cursor-pointer border-accent bg-accent/15"
          : "cursor-pointer border-line-strong bg-[#1e1e1e] hover:border-[#4a4a4a] hover:bg-[#252525]"
      }`}
    >
      {isSelected && !hasConflict ? (
        <div className="absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent">
          <MdCheck size={14} className="text-[#1e1e1e]" />
        </div>
      ) : null}
      {hasConflict ? (
        <span className="absolute top-2.5 right-2.5 rounded bg-red-900/20 px-1.5 py-0.5 text-[10px] font-medium text-red-400">
          Conflict
        </span>
      ) : null}

      <div
        className={`flex h-9 w-9 items-center justify-center rounded-full ${
          hasConflict ? "bg-red-900/30"
          : isSelected ? "bg-accent"
          : "bg-line-strong"
        }`}
      >
        {hasConflict
          ? <MdBlock size={18} className="text-red-400" />
          : <MdPerson size={18} className="text-content" />
        }
      </div>

      <div className="min-w-0 w-full pr-6">
        <p className="truncate text-sm font-semibold text-content">
          {member.name}
        </p>
        {conflict ? (
          <p className="mt-0.5 flex items-start gap-1 text-[11px] leading-snug text-red-400">
            <MdWarning size={12} className="mt-0.5 shrink-0" />
            <span className="line-clamp-2">
              {conflict.conflictStore} · {conflict.conflictShift} ({conflict.conflictTime})
            </span>
          </p>
        ) : (
          <p className="mt-0.5 truncate text-xs text-content-muted">
            {member.email || member.phone}
          </p>
        )}
        {member.role && !hasConflict ? (
          <span className="mt-1 inline-block truncate text-[11px] text-content-subtle">{member.role}</span>
        ) : null}
      </div>
    </button>
  );
});
