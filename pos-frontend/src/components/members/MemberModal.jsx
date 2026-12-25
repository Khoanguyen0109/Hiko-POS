import { useState, useEffect } from "react";
import {
  MdSave,
  MdPerson,
  MdEmail,
  MdPhone,
  MdLock,
  MdAttachMoney,
} from "react-icons/md";
import { FormField } from "@/shared/ui/FormField";
import { FormSelect } from "@/shared/ui/FormSelect";
import { Button } from "@/shared/ui/Button";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import {
  useCreateMemberMutation,
  useUpdateMemberMutation,
} from "../../redux/api/endpoints";
import PropTypes from "prop-types";
import { FaUserTag } from "react-icons/fa";
import { USER_ROLE, USER_ROLE_LABEL } from "@/constants/roles";
import { useNotify } from "@/shared/hooks/useNotify";

const MemberModal = ({ isOpen, onClose, mode, member }) => {
  const notify = useNotify();
  const [createMember, { isLoading: createLoading }] = useCreateMemberMutation();
  const [updateMember, { isLoading: updateLoading }] = useUpdateMemberMutation();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: USER_ROLE.USER,
    salary: 0,
  });

  const [errors, setErrors] = useState({});

  const isEditMode = mode === "edit";
  const isLoading = createLoading || updateLoading;

  useEffect(() => {
    if (isEditMode && member) {
      setFormData({
        name: member.name || "",
        email: member.email || "",
        phone: member.phone || "",
        password: "", // Don't populate password in edit mode
        role: member.role || USER_ROLE.USER,
        salary: member.salary || 0,
      });
    } else {
      setFormData({
        name: "",
        email: "",
        phone: "",
        password: "",
        role: USER_ROLE.USER,
        salary: 0,
      });
    }
    setErrors({});
  }, [isEditMode, member]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Name is required";
    } else if (formData.name.trim().length < 2) {
      newErrors.name = "Name must be at least 2 characters long";
    }

    if (formData.email.trim() && !/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = "Please enter a valid email address";
    }

    if (!formData.phone.trim()) {
      newErrors.phone = "Phone number is required";
    } else if (!/^\d{10}$/.test(formData.phone.replace(/\s/g, ""))) {
      newErrors.phone = "Please enter a valid phone number (exactly 10 digits)";
    }

    if (!isEditMode && !formData.password.trim()) {
      newErrors.password = "Password is required";
    } else if (formData.password && formData.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters long";
    }

    if (!formData.role) {
      newErrors.role = "Role is required";
    }

    if (formData.salary !== undefined && formData.salary < 0) {
      newErrors.salary = "Salary cannot be negative";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      if (isEditMode) {
        // For edit mode, only send fields that have changed
        const updateData = {};
        if (formData.name !== member.name) updateData.name = formData.name;
        if (formData.email !== member.email) updateData.email = formData.email;
        if (formData.phone !== member.phone) updateData.phone = formData.phone;
        if (formData.role !== member.role) updateData.role = formData.role;
        if (formData.salary !== member.salary) updateData.salary = formData.salary;

        if (Object.keys(updateData).length === 0) {
          notify.info("No changes detected");
          return;
        }

        await updateMember({
          id: member._id,
          ...updateData,
        }).unwrap();

        notify.success("Member updated successfully!");
      } else {
        // For create mode, send all required fields
        const createData = {
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          phone: formData.phone.trim(),
          password: formData.password,
          role: formData.role,
          salary: formData.salary || 0,
        };

        await createMember(createData).unwrap();

        notify.success("Member created successfully!");
      }

      onClose();
    } catch (error) {
      notify.error(error, "Operation failed");
    }
  };

  const roleOptions = [
    {
      value: USER_ROLE.ADMIN,
      label: USER_ROLE_LABEL[USER_ROLE.ADMIN],
      description: "Full access to all features",
    },
    {
      value: USER_ROLE.STORE_MANAGER,
      label: USER_ROLE_LABEL[USER_ROLE.STORE_MANAGER],
      description: "Full access to assigned stores",
    },
    {
      value: USER_ROLE.USER,
      label: USER_ROLE_LABEL[USER_ROLE.USER],
      description: "Basic access to orders and menu",
    },
  ];

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={isEditMode ? "Edit Member" : "Add New Member"}
      size="md"
      bodyClassName="p-4 sm:p-6"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
          {/* Name Field */}
          <FormField
            label="Full Name"
            type="text"
            value={formData.name}
            onChange={(e) => handleInputChange({ target: { name: 'name', value: e.target.value } })}
            error={errors.name}
            placeholder="Enter full name"
            icon={<MdPerson size={16} />}
            required
          />

          {/* Email Field */}
          <FormField
            label="Email Address (Optional)"
            type="email"
            value={formData.email}
            onChange={(e) => handleInputChange({ target: { name: 'email', value: e.target.value } })}
            error={errors.email}
            placeholder="Enter email address (optional)"
            icon={<MdEmail size={16} />}
          />

          {/* Phone Field */}
          <FormField
            label="Phone Number"
            type="tel"
            value={formData.phone}
            onChange={(e) => handleInputChange({ target: { name: 'phone', value: e.target.value } })}
            error={errors.phone}
            placeholder="Enter phone number (10 digits)"
            icon={<MdPhone size={16} />}
            required
          />

          {/* Password Field - Only for create mode */}
          {!isEditMode && (
            <FormField
              label="Password"
              type="password"
              value={formData.password}
              onChange={(e) => handleInputChange({ target: { name: 'password', value: e.target.value } })}
              error={errors.password}
              placeholder="Enter password (min 6 characters)"
              icon={<MdLock size={16} />}
              required
              helpText="Minimum 6 characters required"
            />
          )}

          {/* Role Field */}
          <FormSelect
            label="Role"
            value={formData.role}
            onChange={(e) => handleInputChange({ target: { name: 'role', value: e.target.value } })}
            options={roleOptions}
            error={errors.role}
            icon={<FaUserTag size={16} />}
            required
            placeholder="Select a role"
            helpText={
              formData.role ? 
              `${formData.role}: ${roleOptions.find((opt) => opt.value === formData.role)?.description}` :
              "Choose the appropriate role for this member"
            }
          />

          {/* Salary Field */}
          <FormField
            label="Salary"
            type="number"
            value={formData.salary}
            onChange={(e) => handleInputChange({ target: { name: 'salary', value: Number(e.target.value) } })}
            error={errors.salary}
            placeholder="Enter salary amount"
            icon={<MdAttachMoney size={16} />}
            helpText="Monthly salary in your currency"
            min="0"
            step="0.01"
          />

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isLoading}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isLoading}
              disabled={isLoading}
              icon={<MdSave size={16} />}
              className="flex-1"
            >
              {isLoading 
                ? (isEditMode ? "Updating..." : "Creating...")
                : (isEditMode ? "Update Member" : "Create Member")
              }
            </Button>
          </div>
        </form>
    </BottomSheet>
  );
};

MemberModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  mode: PropTypes.oneOf(["create", "edit"]).isRequired,
  member: PropTypes.object,
};

export default MemberModal;
