import PropTypes from "prop-types";
import { MdClose } from "react-icons/md";

const PersonChips = ({ people, emptyText = "No buddy", onRemove, size = "sm" }) => {
  if (!people?.length) {
    return <span className="text-xs italic text-content-subtle">{emptyText}</span>;
  }

  const chipClass =
    size === "md"
      ? "min-h-[44px] pl-3 pr-1 text-sm"
      : "px-2 py-0.5 text-xs";

  return (
    <div className="flex flex-wrap gap-1.5">
      {people.map((person) => (
        <span
          key={person._id}
          className={`inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface-raised text-content ${chipClass}`}
        >
          <span className="max-w-[10rem] truncate">{person.name}</span>
          {onRemove ? (
            <button
              type="button"
              onClick={() => onRemove(person)}
              aria-label={`Remove ${person.name}`}
              className="flex h-9 w-9 items-center justify-center rounded-full text-content-muted transition-colors hover:bg-line hover:text-content"
            >
              <MdClose size={16} />
            </button>
          ) : null}
        </span>
      ))}
    </div>
  );
};

PersonChips.propTypes = {
  people: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string.isRequired,
      name: PropTypes.string,
    })
  ),
  emptyText: PropTypes.string,
  onRemove: PropTypes.func,
  size: PropTypes.oneOf(["sm", "md"]),
};

export default PersonChips;
