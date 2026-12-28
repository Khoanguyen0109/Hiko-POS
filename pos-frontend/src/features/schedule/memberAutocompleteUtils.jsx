export const buildMemberOptions = (members, { showHourlyRate = false } = {}) =>
  members.map((member) => {
    const rateSuffix =
      showHourlyRate && member.salary != null && member.salary !== ""
        ? ` ($${member.salary}/hr)`
        : "";
    return {
      value: member._id,
      label: `${member.name}${rateSuffix}`,
      member,
    };
  });

export const filterMemberOption = (option, query) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const { member, label } = option;
  const haystack = [
    label,
    member.email,
    member.phone,
    member.role,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(q);
};

export const renderMemberOption = (option) => (
  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
    <span className="font-medium">{option.member.name}</span>
    {option.member.role ? (
      <span className="text-content-muted text-xs">{option.member.role}</span>
    ) : null}
    {option.member.salary != null && option.member.salary !== "" ? (
      <span className="text-content-muted text-xs">${option.member.salary}/hr</span>
    ) : null}
  </div>
);