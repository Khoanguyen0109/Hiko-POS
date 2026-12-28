import PropTypes from "prop-types";

const EmptyState = ({
  icon: Icon,
  title,
  message,
  action,
  variant = "simple",
}) => {
  if (variant === "rich") {
    return (
      <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
        {Icon ? (
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface-input">
            <Icon size={32} className="text-content-subtle" />
          </div>
        ) : null}
        {title ? (
          <h3 className="mb-2 text-lg font-semibold text-content">{title}</h3>
        ) : null}
        {message ? <p className="max-w-md text-sm text-content-muted">{message}</p> : null}
        {action ? (
          <button
            type="button"
            onClick={action.onClick}
            className="mt-4 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-content transition-colors hover:bg-brand-hover"
          >
            {action.label}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="py-12 text-center">
      {Icon ? <Icon size={48} className="mx-auto mb-3 text-line" /> : null}
      {title ? <p className="mb-1 text-sm font-medium text-content">{title}</p> : null}
      {message ? <p className="text-content-muted">{message}</p> : null}
      {action ? (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-4 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-content transition-colors hover:bg-brand-hover"
        >
          {action.label}
        </button>
      ) : null}
    </div>
  );
};

EmptyState.propTypes = {
  icon: PropTypes.elementType,
  title: PropTypes.string,
  message: PropTypes.string,
  action: PropTypes.shape({
    label: PropTypes.string.isRequired,
    onClick: PropTypes.func.isRequired,
  }),
  variant: PropTypes.oneOf(["simple", "rich"]),
};

export default EmptyState;
